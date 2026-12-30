// The screens around the chapters: title, content note, chapter cards, pause with
// settings, and the end.
// Plain buttons, so they work with the keyboard, the mouse and screen readers.

const CONTENT_NOTE =
  'This story is about dementia, the end of a life, feeding tubes, and a choice about dying. ' +
  'It has no graphic detail. You can pause at any time with Esc, or the Pause button in the corner.';

const CLOSING =
  'If this story touched something in your own life, it may help to talk to someone you trust, ' +
  'or to a local support service.';

const TELL_THEM = 'If someone shared this with you, tell them what you felt, and anywhere you got lost.';

export class Menus {
  constructor(root, { onSend, getSettings, setSettings }) {
    this.root = root;
    this.onSend = onSend;
    this.getSettings = getSettings;
    this.setSettings = setSettings;
    this.screen = document.createElement('div');
    this.screen.className = 'screen';
    this.screen.hidden = true;
    root.appendChild(this.screen);

    // The way to pause with the mouse alone. The keyboard has Esc, so Tab skips this, and it
    // never takes focus: a focused button would swallow E and Space.
    this.pauseButton = button('Pause', () => this.onSend('pause'), 'pause-button');
    this.pauseButton.tabIndex = -1;
    this.pauseButton.hidden = true;
    this.pauseButton.addEventListener('mousedown', (e) => e.preventDefault());
    root.appendChild(this.pauseButton);
  }

  showPauseButton(on) { this.pauseButton.hidden = !on; }

  hide() {
    this.screen.hidden = true;
    this.screen.replaceChildren();
  }

  build(cls, parts) {
    this.screen.className = `screen ${cls}`;
    this.screen.replaceChildren(...parts);
    this.screen.hidden = false;
    const first = this.screen.querySelector('button');
    if (first) first.focus({ preventScroll: true });
  }

  // next: { n, title } when there is a saved chapter to carry on from, else null.
  title(next) {
    const parts = [el('h1', 'Strangers'), el('p', 'A story in four chapters', 'sub')];
    if (next) {
      parts.push(button(`Carry on: Chapter ${next.n}, ${next.title}`, () => this.onSend('carryOn')));
      parts.push(button('Begin again', () => this.onSend('begin'), 'quiet'));
    } else {
      parts.push(button('Begin', () => this.onSend('begin')));
    }
    parts.push(this.settingsBlock());
    this.build('title', parts);
  }

  note() {
    this.build('note', [
      el('h2', 'Before you begin'),
      el('p', CONTENT_NOTE),
      el('p', 'Walk: A and D, or click the floor. Use: E, or click a thing. Some moments ask you to hold E or the mouse button. Hum: hold H, or the right mouse button.', 'small'),
      button('Continue', () => this.onSend('continue')),
    ]);
  }

  // The card before each chapter.
  between(n, title, when) {
    this.build('between', [
      el('p', `Chapter ${n}`, 'num'),
      el('h2', title),
      el('p', when, 'sub'),
      button('Continue', () => this.onSend('continue')),
    ]);
  }

  pause() {
    this.build('pause', [
      el('h2', 'Paused'),
      button('Resume', () => this.onSend('resume')),
      this.settingsBlock(),
      button('Quit to title', () => this.onSend('quit'), 'quiet'),
    ]);
  }

  // After chapter 4. Both endings were hers to choose; the card says the same for both.
  ending() {
    this.build('credits', [
      el('h1', 'Strangers'),
      el('p', 'She chose while she was still herself.'),
      el('p', 'Thank you for playing.', 'sub'),
      el('p', CLOSING, 'small'),
      el('p', TELL_THEM, 'small'),
      button('Play again', () => this.onSend('replay')),
      button('Title', () => this.onSend('toTitle'), 'quiet'),
    ]);
  }

  settingsBlock() {
    const s = this.getSettings();
    const box = document.createElement('div');
    box.className = 'settings';
    box.append(
      check('Always show full words', s.fullWords, (v) => this.setSettings({ fullWords: v })),
      check('Reduce motion', s.reduceMotion, (v) => this.setSettings({ reduceMotion: v })),
      choice('Text size', [['Normal', 1], ['Large', 1.25], ['Larger', 1.5]], s.textScale, (v) => this.setSettings({ textScale: v })),
      range('Volume', s.volume, (v) => this.setSettings({ volume: v })),
    );
    return box;
  }
}

function el(tag, text, cls) {
  const e = document.createElement(tag);
  e.textContent = text;
  if (cls) e.className = cls;
  return e;
}

function button(text, onClick, cls) {
  const b = el('button', text, cls);
  b.type = 'button';
  b.addEventListener('click', onClick);
  return b;
}

function check(text, value, onChange) {
  const label = document.createElement('label');
  const input = document.createElement('input');
  input.type = 'checkbox';
  input.checked = value;
  input.addEventListener('change', () => onChange(input.checked));
  label.append(input, ' ', text);
  return label;
}

function choice(text, options, value, onChange) {
  const label = document.createElement('label');
  const sel = document.createElement('select');
  for (const [name, v] of options) {
    const o = document.createElement('option');
    o.value = String(v);
    o.textContent = name;
    if (v === value) o.selected = true;
    sel.appendChild(o);
  }
  sel.addEventListener('change', () => onChange(Number(sel.value)));
  label.append(text, ' ', sel);
  return label;
}

function range(text, value, onChange) {
  const label = document.createElement('label');
  const input = document.createElement('input');
  input.type = 'range';
  input.min = '0';
  input.max = '1';
  input.step = '0.05';
  input.value = String(value);
  input.addEventListener('input', () => onChange(Number(input.value)));
  label.append(text, ' ', input);
  return label;
}
