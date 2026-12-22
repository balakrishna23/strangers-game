// Chapter 2, "The spoon": one day, from waking to night.
//
// Morning: her son gets her up, helps with her teeth, her buttons, her hair, her tablets,
// and she feeds herself. The day passes. Dusk: he feeds her, she goes looking for home,
// the rug is a hole, he hums, one more spoon, night.
//
// This file is the machinery: placing people, input, the clock, the camera and drawing.
// The scenes themselves are in ch2-morning.js and ch2-dusk.js. Each scene is a script of
// small steps; each step waits for something (time, a line, the player) and moves on.
// Sections can be jumped to from the dev panel.
//
// No fail states: every path reaches the end, and waiting is always allowed.

import { TUNING, INKS } from '../tuning.js';
import { computeDrift, decaySpike, approach, clamp01 } from '../systems/drift.js';
import { visibility, keyAlpha, holeActive, stopAtHoles } from '../systems/contrast.js';
import { T, S, R as Rot, mul } from '../core/mat.js';
import { buildHouse, buildProps, SPOTS, HOLES, TARGETS } from '../world/house.js';
import { buildThings, blanketShape, curtainShapes, lerpPts } from '../world/things.js';
import { toPath, toLine } from '../press/shapes.js';
import { Body } from '../people/body.js';
import { herSpec } from '../people/her.js';
import { sonSpec } from '../people/son.js';
import { lineSeconds } from '../ui/text.js';
import { PHRASE_A, phraseSeconds } from '../core/audio.js';
import { wait, hexRgb, mixRgb, rgbCss } from './script.js';
import { MORNING_SCENES } from './ch2-morning.js';
import { DUSK_SCENES } from './ch2-dusk.js';

export const MORNING = ['wake', 'teeth', 'dress', 'walk', 'hair', 'pills', 'breakfast', 'day'];
export const DUSK = ['table', 'wander', 'rug', 'last'];
export const SECTIONS = [...MORNING, ...DUSK];
const SCENES = { ...MORNING_SCENES, ...DUSK_SCENES };

const LANE = TUNING.world.laneY;
const D = TUNING.drift;
const BED_HIP = SPOTS.mattress.top - 2 - LANE;   // hip height sitting on the bed edge

// Where the day stands if you jump straight to a section.
const CLOCK = {
  wake: 0, teeth: 0.03, dress: 0.05, walk: 0.08, hair: 0.1, pills: 0.12, breakfast: 0.14, day: 0.16,
};
const DUSK_SETUP = {
  table: { spoons: 0, clock: 0 },
  wander: { spoons: 5, clock: 60 },
  rug: { spoons: 5, clock: 150 },
  last: { spoons: 5, clock: 200 },
};

const PAPER = { dawn: hexRgb(TUNING.paper.dawn), day: hexRgb(TUNING.paper.day), night: hexRgb(TUNING.paper.night) };

export class Chapter2 {
  constructor({ press, sound, lines, speech, input, settings, hint, onDone }) {
    this.press = press;
    this.sound = sound;
    this.lines = lines;
    this.speech = speech;
    this.input = input;
    this.settings = settings;
    this.onDone = onDone;
    this.hint = (html) => { this.hintText = html; hint(html); };
    this.house = buildHouse();
    this.props = buildProps();
    this.things = buildThings();
    this.devDrift = null;
    this.showOutlines = false;
    this.her = new Body(herSpec(), { x: SPOTS.herChair, y: LANE, facing: -1, pose: 'sit', speed: TUNING.walk.her });
    this.son = new Body(sonSpec(), { x: SPOTS.sonStool, y: LANE, facing: 1, pose: 'stool', speed: TUNING.walk.son });
    this.her.onStep = () => this.sound.step(true);
    this.son.onStep = () => this.sound.step(false);
    this.her.onHalt = () => {
      this.haltLock = 1;
      if (this.haltTimer > 0) return;
      this.events.push('halt');
      this.sound.gasp();
      this.her.setPose('halt', {}, 0.3);
      this.haltTimer = 1.3;
    };
  }

