import test from 'node:test';
import assert from 'node:assert/strict';
import { purchaseCar, equipCar, purchasePart, equipPart } from '../js/garage.js';

const save = cash => ({ cash, ownedCars: ['starter'], equippedCar: 'starter', ownedParts: {}, equippedParts: {} });

test('car purchase is atomic, affordable, and cannot charge twice', () => {
  const state = save(1200);
  assert.deepEqual(purchaseCar(state, 'nimble'), { ok: true, balance: 0 });
  assert.equal(equipCar(state, 'nimble').ok, true);
  assert.equal(purchaseCar(state, 'nimble').reason, 'already-owned');
  assert.equal(state.cash, 0);
});

test('garage rejects insufficient, negative, and invalid balances without mutation', () => {
  for (const balance of [1199, -1, NaN]) {
    const state = save(balance);
    const before = structuredClone(state);
    assert.equal(purchaseCar(state, 'nimble').ok, false);
    assert.deepEqual(state, before);
  }
});

test('cars and upgrades cannot be equipped before ownership', () => {
  const state = save(1000);
  assert.equal(equipCar(state, 'interceptor').reason, 'not-owned');
  assert.equal(equipPart(state, 'handling', 'grip').reason, 'not-owned');
  assert.deepEqual(state.equippedParts, {});
});

test('upgrade purchases preserve unrelated ownership and prevent duplicate charges', () => {
  const state = save(1000);
  assert.deepEqual(purchasePart(state, 'handling', 'grip'), { ok: true, balance: 500 });
  assert.equal(equipPart(state, 'handling', 'grip').ok, true);
  assert.equal(purchasePart(state, 'handling', 'grip').reason, 'already-owned');
  assert.equal(state.cash, 500);
  assert.equal(state.equippedParts.handling, 'grip');
});

test('unknown garage identifiers never mutate player saves', () => {
  const state = save(1000);
  const before = structuredClone(state);
  assert.equal(purchasePart(state, 'nitro', 'warp').reason, 'unknown-part');
  assert.equal(purchaseCar(state, 'licensed-car').reason, 'unknown-car');
  assert.deepEqual(state, before);
});
