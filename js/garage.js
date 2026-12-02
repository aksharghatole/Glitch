export const CARS = Object.freeze({
  starter: Object.freeze({ name: 'Starter', price: 0, stats: Object.freeze({ accel: 900, maxSpeed: 420, momentum: 1.6, nitroRegenRate: 4 }) }),
  nimble: Object.freeze({ name: 'Nimble', price: 1200, stats: Object.freeze({ accel: 1040, maxSpeed: 390, momentum: 1.2, nitroRegenRate: 4.2 }) }),
  interceptor: Object.freeze({ name: 'Interceptor', price: 1800, stats: Object.freeze({ accel: 820, maxSpeed: 450, momentum: 2, nitroRegenRate: 3.5 }) }),
});
export const PARTS = Object.freeze({
  handling: Object.freeze({ grip: Object.freeze({ name: 'Street tires', price: 500, modifier: 0.08 }) }),
  acceleration: Object.freeze({ launch: Object.freeze({ name: 'Short gearing', price: 700, modifier: 0.08 }) }),
  nitro: Object.freeze({ refill: Object.freeze({ name: 'Nitro bottle', price: 600, modifier: 0.1 }) }),
});
const cars = s => Array.isArray(s?.ownedCars) ? s.ownedCars : [];
const parts = s => s?.ownedParts && typeof s.ownedParts === 'object' ? s.ownedParts : {};
const balance = s => Number.isFinite(s?.cash) && s.cash >= 0 ? s.cash : 0;
export function purchaseCar(s,id) {
  const car=CARS[id]; if(!s||!car)return {ok:false,reason:'unknown-car'};
  if(cars(s).includes(id))return {ok:false,reason:'already-owned'};
  if(balance(s)<car.price)return {ok:false,reason:'insufficient-cash'};
  s.cash=balance(s)-car.price; s.ownedCars=[...cars(s),id]; return {ok:true,balance:s.cash};
}
export function equipCar(s,id) {
  if(!s||!CARS[id])return {ok:false,reason:'unknown-car'};
  if(!cars(s).includes(id))return {ok:false,reason:'not-owned'};
  s.equippedCar=id; return {ok:true};
}
export function purchasePart(s,category,id) {
  const part=PARTS[category]?.[id]; if(!s||!part)return {ok:false,reason:'unknown-part'};
  const current=parts(s), owned=Array.isArray(current[category])?current[category]:[];
  if(owned.includes(id))return {ok:false,reason:'already-owned'};
  if(balance(s)<part.price)return {ok:false,reason:'insufficient-cash'};
  s.cash=balance(s)-part.price; s.ownedParts={...current,[category]:[...owned,id]}; return {ok:true,balance:s.cash};
}
export function equipPart(s,category,id) {
  if(!s||!PARTS[category]?.[id])return {ok:false,reason:'unknown-part'};
  if(!Array.isArray(parts(s)[category])||!parts(s)[category].includes(id))return {ok:false,reason:'not-owned'};
  s.equippedParts={...(s.equippedParts??{}),[category]:id}; return {ok:true};
}
