import test from 'node:test';
import assert from 'node:assert/strict';
import { handleGarageKeydown, restoreGarageFocus } from '../js/garage-ui.js';

function keyEvent(key, target, shiftKey = false) {
  return {
    key,
    target,
    shiftKey,
    prevented: false,
    preventDefault() { this.prevented = true; },
  };
}

function focusTarget(options = {}) {
  return {
    disabled: false,
    tabIndex: 0,
    focused: false,
    ...options,
    focus() { this.focused = true; },
  };
}

test('garage Tab wraps from the final enabled control to the first', () => {
  const first = focusTarget();
  const disabled = focusTarget({ disabled: true });
  const last = focusTarget();
  const event = keyEvent('Tab', last);

  assert.equal(handleGarageKeydown(event, [first, disabled, last], () => {}), true);
  assert.equal(event.prevented, true);
  assert.equal(first.focused, true);
  assert.equal(last.focused, false);
});

test('garage Shift+Tab wraps from the first enabled control to the last', () => {
  const first = focusTarget();
  const skipped = focusTarget({ tabIndex: -1 });
  const last = focusTarget();
  const event = keyEvent('Tab', first, true);

  assert.equal(handleGarageKeydown(event, [first, skipped, last], () => {}), true);
  assert.equal(event.prevented, true);
  assert.equal(last.focused, true);
  assert.equal(skipped.focused, false);
});

test('garage leaves ordinary Tab movement between controls to the browser', () => {
  const first = focusTarget();
  const middle = focusTarget();
  const last = focusTarget();
  const event = keyEvent('Tab', middle);

  assert.equal(handleGarageKeydown(event, [first, middle, last], () => {}), true);
  assert.equal(event.prevented, false);
  assert.equal(first.focused, false);
  assert.equal(last.focused, false);
});

test('garage prevents tabbing into the page when no controls are enabled', () => {
  const event = keyEvent('Tab', null);

  assert.equal(handleGarageKeydown(event, [focusTarget({ disabled: true })], () => {}), true);
  assert.equal(event.prevented, true);
});

test('Escape closes the garage and prevents the browser default', () => {
  const event = keyEvent('Escape', null);
  let closeCount = 0;

  assert.equal(handleGarageKeydown(event, [], () => { closeCount += 1; }), true);
  assert.equal(event.prevented, true);
  assert.equal(closeCount, 1);
});

test('unrelated keys are not intercepted by the garage', () => {
  const event = keyEvent('ArrowDown', null);

  assert.equal(handleGarageKeydown(event, [], () => {}), false);
  assert.equal(event.prevented, false);
});

test('garage restores focus to the matching car or upgrade after rerender', () => {
  const car = focusTarget({ dataset: { garageFocus: 'car:nimble' } });
  const part = focusTarget({ dataset: { garageFocus: 'part:handling:grip' } });

  assert.equal(restoreGarageFocus([car, part], 'part:handling:grip'), true);
  assert.equal(part.focused, true);
  assert.equal(car.focused, false);
});

test('garage focus restoration safely reports a missing target', () => {
  const target = focusTarget({ dataset: { garageFocus: 'car:starter' } });

  assert.equal(restoreGarageFocus([target], 'car:unknown'), false);
  assert.equal(target.focused, false);
});
