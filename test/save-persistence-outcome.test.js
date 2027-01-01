import test from 'node:test';
import assert from 'node:assert/strict';
import { Save } from '../js/save.js';
import { purchaseCar, equipCar } from '../js/garage.js';

test('garage purchases survive reload without losing records or settings', () => {
  const previous = globalThis.localStorage;
  let stored = null;
  globalThis.localStorage = { getItem: () => stored, setItem: (_, value) => { stored = value; } };
  try {
    Save.load();
    Save.data.cash = 2000;
    Save.data.raceRecords = { downtown: 42 };
    Save.data.settings.audioMuted = true;
    assert.equal(purchaseCar(Save.data, 'nimble').ok, true);
    assert.equal(equipCar(Save.data, 'nimble').ok, true);
    assert.equal(Save.save(), true);
    const loaded = Save.load();
    assert.equal(loaded.cash, 800);
    assert.equal(loaded.equippedCar, 'nimble');
    assert.deepEqual(loaded.raceRecords, { downtown: 42 });
    assert.equal(loaded.settings.audioMuted, true);
    assert.equal(purchaseCar(loaded, 'nimble').ok, false);
    assert.equal(loaded.cash, 800);
  } finally { globalThis.localStorage = previous; }
});

test('failed reset preserves active progress and reports storage failure', () => {
  const previous = globalThis.localStorage;
  Save.data = {
    schemaVersion: 2,
    cash: 800,
    ownedCars: ['starter', 'nimble'],
    equippedCar: 'nimble',
    ownedParts: {},
    equippedParts: {},
  };
  Save.readOnly = false;
  Save.loadFailed = false;
  globalThis.localStorage = { setItem() { throw new Error('storage unavailable'); } };
  try {
    assert.equal(Save.reset(), false);
    assert.equal(Save.data.cash, 800);
    assert.deepEqual(Save.data.ownedCars, ['starter', 'nimble']);
    assert.equal(Save.data.equippedCar, 'nimble');
    assert.equal(Save.loadFailed, true);

    globalThis.localStorage = { setItem() {} };
    assert.equal(Save.reset(), true);
    assert.equal(Save.data.cash, 0);
    assert.deepEqual(Save.data.ownedCars, ['starter']);
    assert.equal(Save.loadFailed, false);
  } finally { globalThis.localStorage = previous; }
});
