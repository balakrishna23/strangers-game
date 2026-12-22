// The stage every chapter is played on: the machinery that does not change from one
// chapter to the next.
//
// A chapter is a script of small steps (see script.js). Each step waits for something
// (time, a line, the player) and moves on. The stage runs the script, places the two
// bodies, reads the input, keeps the drift, follows hands and eyes, moves the camera and
// draws everything through the Press.
//
// Each chapter extends this class and fills in: its house, sections and scenes, where
// everyone starts (placeFor), its clock and drift, its camera, and what it draws.
//
// No fail states: every path reaches the end, and waiting is always allowed.

import { TUNING, INKS } from '../tuning.js';
import { decaySpike, approach } from '../systems/drift.js';
import { keyAlpha, holeActive, stopAtHoles } from '../systems/contrast.js';
import { T, S, R as Rot, mul } from '../core/mat.js';
import { buildThings, blanketShape } from '../world/things.js';
import { buildProps } from '../world/house.js';
import { toPath, toLine } from '../press/shapes.js';
import { Body } from '../people/body.js';
import { herSpec } from '../people/her.js';
import { sonSpec } from '../people/son.js';
import { lineSeconds } from '../ui/text.js';
import { PHRASE_A, phraseSeconds } from '../core/audio.js';
import { wait, lerp, smooth } from './script.js';

export const LANE = TUNING.world.laneY;
const D = TUNING.drift;

export class Stage {
  constructor({ press, sound, lines, speech, input, settings, hint, onDone, save, paper, choices }) {
    this.press = press;
    this.sound = sound;
    this.lines = lines;
    this.speech = speech;
    this.input = input;
    this.settings = settings;
    this.onDone = onDone;
    this.save = save || { facts: {} };
    this.paperCard = paper || null;
    this.choicesUI = choices || null;
    this.hint = (html) => { this.hintText = html; hint(html); };
    this.props = buildProps();
    this.things = buildThings();
    this.devDrift = null;
    this.showOutlines = false;
    this.targets = [];
    this.holes = [];
    this.bakeArea = {};
    this.her = new Body(herSpec(), { x: 0, y: LANE, facing: 1, pose: 'stand', speed: TUNING.walk.her });
    this.son = new Body(sonSpec(), { x: 0, y: LANE, facing: -1, pose: 'stand', speed: TUNING.walk.son });
    this.her.onStep = () => this.sound.step(true);
    this.son.onStep = () => this.sound.step(false);
  }

  // Draw the still house into the ink layers. Called once when the chapter starts.
  bake() {
    this.press.bake(this.house.pieces, this.house.width, this.bakeArea);
  }

  release() {
    this.sound.stopAll();
    this.speech.hide();
    this.hint(null);
    if (this.paperCard) this.paperCard.hide();
    if (this.choicesUI) this.choicesUI.hide();
    this.press.release();
  }

  start(section = this.sections[0]) {
    this.sound.stopAll();
    this.speech.hide();
    this.hint(null);
    if (this.paperCard) this.paperCard.hide();
    if (this.choicesUI) this.choicesUI.hide();
    this.choices = null;
    this.section = section;
    this.elapsed = 0;
    this.spike = 0;
    this.humDip = 0;
    this.events = [];
    this.pendingUse = null;
    this.keyWalking = false;
    this.barkUntil = 0;
    this.hintTimer = 0;
    this.control = { walk: false, use: false, hum: false, targets: new Set() };
    this.advance = false;
    this.speaking = null;
    this.song = null;
    this.humming = false;
    this.once = new Set();
    this.fade = 1;
    this.fadeTarget = 0;
    this.fadeRate = 0.45;
    this.fadeColor = INKS.dark;
    this.night = 0;
    this.nightTarget = 0;
    this.facts = {};
    this.finished = false;
    this.camY = 0;
    this.reach = { herN: null, herF: null, sonN: null, sonF: null };
    this.looks = { her: null, son: null };
    this.held = { herN: null, herF: null, sonN: null, sonF: null };
    this.blanket = { from: 'over', to: 'over', t: 1 };
    this.bag = 'none';
    for (const b of [this.her, this.son]) {
      b.stop();
      b.extra = { lean: 0, hunch: 0, neck: 0, head: 0, tilt: 0 };
      b.eyesClosed = false;
      b.talking = false;
      b.transRate = 1;
    }
    this.son.speed = TUNING.walk.son;
    this.her.speed = TUNING.walk.her;
    this.resetChapter(section);
    this.placeFor(section);
    this.her.update(0);
    this.son.update(0);
    this.drift = this.devDrift ?? this.computeDriftNow();
    this.camX = this.camTargetX();
    this.runner = this.run(section);
    this.cur = null;
    this.step(undefined);
  }

