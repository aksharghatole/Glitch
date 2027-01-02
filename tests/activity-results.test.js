import test from 'node:test';
import assert from 'node:assert/strict';
import { activitySummary } from '../js/activity-results.js';

test('first completed trial shows finish time, cash earned, and first-finish state', () => {
  assert.equal(
    activitySummary({ success: true, elapsed: 42.125 }, { reward: 500, personalBest: true }, undefined),
    '42.13s · +$500 · First finish · NEW BEST'
  );
});

test('faster and slower trial finishes compare against the previous personal best', () => {
  const earned = { reward: 325, personalBest: false };
  assert.equal(
    activitySummary({ success: true, elapsed: 28.4 }, earned, 30),
    '28.40s · +$325 · Previous best: 30.00s · 1.60s faster'
  );
  assert.equal(
    activitySummary({ success: true, elapsed: 31.25 }, earned, 30),
    '31.25s · +$325 · Previous best: 30.00s · 1.25s slower'
  );
});

test('equal trial times are not described as faster or slower', () => {
  assert.equal(
    activitySummary({ success: true, elapsed: 30 }, { reward: 0, personalBest: false }, 30),
    '30.00s · +$0 · Previous best: 30.00s · Same time'
  );
});

test('race comparison includes previous placing and elapsed-time delta', () => {
  assert.equal(
    activitySummary(
      { success: true, elapsed: 55.5 },
      { reward: 325, personalBest: true, position: 2 },
      { position: 3, elapsed: 58 },
      true
    ),
    '55.50s · +$325 · Previous best: P3 · 58.00s · 2.50s faster · NEW BEST'
  );
});

test('incomplete attempts show their failure reason without cash or PB claims', () => {
  assert.equal(activitySummary({ success: false, reason: 'TIME EXPIRED' }, null, 30), 'TIME EXPIRED');
  assert.equal(activitySummary({ success: false }, null, undefined), 'INCOMPLETE');
});

test('malformed completion and payout data never produces a misleading result summary', () => {
  const invalid = [
    [null, { reward: 500 }],
    [{ success: true, elapsed: Number.NaN }, { reward: 500 }],
    [{ success: true, elapsed: Infinity }, { reward: 500 }],
    [{ success: true, elapsed: 0 }, { reward: 500 }],
    [{ success: true, elapsed: 12 }, { reward: -1 }],
    [{ success: true, elapsed: 12 }, { reward: Infinity }],
    [{ success: true, elapsed: 12 }, null],
  ];
  for (const [result, earned] of invalid) {
    assert.equal(activitySummary(result, earned, 20), result?.reason || 'INCOMPLETE');
  }
});

test('race summaries require a valid earned placing and ignore corrupt previous placing', () => {
  assert.equal(
    activitySummary({ success: true, elapsed: 40 }, { reward: 200, position: 5 }, { position: 1, elapsed: 42 }, true),
    'INCOMPLETE'
  );
  assert.equal(
    activitySummary({ success: true, elapsed: 40 }, { reward: 200, position: 2 }, { position: 9, elapsed: 42 }, true),
    '40.00s · +$200 · First finish'
  );
});

import { Save } from '../js/save.js';
import { RACES, recordRace } from '../js/races.js';
import { TRIALS, recordTrial } from '../js/activities.js';

test('race result comparison uses the previous placing after a save reload', () => {
  const originalStorage = globalThis.localStorage;
  const storage = new Map();
  globalThis.localStorage = {
    getItem: key => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, value),
  };

  try {
    Save.load();
    const route = RACES[0];
    Save.data.cash = 100;
    const firstEarned = recordRace(Save.data, route, { success: true, elapsed: 58, position: 3 });
    assert.equal(Save.data.cash, 100 + firstEarned.reward);
    assert.equal(Save.save(), true);

    Save.load();
    const previous = Save.data.raceRecords[route.id];
    const result = { success: true, elapsed: 55.5, position: 2 };
    const earned = recordRace(Save.data, route, result);

    assert.equal(
      activitySummary(result, earned, previous, true),
      '55.50s · +$' + earned.reward + ' · Previous best: P3 · 58.00s · 2.50s faster · NEW BEST'
    );
    assert.equal(Save.data.raceRecords[route.id].position, 2);
    assert.equal(Save.save(), true);

    Save.load();
    assert.equal(Save.data.raceRecords[route.id].position, 2);
    assert.equal(Save.data.raceRecords[route.id].elapsed, 55.5);
    assert.equal(Save.data.cash, 100 + firstEarned.reward + earned.reward);
  } finally {
    if (originalStorage === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = originalStorage;
    Save.data = null;
    Save.readOnly = false;
  }
});

