// Standard W3C HTML5 Gamepad API ("Joypad") polling, deadzone, edge-detection & rumble
// Zero-allocation per-frame hot path for 60fps arcade responsiveness.

export const GAMEPAD_STICK_DEADZONE = 0.22;
export const GAMEPAD_TRIGGER_THRESHOLD = 0.35;
export const GAMEPAD_MENU_NAV_THRESHOLD = 0.55;
export const GAMEPAD_MENU_REPEAT_INITIAL = 0.32;
export const GAMEPAD_MENU_REPEAT_INTERVAL = 0.14;

/** Minimal structural subset of the browser Gamepad object for clean headless unit testing. */
export interface GamepadLike {
  id: string;
  index: number;
  connected: boolean;
  mapping?: string;
  axes: ReadonlyArray<number>;
  buttons: ReadonlyArray<{ pressed: boolean; value: number }>;
  vibrationActuator?: {
    playEffect?: (
      type: 'dual-rumble',
      params: {
        startDelay?: number;
        duration: number;
        weakMagnitude: number;
        strongMagnitude: number;
      }
    ) => Promise<unknown> | unknown;
  } | null;
}

export interface GamepadFrameState {
  connected: boolean;
  padName: string;
  /** Analog/digital horizontal movement in [-1, 1] */
  moveX: number;
  /** Analog/digital vertical movement in [-1, 1] */
  moveY: number;
  /** Held states */
  fireHeld: boolean;
  focusHeld: boolean;
  /** Edge-triggered single-frame action pulses */
  empPressed: boolean;
  prevWeaponPressed: boolean;
  nextWeaponPressed: boolean;
  coinPressed: boolean;
  pausePressed: boolean;
  confirmPressed: boolean;
  cancelPressed: boolean;
  highScoresPressed: boolean;
  /** Edge/repeat-triggered menu navigation directions */
  navUp: boolean;
  navDown: boolean;
  navLeft: boolean;
  navRight: boolean;
}

// Internal bitmask flags for zero-allocation edge detection
const BTN_FIRE = 1 << 0;
const BTN_FOCUS = 1 << 1;
const BTN_EMP = 1 << 2;
const BTN_PREV_WEAPON = 1 << 3;
const BTN_NEXT_WEAPON = 1 << 4;
const BTN_COIN = 1 << 5;
const BTN_PAUSE = 1 << 6;
const BTN_CONFIRM = 1 << 7;
const BTN_CANCEL = 1 << 8;
const BTN_HIGHSCORES = 1 << 9;
const NAV_UP = 1 << 10;
const NAV_DOWN = 1 << 11;
const NAV_LEFT = 1 << 12;
const NAV_RIGHT = 1 << 13;

/**
 * Applies a circular radial deadzone with smooth outer rescaling so diagonal
 * analog movement stays proportional and clamped inside the unit circle.
 */
export function applyRadialDeadzone(
  rawX: number,
  rawY: number,
  deadzone = GAMEPAD_STICK_DEADZONE
): { x: number; y: number } {
  const x = Number.isFinite(rawX) ? rawX : 0;
  const y = Number.isFinite(rawY) ? rawY : 0;
  const mag = Math.hypot(x, y);
  if (mag <= deadzone) {
    return { x: 0, y: 0 };
  }
  const clamped = Math.min(1, mag);
  const scaled = (clamped - deadzone) / (1 - deadzone);
  const factor = scaled / mag;
  return {
    x: x * factor,
    y: y * factor,
  };
}

function isButtonDown(
  buttons: ReadonlyArray<{ pressed: boolean; value: number }>,
  index: number,
  threshold = GAMEPAD_TRIGGER_THRESHOLD
): boolean {
  const b = buttons[index];
  if (!b) return false;
  return b.pressed || b.value >= threshold;
}

/**
 * Picks the first actively connected gamepad (preferring standard-mapped pads).
 */
export function selectActiveGamepad(
  pads: ReadonlyArray<GamepadLike | null | undefined>
): GamepadLike | null {
  let fallback: GamepadLike | null = null;
  for (let i = 0; i < pads.length; i++) {
    const pad = pads[i];
    if (!pad || !pad.connected) continue;
    if (pad.mapping === 'standard') return pad;
    if (!fallback) fallback = pad;
  }
  return fallback;
}

/**
 * Stateful, zero-allocation joypad poller handling standard W3C gamepads
 * (Xbox, PlayStation, Switch Pro, 8BitDo, USB/Bluetooth arcade sticks),
 * analog deadzone, D-pad priority, edge-triggered buttons, menu repeat, and rumble.
 */
export class GamepadPoller {
  private prevMask = 0;
  private navHoldTimer = 0;
  private navRepeatStage = false;
  private lastRumbleAt = 0;
  private activePadIndex: number | null = null;

