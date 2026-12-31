import test from 'node:test';
import assert from 'node:assert/strict';
import { Save } from '../js/save.js';

test('legacy save migration drops corrupt equipped-parts arrays without losing progress', () => {
  const originalStorage = globalThis.localStorage;
  const legacy = {
    cash: 1450,
    ownedCars: ['starter', 'nimble'],
    equippedCar: 'nimble',
    ownedParts: { handling: ['grip'], acceleration: [], nitro: [] },
    equippedParts: ['legacy-handling', 'legacy-nitro'],
    trialRecords: { 'neon-loop': 28.4 },
    raceRecords: { 'neon-loop-rookie': { position: 2, elapsed: 34.2 } },
    settings: { ctrlMode: 'touch', audioVolume: 0.4, audioMuted: true },
  };
  const stored = new Map([['glitch_runner_save_v1', JSON.stringify(legacy)]]);
  globalThis.localStorage = {
    getItem: key => stored.get(key) ?? null,
    setItem: (key, value) => stored.set(key, value),
  };

  try {
    const loaded = Save.load();

    assert.equal(Save.loadFailed, false);
    assert.equal(loaded.cash, 1450);
    assert.deepEqual(loaded.ownedCars, ['starter', 'nimble']);
    assert.equal(loaded.equippedCar, 'nimble');
    assert.deepEqual(loaded.ownedParts, {
      handling: ['grip'], acceleration: [], nitro: [],
    });
    assert.deepEqual(loaded.equippedParts, {});
    assert.deepEqual(loaded.trialRecords, legacy.trialRecords);
    assert.deepEqual(loaded.raceRecords, legacy.raceRecords);
    assert.deepEqual(loaded.settings, legacy.settings);

    assert.equal(Save.save(), true);
    const persisted = JSON.parse(stored.get('glitch_runner_save_v1'));
    assert.deepEqual(persisted.equippedParts, {});
    assert.equal(persisted.cash, legacy.cash);
    assert.deepEqual(persisted.trialRecords, legacy.trialRecords);
    assert.deepEqual(persisted.raceRecords, legacy.raceRecords);
  } finally {
    if (originalStorage === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = originalStorage;
    Save.data = null;
    Save.readOnly = false;
    Save.loadFailed = false;
  }
});
