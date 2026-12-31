import test from 'node:test';
import assert from 'node:assert/strict';
import { Save } from '../js/save.js';
import { TRIALS, recordTrial } from '../js/activities.js';
import { activitySummary } from '../js/activity-results.js';

test('trial result comparison stays accurate across save reloads for first, slower, and faster finishes', () => {
  const originalStorage = globalThis.localStorage;
  const storage = new Map();
  globalThis.localStorage = {
    getItem: key => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, value),
  };

  try {
    const route = TRIALS[0];
    Save.load();
    Save.data.cash = 100;

    const first = { success: true, elapsed: 40 };
    const firstEarned = recordTrial(Save.data, route, first);
    assert.equal(firstEarned.personalBest, true);
    assert.equal(
      activitySummary(first, firstEarned, undefined),
      '40.00s · +$500 · First finish · NEW BEST'
    );
    assert.equal(Save.save(), true);

    Save.load();
    const slower = { success: true, elapsed: 45 };
    const slowerPrevious = Save.data.trialRecords[route.id];
    const slowerEarned = recordTrial(Save.data, route, slower);
    assert.equal(slowerEarned.personalBest, false);
    assert.equal(
      activitySummary(slower, slowerEarned, slowerPrevious),
      '45.00s · +$500 · Previous best: 40.00s · 5.00s slower'
    );
    assert.equal(Save.data.trialRecords[route.id], 40);
    assert.equal(Save.data.cash, 100 + route.reward * 2);
    assert.equal(Save.save(), true);

    Save.load();
    const faster = { success: true, elapsed: 35 };
    const fasterPrevious = Save.data.trialRecords[route.id];
    const fasterEarned = recordTrial(Save.data, route, faster);
    assert.equal(fasterEarned.personalBest, true);
    assert.equal(
      activitySummary(faster, fasterEarned, fasterPrevious),
      '35.00s · +$500 · Previous best: 40.00s · 5.00s faster · NEW BEST'
    );
    assert.equal(Save.data.trialRecords[route.id], 35);
    assert.equal(Save.data.cash, 100 + route.reward * 3);
    assert.equal(Save.save(), true);

    Save.load();
    assert.equal(Save.data.trialRecords[route.id], 35);
    assert.equal(Save.data.cash, 100 + route.reward * 3);
  } finally {
    if (originalStorage === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = originalStorage;
    Save.data = null;
    Save.readOnly = false;
  }
});
