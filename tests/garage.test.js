import test from 'node:test';
import assert from 'node:assert/strict';
import { purchaseCar, equipCar, purchasePart, equipPart, normalizeGarageSave, applyVehicleConfiguration, captureVehicleBuild } from '../js/garage.js';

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


test('equipped vehicle and all owned upgrades produce the configured driving stats', () => {
  const state = save(5000);
  state.ownedCars.push('nimble');
  state.equippedCar = 'nimble';
  state.ownedParts = { handling: ['grip'], acceleration: ['launch'], nitro: ['refill'] };
  state.equippedParts = { handling: 'grip', acceleration: 'launch', nitro: 'refill' };

  const car = applyVehicleConfiguration({}, state);
  assert.equal(car.visual.kind, 'interceptor');
  assert.equal(car.accel, 1123);
  assert.equal(car.maxSpeed, 390);
  assert.equal(car.momentum, 1.2);
  assert.equal(car.driftGrip, 0.56);
  assert.equal(car.nitroRegenRate, 4.62);
});

test('vehicle profiles preserve distinct handling tradeoffs and starter remains viable', () => {
  const starter = applyVehicleConfiguration({}, save(0));
  const nimbleState = save(5000);
  nimbleState.ownedCars.push('nimble');
  nimbleState.equippedCar = 'nimble';
  const nimble = applyVehicleConfiguration({}, nimbleState);
  const interceptorState = save(5000);
  interceptorState.ownedCars.push('interceptor');
  interceptorState.equippedCar = 'interceptor';
  const interceptor = applyVehicleConfiguration({}, interceptorState);

  assert.equal(starter.accel, 900);
  assert.equal(starter.maxSpeed, 420);
  assert.ok(nimble.accel > starter.accel);
  assert.ok(nimble.maxSpeed < starter.maxSpeed);
  assert.ok(interceptor.maxSpeed > starter.maxSpeed);
  assert.ok(interceptor.accel < starter.accel);
  assert.ok(interceptor.momentum > starter.momentum);
});

test('valid but unowned saved equipment is ignored when configuring a run', () => {
  const state = save(5000);
  state.equippedCar = 'nimble';
  state.equippedParts = { handling: 'grip', acceleration: 'launch', nitro: 'refill' };
  const car = applyVehicleConfiguration({}, state);

  assert.equal(car.visual.kind, 'sport');
  assert.equal(car.accel, 900);
  assert.equal(car.maxSpeed, 420);
  assert.equal(car.driftGrip, 0.48);
  assert.equal(car.nitroRegenRate, 4);
});
