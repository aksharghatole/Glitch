export const CARS = Object.freeze({
  starter: Object.freeze({ name: 'Starter', price: 0, visual: Object.freeze({ kind: 'sport', color: '#1089a3', accent: '#65faff' }), stats: Object.freeze({ accel: 900, maxSpeed: 420, momentum: 1.6, nitroRegenRate: 4 }) }),
  nimble: Object.freeze({ name: 'Nimble', price: 1200, visual: Object.freeze({ kind: 'interceptor', color: '#a94fe7', accent: '#ffcf70' }), stats: Object.freeze({ accel: 1040, maxSpeed: 390, momentum: 1.2, nitroRegenRate: 4.2 }) }),
  interceptor: Object.freeze({ name: 'Interceptor', price: 1800, visual: Object.freeze({ kind: 'suv', color: '#b9435f', accent: '#f8ad68' }), stats: Object.freeze({ accel: 820, maxSpeed: 450, momentum: 2, nitroRegenRate: 3.5 }) }),
});
export const PARTS = Object.freeze({
  handling: Object.freeze({ grip: Object.freeze({ name: 'Street tires', price: 500, modifier: 0.08 }) }),
  acceleration: Object.freeze({ launch: Object.freeze({ name: 'Short gearing', price: 700, modifier: 0.08 }) }),
  nitro: Object.freeze({ refill: Object.freeze({ name: 'Nitro bottle', price: 600, modifier: 0.1 }) }),
});
const validId = id => typeof id === 'string';
const cars = s => Array.isArray(s?.ownedCars) ? s.ownedCars : [];
// Legacy saves can contain arrays where the keyed ownership map is expected.
// Treat those as corrupt rather than copying numeric array indices into the map.
const parts = s => s?.ownedParts && typeof s.ownedParts === 'object' && !Array.isArray(s.ownedParts) ? s.ownedParts : {};
const equippedParts = s => s?.equippedParts && typeof s.equippedParts === 'object' && !Array.isArray(s.equippedParts) ? s.equippedParts : {};
const balance = s => Number.isFinite(s?.cash) && s.cash >= 0 ? s.cash : 0;

function normalizeBuildMap(value, ownedCars, ownedParts) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  return Object.fromEntries(Object.entries(value).flatMap(([activityId, build]) => {
    if (!activityId || !build || typeof build !== 'object' || Array.isArray(build) ||
        !validId(build.car) || !Object.hasOwn(CARS, build.car) || !ownedCars.includes(build.car)) return [];
    const installed = {};
    if (build.parts && typeof build.parts === 'object' && !Array.isArray(build.parts)) {
      for (const category of Object.keys(PARTS)) {
        const id = build.parts[category];
        if (validId(id) && Object.hasOwn(PARTS[category], id) &&
            Array.isArray(ownedParts[category]) && ownedParts[category].includes(id)) {
          installed[category] = id;
        }
      }
    }
    return [[activityId, { car: build.car, parts: installed }]];
  }));
}

export function normalizeGarageSave(state) {
  if (!state || typeof state !== 'object' || Array.isArray(state)) return state;
  const ownedCars = [...new Set(cars(state).filter(id => validId(id) && Object.hasOwn(CARS, id)))];
  if (!ownedCars.includes('starter')) ownedCars.unshift('starter');
  state.ownedCars = ownedCars;
  state.equippedCar = ownedCars.includes(state.equippedCar) ? state.equippedCar : 'starter';

  const savedParts = parts(state);
  const ownedParts = {};
  const normalizedEquippedParts = {};
  for (const category of Object.keys(PARTS)) {
    const allowed = PARTS[category];
    const owned = Array.isArray(savedParts[category])
      ? [...new Set(savedParts[category].filter(id => validId(id) && Object.hasOwn(allowed, id)))]
      : [];
    ownedParts[category] = owned;
    const equipped = equippedParts(state)[category];
    if (owned.includes(equipped)) normalizedEquippedParts[category] = equipped;
  }
  state.ownedParts = ownedParts;
  state.equippedParts = normalizedEquippedParts;
  state.trialBuilds = normalizeBuildMap(state.trialBuilds, ownedCars, ownedParts);
  state.raceBuilds = normalizeBuildMap(state.raceBuilds, ownedCars, ownedParts);
  if (!Number.isFinite(state.cash) || state.cash < 0) state.cash = 0;
  return state;
}

