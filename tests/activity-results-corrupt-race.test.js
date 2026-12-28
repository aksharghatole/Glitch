import test from 'node:test';
import assert from 'node:assert/strict';
import { activitySummary } from '../js/activity-results.js';

test('race results ignore corrupt previous placing instead of presenting it as a personal best', () => {
  const result = { success: true, elapsed: 40 };
  const earned = { reward: 200, position: 2, personalBest: true };
  const invalidPrevious = [
    { position: 0, elapsed: 42 },
    { position: 5, elapsed: 42 },
    { position: 2.5, elapsed: 42 },
    { position: 2, elapsed: 0 },
    { position: 2, elapsed: Number.NaN },
    ['legacy', 42],
    null,
  ];

  for (const previous of invalidPrevious) {
    assert.equal(
      activitySummary(result, earned, previous, true),
      '40.00s · +$200 · First finish · NEW BEST'
    );
  }
});

test('race results retain valid previous placing and compare its finish time', () => {
  assert.equal(
    activitySummary(
      { success: true, elapsed: 40 },
      { reward: 200, position: 2, personalBest: true },
      { position: 3, elapsed: 42 },
      true
    ),
    '40.00s · +$200 · Previous best: P3 · 42.00s · 2.00s faster · NEW BEST'
  );
});
