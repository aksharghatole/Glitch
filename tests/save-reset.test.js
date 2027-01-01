import test from 'node:test';
import assert from 'node:assert/strict';
import { Save } from '../js/save.js';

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

test('failed reset preserves the active save and reports persistence failure', () => {
  const previous = {
    schemaVersion: 2,
    cash: 2450,
    ownedCars: ['starter', 'nimble'],
    equippedCar: 'nimble',
    ownedParts: { handling: ['grip'] },
    equippedParts: { handling: 'grip' },
    trialRecords: { 'neon-loop': 28.4 },
  };
  Save.data = structuredClone(previous);
  Save.readOnly = false;
  Save.loadFailed = false;

  withLocalStorage({
    setItem() { throw new Error('storage quota exceeded'); },
  }, () => {
    assert.equal(Save.reset(), false);
    assert.deepEqual(Save.data, previous);
    assert.equal(Save.loadFailed, true);
    assert.equal(Save.readOnly, false);
  });
});

test('successful reset persists defaults and clears the previous save', () => {
  let storedKey;
  let storedValue;
  Save.data = { cash: 2450, ownedCars: ['starter', 'nimble'] };
  Save.readOnly = false;
  Save.loadFailed = false;

  withLocalStorage({
    setItem(key, value) {
      storedKey = key;
      storedValue = value;
    },
  }, () => {
    assert.equal(Save.reset(), true);
    assert.equal(Save.loadFailed, false);
  });

  const persisted = JSON.parse(storedValue);
  assert.equal(storedKey, 'glitch_runner_save_v1');
  assert.equal(persisted.schemaVersion, 2);
  assert.equal(persisted.cash, 0);
  assert.deepEqual(persisted.ownedCars, ['starter']);
  assert.equal(Save.data.cash, 0);
});

test('failed reset preserves read-only mode for a newer save', () => {
  const previous = { schemaVersion: 99, cash: 9000 };
  let writes = 0;
  Save.data = previous;
  Save.readOnly = true;
  Save.loadFailed = false;

  withLocalStorage({
    setItem() { writes += 1; throw new Error('storage access denied'); },
  }, () => {
    assert.equal(Save.reset(), false);
    assert.equal(Save.data, previous);
    assert.equal(Save.readOnly, true);
    assert.equal(Save.loadFailed, true);
    assert.equal(writes, 1);
  });
});
