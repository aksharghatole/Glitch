import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeGarageSave } from '../js/garage.js';

test('saved race and trial builds retain only cars and parts the player owns', () => {
  const state = {
    cash: 640,
    ownedCars: ['starter', 'nimble'],
    equippedCar: 'nimble',
    ownedParts: { handling: ['grip'], acceleration: [], nitro: ['refill'] },
    equippedParts: { handling: 'grip', nitro: 'refill' },
    raceBuilds: {
      'neon-rookie': {
        car: 'nimble',
        parts: { handling: 'grip', acceleration: 'launch', nitro: 'refill' },
      },
      'locked-interceptor': { car: 'interceptor', parts: {} },
      'unknown-car': { car: 'hovercraft', parts: {} },
      'broken-entry': null,
      'array-entry': ['starter'],
    },
    trialBuilds: {
      'neon-loop': { car: 'starter', parts: { handling: 'grip', nitro: 'refill' } },
    },
  };

  const normalized = normalizeGarageSave(state);

  assert.deepEqual(normalized.raceBuilds, {
    'neon-rookie': { car: 'nimble', parts: { handling: 'grip', nitro: 'refill' } },
  });
  assert.deepEqual(normalized.trialBuilds, {
    'neon-loop': { car: 'starter', parts: { handling: 'grip', nitro: 'refill' } },
  });
  assert.equal(normalized.cash, 640);
  assert.equal(normalized.equippedCar, 'nimble');
});

test('legacy or malformed saved build collections normalize to empty maps', () => {
  const legacy = normalizeGarageSave({
    cash: 125,
    ownedCars: ['starter'],
    equippedCar: 'starter',
    ownedParts: {},
    equippedParts: {},
  });
  assert.deepEqual(legacy.raceBuilds, {});
  assert.deepEqual(legacy.trialBuilds, {});

  const malformed = normalizeGarageSave({
    cash: 125,
    ownedCars: ['starter'],
    equippedCar: 'starter',
    ownedParts: {},
    equippedParts: {},
    raceBuilds: ['not-a-map'],
    trialBuilds: 'not-a-map',
  });
  assert.deepEqual(malformed.raceBuilds, {});
  assert.deepEqual(malformed.trialBuilds, {});
});
