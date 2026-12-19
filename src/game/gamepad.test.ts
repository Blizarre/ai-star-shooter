import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyRadialDeadzone,
  GAMEPAD_MENU_REPEAT_INITIAL,
  GAMEPAD_MENU_REPEAT_INTERVAL,
  GamepadPoller,
  selectActiveGamepad,
  type GamepadLike,
} from './gamepad';

function makePad(overrides: Partial<GamepadLike> = {}): GamepadLike {
  const buttons = Array.from({ length: 16 }, () => ({ pressed: false, value: 0 }));
  return {
    id: 'Xbox Wireless Controller (STANDARD GAMEPAD)',
    index: 0,
    connected: true,
    mapping: 'standard',
    axes: [0, 0, 0, 0],
    buttons,
    ...overrides,
  };
}

function withButtons(
  indices: number[],
  analogValues: Record<number, number> = {}
): Array<{ pressed: boolean; value: number }> {
  const buttons = Array.from({ length: 16 }, () => ({ pressed: false, value: 0 }));
  for (const idx of indices) {
    buttons[idx] = { pressed: true, value: 1 };
  }
  for (const [k, v] of Object.entries(analogValues)) {
    const idx = Number(k);
    buttons[idx] = { pressed: v >= 0.5, value: v };
  }
  return buttons;
}

test('applyRadialDeadzone zeroes inner drift, rescales smoothly, and clamps diagonals to unit circle', () => {
  assert.deepEqual(applyRadialDeadzone(0.1, -0.12), { x: 0, y: 0 });
  assert.deepEqual(applyRadialDeadzone(0.22, 0), { x: 0, y: 0 });

  const fullRight = applyRadialDeadzone(1, 0);
  assert.ok(Math.abs(fullRight.x - 1) < 1e-6);
  assert.equal(fullRight.y, 0);

  const mid = applyRadialDeadzone(0.61, 0, 0.22);
  assert.ok(Math.abs(mid.x - 0.5) < 1e-6);

  // Corner (1, 1) must be clamped to unit magnitude <= 1
  const diag = applyRadialDeadzone(1, 1);
  assert.ok(Math.abs(Math.hypot(diag.x, diag.y) - 1) < 1e-6);
  assert.ok(diag.x > 0.7 && diag.y > 0.7);
});

test('selectActiveGamepad prefers connected standard-mapped pads and safely skips null slots', () => {
  const generic = makePad({ index: 0, mapping: '', id: 'Generic USB Stick' });
  const standard = makePad({ index: 1, mapping: 'standard', id: 'DualSense Wireless' });
  const disconnected = makePad({ index: 2, connected: false, mapping: 'standard' });

  assert.equal(selectActiveGamepad([null, disconnected, undefined]), null);
  assert.equal(selectActiveGamepad([null, generic, standard]), standard);
  assert.equal(selectActiveGamepad([null, generic, disconnected]), generic);
});

test('GamepadPoller maps stick, D-pad priority, triggers, and edge-triggered actions accurately', () => {
  const poller = new GamepadPoller();

  // Disconnected frame
  let state = poller.poll([null], 1 / 60);
  assert.equal(state.connected, false);
  assert.equal(state.moveX, 0);

  // Analog stick + LT Focus + RT Fire + B EMP + Select Coin + Start Pause + RB Next Weapon
  const pad1 = makePad({
    axes: [0.8, -0.4, 0, 0],
    buttons: withButtons([1, 5, 8, 9], { 6: 0.65, 7: 0.5 }),
  });
  state = poller.poll([pad1], 1 / 60);
  assert.equal(state.connected, true);
  assert.ok(state.moveX > 0.5 && state.moveY < -0.2);
  assert.equal(state.fireHeld, true);
  assert.equal(state.focusHeld, true);
  assert.equal(state.empPressed, true);
  assert.equal(state.nextWeaponPressed, true);
  assert.equal(state.prevWeaponPressed, false);
  assert.equal(state.coinPressed, true);
  assert.equal(state.pausePressed, true);

  // Holding the same buttons on frame 2 keeps held states true, but edge pulses MUST be false
  state = poller.poll([pad1], 1 / 60);
  assert.equal(state.fireHeld, true);
  assert.equal(state.focusHeld, true);
  assert.equal(state.empPressed, false);
  assert.equal(state.nextWeaponPressed, false);
  assert.equal(state.coinPressed, false);
  assert.equal(state.pausePressed, false);

  // D-Pad overrides analog stick and normalizes diagonal to unit length
  const padDpad = makePad({
    axes: [-1, 0, 0, 0], // stick points left
    buttons: withButtons([12, 15, 4]), // D-pad up + right + LB prev weapon
  });
  state = poller.poll([padDpad], 1 / 60);
  assert.ok(Math.abs(state.moveX - Math.SQRT1_2) < 1e-6);
  assert.ok(Math.abs(state.moveY + Math.SQRT1_2) < 1e-6);
  assert.equal(state.prevWeaponPressed, true);
  assert.equal(state.empPressed, false);
});

test('GamepadPoller handles menu directional repeat cleanly without rapid-fire spam', () => {
  const poller = new GamepadPoller();
  const heldRight = makePad({ buttons: withButtons([15]) });

  // Initial press triggers navRight immediately
  let state = poller.poll([heldRight], 0.016);
  assert.equal(state.navRight, true);

  // Before initial repeat delay, navRight stays false
  state = poller.poll([heldRight], 0.15);
  assert.equal(state.navRight, false);

  // Crossing initial repeat delay fires once
  state = poller.poll([heldRight], GAMEPAD_MENU_REPEAT_INITIAL);
  assert.equal(state.navRight, true);

  // Subsequent repeats fire at repeat interval
  state = poller.poll([heldRight], GAMEPAD_MENU_REPEAT_INTERVAL * 0.5);
  assert.equal(state.navRight, false);
  state = poller.poll([heldRight], GAMEPAD_MENU_REPEAT_INTERVAL);
  assert.equal(state.navRight, true);

  // Releasing clears repeat timer cleanly
  state = poller.poll([makePad()], 0.016);
  assert.equal(state.navRight, false);
});