test('race result can improve placing while taking longer than the previous time', () => {
  const result = { success: true, elapsed: 61, position: 2 };
  const earned = { reward: 650, personalBest: true, position: 2 };
  assert.equal(
    activitySummary(result, earned, { position: 3, elapsed: 58 }, true),
    '61.00s · +$650 · Previous best: P3 · 58.00s · 3.00s slower · NEW BEST'
  );
});

test('repeated finish events settle a race reward and record only once', () => {
  const originalStorage = globalThis.localStorage;
  const storage = new Map();
  globalThis.localStorage = {
    getItem: key => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, value),
  };

  try {
    Save.load();
    const route = RACES[0];
    Save.data.cash = 250;
    const result = { success: true, elapsed: 48.25, position: 2 };

    const first = recordRace(Save.data, route, result);
    assert.deepEqual(first, { personalBest: true, reward: Math.round(route.reward * 0.65), position: 2 });
    const settledCash = Save.data.cash;
    const settledRecord = structuredClone(Save.data.raceRecords[route.id]);
    const settledBuild = structuredClone(Save.data.raceBuilds[route.id]);

    assert.equal(recordRace(Save.data, route, result), null);
    assert.equal(Save.data.cash, settledCash);
    assert.deepEqual(Save.data.raceRecords[route.id], settledRecord);
    assert.deepEqual(Save.data.raceBuilds[route.id], settledBuild);
    assert.equal(Save.save(), true);

    Save.load();
    assert.equal(Save.data.cash, settledCash);
    assert.deepEqual(Save.data.raceRecords[route.id], settledRecord);
    assert.deepEqual(Save.data.raceBuilds[route.id], settledBuild);
  } finally {
    if (originalStorage === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = originalStorage;
    Save.data = null;
    Save.readOnly = false;
  }
});


test('race summaries ignore legacy best records with invalid elapsed times', () => {
  for (const elapsed of [undefined, null, 0, -1, Number.NaN, Infinity, '42.5']) {
    const summary = activitySummary(
      { success: true, elapsed: 40 },
      { reward: 200, personalBest: false, position: 2 },
      { position: 2, elapsed },
      true
    );
    assert.equal(summary, '40.00s · +$200 · First finish');
  }
});


test('race comparison leaves frozen result and legacy record inputs untouched', () => {
  const result = Object.freeze({ success: true, elapsed: 39.5 });
  const earned = Object.freeze({ reward: 150, personalBest: false, position: 2 });
  const previous = Object.freeze({ position: 2, elapsed: Infinity });
  assert.equal(activitySummary(result, earned, previous, true), '39.50s · +$150 · First finish');
  assert.deepEqual(result, { success: true, elapsed: 39.5 });
  assert.deepEqual(earned, { reward: 150, personalBest: false, position: 2 });
  assert.equal(previous.elapsed, Infinity);
});


test('trial result comparison uses the previous personal best after a save reload', () => {
  const originalStorage = globalThis.localStorage;
  const storage = new Map();
  globalThis.localStorage = {
    getItem: key => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, value),
  };

  try {
    Save.load();
    const route = TRIALS[0];
    Save.data.cash = 100;
    const firstEarned = recordTrial(Save.data, route, { success: true, elapsed: 42.5 });
    assert.equal(Save.data.cash, 100 + firstEarned.reward);
    assert.equal(Save.save(), true);

    Save.load();
    const previous = Save.data.trialRecords[route.id];
    const result = { success: true, elapsed: 39.25 };
    const earned = recordTrial(Save.data, route, result);

    assert.equal(
      activitySummary(result, earned, previous),
      '39.25s · +$' + earned.reward + ' · Previous best: 42.50s · 3.25s faster · NEW BEST'
    );
    assert.equal(Save.data.trialRecords[route.id], 39.25);
    assert.equal(Save.save(), true);

    Save.load();
    assert.equal(Save.data.trialRecords[route.id], 39.25);
    assert.equal(Save.data.cash, 100 + firstEarned.reward + earned.reward);
  } finally {
    if (originalStorage === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = originalStorage;
    Save.data = null;
    Save.readOnly = false;
  }
});
