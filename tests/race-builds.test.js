import test from 'node:test';
import assert from 'node:assert/strict';
import { recordRace } from '../js/races.js';
import { Save } from '../js/save.js';

function makeSave() {
  return {
    cash: 0,
    raceRecords: {},
    raceBuilds: {},
    ownedCars: ['starter', 'nimble'],
    equippedCar: 'nimble',
    ownedParts: { handling: ['grip'], acceleration: [], nitro: [] },
    equippedParts: { handling: 'grip' },
  };
}

function withLocalStorage(storage, callback) {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: storage });
  try { callback(); }
  finally {
    if (descriptor) Object.defineProperty(globalThis, 'localStorage', descriptor);
    else delete globalThis.localStorage;
  }
}

test('race personal best stores the exact owned vehicle build that earned it', () => {
  const save = makeSave();
  const route = { id: 'neon-loop-rookie', reward: 400 };
  const result = { success: true, elapsed: 40, position: 2 };

  const earned = recordRace(save, route, result);

  assert.equal(earned.personalBest, true);
  assert.deepEqual(save.raceRecords[route.id], { position: 2, elapsed: 40 });
  assert.deepEqual(save.raceBuilds[route.id], { car: 'nimble', parts: { handling: 'grip' } });
});

test('slower finishes cannot replace the build attached to the existing personal best', () => {
  const save = makeSave();
  const route = { id: 'neon-loop-rookie', reward: 400 };
  recordRace(save, route, { success: true, elapsed: 40, position: 2 });

  save.equippedCar = 'starter';
  save.equippedParts = {};
  const earned = recordRace(save, route, { success: true, elapsed: 42, position: 2 });

  assert.equal(earned.personalBest, false);
  assert.deepEqual(save.raceBuilds[route.id], { car: 'nimble', parts: { handling: 'grip' } });
});

test('a new better placing replaces both the race record and its associated build', () => {
  const save = makeSave();
  const route = { id: 'neon-loop-rookie', reward: 400 };
  recordRace(save, route, { success: true, elapsed: 40, position: 2 });

  save.equippedCar = 'starter';
  save.equippedParts = {};
  const earned = recordRace(save, route, { success: true, elapsed: 45, position: 1 });

  assert.equal(earned.personalBest, true);
  assert.deepEqual(save.raceRecords[route.id], { position: 1, elapsed: 45 });
  assert.deepEqual(save.raceBuilds[route.id], { car: 'starter', parts: {} });
});

test('race build metadata survives save reload and legacy saves migrate to empty build maps', () => {
  let stored = null;
  const storage = {
    getItem: () => stored,
    setItem: (_key, value) => { stored = value; },
  };
  withLocalStorage(storage, () => {
    Save.readOnly = false;
    Save.data = makeSave();
    recordRace(Save.data, { id: 'neon-loop-rookie', reward: 400 },
      { success: true, elapsed: 40, position: 2 });
    assert.equal(Save.save(), true);

    const loaded = Save.load();
    assert.deepEqual(loaded.raceBuilds['neon-loop-rookie'],
      { car: 'nimble', parts: { handling: 'grip' } });

    stored = JSON.stringify({ cash: 75, raceRecords: { legacy: { position: 3, elapsed: 50 } } });
    const legacy = Save.load();
    assert.equal(legacy.cash, 75);
    assert.deepEqual(legacy.raceRecords.legacy, { position: 3, elapsed: 50 });
    assert.deepEqual(legacy.raceBuilds, {});
  });
});

test('race records never attribute unowned or unknown saved equipment', () => {
  const save = makeSave();
  save.equippedCar = 'interceptor';
  save.equippedParts = { handling: 'constructor', nitro: 'refill' };

  recordRace(save, { id: 'neon-loop-rookie', reward: 400 },
    { success: true, elapsed: 40, position: 2 });

  assert.deepEqual(save.raceBuilds['neon-loop-rookie'], { car: 'starter', parts: {} });
});
