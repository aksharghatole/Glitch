import test from 'node:test';
import assert from 'node:assert/strict';
import { handleGarageKeydown, restoreGarageFocus } from '../js/garage-ui.js';

function keyEvent(key, target, shiftKey = false) {
  return {
    key, target, shiftKey, prevented: false,
    preventDefault() { this.prevented = true; },
  };
}

function focusable(disabled = false) {
  return { disabled, tabIndex: 0, focused: false, focus() { this.focused = true; } };
}

test('Escape closes the garage and prevents the browser default', () => {
  const target = focusable();
  const event = keyEvent('Escape', target);
  let closed = 0;
  assert.equal(handleGarageKeydown(event, [target], () => { closed++; }), true);
  assert.equal(event.prevented, true);
  assert.equal(closed, 1);
});

test('Tab wraps from the final enabled control to the first enabled control', () => {
  const first = focusable();
  const disabled = focusable(true);
  const last = focusable();
  const event = keyEvent('Tab', last);
  handleGarageKeydown(event, [first, disabled, last], () => {});
  assert.equal(event.prevented, true);
  assert.equal(first.focused, true);
  assert.equal(disabled.focused, false);
});

test('Shift+Tab wraps from the first enabled control to the last enabled control', () => {
  const first = focusable();
  const last = focusable();
  const event = keyEvent('Tab', first, true);
  handleGarageKeydown(event, [first, last], () => {});
  assert.equal(event.prevented, true);
  assert.equal(last.focused, true);
});

test('Tab outside a boundary is left to native keyboard navigation', () => {
  const first = focusable();
  const last = focusable();
  const middle = focusable();
  const event = keyEvent('Tab', middle);
  assert.equal(handleGarageKeydown(event, [first, middle, last], () => {}), true);
  assert.equal(event.prevented, false);
  assert.equal(first.focused, false);
  assert.equal(last.focused, false);
});

test('Tab is contained when no enabled garage controls exist', () => {
  const event = keyEvent('Tab', null);
  handleGarageKeydown(event, [focusable(true)], () => {});
  assert.equal(event.prevented, true);
});

test('unrelated keys do not change garage focus or close it', () => {
  const event = keyEvent('ArrowDown', focusable());
  let closed = false;
  assert.equal(handleGarageKeydown(event, [event.target], () => { closed = true; }), false);
  assert.equal(event.prevented, false);
  assert.equal(closed, false);
});

test('garage keeps focus on the same vehicle or upgrade after rerender', () => {
  const vehicle = focusable();
  vehicle.dataset = { garageFocus: 'car:nimble' };
  const upgrade = focusable();
  upgrade.dataset = { garageFocus: 'part:handling:grip' };

  assert.equal(restoreGarageFocus([vehicle, upgrade], 'part:handling:grip'), true);
  assert.equal(vehicle.focused, false);
  assert.equal(upgrade.focused, true);
});

test('garage focus restoration safely ignores an item removed from the catalog', () => {
  const vehicle = focusable();
  vehicle.dataset = { garageFocus: 'car:starter' };
  assert.equal(restoreGarageFocus([vehicle], 'car:unknown'), false);
  assert.equal(vehicle.focused, false);
});
