import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeGarageSave, purchaseCar, equipCar, purchasePart, equipPart, unequipPart, applyVehicleConfiguration } from '../js/garage.js';

test('malformed catalog identifiers cannot charge cash or change equipment', () => {
  const state = normalizeGarageSave({cash: 5000});
  const before = structuredClone(state);
  for (const id of [['nimble'], {toString: null}, null, 1]) {
    assert.equal(purchaseCar(state, id).ok, false);
    assert.equal(equipCar(state, id).ok, false);
  }
  for (const id of [['grip'], {toString: null}, null]) {
    assert.equal(purchasePart(state, 'handling', id).ok, false);
    assert.equal(equipPart(state, 'handling', id).ok, false);
  }
  assert.equal(purchasePart(state, ['handling'], 'grip').ok, false);
  assert.equal(unequipPart(state, ['handling']).ok, false);
  assert.deepEqual(state, before);
});

test('normalization discards coercible and non-coercible malformed IDs', () => {
  const state = normalizeGarageSave({
    cash: 100, ownedCars: [['nimble'], {toString: null}, 'starter'],
    equippedCar: ['nimble'], ownedParts: {handling: [['grip'], {toString: null}]},
    equippedParts: {handling: ['grip']}
  });
  assert.deepEqual(state.ownedCars, ['starter']);
  assert.equal(state.equippedCar, 'starter');
  assert.deepEqual(state.ownedParts.handling, []);
  assert.deepEqual(state.equippedParts, {});
  assert.equal(state.cash, 100);
});

test('vehicle configuration ignores malformed equipped identifiers', () => {
  const id = ['nimble'];
  const part = ['grip'];
  const car = applyVehicleConfiguration({}, {
    ownedCars: [id], equippedCar: id,
    ownedParts: {handling: [part]}, equippedParts: {handling: part}
  });
  assert.equal(car.maxSpeed, 420);
  assert.equal(car.driftGrip, 0.48);
});
