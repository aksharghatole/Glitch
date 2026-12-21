import test from 'node:test';
import assert from 'node:assert/strict';
import { activitySummary } from '../js/activity-results.js';
import { recordTrial } from '../js/activities.js';
import { recordRace } from '../js/races.js';

test('first trial, slower trial and improved saved time are distinguishable', () => {
  const route={id:'loop',reward:100};
  let save={cash:0};
  function finish(elapsed) {
    const result={success:true,elapsed};
    const previous=save.trialRecords?.[route.id];
    return activitySummary(result,recordTrial(save,route,result),previous);
  }
  assert.match(finish(20), /First finish.*NEW BEST/);
  save=JSON.parse(JSON.stringify(save));
  assert.match(finish(22), /Previous best: 20.00s.*2.00s slower/);
  assert.equal(save.trialRecords.loop,20);
  assert.match(finish(18), /2.00s faster.*NEW BEST/);
  assert.equal(save.cash,300);
});

test('race rank-first records show previous position even for a slower improvement', () => {
  const route={id:'race',reward:100};
  const save={cash:0,raceRecords:{race:{position:3,elapsed:20}}};
  const result={success:true,position:2,elapsed:22};
  const previous=save.raceRecords.race;
  const earned=recordRace(save,route,result);
  assert.match(activitySummary(result,earned,previous,true), /Previous best: P3.*2.00s slower.*NEW BEST/);
  assert.equal(save.cash,65);
  assert.equal(activitySummary({success:false,reason:'TIME EXPIRED'},null,previous,true),'TIME EXPIRED');
});
