import test from 'node:test';
import assert from 'node:assert/strict';
import { handleGarageKeydown, restoreGarageFocus } from '../js/garage-ui.js';
import { purchaseCar, equipCar, purchasePart, equipPart, unequipPart, normalizeGarageSave, applyVehicleConfiguration, captureVehicleBuild } from '../js/garage.js';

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

test('loading garage data removes invalid IDs and equips only owned items', () => {
  const state = {
    cash: 2400,
    ownedCars: ['starter', 'nimble', 'licensed-car', 'nimble'],
    equippedCar: 'licensed-car',
    ownedParts: { handling: ['grip', 'magic'], nitro: ['refill'] },
    equippedParts: { handling: 'magic', nitro: 'refill', acceleration: 'warp' },
    raceRecords: { city: 1 },
  };
  const normalized = normalizeGarageSave(state);
  assert.deepEqual(normalized.ownedCars, ['starter', 'nimble']);
  assert.equal(normalized.equippedCar, 'starter');
  assert.deepEqual(normalized.ownedParts, { handling: ['grip'], acceleration: [], nitro: ['refill'] });
  assert.deepEqual(normalized.equippedParts, { nitro: 'refill' });
  assert.equal(normalized.cash, 2400);
  assert.deepEqual(normalized.raceRecords, { city: 1 });
});

test('inherited catalog keys cannot be purchased or equipped', () => {
  const state = save(5000);
  const before = structuredClone(state);
  for (const id of ['constructor', 'toString', '__proto__']) {
    assert.equal(purchaseCar(state, id).reason, 'unknown-car');
    assert.equal(equipCar(state, id).reason, 'unknown-car');
    assert.equal(purchasePart(state, id, 'grip').reason, 'unknown-part');
    assert.equal(purchasePart(state, 'handling', id).reason, 'unknown-part');
    assert.equal(equipPart(state, 'handling', id).reason, 'unknown-part');
  }
  assert.deepEqual(state, before);
});

test('invalid equipped parts cannot corrupt driving stats', () => {
  const state = save(5000);
  state.ownedParts = { handling: ['constructor'], acceleration: 'launch' };
  state.equippedParts = { handling: 'constructor', acceleration: 'launch' };
  const car = applyVehicleConfiguration({}, state);
  assert.equal(car.driftGrip, 0.48);
  assert.equal(car.accel, 900);
});

test('vehicle build snapshots include only owned, known equipment', () => {
  const state = save(5000);
  state.ownedCars.push('nimble');
  state.equippedCar = 'nimble';
  state.ownedParts = { handling: ['grip'], acceleration: ['launch'] };
  state.equippedParts = { handling: 'grip', acceleration: 'constructor', nitro: 'refill' };
  assert.deepEqual(captureVehicleBuild(state), { car: 'nimble', parts: { handling: 'grip' } });
  state.equippedCar = 'unknown';
  assert.deepEqual(captureVehicleBuild(state), { car: 'starter', parts: { handling: 'grip' } });
});

test('purchased and equipped garage loadout changes the next driving configuration', () => {
  const state = save(3000);
  assert.deepEqual(purchaseCar(state, 'nimble'), { ok: true, balance: 1800 });
  assert.equal(equipCar(state, 'nimble').ok, true);
  assert.deepEqual(purchasePart(state, 'handling', 'grip'), { ok: true, balance: 1300 });
  assert.deepEqual(purchasePart(state, 'acceleration', 'launch'), { ok: true, balance: 600 });
  assert.deepEqual(purchasePart(state, 'nitro', 'refill'), { ok: true, balance: 0 });
  assert.equal(equipPart(state, 'handling', 'grip').ok, true);
  assert.equal(equipPart(state, 'acceleration', 'launch').ok, true);
  assert.equal(equipPart(state, 'nitro', 'refill').ok, true);
  const car = applyVehicleConfiguration({}, state);
  assert.equal(car.visual.kind, 'interceptor');
  assert.equal(car.accel, 1123);
  assert.equal(car.maxSpeed, 390);
  assert.equal(car.driftGrip, 0.56);
  assert.equal(car.nitroRegenRate, 4.62);
  assert.equal(state.cash, 0);
});

test('array-shaped legacy part ownership is discarded without leaking numeric keys', () => {
  const state = save(1000);
  state.ownedParts = [['grip']];
  const normalized = normalizeGarageSave(state);
  assert.deepEqual(normalized.ownedParts, { handling: [], acceleration: [], nitro: [] });
  assert.deepEqual(normalized.equippedParts, {});
});

