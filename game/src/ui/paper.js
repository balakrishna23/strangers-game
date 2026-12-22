// The paper, seen up close: the clinic letter, her list, the paper she writes and signs,
// her mother's hands (a memory), and in chapter 4 the copy from the handbag lining.
//
// It is drawn in the same few inks as the house, each ink nudged by the drift, so it
// belongs to the same print. While she signs, the mouse can draw on it; holding E signs
// for her instead, so the keyboard alone is enough.

import { INKS, TUNING } from '../tuning.js';

const FONT = "'Atkinson Hyperlegible', system-ui, sans-serif";

export class PaperCard {
  constructor(root) {
    this.cv = document.createElement('canvas');
    this.cv.className = 'paper';
    this.cv.hidden = true;
    this.cv.setAttribute('aria-hidden', 'true');
    root.prepend(this.cv);
    this.g = this.cv.getContext('2d');
    this.doc = null;
    this.strokes = [];
    this.live = null;
    this.signing = false;
    this.cv.addEventListener('pointerdown', (e) => this.down(e));
    this.cv.addEventListener('pointermove', (e) => this.move(e));
    window.addEventListener('pointerup', () => this.up());
    window.addEventListener('pointercancel', () => this.up());
  }

  get visible() { return !!this.doc; }

  // doc: { kind, heading, lines: [text], signLabel, witnesses: 0..2 }
  open(doc) {
    this.doc = { shown: Infinity, witnessP: [0, 0], ...doc };
    this.strokes = doc.signature ? doc.signature.map((s) => s.slice()) : [];
    this.signing = false;
    this.cv.hidden = false;
    this.cv.style.pointerEvents = 'none';
    this.layout = null;
  }

  hide() {
    this.doc = null;
    this.signing = false;
    this.cv.hidden = true;
    this.cv.style.pointerEvents = 'none';
  }

  // How many letters of the body there are, and how many to show (for writing it out).
  get totalChars() { return this.doc ? this.doc.lines.join('').length : 0; }
  setShown(n) { if (this.doc) this.doc.shown = n; }

  // ---------- Signing ----------

  beginSigning() {
    this.signing = true;
    this.cv.style.pointerEvents = 'auto';
    this.cv.style.cursor = 'crosshair';
  }

  endSigning() {
    this.signing = false;
    this.cv.style.pointerEvents = 'none';
    this.cv.style.cursor = '';
  }

  // Enough ink to count as a signature.
  get signed() {
    let len = 0;
    for (const s of this.strokes) for (let i = 1; i < s.length; i++) len += Math.hypot(s[i][0] - s[i - 1][0], s[i][1] - s[i - 1][1]);
    return len > 1.2;
  }

  // The signature, rounded small enough to save.
  get signature() {
    let budget = 400;
    const out = [];
    for (const s of this.strokes) {
      if (budget <= 0) break;
      const step = Math.max(1, Math.ceil(s.length / budget));
      const kept = s.filter((_, i) => i % step === 0).map(([x, y]) => [Math.round(x * 1000) / 1000, Math.round(y * 1000) / 1000]);
      budget -= kept.length;
      if (kept.length > 1) out.push(kept);
    }
    return out;
  }

  // Signing with the keyboard: her name, written out as the key is held (p 0..1).
  autoSign(p) {
    const pts = scribble(3, 70);
    const n = Math.max(2, Math.floor(pts.length * p));
    this.strokes = [pts.slice(0, n)];
  }

  witness(i, p) { if (this.doc) this.doc.witnessP[i] = p; }

  toSig(e) {
    const r = this.cv.getBoundingClientRect();
    const L = this.layout;
    if (!L) return null;
    const x = ((e.clientX - r.left) * (this.cv.width / r.width) - L.sig.x) / L.sig.w;
    const y = ((e.clientY - r.top) * (this.cv.height / r.height) - L.sig.y) / L.sig.h;
    return [Math.max(-0.05, Math.min(1.05, x)), Math.max(-0.2, Math.min(1.2, y))];
  }

  down(e) {
    if (!this.signing) return;
    const p = this.toSig(e);
    if (!p) return;
    this.live = [p];
    this.strokes.push(this.live);
    this.cv.setPointerCapture?.(e.pointerId);
  }

  move(e) {
    if (!this.signing || !this.live) return;
    const p = this.toSig(e);
    if (p) this.live.push(p);
  }

  up() { this.live = null; }

  // ---------- Drawing ----------