  // Hooks each chapter fills in.
  resetChapter() {}
  placeFor() {}
  updateClock() {}
  chapterUpdate() {}
  computeDriftNow() { return 0; }
  camTargetX() { return 0; }
  paperColor() { return TUNING.paper.day; }
  drawScene() {}
  debugExtra() { return {}; }
  speakerPoint() { return null; }

  // Put a body somewhere, in a pose, at once.
  place(b, pose, x, facing, opts = {}) {
    b.x = x;
    b.facing = facing;
    b.snapPose(pose, opts);
  }

  // ---------- The script ----------

  *run(section) {
    const from = Math.max(0, this.sections.indexOf(section));
    for (let i = from; i < this.sections.length; i++) {
      this.section = this.sections[i];
      yield* this.scenes[this.sections[i]](this);
    }
    this.finished = true;
    this.onDone(this.facts);
  }

  *say(knot) {
    for (const line of this.lines.knot(knot)) {
      this.speaking = line;
      this.speech.show(line);
      this.her.talking = line.who === 'her';
      this.son.talking = line.who === 'son';
      const dur = lineSeconds(line.text) * (line.who === 'note' ? 1.4 : 1);
      let t = 0;
      this.advance = false;
      yield { tick: (dt) => { t += dt; return t >= dur || (this.advance && t > 0.3); } };
      this.advance = false;
      this.her.talking = this.son.talking = false;
    }
    this.speaking = null;
    this.speech.hide();
    yield wait(0.2);
  }

  // A paper from the ink file: the first line is its heading, the rest are its lines.
  doc(knot, extra = {}) {
    const lines = this.lines.knot(knot).map((l) => l.text);
    return { heading: lines[0], lines: lines.slice(1), ...extra };
  }

  // A line that shows without stopping the script (it goes when its time is up).
  bark(knot) {
    const l = this.lines.knot(knot)[0];
    if (!l) return;
    this.speech.show(l);
    this.barkUntil = this.elapsed + lineSeconds(l.text);
  }

  nextEvent(ids) {
    const w = {
      value: null,
      tick: () => {
        const i = this.events.findIndex((e) => !ids || ids.includes(e));
        if (i < 0) return false;
        w.value = this.events.splice(i, 1)[0];
        return true;
      },
    };
    return w;
  }

  setControl(walk, use, targets = [], hum = false) {
    this.control = { walk, use, hum, targets: new Set(targets) };
    this.events = this.events.filter((e) => this.control.targets.has(e) || e === 'halt');
    if (!walk) { this.keyWalking = false; }
  }

  // Hold E (or the mouse button) to do something. `step(progress, held, dt)` runs each
  // frame. Never a fail: with `giveUp`, that many seconds of not holding ends it (false).
  *hold(secs, hintHtml, { step, giveUp = 0 } = {}) {
    this.hint(hintHtml);
    let p = 0, idle = 0, ok = true;
    yield {
      tick: (dt) => {
        const held = this.input.isHeld('use') && !this.speaking;
        if (held) { p = Math.min(1, p + dt / secs); idle = 0; } else idle += dt;
        if (step) step(p, held, dt);
        if (p >= 1) return true;
        if (giveUp && idle >= giveUp) { ok = false; return true; }
        return false;
      },
    };
    this.hint(null);
    return ok;
  }

