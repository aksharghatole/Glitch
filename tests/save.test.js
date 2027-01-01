import test from 'node:test';
import assert from 'node:assert/strict';
import { Save } from '../js/save.js';
import { updateSaveStatus, SAVE_FAILURE_MESSAGE } from '../js/save-status.js';
import { TRIALS, recordTrial } from '../js/activities.js';
import { RACES, recordRace } from '../js/races.js';

function withLocalStorage(storage, callback) {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: storage,
  });
  try {
    callback();
  } finally {
    if (descriptor) Object.defineProperty(globalThis, 'localStorage', descriptor);
    else delete globalThis.localStorage;
  }
}

test('save reports successful persistence', () => {
  let storedKey;
  let storedValue;
  Save.data = { cash: 42 };
  Save.readOnly = false;
  withLocalStorage({
    setItem(key, value) {
      storedKey = key;
      storedValue = value;
    },
  }, () => {
    assert.equal(Save.save(), true);
    assert.equal(Save.loadFailed, false);
  });
  assert.equal(storedKey, 'glitch_runner_save_v1');
  assert.equal(storedValue, JSON.stringify({ cash: 42 }));
});

test('save reports when browser storage is unavailable', () => {
  Save.data = { cash: 42 };
  Save.readOnly = false;
  withLocalStorage({
    setItem() {
      throw new Error('storage quota exceeded');
    },
  }, () => {
    assert.equal(Save.save(), false);
    assert.equal(Save.loadFailed, true);
  });
});

test('save status explains failed persistence and clears after a later save', () => {
  const element = { hidden: true, textContent: '' };

  updateSaveStatus(false, element);
  assert.equal(element.hidden, false);
  assert.equal(element.textContent, SAVE_FAILURE_MESSAGE);

  updateSaveStatus(true, element);
  assert.equal(element.hidden, true);
  assert.equal(element.textContent, '');
});

test('legacy saves migrate without losing cash, records, settings, or valid garage ownership', () => {
  const legacy = {
    cash: 2750,
    ownedCars: ['starter', 'nimble', 'removed-car'],
    equippedCar: 'nimble',
    ownedParts: { handling: ['grip', 'removed-part'] },
    equippedParts: { handling: 'grip' },
    trialRecords: { 'neon-loop': 24.5 },
    raceRecords: { 'neon-loop-rookie': { position: 2, elapsed: 31.2 } },
    settings: { ctrlMode: 'touch', audioVolume: 0.35, audioMuted: true },
  };
  let stored;
  withLocalStorage({
    getItem: () => JSON.stringify(legacy),
    setItem: (_key, value) => { stored = value; },
  }, () => {
    const loaded = Save.load();
    assert.equal(Save.loadFailed, false);
    assert.equal(loaded.schemaVersion, 2);
    assert.equal(loaded.cash, 2750);
    assert.deepEqual(loaded.ownedCars, ['starter', 'nimble']);
    assert.equal(loaded.equippedCar, 'nimble');
    assert.deepEqual(loaded.ownedParts, { handling: ['grip'], acceleration: [], nitro: [] });
    assert.deepEqual(loaded.equippedParts, { handling: 'grip' });
    assert.deepEqual(loaded.trialRecords, legacy.trialRecords);
    assert.deepEqual(loaded.raceRecords, legacy.raceRecords);
    assert.deepEqual(loaded.settings, legacy.settings);
    assert.equal(Save.save(), true);
  });
  const migrated = JSON.parse(stored);
  assert.equal(migrated.schemaVersion, 2);
  assert.deepEqual(migrated.raceRecords, legacy.raceRecords);
});

test('newer save versions are read-only instead of being overwritten by older code', () => {
  let writes = 0;
  withLocalStorage({
    getItem: () => JSON.stringify({ schemaVersion: 99, cash: 9000 }),
    setItem: () => { writes++; },
  }, () => {
    const loaded = Save.load();
    assert.equal(Save.readOnly, true);
    assert.equal(Save.loadFailed, false);
    assert.equal(loaded.cash, 0);
    assert.equal(Save.save(), false);
    assert.equal(writes, 0);
  });
});

test('invalid top-level save data falls back to current defaults', () => {
  withLocalStorage({ getItem: () => JSON.stringify(['not', 'a', 'save']) }, () => {
    const loaded = Save.load();
    assert.equal(Save.readOnly, false);
    assert.equal(Save.loadFailed, true);
    assert.equal(loaded.schemaVersion, 2);
    assert.equal(loaded.cash, 0);
    assert.deepEqual(loaded.ownedCars, ['starter']);
  });
});

test('storage read failures are exposed and a later successful write clears the failure', () => {
  withLocalStorage({
    getItem() { throw new Error('storage access denied'); },
    setItem() { throw new Error('storage access denied'); },
  }, () => {
    const loaded = Save.load();
    assert.equal(loaded.cash, 0);
    assert.equal(Save.loadFailed, true);
    assert.equal(Save.save(), false);
    assert.equal(Save.loadFailed, true);
  });

  Save.data = { cash: 42 };
  withLocalStorage({ setItem() {} }, () => {
    assert.equal(Save.save(), true);
    assert.equal(Save.loadFailed, false);
  });
});

