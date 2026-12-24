import test from 'node:test';
import assert from 'node:assert/strict';
import { RACES, ACTIVITIES, Rival, StreetRace, playerProgress, racePayout, recordRace } from '../js/races.js';
import { World } from '../js/world.js';
const route=RACES[0];
test('six race options preserve two existing trials and unique ids',()=>{
  assert.equal(RACES.length,6);assert.equal(ACTIVITIES.length,8);
  assert.equal(new Set(ACTIVITIES.map(a=>a.id)).size,8);
});
test('rivals wait for countdown and follow the course without crossing buildings',()=>{
  const race=new StreetRace(route);const w=new World(route.city);
  race.update(2,route.points[0]);assert.equal(race.rivals[0].x,route.points[0].x);
  race.update(1,route.points[0]);
  for(let i=0;i<900;i++){
    race.update(1/30,route.points[0]);
    for(const r of race.rivals)assert.equal(w.collidesCircle(r.x,r.y,18),null);
  }
  assert.ok(race.rivals[0].index>1);assert.equal(race.position,4);
});
test('higher difficulty rivals finish sooner and retain finish time',()=>{
  const a=new Rival(route,170,0),b=new Rival(route,335,0);
  for(let i=1;i<=1500;i++){a.update(1/30,i/30);b.update(1/30,i/30);}
  assert.ok(a.finishTime>b.finishTime);assert.ok(b.finishTime>0);
  const time=b.finishTime;b.update(1,51);assert.equal(b.finishTime,time);
});
test('race position respects checkpoint order and actual finish times',()=>{
  const r=new StreetRace(route);r.update(3,route.points[0]);
  for(const p of route.points.slice(1))r.update(1,p);
  assert.equal(r.result.position,1);assert.equal(r.result.reward,route.reward);
  assert.ok(playerProgress(route,2,route.points[1])>playerProgress(route,1,route.points[1]));
});
test('finishing behind opponents gives lower payout and independent records',()=>{
  const r=new StreetRace(route);r.update(3,route.points[0]);
  for(let i=0;i<30;i++)r.update(1,route.points[0]);
  for(const p of route.points.slice(1))r.update(1,p);
  assert.equal(r.result.position,4);
  const save={cash:0,trialRecords:{'neon-loop':20}};
  assert.equal(recordRace(save,route,r.result).reward,racePayout(route,4));
  assert.equal(save.trialRecords['neon-loop'],20);
  assert.equal(save.raceRecords[route.id].position,4);
  assert.equal(recordRace(save,route,{success:true,elapsed:35,position:1}).personalBest,true);
});
test('failed races cannot pay or advance rivals after termination',()=>{
  const r=new StreetRace(route);r.fail('BUSTED');r.update(5,route.points[1]);
  assert.equal(r.rivals[0].index,1);
  const save={cash:50};assert.equal(recordRace(save,route,r.result),null);assert.equal(save.cash,50);
});

test('race personal-best build metadata tracks the improved placing without changing old records', () => {
  const state = { cash: 0, raceRecords: { [route.id]: { position: 3, elapsed: 50 } }, ownedCars: ['starter', 'interceptor'], equippedCar: 'interceptor', ownedParts: { nitro: ['refill'] }, equippedParts: { nitro: 'refill' } };
  recordRace(state, route, { success: true, elapsed: 48, position: 4 });
  assert.equal(state.raceRecords[route.id].position, 3);
  assert.equal(state.raceBuilds, undefined);
  recordRace(state, route, { success: true, elapsed: 49, position: 2 });
  assert.deepEqual(state.raceBuilds[route.id], { car: 'interceptor', parts: { nitro: 'refill' } });
  state.equippedCar = 'starter';
  recordRace(state, route, { success: true, elapsed: 47, position: 3 });
  assert.deepEqual(state.raceBuilds[route.id], { car: 'interceptor', parts: { nitro: 'refill' } });
});

test('a completed race result can award its payout only once', () => {
  const state = { cash: 40 };
  const result = { success: true, elapsed: 34.2, position: 2 };
  const first = recordRace(state, route, result);
  const repeated = recordRace(state, route, result);
  assert.equal(first.reward, racePayout(route, 2));
  assert.equal(repeated, null);
  assert.equal(state.cash, 40 + racePayout(route, 2));
  assert.equal(state.raceRecords[route.id].position, 2);
});


test('corrupt or legacy race records are replaced by the first valid completed result', () => {
  const invalidRecords = [
    null,
    {},
    { position: 0, elapsed: 20 },
    { position: 5, elapsed: 20 },
    { position: 2, elapsed: 0 },
    { position: 2, elapsed: Number.NaN },
    ['invalid', 'record'],
  ];
  for (const previous of invalidRecords) {
    const state = { cash: 0, raceRecords: { [route.id]: previous } };
    const result = recordRace(state, route, { success: true, elapsed: 42.5, position: 2 });
    assert.equal(result.personalBest, true);
    assert.deepEqual(state.raceRecords[route.id], { position: 2, elapsed: 42.5 });
  }
});

test('array-shaped legacy race record maps are normalized before persistence', () => {
  const state = { cash: 0, raceRecords: [{ position: 1, elapsed: 10 }] };
  const result = recordRace(state, route, { success: true, elapsed: 42.5, position: 3 });
  assert.equal(result.personalBest, true);
  assert.equal(Array.isArray(state.raceRecords), false);
  assert.deepEqual(state.raceRecords[route.id], { position: 3, elapsed: 42.5 });
});
