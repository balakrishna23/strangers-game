// Input: turns keys and mouse buttons into game actions (walk, use, hum, menu).
// The game only ever asks about actions, never about raw keys.

const KEY_ACTIONS = {
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
  KeyE: 'use', Space: 'use', Enter: 'use',
  KeyH: 'hum',
  Digit1: 'one', Numpad1: 'one',
  Digit2: 'two', Numpad2: 'two',
  Escape: 'menu',
  F2: 'dev',
};

export function actionForKey(code) {
  return KEY_ACTIONS[code] || null;
}

// Walking direction from which actions are held: -1, 0 or 1.
export function walkAxis(held) {
  return (held.has('right') ? 1 : 0) - (held.has('left') ? 1 : 0);
}

export class Input {
  constructor(target) {
    this.held = new Set();      // actions held down right now
    this.pressed = new Set();   // actions pressed since the last frame (edges)
    this.clicks = [];           // left clicks since the last frame, in canvas pixels
    this.rightHeld = false;
    this.moveX = 0;             // sideways mouse movement since it was last read (CSS pixels)
    this.target = target;

    window.addEventListener('keydown', (e) => {
      const a = actionForKey(e.code);
      if (!a) return;
      if (a === 'use' && document.activeElement && document.activeElement.tagName === 'BUTTON') return;
      e.preventDefault();
      if (!e.repeat) this.pressed.add(a);
      this.held.add(a);
    });
    window.addEventListener('keyup', (e) => {
      const a = actionForKey(e.code);
      if (a) this.held.delete(a);
    });
    target.addEventListener('pointerdown', (e) => {
      const r = target.getBoundingClientRect();
      const px = ((e.clientX - r.left) / r.width) * target.width;
      const py = ((e.clientY - r.top) / r.height) * target.height;
      if (e.button === 0) { this.clicks.push({ px, py }); this.held.add('usePointer'); }
      if (e.button === 2) { this.rightHeld = true; this.held.add('hum'); }
    });
    target.addEventListener('pointermove', (e) => { this.moveX += e.movementX || 0; });
    window.addEventListener('pointerup', (e) => {
      if (e.button === 0) this.held.delete('usePointer');
      if (e.button === 2) { this.rightHeld = false; this.held.delete('hum'); }
    });
    window.addEventListener('pointercancel', () => this.releaseAll());
    target.addEventListener('contextmenu', (e) => e.preventDefault());
    // Switching tabs or clicking away lets go of everything, so nothing stays held.
    window.addEventListener('blur', () => this.releaseAll());
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState !== 'visible') this.releaseAll();
    });
  }

  consume(action) {
    if (this.pressed.has(action)) { this.pressed.delete(action); return true; }
    return false;
  }

  takeClicks() {
    const c = this.clicks;
    this.clicks = [];
    return c;
  }

  takeMoveX() {
    const m = this.moveX;
    this.moveX = 0;
    return m;
  }

  axis() { return walkAxis(this.held); }
  isHeld(action) {
    if (action === 'use') return this.held.has('use') || this.held.has('usePointer');
    return this.held.has(action);
  }

  endFrame() { this.pressed.clear(); }

  releaseAll() {
    this.held.clear();
    this.pressed.clear();
    this.clicks = [];
    this.rightHeld = false;
    this.moveX = 0;
  }
}