  // Draw the still house into the ink layers. Called once when the chapter starts.
  bake() {
    this.press.bake(this.house.pieces, this.house.width);
  }

  release() {
    this.sound.stopAll();
    this.speech.hide();
    this.hint(null);
    this.press.release();
  }

  start(section = 'wake') {
    this.sound.stopAll();
    this.speech.hide();
    this.hint(null);
    this.section = section;
    this.phase = MORNING.includes(section) ? 'morning' : 'dusk';
    const ds = DUSK_SETUP[section] || { spoons: 0, clock: 0 };
    this.spoons = ds.spoons;
    this.duskClock = ds.clock;
    this.dayT = CLOCK[section] ?? TUNING.morning.dayEnd;
    this.dayTarget = null;
    this.elapsed = 0;
    this.spike = 0;
    this.humDip = 0;
    this.dusk = this.phase === 'dusk' ? clamp01(this.duskClock * TUNING.dusk.perSecond + this.spoons * TUNING.dusk.perSpoon) : 0;
    this.drift = this.computeDriftNow();
    this.events = [];
    this.pendingUse = null;
    this.keyWalking = false;
    this.haltTimer = 0;
    this.haltLock = 0;
    this.barkUntil = 0;
    this.hintTimer = 0;
    this.sonReturning = false;
    this.control = { walk: false, use: false, hum: false, targets: new Set() };
    this.advance = false;
    this.speaking = null;
    this.song = null;
    this.humming = false;
    this.once = new Set();
    this.fade = section === 'wake' || section === 'table' ? 1 : 0.6;
    this.fadeTarget = 0;
    this.fadeRate = 0.45;
    this.night = 0;
    this.nightTarget = 0;
    this.wanderTime = 0;
    this.noteRead = false;
    this.facts = {};
    this.finished = false;
    this.placeFor(section);
    this.camX = this.camTargetX();
    this.runner = this.run(section);
    this.cur = null;
    this.step(undefined);
  }