  size() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const h = Math.round(window.innerHeight * 0.74);
    const w = Math.round(Math.min(window.innerWidth * 0.9, h * 0.74));
    const W = Math.round(w * dpr), H = Math.round(h * dpr);
    if (this.cv.width !== W || this.cv.height !== H) {
      this.cv.width = W;
      this.cv.height = H;
      this.cv.style.width = `${w}px`;
      this.cv.style.height = `${h}px`;
      this.layout = null;
    }
    return [W, H];
  }

  draw(drift) {
    if (!this.doc) return;
    const [W, H] = this.size();
    const g = this.g;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, W, H);
    const u = H / 100; // one unit is 1% of the card's height
    if (!this.layout) this.layout = this.makeLayout(W, H, u);
    // One pass per ink, each nudged by the drift, like the house.
    for (const ink of ['warm', 'light', 'dark']) {
      const [ox, oy] = TUNING.offsets[ink];
      g.setTransform(1, 0, 0, 1, ox * drift * u * 0.9, oy * drift * u * 0.9);
      this.pass(g, ink, W, H, u);
    }
  }

  makeLayout(W, H, u) {
    const d = this.doc;
    const g = this.g;
    const pad = 7 * u;
    const bodySize = (d.kind === 'list' ? 3.3 : 3.0) * u;
    g.font = `${d.kind === 'will' || d.kind === 'copy' || d.kind === 'list' ? 'italic ' : ''}${bodySize}px ${FONT}`;
    const wrapped = [];
    for (const para of d.lines) {
      const words = para.split(' ');
      let line = '';
      for (const w of words) {
        const test = line ? `${line} ${w}` : w;
        if (g.measureText(test).width > W - pad * 2 && line) { wrapped.push(line); line = w; } else line = test;
      }
      wrapped.push(line);
      wrapped.push(null); // a gap between paragraphs
    }
    return {
      pad, bodySize, wrapped,
      sig: { x: pad, y: H - 21 * u, w: (W - pad * 2) * 0.52, h: 11 * u },
      wit: [0, 1].map((i) => ({ x: pad + (W - pad * 2) * 0.58, y: H - (i === 0 ? 24 : 13) * u, w: (W - pad * 2) * 0.42, h: 8 * u })),
    };
  }

  pass(g, ink, W, H, u) {
    const d = this.doc;
    const L = this.layout;
    const color = INKS[ink];
    if (ink === 'warm') {
      // A warm shadow behind the sheet, printed a little off.
      g.fillStyle = color;
      g.fillRect(1.2 * u, -0.8 * u, W - 1.2 * u, H);
      return;
    }
    if (ink === 'light') {
      g.fillStyle = color;
      g.fillRect(0, 0, W - 1.2 * u, H - 0.8 * u);
      return;
    }
    // Dark: the words, lines and ink.
    g.fillStyle = color;
    g.strokeStyle = color;
    g.textBaseline = 'alphabetic';
    if (d.kind === 'memory') { this.drawMemory(g, W, H, u); return; }
    if (d.kind === 'copy') {
      // Folded small for years: two creases.
      g.globalAlpha = 0.25;
      g.lineWidth = 0.25 * u;
      g.beginPath();
      g.moveTo(0, H * 0.34); g.lineTo(W, H * 0.33);
      g.moveTo(0, H * 0.67); g.lineTo(W, H * 0.68);
      g.stroke();
      g.globalAlpha = 1;
    }
    let y = L.pad + 3 * u;
    if (d.heading) {
      g.font = `700 ${4 * u}px ${FONT}`;
      g.fillText(d.heading, L.pad, y);
      y += 7 * u;
    }
    g.font = `${d.kind === 'will' || d.kind === 'copy' || d.kind === 'list' ? 'italic ' : ''}${L.bodySize}px ${FONT}`;
    let left = d.shown;
    for (const line of L.wrapped) {
      if (line === null) { y += L.bodySize * 0.6; continue; }
      if (left <= 0) break;
      const text = line.slice(0, Math.max(0, left));
      g.fillText(text, L.pad, y);
      if (d.struck && d.struck.some((s) => line.startsWith(s))) {
        g.lineWidth = 0.3 * u;
        g.beginPath();
        g.moveTo(L.pad, y - L.bodySize * 0.32);
        g.lineTo(L.pad + g.measureText(text).width, y - L.bodySize * 0.36);
        g.stroke();
      }
      left -= line.length;
      y += L.bodySize * 1.38;
    }
    if (d.signLabel) {
      const s = L.sig;
      g.lineWidth = 0.22 * u;
      g.beginPath();
      g.moveTo(s.x, s.y + s.h); g.lineTo(s.x + s.w, s.y + s.h);
      g.stroke();
      g.font = `${2.2 * u}px ${FONT}`;
      g.fillText(d.signLabel, s.x, s.y + s.h + 3 * u);
      if (this.signing && !this.strokes.length) {
        g.globalAlpha = 0.45;
        g.fillText('Sign here', s.x + 1 * u, s.y + s.h - 2 * u);
        g.globalAlpha = 1;
      }
      this.ink(g, this.strokes, s, u);
      for (let i = 0; i < (d.witnesses || 0); i++) {
        const w = L.wit[i];
        g.lineWidth = 0.22 * u;
        g.beginPath();
        g.moveTo(w.x, w.y + w.h); g.lineTo(w.x + w.w, w.y + w.h);
        g.stroke();
        g.font = `${2.2 * u}px ${FONT}`;
        g.fillText('Witness', w.x, w.y + w.h + 3 * u);
        const p = d.witnessP[i];
        if (p > 0) {
          const pts = scribble(11 + i * 7, 46);
          const n = Math.max(2, Math.floor(pts.length * Math.min(1, p)));
          this.ink(g, [pts.slice(0, n)], w, u);
          if (p < 1) this.hand(g, pts[n - 1], w, u, i);
        }
      }
    }
  }

  // Strokes in signature-box units, drawn as ink.
  ink(g, strokes, box, u) {
    g.lineWidth = 0.42 * u;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    for (const s of strokes) {
      if (s.length < 2) continue;
      g.beginPath();
      g.moveTo(box.x + s[0][0] * box.w, box.y + s[0][1] * box.h);
      for (let i = 1; i < s.length; i++) g.lineTo(box.x + s[i][0] * box.w, box.y + s[i][1] * box.h);
      g.stroke();
    }
  }

  // A stranger's hand coming in from the edge, holding the pen at the point it writes.
  hand(g, pt, box, u, i) {
    const x = box.x + pt[0] * box.w, y = box.y + pt[1] * box.h;
    const ang = i === 0 ? -0.5 : 0.35;
    g.save();
    g.translate(x, y);
    g.rotate(ang);
    g.fillStyle = INKS.dark;
    g.fillRect(4 * u, -2.6 * u, 60 * u, 5.4 * u);               // sleeve, out past the edge
    g.fillStyle = INKS.light;
    g.fillRect(3 * u, -2.4 * u, 2.4 * u, 5 * u);               // cuff
    g.fillStyle = INKS.warm;
    g.beginPath();
    g.ellipse(1.6 * u, 0.4 * u, 3 * u, 2.2 * u, 0, 0, Math.PI * 2); // hand
    g.fill();
    g.strokeStyle = INKS.dark;
    g.lineWidth = 0.7 * u;
    g.beginPath();
    g.moveTo(0, 0); g.lineTo(-3.2 * u, 0.6 * u);                // pen
    g.stroke();
    g.restore();
    g.fillStyle = INKS.dark;
    g.strokeStyle = INKS.dark;
  }

  // Her mother's hands, years ago: soft mitts, tied at the wrists to the bed rail.
  drawMemory(g, W, H, u) {
    const cx = W / 2, cy = H * 0.5;
    g.lineWidth = 0.9 * u;
    g.beginPath();
    g.moveTo(W * 0.08, cy + 9 * u); g.lineTo(W * 0.92, cy + 9 * u);   // the bed rail
    g.stroke();
    for (const s of [-1, 1]) {
      const x = cx + s * 13 * u;
      g.fillStyle = INKS.warm;
      g.fillRect(x - 3.6 * u, cy - 26 * u, 7.2 * u, 22 * u);           // forearm
      g.fillStyle = INKS.dark;
      g.beginPath();
      g.ellipse(x, cy + 1 * u, 6 * u, 8.5 * u, 0, 0, Math.PI * 2);     // a mitt, outlined
      g.lineWidth = 0.6 * u;
      g.stroke();
      g.beginPath();
      g.moveTo(x - 5 * u, cy - 5 * u); g.lineTo(x + 5 * u, cy - 5 * u);  // the tie at the wrist
      g.lineTo(x + s * 2 * u, cy + 9 * u);
      g.stroke();
    }
    g.fillStyle = INKS.dark;
  }
}

// A made-up handwriting line in box units (0..1): loops riding along a baseline.
function scribble(seed, n) {
  let s = seed;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const pts = [];
  const loops = 6 + Math.floor(rnd() * 3);
  const amp = 0.28 + rnd() * 0.12;
  const phase = rnd() * 6;
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const a = t * loops * Math.PI * 2 + phase;
    const x = 0.04 + t * 0.86 + Math.cos(a) * 0.035;
    const y = 0.62 - Math.sin(a) * amp * (0.6 + 0.4 * Math.sin(t * 9 + seed)) - (t < 0.12 ? (0.12 - t) * 2.2 : 0);
    pts.push([x, y]);
  }
  return pts;
}