test('purchasing an upgrade from a corrupt array-shaped ownership map starts cleanly', () => {
  const state = save(1000);
  state.ownedParts = [['legacy-part']];
  assert.deepEqual(purchasePart(state, 'handling', 'grip'), { ok: true, balance: 500 });
  assert.deepEqual(state.ownedParts, { handling: ['grip'] });
  assert.equal(equipPart(state, 'handling', 'grip').ok, true);
});



function keyEvent(key, options = {}) {
  return { key, shiftKey: Boolean(options.shiftKey), target: options.target ?? null,
    prevented: false, preventDefault() { this.prevented = true; } };
}
function focusable(name, overrides = {}) {
  return { name, disabled: false, tabIndex: 0, focused: false,
    focus() { this.focused = true; }, ...overrides };
}

test('garage wraps forward Tab from the last enabled control', () => {
  const first = focusable('first'), disabled = focusable('disabled', { disabled: true }), last = focusable('last');
  const event = keyEvent('Tab', { target: last });
  assert.equal(handleGarageKeydown(event, [first, disabled, last], () => {}), true);
  assert.equal(event.prevented, true);
  assert.equal(first.focused, true);
});

test('garage wraps reverse Tab from the first enabled control', () => {
  const first = focusable('first'), excluded = focusable('title', { tabIndex: -1 }), last = focusable('last');
  const event = keyEvent('Tab', { target: first, shiftKey: true });
  assert.equal(handleGarageKeydown(event, [first, excluded, last], () => {}), true);
  assert.equal(event.prevented, true);
  assert.equal(last.focused, true);
});

test('garage preserves normal Tab navigation between boundary controls', () => {
  const first = focusable('first'), middle = focusable('middle'), last = focusable('last');
  const event = keyEvent('Tab', { target: middle });
  assert.equal(handleGarageKeydown(event, [first, middle, last], () => {}), true);
  assert.equal(event.prevented, false);
});

test('garage prevents Tab escaping when no enabled controls remain', () => {
  const event = keyEvent('Tab');
  assert.equal(handleGarageKeydown(event, [focusable('disabled', { disabled: true })], () => {}), true);
  assert.equal(event.prevented, true);
});

test('Escape closes the garage and prevents the browser default', () => {
  const event = keyEvent('Escape'); let closed = 0;
  assert.equal(handleGarageKeydown(event, [], () => { closed += 1; }), true);
  assert.equal(event.prevented, true);
  assert.equal(closed, 1);
});

test('non-navigation keys are not intercepted', () => {
  const event = keyEvent('Enter');
  assert.equal(handleGarageKeydown(event, [], () => {}), false);
  assert.equal(event.prevented, false);
});

test('garage restores focus to the matching car or upgrade after rerender', () => {
  const unrelated = focusable('unrelated', { dataset: { garageFocus: 'car:starter' } });
  const selected = focusable('selected', { dataset: { garageFocus: 'part:handling:grip' } });
  assert.equal(restoreGarageFocus([unrelated, selected], 'part:handling:grip'), true);
  assert.equal(selected.focused, true);
  assert.equal(unrelated.focused, false);
});

test('garage reports when a requested focus target no longer exists', () => {
  const item = focusable('item', { dataset: { garageFocus: 'car:starter' } });
  assert.equal(restoreGarageFocus([item], 'car:removed'), false);
  assert.equal(item.focused, false);
});


test('unequipping one garage upgrade preserves ownership and other equipped categories', () => {
  const state = save(250);
  state.ownedParts = {
    handling: ['grip'],
    acceleration: ['launch'],
    nitro: ['refill'],
  };
  state.equippedParts = {
    handling: 'grip',
    acceleration: 'launch',
    nitro: 'refill',
  };

  const result = unequipPart(state, 'handling');

  assert.deepEqual(result, { ok: true });
  assert.deepEqual(state.equippedParts, {
    acceleration: 'launch',
    nitro: 'refill',
  });
  assert.deepEqual(state.ownedParts, {
    handling: ['grip'],
    acceleration: ['launch'],
    nitro: ['refill'],
  });
  assert.equal(state.cash, 250);
});

test('unequipping an unknown garage category leaves the loadout untouched', () => {
  const state = save(250);
  state.equippedParts = { handling: 'grip', nitro: 'refill' };
  const before = structuredClone(state);

  assert.deepEqual(unequipPart(state, 'turbo'), { ok: false, reason: 'unknown-part' });
  assert.deepEqual(state, before);
});


test('garage detects newer-version saves as read-only', async () => {
  const { garageIsReadOnly } = await import('../js/garage-ui.js');
  assert.equal(garageIsReadOnly({ readOnly: true }), true);
  assert.equal(garageIsReadOnly({ readOnly: false }), false);
  assert.equal(garageIsReadOnly(null), false);
});