  // Hold to move a body into a pose: it moves while held and eases back a little if let go.
  *holdPose(body, pose, opts, secs, hintHtml, onProgress) {
    body.setPose(pose, opts, secs);
    body.transRate = 0;
    this.hint(hintHtml);
    yield {
      tick: () => {
        const held = this.input.isHeld('use') && !this.speaking;
        body.transRate = held ? 1 : -0.35;
        if (onProgress) onProgress(body.poseProgress, held);
        return !body.trans;
      },
    };
    body.transRate = 1;
    this.hint(null);
  }

  // Tell a hand where to go: a point, a function giving a point each frame, or null.
  reachTo(who, side, target) { this.reach[who + side] = target; }
  look(who, target) { this.looks[who] = target; }

  // Press E (or click) once.
  *tap(hintHtml, id = 'act') {
    this.setControl(false, true, [id]);
    this.hint(hintHtml);
    yield this.nextEvent([id]);
    this.hint(null);
    this.setControl(false, false);
  }

  // Pick one of several things to say: A / D and E, 1 / 2, or a click on the line.
  // options: [{ id, text }]. Returns the id picked.
  *choose(options) {
    this.speech.hide();
    this.choiceMade = null;
    this.choices = options;
    if (this.choicesUI) this.choicesUI.show(options.map((o) => o.text), (i) => { this.choiceMade = options[i].id; });
    this.hint('<kbd>A</kbd><kbd>D</kbd> to choose, <kbd>E</kbd> to say it, or click');
    yield { tick: () => this.choiceMade !== null };
    this.hint(null);
    const picked = this.choiceMade;
    this.choices = null;
    return picked;
  }

  choiceInput(input, use) {
    const ui = this.choicesUI;
    if (!ui) return;
    if (input.consume('left')) ui.move(-1);
    if (input.consume('right')) ui.move(1);
    if (input.consume('one')) ui.pick(0);
    else if (input.consume('two')) ui.pick(1);
    else if (use) ui.pick();
  }

  // Move something over a few seconds: fn(eased 0..1) each frame.
  tween(secs, fn) {
    let t = 0;
    return { tick: (dt) => { t += dt; fn(smooth(Math.min(1, t / secs))); return t >= secs; } };
  }

  cough(big) {
    this.sound.cough(big);
    this.spike = Math.max(this.spike, big ? D.coughSpike : D.coughSpike * 0.35);
  }

  // The song: he hums the first half `times` times. She can hum along.
  // With `who: 'her'` she leads, and `phrase` picks which half.
  startSong(times = 2, { phrase = PHRASE_A, lead = 'son', herLevel = 0, detune = 0 } = {}) {
    const s = this.sound;
    const len = phraseSeconds(phrase);
    const useAudio = !!s.ctx;
    const start = (useAudio ? s.now : this.elapsed) + 0.4;
    if (useAudio) {
      if (lead === 'son') s.voice('son', -1, 1);
      s.voice('her', 0, herLevel, detune);
      for (let k = 0; k < times; k++) {
        if (lead === 'son') s.sing('son', phrase, start + len * k, { octave: -1, loud: 0.2 });
        s.sing('her', phrase, start + len * k, { octave: 0, loud: 0.13 });
      }
    }
    this.song = { start, end: start + len * times, useAudio, total: 0, hummed: 0 };
  }

  songNow() {
    if (!this.song) return 0;
    return this.song.useAudio ? this.sound.now : this.elapsed;
  }

  songOver() { return !this.song || this.songNow() >= this.song.end; }

  // Stop the song and say what share of it she hummed along to.
  stopSong() {
    const share = this.song && this.song.total > 0 ? this.song.hummed / this.song.total : 0;
    this.sound.gate('her', false);
    this.sound.stopVoice('son');
    this.sound.stopVoice('her');
    this.song = null;
    this.humming = false;
    return share;
  }

  step(value) {
    const r = this.runner.next(value);
    this.cur = r.done ? null : r.value;
  }

  // ---------- Each frame ----------

