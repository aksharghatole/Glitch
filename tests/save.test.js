import test from 'node:test';
import assert from 'node:assert/strict';
import { Save } from '../js/save.js';
import { updateSaveStatus, SAVE_FAILURE_MESSAGE } from '../js/save-status.js';

function withLocalStorage(storage, callback) {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: storage,
  });
  try {
    callback();
  } finally {
    if (descriptor) Object.defineProperty(globalThis, 'localStorage', descriptor);
    else delete globalThis.localStorage;
  }
}

test('save reports successful persistence', () => {
  let storedKey;
  let storedValue;
  Save.data = { cash: 42 };
  withLocalStorage({
    setItem(key, value) {
      storedKey = key;
      storedValue = value;
    },
  }, () => {
    assert.equal(Save.save(), true);
  });
  assert.equal(storedKey, 'glitch_runner_save_v1');
  assert.equal(storedValue, JSON.stringify({ cash: 42 }));
});

test('save reports when browser storage is unavailable', () => {
  Save.data = { cash: 42 };
  withLocalStorage({
    setItem() {
      throw new Error('storage quota exceeded');
    },
  }, () => {
    assert.equal(Save.save(), false);
  });
});


test('save status explains failed persistence and clears after a later save', () => {
  const element = { hidden: true, textContent: '' };

  updateSaveStatus(false, element);
  assert.equal(element.hidden, false);
  assert.equal(element.textContent, SAVE_FAILURE_MESSAGE);

  updateSaveStatus(true, element);
  assert.equal(element.hidden, true);
  assert.equal(element.textContent, '');
});
