import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeGarageSave } from '../js/garage.js';

test('garage migration preserves valid trial and race build snapshots', () => {
  const state = normalizeGarageSave({
    ownedCars: ['starter', 'nimble'],
    ownedParts: { handling: ['grip'], nitro: ['refill'] },
    trialBuilds: { 'neon-loop': { car: 'nimble', parts: { handling: 'grip' } } },
    raceBuilds: { 'neon-loop-rookie': { car: 'starter', parts: { nitro: 'refill' } } },
  });

  assert.deepEqual(state.trialBuilds, {
    'neon-loop': { car: 'nimble', parts: { handling: 'grip' } },
  });
  assert.deepEqual(state.raceBuilds, {
    'neon-loop-rookie': { car: 'starter', parts: { nitro: 'refill' } },
  });
});

test('garage migration drops unknown or unowned cars and filters invalid installed parts', () => {
  const state = normalizeGarageSave({
    ownedCars: ['starter', 'nimble'],
    ownedParts: { handling: ['grip'] },
    trialBuilds: {
      unknownCar: { car: 'constructor', parts: { handling: 'grip' } },
      unownedCar: { car: 'interceptor', parts: {} },
      partial: {
        car: 'nimble',
        parts: { handling: 'grip', acceleration: 'launch', nitro: '__proto__' },
      },
    },
    raceBuilds: {
      malformed: null,
      array: [{ car: 'starter' }],
    },
  });

  assert.deepEqual(state.trialBuilds, {
    partial: { car: 'nimble', parts: { handling: 'grip' } },
  });
  assert.deepEqual(state.raceBuilds, {});
});

test('legacy saves without build metadata migrate to empty build maps', () => {
  const state = normalizeGarageSave({ cash: 125, ownedCars: ['starter'] });
  assert.deepEqual(state.trialBuilds, {});
  assert.deepEqual(state.raceBuilds, {});
  assert.equal(state.cash, 125);
});