  public readonly state: GamepadFrameState = {
    connected: false,
    padName: '',
    moveX: 0,
    moveY: 0,
    fireHeld: false,
    focusHeld: false,
    empPressed: false,
    prevWeaponPressed: false,
    nextWeaponPressed: false,
    coinPressed: false,
    pausePressed: false,
    confirmPressed: false,
    cancelPressed: false,
    highScoresPressed: false,
    navUp: false,
    navDown: false,
    navLeft: false,
    navRight: false,
  };

  public resetEdges(): void {
    this.prevMask = 0;
    this.navHoldTimer = 0;
    this.navRepeatStage = false;
    this.clearFrameState(this.state.connected, this.state.padName);
  }

  private clearFrameState(connected: boolean, padName: string): void {
    const s = this.state;
    s.connected = connected;
    s.padName = padName;
    s.moveX = 0;
    s.moveY = 0;
    s.fireHeld = false;
    s.focusHeld = false;
    s.empPressed = false;
    s.prevWeaponPressed = false;
    s.nextWeaponPressed = false;
    s.coinPressed = false;
    s.pausePressed = false;
    s.confirmPressed = false;
    s.cancelPressed = false;
    s.highScoresPressed = false;
    s.navUp = false;
    s.navDown = false;
    s.navLeft = false;
    s.navRight = false;
  }

