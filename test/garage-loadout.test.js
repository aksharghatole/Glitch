import test from 'node:test';
import assert from 'node:assert/strict';
import { CARS, applyVehicleConfiguration, unequipPart, equipPart } from '../js/garage.js';

function car() {
  return { accel: 900, maxSpeed: 420, momentum: 1.6, nitroRegenRate: 4, driftGrip: 0.48 };
}

test('equipped owned vehicle and parts configure the next run', () => {
  const state = {
    ownedCars: ['starter', 'nimble'], equippedCar: 'nimble',
    ownedParts: { handling: ['grip'], acceleration: ['launch'], nitro: ['refill'] },
    equippedParts: { handling: 'grip', acceleration: 'launch', nitro: 'refill' },
  };
  const configured = applyVehicleConfiguration(car(), state);
  assert.equal(configured.accel, Math.round(CARS.nimble.stats.accel * 1.08));
  assert.equal(configured.maxSpeed, CARS.nimble.stats.maxSpeed);
  assert.equal(configured.momentum, CARS.nimble.stats.momentum);
  assert.equal(configured.driftGrip, 0.56);
  assert.equal(configured.nitroRegenRate, 4.62);
  assert.deepEqual(configured.visual, CARS.nimble.visual);
});

test('unowned cars and parts cannot change a run configuration', () => {
  const configured = applyVehicleConfiguration(car(), {
    ownedCars: ['starter'], equippedCar: 'interceptor',
    ownedParts: {}, equippedParts: { handling: 'grip', acceleration: 'launch', nitro: 'refill' },
  });
  assert.deepEqual(
    [configured.accel, configured.maxSpeed, configured.momentum, configured.nitroRegenRate, configured.driftGrip],
    [CARS.starter.stats.accel, CARS.starter.stats.maxSpeed, CARS.starter.stats.momentum, CARS.starter.stats.nitroRegenRate, 0.48]
  );
  assert.deepEqual(configured.visual, CARS.starter.visual);
});


test('garage profiles use distinct procedural silhouettes and colors', () => {
  const starter = applyVehicleConfiguration(car(), { ownedCars: ['starter'], equippedCar: 'starter' });
  const nimble = applyVehicleConfiguration(car(), { ownedCars: ['starter', 'nimble'], equippedCar: 'nimble' });
  const interceptor = applyVehicleConfiguration(car(), { ownedCars: ['starter', 'interceptor'], equippedCar: 'interceptor' });
  assert.equal(new Set([starter.visual.kind, nimble.visual.kind, interceptor.visual.kind]).size, 3);
  assert.equal(new Set([starter.visual.color, nimble.visual.color, interceptor.visual.color]).size, 3);
});

test('removing upgrades restores base stats on a reused vehicle without losing ownership', () => {
  const state = {cash: 0, ownedCars: ['starter','nimble'], equippedCar: 'nimble', ownedParts: {handling:['grip'], acceleration:['launch'], nitro:['refill']}, equippedParts: {handling:'grip', acceleration:'launch', nitro:'refill'}};
  const vehicle = applyVehicleConfiguration(car(), state);
  for (const category of Object.keys(state.equippedParts)) assert.equal(unequipPart(state, category).ok, true);
  applyVehicleConfiguration(vehicle, state);
  assert.equal(vehicle.accel, CARS.nimble.stats.accel);
  assert.equal(vehicle.nitroRegenRate, CARS.nimble.stats.nitroRegenRate);
  assert.equal(vehicle.driftGrip, 0.48);
  assert.equal(equipPart(state, 'handling', 'grip').ok, true);
  applyVehicleConfiguration(vehicle, state);
  assert.equal(vehicle.driftGrip, 0.56);
  assert.equal(state.cash, 0);
});