  update(dt) {
    if (!this.runner) return;
    this.elapsed += dt;
    this.handleInput(dt);
    this.updateClock(dt);

    this.spike = decaySpike(this.spike, dt, D.coughSpike, D.coughDecay);
    const songOn = !!this.song && this.songNow() >= this.song.start;
    const dipTarget = (songOn ? D.songDip : 0) + (this.humming ? D.humDip : 0);
    const rate = dipTarget > this.humDip ? D.humRate : D.humRate / 8;
    this.humDip = approach(this.humDip, dipTarget, rate, dt);
    this.drift = this.devDrift ?? this.computeDriftNow();

    if (this.song && songOn && this.songNow() < this.song.end) {
      this.song.total += dt;
      if (this.humming) this.song.hummed += dt;
    }

    // Hands and eyes that follow something.
    const pt = (v) => (typeof v === 'function' ? v() : v);
    for (const side of ['N', 'F']) {
      this.her.setReach(side, pt(this.reach['her' + side]));
      this.son.setReach(side, pt(this.reach['son' + side]));
    }
    this.her.lookAt = pt(this.looks.her);
    this.son.lookAt = pt(this.looks.son);

    // Walking, with dark patches on the floor read as holes.
    const holes = holeActive(this.drift, D.hole);
    const minX = 30, maxX = this.house.width - 30;
    this.her.update(dt, (from, to) => stopAtHoles(from, Math.min(maxX, Math.max(minX, to)), this.holes, holes, 8));
    this.son.update(dt);
    if (this.blanket.t < 1) this.blanket.t = Math.min(1, this.blanket.t + dt / 0.8);

    // Arriving at something she was sent to use.
    if (this.pendingUse && this.her.arrived) {
      const t = this.targets.find((x) => x.id === this.pendingUse);
      this.pendingUse = null;
      if (t && this.control.targets.has(t.id)) this.fire(t);
    }

    this.chapterUpdate(dt);

    if (this.barkUntil && this.elapsed > this.barkUntil && !this.speaking) {
      this.barkUntil = 0;
      this.speech.hide();
    }

    // The fades.
    this.fade = approach(this.fade, this.fadeTarget, this.fadeRate, dt);
    this.night = approach(this.night, this.nightTarget, 0.35, dt);

    // Run the script until it has to wait.
    let guard = 0;
    while (this.cur && this.cur.tick(dt) && guard++ < 50) {
      this.step(this.cur.value);
      dt = 0;
    }

    // Camera.
    const target = this.camTargetX();
    this.camX += (target - this.camX) * (1 - Math.exp(-2.5 * Math.max(dt, 1 / 60)));
  }

  handleInput() {
    const input = this.input;
    const c = this.control;
    // Hum.
    const wantHum = c.hum && input.isHeld('hum');
    if (wantHum !== this.humming) {
      this.humming = wantHum;
      this.sound.gate('her', wantHum);
    }
    const use = input.consume('use');
    const clicks = input.takeClicks();

    // A choice on screen: the choice UI takes the keys and clicks.
    if (this.choices) {
      if (this.choiceInput) this.choiceInput(input, use, clicks);
      return;
    }

    // A line on screen: use (or a click, when she can't walk) moves it on.
    if (this.speaking && (use || (!c.walk && clicks.length))) {
      this.advance = true;
      if (!c.walk) return;
    }

    // A single thing to do (take the spoon, take the tablets...): E or a click anywhere.
    if (c.use && !c.walk && c.targets.size === 1) {
      const [id] = c.targets;
      if (use || clicks.length) this.events.push(id);
      return;
    }

    if (c.walk) {
      let axis = input.axis();
      if (this.haltLock && axis !== this.haltLock) this.haltLock = 0;
      if (this.haltLock && axis === this.haltLock) axis = 0;
      if (axis !== 0) {
        this.her.walkTo(this.her.x + axis * 40);
        this.keyWalking = true;
        this.pendingUse = null;
      } else if (this.keyWalking) {
        this.keyWalking = false;
        this.her.stop();
      }
      for (const click of clicks) this.clickAt(click);
    } else if (c.use && clicks.length) {
      // She can't walk, but she can still reach for something in reach.
      for (const click of clicks) {
        const t = this.targetAt(click);
        if (t) { this.fire(t); break; }
      }
    }
    if (c.use && use && !this.speaking) {
      const t = this.nearestTarget();
      if (t) this.useTarget(t);
    }
  }