  // Put everyone and everything where a section starts.
  placeFor(section) {
    const her = this.her, son = this.son;
    const i = SECTIONS.indexOf(section);
    const at = (name) => i >= SECTIONS.indexOf(name);

    // Things.
    this.reach = { herN: null, herF: null, sonN: null, sonF: null };
    this.looks = { her: null, son: null };
    this.held = { herN: null, herF: null, sonN: null, sonF: null };
    this.curtain = section === 'wake' ? 0 : 1;
    this.curtainTarget = this.curtain;
    this.light = this.curtain;
    this.inBed = !at('walk');
    this.blanket = { from: section === 'wake' ? 'over' : 'back', to: section === 'wake' ? 'over' : 'back', t: 1 };
    this.brushes = 'cup';
    this.clothes = !at('walk');
    this.bowl = at('table') ? 'none' : at('day') ? 'front' : 'end';
    this.bowlEmpty = at('day');
    this.herSpoonTilt = 0;
    this.cup = { at: [...SPOTS.cup], held: false, tilt: 0 };
    this.pills = at('day') ? 'away' : at('breakfast') ? 'gone' : 'box';
    this.lid = at('breakfast') && !at('table') ? 1 : 0;
    this.spoonOn = 'none';      // his spoon at dusk: 'none' | 'empty' | 'full'
    this.herSpoonFull = false;
    this.plate = at('table') ? 'white' : 'none';
    this.glass = at('wander') ? 'table' : 'none';
    this.bag = 'under';
    this.sonBack = false;

    // People.
    her.stop(); son.stop();
    her.extra = { lean: 0, hunch: 0, neck: 0, head: 0, tilt: 0 };
    son.extra = { lean: 0, hunch: 0, neck: 0, head: 0, tilt: 0 };
    her.eyesClosed = false;
    her.talking = son.talking = false;
    her.transRate = son.transRate = 1;
    son.speed = TUNING.walk.son;
    son.style.towel = !at('walk');
    Object.assign(her.style, {
      clothes: at('walk') ? 'day' : 'night',
      hair: at('pills') ? 'bun' : 'down',
      buttons: 'off',
      buttonCount: 5,
      mouth: 'neutral',
    });
    const place = (b, pose, x, facing, opts = {}) => {
      b.x = x;
      b.facing = facing;
      b.snapPose(pose, opts);
    };
    const bedSit = { hipY: BED_HIP, feet: { N: [30], F: [24] } };
    const bedStool = { hipY: BED_HIP, feet: { N: [40], F: [34] } };

    switch (section) {
      case 'wake':
        place(her, 'lie', SPOTS.herInBed, 1);
        her.eyesClosed = true;
        place(son, 'stand', 900, -1);
        break;
      case 'teeth':
        place(her, 'sit', SPOTS.herInBed, 1, bedSit);
        place(son, 'stand', SPOTS.sonBedside, -1);
        break;
      case 'dress':
        place(her, 'sit', SPOTS.herInBed, 1, bedSit);
        place(son, 'stand', SPOTS.sonInFront + 20, -1);
        break;
      case 'walk':
        place(her, 'stand', SPOTS.herInBed, 1);
        place(son, 'stand', SPOTS.herInBed + 70, 1);
        break;
      case 'hair':
        place(her, 'sit', SPOTS.herChair, -1);
        place(son, 'stand', SPOTS.sonBehind, -1);
        this.sonBack = true;
        break;
      case 'pills':
      case 'breakfast':
      case 'day':
      case 'table':
        place(her, 'sit', SPOTS.herChair, -1);
        place(son, 'stool', SPOTS.sonStool, 1);
        break;
      case 'wander':
        place(her, 'stand', SPOTS.herChair - 30, -1);
        place(son, 'stool', SPOTS.sonStool, 1);
        son.extra.neck = 0.3; son.extra.head = 0.2;
        this.plate = 'dark';
        break;
      case 'rug':
        place(her, 'stand', SPOTS.rug.x0 - 8, 1);
        place(son, 'stool', SPOTS.sonStool, 1);
        this.plate = 'dark';
        this.bag = 'held';
        break;
      case 'last':
        place(her, 'sit', SPOTS.bench, 1);
        place(son, 'kneel', SPOTS.sonAtBench, -1);
        this.plate = 'held';
        this.bag = 'bench';
        break;
    }
    this.bedSit = bedSit;
    this.bedStool = bedStool;
    her.update(0);
    son.update(0);
  }

  // ---------- The script ----------

