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
      { reward: 325, personalBest: true },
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