  targetAt({ px, py }) {
    const [wx, wy] = this.press.toWorld(px, py);
    return this.targets.find((x) => this.control.targets.has(x.id) && wx >= x.box[0] && wx <= x.box[2] && wy >= x.box[1] && wy <= x.box[3]);
  }

  clickAt(click) {
    const t = this.targetAt(click);
    if (t && this.control.use) { this.useTarget(t); return; }
    const [wx, wy] = this.press.toWorld(click.px, click.py);
    if (wy > 300) {
      this.pendingUse = null;
      this.her.walkTo(Math.max(30, Math.min(this.house.width - 30, wx)));
    }
  }

  nearestTarget() {
    let best = null, bestD = Infinity;
    for (const t of this.targets) {
      if (!this.control.targets.has(t.id)) continue;
      const d = Math.abs(this.her.x - t.at);
      if (d <= t.range && d < bestD) { best = t; bestD = d; }
    }
    return best;
  }

  useTarget(t) {
    if (!this.control.walk || Math.abs(this.her.x - t.at) < 2) { this.fire(t); return; }
    this.pendingUse = t.id;
    this.her.walkTo(t.at);
  }

  fire(t) {
    if (this.control.walk) {
      const cx = (t.box[0] + t.box[2]) / 2;
      if (Math.abs(cx - this.her.x) > 4) this.her.facing = cx > this.her.x ? 1 : -1;
    }
    this.events.push(t.id);
  }

  hintFor() {
    if (!this.control.use || this.speaking || !this.control.walk) return null;
    const t = this.nearestTarget();
    return t ? `<kbd>E</kbd> ${t.label}` : null;
  }

  // ---------- Things in hands ----------

  // A matrix for a thing held in a hand.
  heldMatrix(body, side, name) {
    const [gx, gy] = body.point('grip' + side);
    const f = body.facing;
    switch (name) {
      case 'spoon': return mul(T(gx, gy), S(f, 1));
      // Her own spoon, and toothbrushes, point back toward the face.
      case 'selfSpoon': return mul(T(gx, gy), mul(S(-f, 1), Rot(this.herSpoonTilt || 0)));
      case 'toothbrush': return mul(T(gx, gy), S(-f, 1));
      case 'hairbrush': return mul(T(gx, gy), mul(S(f, 1), Rot(0.6)));
      case 'tablets': return T(gx, gy - 3);
      case 'bowl': return T(gx + f * 3, gy - 1);
      case 'glass': return T(gx, gy + 8);
      case 'plate': return T(gx, gy + 4);
      case 'note': return mul(T(gx + f * 4, gy - 6), S(f, 1));
      case 'paper': return mul(T(gx + f * 6, gy - 4), S(f, 1));
      case 'pen': return mul(T(gx, gy), mul(S(f, 1), Rot(-0.5)));
      case 'needle': return mul(T(gx, gy), mul(S(f, 1), Rot(-0.9)));
      default: return T(gx, gy);
    }
  }

  pushHeld(items, body, side, name) {
    if (!name) return;
    const m = this.heldMatrix(body, side, name);
    const th = this.things;
    const P = this.props;
    const add = (part) => items.push({ ...part, m, outlineAlpha: 1 });
    if (name === 'spoon' || name === 'selfSpoon') {
      th.spoon.forEach(add);
      const full = name === 'spoon' ? this.spoonOn === 'full' : this.herSpoonFull;
      if (full) add(th.spoonFood);
    } else if (name === 'toothbrush') th.toothbrush.forEach(add);
    else if (name === 'hairbrush') th.hairbrush.forEach(add);
    else if (name === 'tablets') add(th.tablets);
    else if (name === 'bowl') { add(th.bowl); add(th.porridge); }
    else if (name === 'glass') th.glass.forEach(add);
    else if (name === 'plate') {
      add(P.darkPlate);
      if (this.plate === 'held') items.push({ ...P.darkFood, m: mul(m, T(0, -2)), outlineAlpha: 1 });
    } else if (th[name]) {
      (Array.isArray(th[name]) ? th[name] : [th[name]]).forEach(add);
    }
  }