  *run(section) {
    const from = Math.max(0, SECTIONS.indexOf(section));
    for (let i = from; i < SECTIONS.length; i++) {
      this.section = SECTIONS[i];
      yield* SCENES[SECTIONS[i]](this);
    }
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

  cough(big) {
    this.sound.cough(big);
    this.spike = Math.max(this.spike, big ? D.coughSpike : D.coughSpike * 0.35);
  }

  // The song: he hums the first half `times` times. She can hum along.
  startSong(times = 2) {
    const s = this.sound;
    const len = phraseSeconds(PHRASE_A);
    const useAudio = !!s.ctx;
    const start = (useAudio ? s.now : this.elapsed) + 0.4;
    if (useAudio) {
      s.voice('son', -1, 1);
      s.voice('her', 0, 0);
      for (let k = 0; k < times; k++) {
        s.sing('son', PHRASE_A, start + len * k, { octave: -1, loud: 0.2 });
        s.sing('her', PHRASE_A, start + len * k, { octave: 0, loud: 0.13 });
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

  computeDriftNow() {
    const spike = this.settings.reduceMotion ? 0 : this.spike;
    if (this.phase === 'morning') {
      return computeDrift({ start: D.morningStart, end: D.ch2Start, dusk: this.dayT, spike, humDip: this.humDip });
    }
    return computeDrift({ start: D.ch2Start, end: D.ch2End, dusk: this.dusk, spike, humDip: this.humDip });
  }

  // ---------- Each frame ----------

  update(dt) {
    if (!this.runner) return;
    this.elapsed += dt;
    this.handleInput(dt);

    // The clock: a slow morning, a quick afternoon, then dusk.
    if (this.phase === 'morning') {
      if (this.dayTarget !== null) this.dayT = approach(this.dayT, this.dayTarget, 1 / TUNING.morning.montageSeconds, dt);
      else this.dayT = Math.min(TUNING.morning.dayEnd, this.dayT + TUNING.morning.perSecond * dt);
    } else {
      this.duskClock += dt;
      this.dusk = clamp01(this.duskClock * TUNING.dusk.perSecond + this.spoons * TUNING.dusk.perSpoon);
    }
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
    this.her.update(dt, (from, to) => stopAtHoles(from, Math.min(maxX, Math.max(minX, to)), HOLES, holes, 8));
    this.son.update(dt);
    if (this.haltTimer > 0) {
      this.haltTimer -= dt;
      if (this.haltTimer <= 0 && this.her.pose === 'halt') this.her.setPose('stand');
    }
    if (this.sonReturning && this.son.arrived) {
      this.sonReturning = false;
      this.glass = 'table';
      this.held.sonN = null;
      this.reachTo('son', 'N', null);
      this.son.facing = 1;
      this.son.setPose('stool');
      this.son.extra.neck = 0.3;
      this.son.extra.head = 0.2;
    }

    // Soft things.
    this.curtain = approach(this.curtain, this.curtainTarget, 0.8, dt);
    this.light = approach(this.light, this.curtain, 0.5, dt);
    if (this.blanket.t < 1) this.blanket.t = Math.min(1, this.blanket.t + dt / 0.8);

    // Arriving at something she was sent to use.
    if (this.pendingUse && this.her.arrived) {
      const t = TARGETS.find((x) => x.id === this.pendingUse);
      this.pendingUse = null;
      if (t && this.control.targets.has(t.id)) this.fire(t);
    }

    // Passing the mirror.
    if (this.section === 'wander' && Math.abs(this.her.x - SPOTS.mirror[0]) < 30 && !this.once.has('mirror')) {
      this.once.add('mirror');
      this.events.push('mirror');
    }

    // Lost for a while: a gentle nudge, never a fail.
    if (this.section === 'wander' && this.bag === 'under') {
      this.wanderTime += dt;
      if (this.wanderTime > 45 && !this.once.has('lost') && !this.speaking) {
        this.once.add('lost');
        this.events.push('lostLine');
      }
    }
    if (this.events.includes('lostLine') && this.cur && !this.speaking) {
      this.events = this.events.filter((e) => e !== 'lostLine');
      const l = this.lines.knot('lost')[0];
      this.speech.show(l);
      this.barkUntil = this.elapsed + lineSeconds(l.text);
    }
    if (this.barkUntil && this.elapsed > this.barkUntil && !this.speaking) {
      this.barkUntil = 0;
      this.speech.hide();
    }
    if (this.hintTimer > 0) {
      this.hintTimer -= dt;
      if (this.hintTimer <= 0 && this.section === 'wander') this.hint(null);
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
    }
    if (c.use && use && !this.speaking) {
      const t = this.nearestTarget();
      if (t) this.useTarget(t);
    }
  }

  clickAt({ px, py }) {
    const [wx, wy] = this.press.toWorld(px, py, this.camX);
    const t = TARGETS.find((x) => this.control.targets.has(x.id) && wx >= x.box[0] && wx <= x.box[2] && wy >= x.box[1] && wy <= x.box[3]);
    if (t && this.control.use) { this.useTarget(t); return; }
    if (wy > 300) {
      this.pendingUse = null;
      this.her.walkTo(Math.max(30, Math.min(this.house.width - 30, wx)));
    }
  }

  nearestTarget() {
    let best = null, bestD = Infinity;
    for (const t of TARGETS) {
      if (!this.control.targets.has(t.id)) continue;
      const d = Math.abs(this.her.x - t.at);
      if (d <= t.range && d < bestD) { best = t; bestD = d; }
    }
    return best;
  }

  useTarget(t) {
    if (Math.abs(this.her.x - t.at) < 2) { this.fire(t); return; }
    this.pendingUse = t.id;
    this.her.walkTo(t.at);
  }

  fire(t) {
    const cx = (t.box[0] + t.box[2]) / 2;
    if (Math.abs(cx - this.her.x) > 4) this.her.facing = cx > this.her.x ? 1 : -1;
    this.events.push(t.id);
  }

  camTargetX() {
    const viewW = this.press.viewW;
    const s = this.section;
    let focus = this.her.x;
    if (s === 'wake' || s === 'teeth' || s === 'dress') focus = 470;
    else if (s === 'walk') focus = this.her.x + 140;
    else if (s === 'hair' || s === 'pills' || s === 'breakfast' || s === 'day' || s === 'table') focus = 1500;
    else if (s === 'rug' || s === 'last') focus = Math.max(this.her.x, SPOTS.bench) + 40;
    return Math.max(0, Math.min(this.house.width - viewW, focus - viewW / 2));
  }

  // ---------- Places on bodies and things ----------

  platePoint() {
    const [x, y] = SPOTS.plate;
    return [x, y - 4];
  }

  // Where his hand goes so the spoon's bowl is at her mouth.
  spoonTarget() {
    const [mx, my] = this.her.point('mouth');
    return [mx - this.son.facing * 10, my + 1];
  }

  plateVisibility() {
    return visibility('light', 'light', this.drift, D.sameInkFadeStart, D.sameInkFadeEnd);
  }

  hintFor() {
    if (!this.control.use || this.speaking || !this.control.walk) return null;
    const t = this.nearestTarget();
    return t ? `<kbd>E</kbd> ${t.label}` : null;
  }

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
    }
  }

  // ---------- Drawing ----------

  render() {
    if (!this.runner) return;
    const items = [];
    const P = this.props;
    const th = this.things;
    const showOutlines = this.showOutlines;
    const put = (part, m, extra = {}) => items.push({ ...part, m, outlineAlpha: 1, ...extra });

    // Bedroom curtains.
    const [wx1, wx2] = SPOTS.window;
    const curtains = curtainShapes(this.curtain, wx1, wx2);
    for (const pts of curtains) items.push({ ink: 'light', path: toPath(pts), m: null, outline: true, outlineAlpha: 1 });

    // The face in the mirror, when she stands near it.
    if (Math.abs(this.her.x - SPOTS.mirror[0]) < 70) {
      const [mx, my] = SPOTS.mirror;
      const m = T(mx, my - 6);
      const split = this.drift > D.mirror ? 2 + (this.drift - D.mirror) * 16 : 0;
      for (const part of [P.mirrorShoulders, P.mirrorFace, P.mirrorHair, P.mirrorEyes, P.mirrorMouth]) {
        items.push({ ...part, m, split, outlineAlpha: 1 });
      }
    }

    if (this.bag === 'under') this.pushBag(items, T(...SPOTS.bagUnderBed));

    // Bedside table, chest of drawers.
    const bt = T((SPOTS.bedsideTable[0] + SPOTS.bedsideTable[1]) / 2 + 12, 376);
    th.brushCup.forEach((p) => put(p, bt));
    if (this.brushes === 'cup') th.brushesInCup.forEach((p) => put(p, bt));
    if (this.clothes) th.clothes.forEach((p) => put(p, T(SPOTS.chest, 330)));

    // When he sits at the table he is on its far side: he goes first, then the cloth's front
    // again (hiding his legs), then the things on the table, then her.
    const sonAtTable = this.son.pose === 'stool' && Math.abs(this.son.x - SPOTS.sonStool) < 30 && !this.sonBack;
    const sonGroup = () => {
      this.pushHeld(items, this.son, 'F', this.held.sonF);
      this.son.items(items);
      this.pushHeld(items, this.son, 'N', this.held.sonN);
    };
    if (sonAtTable) {
      sonGroup();
      const c = this.house.clothFront;
      items.push({ ink: c.ink, path: c.path, m: null, outline: true, outlineAlpha: 1 });
    }

    // The table. White things on the white cloth show only by their outlines, which fade.
    const whiteVis = showOutlines ? 1 : this.plateVisibility();
    const [pbx, pby] = SPOTS.pillBox;
    if (this.pills !== 'away') {
      th.pillBox.forEach((p) => put(p, T(pbx, pby)));
      put(th.pillLid, mul(T(pbx + 7, pby - 6), Rot(-this.lid * 2.2)));
    }
    if (this.bowl === 'end' || this.bowl === 'front') {
      const m = this.bowl === 'end' ? T(...SPOTS.bowlEnd) : T(...SPOTS.bowl);
      put(th.bowl, m, { outlineAlpha: whiteVis });
      if (!this.bowlEmpty) put(th.porridge, m, { outlineAlpha: whiteVis });
      if (this.bowl === 'front' && !this.held.herN) th.spoon.forEach((p) => put(p, mul(m, mul(T(4, -12), Rot(-0.5)))));
    }
    const pm = T(...SPOTS.plate);
    if (this.plate === 'white') {
      put(P.whitePlate, pm, { outlineAlpha: whiteVis });
      put(P.whiteFood, mul(pm, T(0, -2)), { outlineAlpha: whiteVis });
    } else if (this.plate === 'dark') {
      put(P.darkPlate, pm);
      put(P.darkFood, mul(pm, T(0, -2)));
    } else if (this.plate === 'floor') {
      const fm = T(SPOTS.sonAtRug - 34, LANE - 2);
      put(P.darkPlate, fm);
      put(P.darkFood, mul(fm, T(0, -2)));
    }
    if (this.glass === 'table') th.glass.forEach((p) => put(p, T(...SPOTS.glassOnTable)));
    if (!this.cup.held) th.cup.forEach((p) => put(p, T(...this.cup.at)));

    // People, with what they hold. Far-hand things go behind the body, near-hand in front.
    const herGroup = () => {
      if (!this.inBed) this.pushBlanket(items);
      this.pushHeld(items, this.her, 'F', this.held.herF);
      this.her.items(items);
      if (this.inBed) this.pushBlanket(items);
      if (this.bag === 'held') {
        const [hx, hy] = this.her.point('gripN');
        this.pushBag(items, T(hx, hy + 37));
      } else if (this.bag === 'bench') {
        this.pushBag(items, T(SPOTS.bench - 36, 406));
      }
      this.pushHeld(items, this.her, 'N', this.held.herN);
      if (this.cup.held) {
        const m = mul(T(...this.cup.at), Rot(-this.her.facing * this.cup.tilt));
        th.cup.forEach((p) => put(p, m));
      }
    };
    if (sonAtTable) herGroup();
    else if (this.sonBack) { sonGroup(); herGroup(); } else { herGroup(); sonGroup(); }

    // The note pin blinks if she has been lost a long time and has not read it.
    if (this.section === 'wander' && this.bag === 'under' && this.wanderTime > 80 && !this.noteRead && Math.floor(this.elapsed * 1.2) % 2 === 0) {
      items.push({ ...P.noteGlow, m: T(SPOTS.note[0], 192), outlineAlpha: 0 });
    }

    this.press.frame({
      camX: this.camX,
      drift: this.drift,
      paper: this.paperColor(),
      keyAlpha: showOutlines ? 1 : keyAlpha(this.drift),
      items,
      marks: true,
    });

    // Fade from dark at the start; night at the end.
    const ctx = this.press.ctx;
    const shade = Math.max(this.fade, this.night * 0.93);
    if (shade > 0.001) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = shade;
      ctx.fillStyle = this.night > this.fade ? '#10151b' : INKS.dark;
      ctx.fillRect(0, 0, this.press.W, this.press.H);
      ctx.globalAlpha = 1;
    }
  }

  // Morning: dim behind the curtains, then daylight, then the afternoon greying.
  // Dusk: on toward night.
  paperColor() {
    if (this.phase === 'morning') {
      const base = mixRgb(PAPER.day, PAPER.night, Math.min(1, this.dayT) * 0.2);
      const inBedroom = this.her.x < SPOTS.bedroom[1] && this.camX < 600;
      const light = inBedroom ? this.light : 1;
      return rgbCss(mixRgb(PAPER.dawn, base, light));
    }
    return rgbCss(mixRgb(PAPER.day, PAPER.night, 0.2 + this.dusk * 0.68));
  }

  pushBlanket(items) {
    const b = this.blanket;
    const A = blanketShape(b.from, this.her, SPOTS.mattress);
    const B = blanketShape(b.to, this.her, SPOTS.mattress);
    const pts = lerpPts(A, B, b.t);
    items.push({ ink: 'light', path: toPath(pts), m: null, outline: true, outlineAlpha: 1 });
    // A fold line along the top edge.
    items.push({ ink: 'dark', path: toLine([pts[0], pts[1], pts[2], pts[3]].map((p) => [p[0], p[1] + 5])), m: null, stroke: 0.5 });
  }

  setBlanket(state) {
    const cur = this.blanket.t >= 1 ? this.blanket.to : this.blanket.from;
    this.blanket = { from: cur, to: state, t: 0 };
  }

  pushBag(items, m) {
    const P = this.props;
    items.push({ ...P.bagHandle, m, outlineAlpha: 1 });
    items.push({ ...P.bag, m, outlineAlpha: 1 });
    items.push({ ...P.bagClasp, m, outlineAlpha: 1 });
  }

  // Where to put a speech card for the current line (CSS pixels).
  speechAnchor() {
    const line = this.speaking || this.speech.line;
    if (!line) return null;
    let w;
    if (line.who === 'son') { const [x, y] = this.son.point('top'); w = [x, y - 16]; }
    else if (line.who === 'her') { const [x, y] = this.her.point('top'); w = [x, y - 14]; }
    else if (line.who === 'note') w = [SPOTS.note[0], 180];
    else return null;
    const [px, py] = this.press.toScreen(w[0], w[1], this.camX);
    const k = window.innerWidth / this.press.W;
    return [px * k, py * k];
  }

  // For the dev panel and the smoke test.
  debug() {
    const r = (v) => Math.round(v * 1000) / 1000;
    return {
      section: this.section,
      phase: this.phase,
      drift: r(this.drift),
      dusk: r(this.dusk),
      day: r(this.dayT),
      spoons: this.spoons,
      plate: this.plate,
      bowl: this.bowl,
      bag: this.bag,
      held: { ...this.held },
      her: { x: Math.round(this.her.x), pose: this.her.pose, style: { ...this.her.style } },
      son: { x: Math.round(this.son.x), pose: this.son.pose },
      speaking: this.speaking ? this.speaking.text : null,
      hint: this.hintText || null,
      control: { walk: this.control.walk, use: this.control.use, hum: this.control.hum, targets: [...this.control.targets] },
      facts: this.facts,
      finished: this.finished,
    };
  }
}
