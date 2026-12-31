import test from 'node:test';
import assert from 'node:assert/strict';
import { equipPart, unequipPart } from '../js/garage.js';

test('equipping an owned upgrade replaces a corrupt array-shaped equipped-parts map', () => {
  const state = {
    cash: 0,
    ownedCars: ['starter'],
    equippedCar: 'starter',
    ownedParts: { handling: ['grip'], acceleration: [], nitro: [] },
    equippedParts: ['legacy-handling', 'legacy-nitro'],
  };

  assert.deepEqual(equipPart(state, 'handling', 'grip'), { ok: true });
  assert.deepEqual(state.equippedParts, { handling: 'grip' });
});

test('unequipping from a corrupt equipped-parts map does not preserve numeric keys', () => {
  const state = {
    cash: 0,
    ownedCars: ['starter'],
    equippedCar: 'starter',
    ownedParts: { handling: [], acceleration: [], nitro: [] },
    equippedParts: ['legacy-handling', 'legacy-nitro'],
  };

  assert.deepEqual(unequipPart(state, 'handling'), { ok: true });
  assert.deepEqual(state.equippedParts, {});
});

test('equipment actions discard primitive corrupt maps while preserving valid ownership', () => {
  const state = {
    cash: 0,
    ownedCars: ['starter'],
    equippedCar: 'starter',
    ownedParts: { nitro: ['refill'] },
    equippedParts: 'corrupt',
  };

  assert.deepEqual(equipPart(state, 'nitro', 'refill'), { ok: true });
  assert.deepEqual(state.equippedParts, { nitro: 'refill' });
});