  pushBag(items, m) {
    const P = this.props;
    items.push({ ...P.bagHandle, m, outlineAlpha: 1 });
    items.push({ ...P.bag, m, outlineAlpha: 1 });
    items.push({ ...P.bagClasp, m, outlineAlpha: 1 });
  }

  pushBlanket(items) {
    const b = this.blanket;
    const A = blanketShape(b.from, this.her, this.mattress);
    const B = blanketShape(b.to, this.her, this.mattress);
    const pts = A.map((p, i) => [lerp(p[0], B[i][0], b.t), lerp(p[1], B[i][1], b.t)]);
    items.push({ ink: 'light', path: toPath(pts), m: null, outline: true, outlineAlpha: 1 });
    // A fold line along the top edge.
    items.push({ ink: 'dark', path: toLine([pts[0], pts[1], pts[2], pts[3]].map((p) => [p[0], p[1] + 5])), m: null, stroke: 0.5 });
  }

  setBlanket(state) {
    const cur = this.blanket.t >= 1 ? this.blanket.to : this.blanket.from;
    this.blanket = { from: cur, to: state, t: 0 };
  }

  // Her, or him, with what they hold. Far-hand things go behind the body, near-hand in front.
  pushBody(items, who) {
    const b = this[who];
    this.pushHeld(items, b, 'F', this.held[who + 'F']);
    b.items(items);
    this.pushHeld(items, b, 'N', this.held[who + 'N']);
  }

  // ---------- Drawing ----------

  render() {
    if (!this.runner) return;
    const items = [];
    this.drawScene(items);
    this.press.frame({
      camX: this.camX,
      camY: this.camY,
      drift: this.drift,
      paper: this.paperColor(),
      keyAlpha: this.showOutlines ? 1 : keyAlpha(this.drift),
      items,
      marks: true,
    });

    // Fades: to dark between moments; night at the end.
    const ctx = this.press.ctx;
    const shade = Math.max(this.fade, this.night * 0.93);
    if (shade > 0.001) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = shade;
      ctx.fillStyle = this.night > this.fade ? '#10151b' : this.fadeColor;
      ctx.fillRect(0, 0, this.press.W, this.press.H);
      ctx.globalAlpha = 1;
    }
  }

  // Where to put a speech card for the current line (CSS pixels).
  speechAnchor() {
    const line = this.speaking || this.speech.line;
    if (!line) return null;
    let w;
    if (line.who === 'son') { const [x, y] = this.son.point('top'); w = [x, y - 16]; }
    else if (line.who === 'her') { const [x, y] = this.her.point('top'); w = [x, y - 14]; }
    else w = this.speakerPoint(line.who);
    if (!w) return null;
    const [px, py] = this.press.toScreen(w[0], w[1]);
    const k = window.innerWidth / this.press.W;
    return [px * k, py * k];
  }

  // For the dev panel and the smoke test.
  debug() {
    const r = (v) => Math.round(v * 1000) / 1000;
    return {
      chapter: this.number,
      section: this.section,
      drift: r(this.drift),
      held: { ...this.held },
      her: { x: Math.round(this.her.x), pose: this.her.pose, style: { ...this.her.style } },
      son: { x: Math.round(this.son.x), pose: this.son.pose },
      speaking: this.speaking ? this.speaking.text : null,
      hint: this.hintText || null,
      choices: this.choices ? this.choices.map((c) => c.text) : null,
      control: { walk: this.control.walk, use: this.control.use, hum: this.control.hum, targets: [...this.control.targets] },
      targets: this.targets.filter((t) => this.control.targets.has(t.id)).map((t) => ({ id: t.id, at: t.at })),
      fade: r(this.fade),
      facts: this.facts,
      finished: this.finished,
      ...this.debugExtra(),
    };
  }
}
