import test from 'node:test';
import assert from 'node:assert/strict';
import {initGarage} from '../js/garage-ui.js';
import {normalizeGarageSave} from '../js/garage.js';

function createGarageDom() {
  const element = () => ({
    children: [], listeners: {}, dataset: {}, textContent: '', disabled: false,
    tabIndex: 0,
    setAttribute() {},
    insertBefore(child) { this.status = child; },
    replaceChildren() { this.children = []; },
    append(...items) { this.children.push(...items); },
    addEventListener(name, fn) { this.listeners[name] = fn; },
    focus() { globalThis.document.activeElement = this; },
  });
  const ids = Object.fromEntries([
    'garage-panel', 'garage-cash', 'garage-cars', 'garage-parts',
    'btn-close-garage', 'btn-garage',
  ].map(id => [id, element()]));
  ids['garage-panel'].querySelectorAll = () => [
    ...ids['garage-cars'].children,
    ...ids['garage-parts'].children,
  ].map(card => card.children[0]);
  ids['garage-panel'].querySelector = () =>
    [...ids['garage-cars'].children, ...ids['garage-parts'].children]
      .flatMap(card => card.children)
      .find(node => node?.disabled === false && typeof node?.focus === 'function') ??
    ids['garage-panel'];
  const original = globalThis.document;
  globalThis.document = {
    activeElement: null,
    getElementById: id => ids[id],
    createElement: element,
  };
  return { ids, restore: () => { globalThis.document = original; } };
}

test('garage shows shortfalls and refreshes affordability after purchase', () => {
  const {ids, restore} = createGarageDom();
  try {
    const Save = {data: normalizeGarageSave({cash: 1200})};
    let saves = 0;
    initGarage({Save, UI:{hideSettings(){}, hideOverlay(){}, showOverlay(){}}, Input:{clear(){}}, saveProgress(){saves++;}});
    ids['btn-garage'].listeners.click();
    const button = (group, index) => ids[group].children[index].children[2];
    const stats = (index) => ids['garage-cars'].children[index].children[1].textContent;
    assert.equal(button('garage-cars', 1).disabled, false);
    assert.equal(button('garage-cars', 2).disabled, true);
    assert.equal(button('garage-cars', 2).textContent, 'NEED $600 MORE');
    assert.match(stats(1), /vs Starter: accel \+140 · speed -30 · momentum -0\.4 · nitro \+0\.2/);
    button('garage-cars', 1).listeners.click();
    assert.equal(Save.data.cash, 0);
    assert.equal(Save.data.equippedCar, 'nimble');
    assert.equal(saves, 1);
    assert.match(stats(2), /vs Nimble: accel -220 · speed \+60 · momentum \+0\.8 · nitro -0\.7/);
    assert.equal(button('garage-parts', 0).disabled, true);
    assert.equal(button('garage-parts', 0).textContent, 'NEED $500 MORE');
    assert.equal(button('garage-cars', 0).disabled, false);
    Save.data.cash = 500;
    ids['btn-garage'].listeners.click();
    button('garage-parts', 0).listeners.click();
    assert.equal(Save.data.cash, 0);
    assert.equal(button('garage-parts', 0).textContent, 'UNEQUIP');
    button('garage-parts', 0).listeners.click();
    assert.equal(Save.data.equippedParts.handling, undefined);
    assert.deepEqual(Save.data.ownedParts.handling, ['grip']);
    assert.equal(button('garage-parts', 0).textContent, 'EQUIP');
    button('garage-parts', 0).listeners.click();
    assert.equal(Save.data.equippedParts.handling, 'grip');
    assert.equal(Save.data.cash, 0);
  } finally { restore(); }
});

test('garage warns when a purchase cannot be persisted', () => {
  const {ids, restore} = createGarageDom();
  try {
    const Save = {data: normalizeGarageSave({cash: 1200})};
    initGarage({Save, UI:{hideSettings(){}, hideOverlay(){}, showOverlay(){}}, Input:{clear(){}}, saveProgress(){return false;}});
    ids['btn-garage'].listeners.click();
    ids['garage-cars'].children[1].children[2].listeners.click();
    assert.equal(Save.data.equippedCar, 'nimble');
    assert.match(ids['garage-panel'].status.textContent, /only active for this session; storage is unavailable/);
  } finally { restore(); }
});