test('activity rewards and personal-best records survive a save reload', () => {
  let stored = null;
  const storage = {
    getItem: () => stored,
    setItem: (_key, value) => { stored = value; },
  };
  withLocalStorage(storage, () => {
    Save.readOnly = false;
    Save.data = {
      schemaVersion: 2,
      cash: 875,
      trialRecords: { 'neon-loop': 26.4 },
      raceRecords: { 'neon-loop-rookie': { position: 2, elapsed: 33.1 } },
      ownedCars: ['starter'],
      equippedCar: 'starter',
      ownedParts: { handling: [], acceleration: [], nitro: [] },
      equippedParts: {},
      settings: { ctrlMode: 'wasd', audioVolume: 0.5, audioMuted: false },
    };
    assert.equal(Save.save(), true);
    const loaded = Save.load();
    assert.equal(loaded.cash, 875);
    assert.equal(loaded.trialRecords['neon-loop'], 26.4);
    assert.deepEqual(loaded.raceRecords['neon-loop-rookie'], { position: 2, elapsed: 33.1 });
  });
});

test('personal-best vehicle builds survive save reload and are not replaced by slower results', () => {
  let stored = null;
  const storage = {
    getItem: () => stored,
    setItem: (_key, value) => { stored = value; },
  };

  try {
    withLocalStorage(storage, () => {
      Save.readOnly = false;
      Save.load();
      Object.assign(Save.data, {
        cash: 500,
        ownedCars: ['starter', 'nimble', 'interceptor'],
        equippedCar: 'nimble',
        ownedParts: { handling: ['grip'], acceleration: ['launch'], nitro: ['refill'] },
        equippedParts: { handling: 'grip' },
      });

      const trial = TRIALS[0];
      const firstTrial = recordTrial(Save.data, trial, { success: true, elapsed: 29.5 });
      assert.equal(firstTrial.personalBest, true);

      Save.data.equippedCar = 'starter';
      Save.data.equippedParts = {};
      const slowerTrial = recordTrial(Save.data, trial, { success: true, elapsed: 31.5 });
      assert.equal(slowerTrial.personalBest, false);

      const race = RACES[0];
      Save.data.equippedCar = 'interceptor';
      Save.data.equippedParts = { nitro: 'refill' };
      const firstRace = recordRace(Save.data, race, { success: true, elapsed: 38, position: 2 });
      assert.equal(firstRace.personalBest, true);

      Save.data.equippedCar = 'starter';
      Save.data.equippedParts = {};
      const slowerRace = recordRace(Save.data, race, { success: true, elapsed: 35, position: 3 });
      assert.equal(slowerRace.personalBest, false);

      assert.equal(Save.save(), true);
      const loaded = Save.load();
      assert.equal(Save.loadFailed, false);
      assert.deepEqual(loaded.trialBuilds[trial.id], {
        car: 'nimble',
        parts: { handling: 'grip' },
      });
      assert.deepEqual(loaded.raceBuilds[race.id], {
        car: 'interceptor',
        parts: { nitro: 'refill' },
      });
      assert.equal(loaded.trialRecords[trial.id], 29.5);
      assert.deepEqual(loaded.raceRecords[race.id], { position: 2, elapsed: 38 });
      assert.equal(loaded.cash, 500 + firstTrial.reward + slowerTrial.reward + firstRace.reward + slowerRace.reward);
    });
  } finally {
    Save.data = null;
    Save.readOnly = false;
    Save.loadFailed = false;
  }
});
 
test('a throwing localStorage property getter is treated as unavailable storage', () => {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    get() { throw new Error('storage is blocked by browser policy'); },
  });
  try {
    const loaded = Save.load();
    assert.equal(loaded.cash, 0);
    assert.equal(Save.loadFailed, true);
    assert.equal(Save.save(), false);
    assert.equal(Save.loadFailed, true);
  } finally {
    if (descriptor) Object.defineProperty(globalThis, 'localStorage', descriptor);
    else delete globalThis.localStorage;
  }
});


test('legacy save migration clamps corrupt audio volume and restores invalid audio mute settings', () => {
  const legacy = {
    cash: 900,
    settings: { ctrlMode: 'joystick', audioVolume: 2.5, audioMuted: 'yes' },
  };
  withLocalStorage({ getItem: () => JSON.stringify(legacy), setItem() {} }, () => {
    const loaded = Save.load();
    assert.equal(Save.loadFailed, false);
    assert.equal(loaded.cash, 900);
    assert.equal(loaded.settings.ctrlMode, 'joystick');
    assert.equal(loaded.settings.audioVolume, 1);
    assert.equal(loaded.settings.audioMuted, false);
  });
});

test('malformed legacy settings containers fall back to safe audio defaults', () => {
  withLocalStorage({ getItem: () => JSON.stringify({ settings: ['invalid'] }), setItem() {} }, () => {
    const loaded = Save.load();
    assert.equal(Save.loadFailed, false);
    assert.equal(loaded.settings.audioVolume, 0.5);
    assert.equal(loaded.settings.audioMuted, false);
  });
});
