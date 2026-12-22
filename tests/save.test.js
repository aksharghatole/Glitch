import test from 'node:test';
import assert from 'node:assert/strict';
import { Save } from '../js/save.js';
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
  withLocalStorage({ getItem: () => JSON.stringify(legacy) }, () => {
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
    let stored;
    assert.equal(Save.save(), true);
    stored = JSON.parse((() => {
      let value;
      withLocalStorage({ setItem: (_key, next) => { value = next; } }, () => Save.save());
      return value;
    })());
    assert.equal(stored.schemaVersion, 2);
    assert.deepEqual(stored.raceRecords, legacy.raceRecords);
  });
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
