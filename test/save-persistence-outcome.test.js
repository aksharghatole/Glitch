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

test('reset reports storage failure instead of implying persistence', () => {
  const previous = globalThis.localStorage;
  globalThis.localStorage = { setItem() { throw new Error('storage unavailable'); } };
  try {
    assert.equal(Save.reset(), false);
    assert.equal(Save.data.cash, 0);
    globalThis.localStorage = { setItem() {} };
    assert.equal(Save.reset(), true);
  } finally { globalThis.localStorage = previous; }
});