export function purchaseCar(s,id) {
  const car=validId(id)&&Object.hasOwn(CARS,id)?CARS[id]:null; if(!s||!car)return {ok:false,reason:'unknown-car'};
  if(cars(s).includes(id))return {ok:false,reason:'already-owned'};
  if(balance(s)<car.price)return {ok:false,reason:'insufficient-cash'};
  s.cash=balance(s)-car.price; s.ownedCars=[...cars(s),id]; return {ok:true,balance:s.cash};
}
export function equipCar(s,id) {
  if(!s||!validId(id)||!Object.hasOwn(CARS,id))return {ok:false,reason:'unknown-car'};
  if(!cars(s).includes(id))return {ok:false,reason:'not-owned'};
  s.equippedCar=id; return {ok:true};
}
export function purchasePart(s,category,id) {
  const part=validId(category)&&validId(id)&&Object.hasOwn(PARTS,category)&&Object.hasOwn(PARTS[category],id)?PARTS[category][id]:null; if(!s||!part)return {ok:false,reason:'unknown-part'};
  const current=parts(s), owned=Array.isArray(current[category])?current[category]:[];
  if(owned.includes(id))return {ok:false,reason:'already-owned'};
  if(balance(s)<part.price)return {ok:false,reason:'insufficient-cash'};
  s.cash=balance(s)-part.price; s.ownedParts={...current,[category]:[...owned,id]}; return {ok:true,balance:s.cash};
}
export function equipPart(s,category,id) {
  if(!s||!validId(category)||!validId(id)||!Object.hasOwn(PARTS,category)||!Object.hasOwn(PARTS[category],id))return {ok:false,reason:'unknown-part'};
  if(!Array.isArray(parts(s)[category])||!parts(s)[category].includes(id))return {ok:false,reason:'not-owned'};
  s.equippedParts={...equippedParts(s),[category]:id}; return {ok:true};
}

export function unequipPart(s,category) {
  if(!s||!validId(category)||!Object.hasOwn(PARTS,category))return {ok:false,reason:'unknown-part'};
  const equipped={...equippedParts(s)};
  delete equipped[category];
  s.equippedParts=equipped;
  return {ok:true};
}

export function applyVehicleConfiguration(car, save) {
  const selected = save?.equippedCar;
  const carId = validId(selected) && Object.hasOwn(CARS,selected) && cars(save).includes(selected) ? selected : 'starter';
  const profile = CARS[carId];
  car.visual = { ...profile.visual };
  car.accel = profile.stats.accel;
  car.maxSpeed = profile.stats.maxSpeed;
  car.momentum = profile.stats.momentum;
  car.nitroRegenRate = profile.stats.nitroRegenRate;
  car.driftGrip = 0.48;

  const equipped = equippedParts(save);
  for (const category of Object.keys(PARTS)) {
    const id = equipped[category];
    if (!validId(id) || !Object.hasOwn(PARTS[category],id) || !Array.isArray(parts(save)[category]) || !parts(save)[category].includes(id)) continue;
    const modifier = PARTS[category][id].modifier;
    if (category === 'handling') car.driftGrip = Math.min(0.8, Number((car.driftGrip + modifier).toFixed(2)));
    if (category === 'acceleration') car.accel = Math.round(car.accel * (1 + modifier));
    if (category === 'nitro') car.nitroRegenRate = Number((car.nitroRegenRate * (1 + modifier)).toFixed(2));
  }
  return car;
}


// Stable, validated loadout metadata for personal-best records. Legacy saves remain valid.
export function captureVehicleBuild(save) {
  const ownedCars = cars(save);
  const selected = save?.equippedCar;
  const car = validId(selected) && Object.hasOwn(CARS, selected) && ownedCars.includes(selected)
    ? selected : 'starter';
  const equipped = equippedParts(save);
  const owned = parts(save);
  const installed = {};
  for (const category of Object.keys(PARTS)) {
    const id = equipped[category];
    if (validId(id) && Object.hasOwn(PARTS[category], id) &&
        Array.isArray(owned[category]) && owned[category].includes(id)) installed[category] = id;
  }
  return { car, parts: installed };
}
