import test from 'node:test';
import assert from 'node:assert/strict';
import { Save } from '../js/save.js';
import { purchaseCar, purchasePart, equipCar, equipPart, applyVehicleConfiguration } from '../js/garage.js';
import { updateSaveStatus, SAVE_FAILURE_MESSAGE } from '../js/save-status.js';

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
    assert.equal(loaded.cash, 0);
    assert.equal(Save.save(), false);
    assert.equal(writes, 0);
  });
});

test('invalid top-level save data falls back to current defaults', () => {
  withLocalStorage({ getItem: () => JSON.stringify(['not', 'a', 'save']) }, () => {
    const loaded = Save.load();
    assert.equal(Save.readOnly, false);
    assert.equal(loaded.schemaVersion, 2);
    assert.equal(loaded.cash, 0);
    assert.deepEqual(loaded.ownedCars, ['starter']);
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


test('purchased and equipped garage loadout survives a full save reload', () => {
  let stored = null;
  const storage = {
    getItem: () => stored,
    setItem: (_key, value) => { stored = value; },
  };
  withLocalStorage(storage, () => {
    Save.readOnly = false;
    Save.data = {
      schemaVersion: 2,
      cash: 3000,
      ownedCars: ['starter'],
      equippedCar: 'starter',
      ownedParts: { handling: [], acceleration: [], nitro: [] },
      equippedParts: {},
      trialRecords: { 'neon-loop': 24.5 },
      raceRecords: {},
      settings: { ctrlMode: 'wasd', audioVolume: 0.5, audioMuted: false },
    };

    assert.equal(purchaseCar(Save.data, 'nimble').ok, true);
    assert.equal(equipCar(Save.data, 'nimble').ok, true);
    assert.equal(purchasePart(Save.data, 'handling', 'grip').ok, true);
    assert.equal(equipPart(Save.data, 'handling', 'grip').ok, true);
    assert.equal(purchasePart(Save.data, 'acceleration', 'launch').ok, true);
    assert.equal(equipPart(Save.data, 'acceleration', 'launch').ok, true);
    assert.equal(purchasePart(Save.data, 'nitro', 'refill').ok, true);
    assert.equal(equipPart(Save.data, 'nitro', 'refill').ok, true);
    assert.equal(Save.data.cash, 0);
    assert.equal(Save.save(), true);

    const loaded = Save.load();
    assert.equal(loaded.cash, 0);
    assert.deepEqual(loaded.ownedCars, ['starter', 'nimble']);
    assert.equal(loaded.equippedCar, 'nimble');
    assert.deepEqual(loaded.ownedParts, {
      handling: ['grip'], acceleration: ['launch'], nitro: ['refill'],
    });
    assert.deepEqual(loaded.equippedParts, {
      handling: 'grip', acceleration: 'launch', nitro: 'refill',
    });
    assert.equal(loaded.trialRecords['neon-loop'], 24.5);

    const car = applyVehicleConfiguration({}, loaded);
    assert.equal(car.visual.kind, 'interceptor');
    assert.equal(car.accel, 1123);
    assert.equal(car.driftGrip, 0.56);
    assert.equal(car.nitroRegenRate, 4.62);
  });
});
