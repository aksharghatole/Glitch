import test from 'node:test';
import assert from 'node:assert/strict';
import { initGarage } from '../js/garage-ui.js';

class FakeElement {
  constructor(id = '') {
    this.id = id;
    this.children = [];
    this.listeners = {};
    this.dataset = {};
    this.hidden = false;
    this.disabled = false;
    this.textContent = '';
    this.tabIndex = 0;
    this.attributes = {};
  }

  setAttribute(name, value) { this.attributes[name] = value; }
  addEventListener(name, callback) { (this.listeners[name] ??= []).push(callback); }
  dispatch(name, event = {}) {
    for (const callback of this.listeners[name] ?? []) callback(event);
  }
  insertBefore(child) { this.children.unshift(child); }
  append(...children) { this.children.push(...children); }
  replaceChildren(...children) { this.children = [...children]; }
  querySelector() { return null; }
  querySelectorAll() { return []; }
  focus() { this.focused = true; }
}

test('newer-version saves disable every garage action and ignore programmatic clicks', () => {
  const ids = ['garage-panel', 'btn-garage', 'btn-close-garage', 'garage-cash', 'garage-cars', 'garage-parts'];
  const elements = Object.fromEntries(ids.map(id => [id, new FakeElement(id)]));
  const previousDocument = globalThis.document;
  globalThis.document = {
    getElementById: id => elements[id],
    createElement: () => new FakeElement(),
  };

  const Save = {
    readOnly: true,
    data: {
      cash: 9000,
      ownedCars: ['starter'],
      equippedCar: 'starter',
      ownedParts: { handling: ['grip'], acceleration: [], nitro: [] },
      equippedParts: { handling: 'grip' },
    },
  };
  const before = structuredClone(Save.data);
  let writes = 0;

  try {
    initGarage({
      Save,
      UI: { showOverlay() {}, hideOverlay() {}, hideSettings() {} },
      Input: { clear() {} },
      saveProgress() { writes += 1; return true; },
    });

    elements['btn-garage'].dispatch('click');
    const actionButtons = [
      ...elements['garage-cars'].children,
      ...elements['garage-parts'].children,
    ].map(card => card.children.at(-1));

    assert.equal(actionButtons.length, 6);
    assert.ok(actionButtons.every(button => button.disabled));
    assert.match(elements['garage-panel'].children[0].textContent, /newer game version/i);

    // Disabled controls can still be activated by script; the handler guard
    // must independently protect the read-only save.
    for (const button of actionButtons) button.dispatch('click');

    assert.deepEqual(Save.data, before);
    assert.equal(writes, 0);
  } finally {
    if (previousDocument === undefined) delete globalThis.document;
    else globalThis.document = previousDocument;
  }
});