  /**
   * Reads the browser's `navigator.getGamepads()` safely (returns disconnected state in SSR/Node).
   */
  public pollBrowser(dt: number): GamepadFrameState {
    if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') {
      return this.poll([], dt);
    }
    try {
      const pads = navigator.getGamepads();
      return this.poll(pads ? Array.from(pads) : [], dt);
    } catch {
      return this.poll([], dt);
    }
  }

  /**
   * Pure polling step that reads an array of GamepadLike snapshots and updates `this.state`.
   */
  public poll(
    pads: ReadonlyArray<GamepadLike | null | undefined>,
    dt: number
  ): GamepadFrameState {
    const pad = selectActiveGamepad(pads);
    if (!pad) {
      this.activePadIndex = null;
      this.prevMask = 0;
      this.navHoldTimer = 0;
      this.navRepeatStage = false;
      this.clearFrameState(false, '');
      return this.state;
    }

    this.activePadIndex = pad.index;
    const buttons = pad.buttons || [];
    const axes = pad.axes || [];

    // D-Pad (standard indices 12..15) overrides analog stick for razor-sharp digital arcade control
    const dUp = isButtonDown(buttons, 12, 0.5);
    const dDown = isButtonDown(buttons, 13, 0.5);
    const dLeft = isButtonDown(buttons, 14, 0.5);
    const dRight = isButtonDown(buttons, 15, 0.5);

    const stick = applyRadialDeadzone(axes[0] ?? 0, axes[1] ?? 0, GAMEPAD_STICK_DEADZONE);
    let moveX = (dRight ? 1 : 0) - (dLeft ? 1 : 0);
    let moveY = (dDown ? 1 : 0) - (dUp ? 1 : 0);

    if (moveX === 0 && moveY === 0) {
      moveX = stick.x;
      moveY = stick.y;
    } else if (moveX !== 0 && moveY !== 0) {
      // Normalize diagonal D-pad vector to unit length
      const inv = Math.SQRT1_2;
      moveX *= inv;
      moveY *= inv;
    }

    // Standard W3C Gamepad button mapping:
    // 0: A / Cross         -> Primary Fire / Confirm
    // 1: B / Circle        -> EMP Nova / Cancel
    // 2: X / Square        -> Focus Core (Slow)
    // 3: Y / Triangle      -> EMP Nova / High Scores (Title)
    // 4: LB / L1           -> Previous Weapon
    // 5: RB / R1           -> Next Weapon
    // 6: LT / L2           -> Focus Core (Slow)
    // 7: RT / R2           -> Primary Fire
    // 8: Select / Back     -> Insert Coin (+1 Life)
    // 9: Start / Options   -> Pause / Start Game
    const btnA = isButtonDown(buttons, 0, 0.5);
    const btnB = isButtonDown(buttons, 1, 0.5);
    const btnX = isButtonDown(buttons, 2, 0.5);
    const btnY = isButtonDown(buttons, 3, 0.5);
    const btnLB = isButtonDown(buttons, 4, 0.5);
    const btnRB = isButtonDown(buttons, 5, 0.5);
    const btnLT = isButtonDown(buttons, 6, GAMEPAD_TRIGGER_THRESHOLD);
    const btnRT = isButtonDown(buttons, 7, GAMEPAD_TRIGGER_THRESHOLD);
    const btnSelect = isButtonDown(buttons, 8, 0.5);
    const btnStart = isButtonDown(buttons, 9, 0.5);

    const navUpHeld = dUp || stick.y <= -GAMEPAD_MENU_NAV_THRESHOLD;
    const navDownHeld = dDown || stick.y >= GAMEPAD_MENU_NAV_THRESHOLD;
    const navLeftHeld = dLeft || stick.x <= -GAMEPAD_MENU_NAV_THRESHOLD;
    const navRightHeld = dRight || stick.x >= GAMEPAD_MENU_NAV_THRESHOLD;

    let mask = 0;
    if (btnA || btnRT) mask |= BTN_FIRE;
    if (btnLT || btnX) mask |= BTN_FOCUS;
    if (btnB || btnY) mask |= BTN_EMP;
    if (btnLB) mask |= BTN_PREV_WEAPON;
    if (btnRB) mask |= BTN_NEXT_WEAPON;
    if (btnSelect) mask |= BTN_COIN;
    if (btnStart) mask |= BTN_PAUSE;
    if (btnA) mask |= BTN_CONFIRM;
    if (btnB) mask |= BTN_CANCEL;
    if (btnY) mask |= BTN_HIGHSCORES;
    if (navUpHeld) mask |= NAV_UP;
    if (navDownHeld) mask |= NAV_DOWN;
    if (navLeftHeld) mask |= NAV_LEFT;
    if (navRightHeld) mask |= NAV_RIGHT;

    const rising = mask & ~this.prevMask;
    const navBits = NAV_UP | NAV_DOWN | NAV_LEFT | NAV_RIGHT;
    const prevNav = this.prevMask & navBits;
    const curNav = mask & navBits;

    let repeatPulse = false;
    if (curNav === 0) {
      this.navHoldTimer = 0;
      this.navRepeatStage = false;
    } else if (curNav !== prevNav) {
      this.navHoldTimer = 0;
      this.navRepeatStage = false;
    } else {
      this.navHoldTimer += dt;
      const threshold = this.navRepeatStage
        ? GAMEPAD_MENU_REPEAT_INTERVAL
        : GAMEPAD_MENU_REPEAT_INITIAL;
      if (this.navHoldTimer >= threshold) {
        this.navHoldTimer = 0;
        this.navRepeatStage = true;
        repeatPulse = true;
      }
    }

    this.prevMask = mask;

    const s = this.state;
    s.connected = true;
    s.padName = pad.id || 'Gamepad';
    s.moveX = moveX;
    s.moveY = moveY;
    s.fireHeld = (mask & BTN_FIRE) !== 0;
    s.focusHeld = (mask & BTN_FOCUS) !== 0;
    s.empPressed = (rising & BTN_EMP) !== 0;
    s.prevWeaponPressed = (rising & BTN_PREV_WEAPON) !== 0;
    s.nextWeaponPressed = (rising & BTN_NEXT_WEAPON) !== 0;
    s.coinPressed = (rising & BTN_COIN) !== 0;
    s.pausePressed = (rising & BTN_PAUSE) !== 0;
    s.confirmPressed = (rising & BTN_CONFIRM) !== 0;
    s.cancelPressed = (rising & BTN_CANCEL) !== 0;
    s.highScoresPressed = (rising & BTN_HIGHSCORES) !== 0;
    s.navUp = (rising & NAV_UP) !== 0 || (repeatPulse && (curNav & NAV_UP) !== 0);
    s.navDown = (rising & NAV_DOWN) !== 0 || (repeatPulse && (curNav & NAV_DOWN) !== 0);
    s.navLeft = (rising & NAV_LEFT) !== 0 || (repeatPulse && (curNav & NAV_LEFT) !== 0);
    s.navRight = (rising & NAV_RIGHT) !== 0 || (repeatPulse && (curNav & NAV_RIGHT) !== 0);

    return s;
  }

  /**
   * Triggers gentle dual-rumble haptic feedback on supported controllers (best-effort, never throws).
   */
  public rumble(weakMagnitude: number, strongMagnitude: number, durationMs: number): void {
    if (
      this.activePadIndex === null ||
      typeof navigator === 'undefined' ||
      typeof navigator.getGamepads !== 'function'
    ) {
      return;
    }
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (now - this.lastRumbleAt < 45) return;
    this.lastRumbleAt = now;

    try {
      const pads = navigator.getGamepads();
      const pad = pads ? (pads[this.activePadIndex] as GamepadLike | null) : null;
      const actuator = pad?.vibrationActuator;
      if (actuator && typeof actuator.playEffect === 'function') {
        const res = actuator.playEffect('dual-rumble', {
          startDelay: 0,
          duration: Math.max(20, Math.min(400, durationMs)),
          weakMagnitude: Math.max(0, Math.min(1, weakMagnitude)),
          strongMagnitude: Math.max(0, Math.min(1, strongMagnitude)),
        });
        if (res && typeof (res as Promise<unknown>).catch === 'function') {
          (res as Promise<unknown>).catch(() => {});
        }
      }
    } catch {
      // Ignore unsupported vibration implementations
    }
  }
}
