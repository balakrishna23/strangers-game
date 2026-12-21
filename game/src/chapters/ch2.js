// Chapter 2, "The spoon": the test slice, at dusk.
//
// The scene is a script of small steps. Each step waits for something
// (time, a line to finish, the player to use a thing) and then moves on.
// Sections can be jumped to from the dev panel: table, wander, rug, last.
//
// No fail states: every path reaches the end, and waiting is always allowed.

import { TUNING, INKS } from '../tuning.js';
import { computeDrift, decaySpike, approach, clamp01 } from '../systems/drift.js';
import { visibility, keyAlpha, holeActive, stopAtHoles } from '../systems/contrast.js';
import { T, mul, R as Rot } from '../core/mat.js';
import { buildHouse, buildProps, SPOTS, HOLES, TARGETS } from '../world/house.js';
import { Puppet } from '../people/puppet.js';
import { herRig, sonRig, spoonParts } from '../people/rigs.js';
import { lineSeconds } from '../ui/text.js';
import { PHRASE_A, phraseSeconds } from '../core/audio.js';

export const SECTIONS = ['table', 'wander', 'rug', 'last'];

const LANE = TUNING.world.laneY;
const D = TUNING.drift;

// What each section looks like if you jump straight to it.
const SETUP = {
  table: { spoons: 0, elapsed: 0 },
  wander: { spoons: 5, elapsed: 60 },
  rug: { spoons: 5, elapsed: 150 },
  last: { spoons: 5, elapsed: 200 },
};

const wait = (s) => { let t = 0; return { tick: (dt) => (t += dt) >= s }; };
const until = (fn) => ({ tick: () => fn() });

function lerpHex(a, b, t) {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const ch = (sh) => Math.round(((pa >> sh) & 255) + ((((pb >> sh) & 255) - ((pa >> sh) & 255)) * t));
  return `rgb(${ch(16)},${ch(8)},${ch(0)})`;
}

export class Chapter2 {
  constructor({ press, sound, lines, speech, input, settings, hint, onDone }) {
    this.press = press;
    this.sound = sound;
    this.lines = lines;
    this.speech = speech;
    this.input = input;
    this.settings = settings;
    this.hint = hint;
    this.onDone = onDone;
    this.house = buildHouse();
    this.props = buildProps();
    this.spoonParts = spoonParts();
    this.devDrift = null;
    this.showOutlines = false;
    this.her = new Puppet(herRig(), { x: SPOTS.herChair, y: LANE, facing: -1, pose: 'sit', speed: TUNING.walk.her });
    this.son = new Puppet(sonRig(), { x: SPOTS.sonStool, y: LANE, facing: 1, pose: 'stool', speed: TUNING.walk.son });
    this.her.onStep = () => this.sound.step(true);
    this.son.onStep = () => this.sound.step(false);
    this.her.onHalt = () => {
      this.haltLock = 1;
      if (this.haltTimer > 0) return;
      this.events.push('halt');
      this.sound.gasp();
      this.her.setPose('halt');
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

  start(section = 'table') {
    this.sound.stopAll();
    this.speech.hide();
    this.hint(null);
    const set = SETUP[section];
    this.section = section;
    this.spoons = set.spoons;
    this.elapsed = set.elapsed;
    this.spike = 0;
    this.humDip = 0;
    this.dusk = clamp01(this.elapsed * TUNING.dusk.perSecond + this.spoons * TUNING.dusk.perSpoon);
    this.drift = computeDrift({ start: D.ch2Start, end: D.ch2End, dusk: this.dusk });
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
    this.fade = section === 'table' ? 1 : 0.6;
    this.fadeTarget = 0;
    this.fadeRate = 0.45;
    this.night = 0;
    this.nightTarget = 0;
    this.spoonShown = false;
    this.spoonLoaded = false;
    this.glass = 'none';
    this.plate = 'white';
    this.bag = 'under';
    this.wanderTime = 0;
    this.noteRead = false;
    this.facts = {};
    this.finished = false;
    this.camFocus = 1500;
    this.placeFor(section);
    this.camX = this.camTargetX();
    this.runner = this.run(section);
    this.cur = null;
    this.step(undefined);
  }

  placeFor(section) {
    const her = this.her, son = this.son;
    her.stop(); son.stop();
    her.reach = son.reach = null;
    her.armTarget = son.armTarget = null;
    her.extraLean = son.extraLean = 0;
    son.speed = TUNING.walk.son;
    if (section === 'table') {
      Object.assign(her, { x: SPOTS.herChair, facing: -1 }); her.setPose('sit');
      Object.assign(son, { x: SPOTS.sonStool, facing: 1 }); son.setPose('stool');
    } else if (section === 'wander') {
      Object.assign(her, { x: SPOTS.herChair - 20, facing: -1 }); her.setPose('stand');
      Object.assign(son, { x: SPOTS.sonStool, facing: 1 }); son.setPose('stool');
      son.extraLean = 0.22;
      this.plate = 'dark';
      this.glass = 'table';
    } else if (section === 'rug') {
      Object.assign(her, { x: SPOTS.rug.x0 - 8, facing: 1 }); her.setPose('stand');
      Object.assign(son, { x: SPOTS.sonStool, facing: 1 }); son.setPose('stool');
      this.plate = 'dark';
      this.glass = 'table';
      this.bag = 'held';
    } else if (section === 'last') {
      Object.assign(her, { x: SPOTS.bench, facing: 1 }); her.setPose('sit');
      Object.assign(son, { x: SPOTS.sonAtBench, facing: -1 }); son.setPose('kneel');
      this.plate = 'held';
      this.glass = 'table';
      this.bag = 'bench';
    }
    for (const p of [her, son]) {
      const pose = p.rig.poses[p.pose];
      Object.assign(p, { upperDy: pose.upperDy, lean: pose.lean, arm: pose.arm, backArm: pose.backArm });
      p.update(0);
    }
  }

  // ---------- The script ----------

  *run(section) {
    const from = SECTIONS.indexOf(section);
    if (from <= 0) yield* this.tableScene();
    if (from <= 1) yield* this.wanderScene();
    if (from <= 2) yield* this.rugScene();
    yield* this.lastScene();
  }

  *say(knot) {
    for (const line of this.lines.knot(knot)) {
      this.speaking = line;
      this.speech.show(line);
      const dur = lineSeconds(line.text) * (line.who === 'note' ? 1.4 : 1);
      let t = 0;
      this.advance = false;
      yield { tick: (dt) => { t += dt; return t >= dur || (this.advance && t > 0.3); } };
      this.advance = false;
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

  *tableScene() {
    this.section = 'table';
    this.camFocus = 1500;
    this.setControl(false, false);
    yield wait(2.2);
    yield* this.say('offer');
    for (let i = 1; i <= 5; i++) {
      yield* this.scoop(() => this.platePoint());
      this.setControl(false, true, ['spoon']);
      if (i === 1) this.hint('<kbd>E</kbd> or click to take the spoon');
      yield this.nextEvent(['spoon']);
      this.hint(null);
      this.setControl(false, false);
      yield* this.takeSpoon();
      this.spoons = i;
      if (i === 2 || i === 4) {
        yield wait(0.5);
        this.cough(true);
        yield wait(1.2);
        yield* this.say('cough');
      } else {
        yield wait(0.4);
        this.cough(false);
        yield wait(0.6);
      }
      if (i === 1) yield* this.say('spoon_1');
      if (i === 3) yield* this.say('spoon_3');
      if (i === 4) yield* this.say('spoon_4');
      if (this.plate === 'white' && this.plateVisibility() < TUNING.plateSwapBelow && i < 5) {
        yield* this.plateSwap();
      }
      yield wait(0.6);
    }
    if (this.plate === 'white') yield* this.plateSwap();
    yield* this.say('spoon_5');
    yield* this.say('who_are_you');
    // He goes for water. She is left at the table.
    this.spoonShown = false;
    this.son.reach = null;
    this.son.setPose('stand');
    this.son.walkTo(SPOTS.cupboard - 30);
    yield until(() => this.son.arrived);
    this.son.facing = 1;
    this.son.armTarget = -0.5;
    yield wait(0.9);
    this.sound.clink();
    this.glass = 'held';
    this.son.armTarget = 1.1;
    yield wait(0.6);
    yield* this.say('wants_home');
    this.her.setPose('stand');
    this.her.y = LANE;
    yield wait(0.7);
    this.son.facing = -1;
    yield* this.say('you_are_home');
    this.son.armTarget = null;
  }

  *wanderScene() {
    this.section = 'wander';
    this.setControl(true, true, ['note', 'bed', 'hooks', 'mirror', 'photo', 'door']);
    this.hint('<kbd>A</kbd><kbd>D</kbd> or click to walk &nbsp; <kbd>E</kbd> or click to use');
    this.hintTimer = 7;
    // He puts the water down and sits, with his head down.
    if (this.glass === 'held') {
      this.son.walkTo(SPOTS.sonStool);
      this.sonReturning = true;
    }
    for (;;) {
      const ev = this.nextEvent(['note', 'bed', 'hooks', 'mirror', 'photo', 'door', 'halt']);
      yield ev;
      const e = ev.value;
      if (e === 'note') {
        this.sound.rustle();
        yield* this.say(this.noteRead ? 'note_again' : 'note');
        this.noteRead = true;
      } else if (e === 'bed') {
        if (this.bag === 'under') {
          this.setControl(false, false);
          this.her.facing = -1;
          this.her.setPose('crouch');
          yield wait(1.1);
          this.sound.rustle();
          this.bag = 'held';
          yield wait(0.5);
          this.her.setPose('stand');
          yield wait(0.4);
          yield* this.say('bag');
          this.setControl(true, true, ['note', 'hooks', 'mirror', 'photo', 'door']);
        } else {
          yield* this.say('bed_empty');
        }
      } else if (e === 'hooks') {
        yield* this.say('hooks');
      } else if (e === 'mirror') {
        yield* this.say(this.drift > D.mirror ? 'mirror_stranger' : 'mirror_self');
      } else if (e === 'photo') {
        yield* this.say('photo');
      } else if (e === 'door') {
        if (this.bag !== 'held') yield* this.say('not_without_bag');
        else this.her.walkTo(SPOTS.door[0]);
      } else if (e === 'halt') {
        this.setControl(false, false);
        yield wait(0.9);
        yield* this.say('rug_hole');
        if (this.bag === 'held') return;
        yield* this.say('not_without_bag');
        this.setControl(true, true, ['note', 'bed', 'hooks', 'mirror', 'photo', 'door']);
      }
    }
  }

  *rugScene() {
    this.section = 'rug';
    this.setControl(false, false);
    this.hint(null);
    const son = this.son;
    this.sonReturning = false;
    son.extraLean = 0;
    son.armTarget = null;
    son.setPose('stand');
    if (this.glass === 'held') this.glass = 'table';
    // He takes the dark plate with him.
    this.plate = 'held';
    son.speed = 135;
    son.walkTo(SPOTS.sonAtRug);
    yield until(() => son.arrived);
    son.speed = TUNING.walk.son;
    son.facing = 1;
    this.her.setPose('stand');
    this.her.facing = -1;
    yield wait(0.5);
    yield* this.say('son_arrives');
    // He stops arguing and sits on the floor by the rug.
    son.setPose('floor');
    this.plate = 'floor';
    yield wait(1.2);

    // The song: he hums the first half, twice. She can hum along.
    this.setControl(false, false, [], true);
    this.hint('Hold <kbd>H</kbd> or the right mouse button to hum along');
    this.startSong();
    yield until(() => this.songNow() >= this.song.end);
    const share = this.song.total > 0 ? this.song.hummed / this.song.total : 0;
    this.stopSong();
    this.hint(null);
    this.setControl(false, false);
    const hummed = share >= TUNING.humAlong;
    this.facts['ch2.hummed_along'] = hummed;
    this.facts['ch2.hum_share'] = Math.round(share * 100) / 100;
    yield wait(0.6);
    yield* this.say(hummed ? 'after_hum_yes' : 'after_hum_no');
    yield wait(0.5);
    yield* this.say('come_sit');
    this.setControl(true, true, ['bench', 'mirror', 'hooks', 'photo']);
    this.hint('Walk to the bench');
    for (;;) {
      const ev = this.nextEvent(['bench', 'mirror', 'hooks', 'photo', 'halt']);
      yield ev;
      const e = ev.value;
      if (e === 'bench') break;
      if (e === 'mirror') yield* this.say(this.drift > D.mirror ? 'mirror_stranger' : 'mirror_self');
      if (e === 'hooks') yield* this.say('hooks');
      if (e === 'photo') yield* this.say('photo');
      if (e === 'halt') { yield wait(0.8); this.her.setPose('stand'); }
    }
    this.hint(null);
    this.setControl(false, false);
    this.her.facing = 1;
    this.her.setPose('sit');
    this.bag = 'bench';
    yield wait(0.8);
    son.setPose('stand');
    this.plate = 'held';
    yield wait(0.4);
    son.walkTo(SPOTS.sonAtBench);
    yield until(() => son.arrived);
    son.facing = -1;
    son.setPose('kneel');
    yield wait(0.8);
  }

  *lastScene() {
    this.section = 'last';
    this.setControl(false, false);
    yield* this.scoop(() => this.son.backHandPoint());
    yield* this.say('last_spoon');
    this.setControl(false, true, ['spoon']);
    this.hint('<kbd>E</kbd> or click to take the spoon');
    yield this.nextEvent(['spoon']);
    this.hint(null);
    this.setControl(false, false);
    yield* this.takeSpoon();
    this.facts['ch2.last_spoon'] = true;
    yield wait(0.8);
    yield* this.say('there');
    yield wait(0.6);
    // Night.
    this.nightTarget = 1;
    this.sound.setRoom(0.025);
    yield until(() => this.night > 0.97);
    this.bag = 'byBed';
    this.sound.startBreath();
    yield wait(1.5);
    yield* this.say('night');
    yield wait(3.5);
    this.finished = true;
    this.onDone(this.facts);
  }

  // He fills the spoon, then holds it out to her.
  *scoop(fromPoint) {
    const son = this.son;
    this.spoonShown = true;
    son.reach = fromPoint();
    yield wait(0.75);
    this.sound.clink();
    this.spoonLoaded = true;
    son.reach = this.spoonTarget();
    yield wait(0.9);
  }

  // She leans in and takes it.
  *takeSpoon() {
    this.her.extraLean = 0.17;
    yield wait(0.5);
    this.spoonLoaded = false;
    this.her.extraLean = 0;
    yield wait(0.35);
    this.son.reach = null;
    yield wait(0.5);
  }

  // He fetches a dark plate from the cupboard with the plate picture on it.
  *plateSwap() {
    const son = this.son;
    son.reach = null;
    this.spoonShown = false;
    son.setPose('stand');
    son.walkTo(SPOTS.cupboard + 20);
    yield until(() => son.arrived);
    son.facing = 1;
    son.armTarget = -0.4;
    yield wait(0.9);
    this.sound.clink();
    this.plate = 'carrying';
    son.armTarget = null;
    son.walkTo(SPOTS.sonStool);
    yield until(() => son.arrived);
    son.facing = 1;
    son.setPose('stool');
    yield wait(0.4);
    son.reach = this.platePoint();
    yield wait(0.7);
    this.sound.clink();
    this.plate = 'dark';
    son.reach = null;
    yield wait(0.3);
    yield* this.say('plate_swap');
  }

  cough(big) {
    this.sound.cough(big);
    this.spike = Math.max(this.spike, big ? D.coughSpike : D.coughSpike * 0.35);
  }

  startSong() {
    const s = this.sound;
    const len = phraseSeconds(PHRASE_A);
    const useAudio = !!s.ctx;
    const start = (useAudio ? s.now : this.elapsed) + 0.4;
    if (useAudio) {
      s.voice('son', -1, 1);
      s.voice('her', 0, 0);
      s.sing('son', PHRASE_A, start, { octave: -1, loud: 0.2 });
      s.sing('son', PHRASE_A, start + len, { octave: -1, loud: 0.2 });
      s.sing('her', PHRASE_A, start, { octave: 0, loud: 0.13 });
      s.sing('her', PHRASE_A, start + len, { octave: 0, loud: 0.13 });
    }
    this.song = { start, end: start + len * 2, useAudio, total: 0, hummed: 0 };
  }

  songNow() {
    if (!this.song) return 0;
    return this.song.useAudio ? this.sound.now : this.elapsed;
  }

  stopSong() {
    this.sound.gate('her', false);
    this.sound.stopVoice('son');
    this.sound.stopVoice('her');
    this.song = null;
    this.humming = false;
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

    // Drift: the light going, a cough, the song.
    const dusk = clamp01(this.elapsed * TUNING.dusk.perSecond + this.spoons * TUNING.dusk.perSpoon);
    this.dusk = dusk;
    this.spike = decaySpike(this.spike, dt, D.coughSpike, D.coughDecay);
    const songOn = !!this.song && this.songNow() >= this.song.start;
    const dipTarget = (songOn ? D.songDip : 0) + (this.humming ? D.humDip : 0);
    const rate = dipTarget > this.humDip ? D.humRate : D.humRate / 8;
    this.humDip = approach(this.humDip, dipTarget, rate, dt);
    const spike = this.settings.reduceMotion ? 0 : this.spike;
    this.drift = this.devDrift ?? computeDrift({ start: D.ch2Start, end: D.ch2End, dusk, spike, humDip: this.humDip });

    if (this.song && songOn && this.songNow() < this.song.end) {
      this.song.total += dt;
      if (this.humming) this.song.hummed += dt;
    }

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
      this.son.facing = 1;
      this.son.setPose('stool');
      this.son.extraLean = 0.22;
      this.son.armTarget = null;
    }
    if (this.son.reach && this.spoonShown && this.spoonLoaded) this.son.reach = this.spoonTarget();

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

    if (c.use && c.targets.has('spoon')) {
      if (use || clicks.length) this.events.push('spoon');
      return;
    }

    if (c.walk) {
      let axis = input.axis();
      if (this.haltLock && axis !== this.haltLock) this.haltLock = 0;
      if (this.haltLock && axis === this.haltLock) axis = 0;
      if (axis !== 0) {
        if (this.her.pose === 'sit') this.her.setPose('stand');
        this.her.target = this.her.x + axis * 40;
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
    let focus = this.her.x;
    if (this.section === 'table') focus = this.camFocus;
    if (this.section === 'rug' || this.section === 'last') focus = Math.max(this.her.x, SPOTS.bench) + 40;
    return Math.max(0, Math.min(this.house.width - viewW, focus - viewW / 2));
  }

  platePoint() {
    const [x, y] = SPOTS.plate;
    return [x, y - 4];
  }

  spoonTarget() {
    const [mx, my] = this.her.mouth();
    return [mx + 9 * this.her.facing, my + 3];
  }

  plateVisibility() {
    return visibility('light', 'light', this.drift, D.sameInkFadeStart, D.sameInkFadeEnd);
  }

  hintFor() {
    if (!this.control.use || this.speaking || this.control.targets.has('spoon')) return null;
    const t = this.nearestTarget();
    return t ? `<kbd>E</kbd> ${t.label}` : null;
  }

  // ---------- Drawing ----------

  render() {
    if (!this.runner) return;
    const items = [];
    const P = this.props;
    const showOutlines = this.showOutlines;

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

    // Plates on the table. The white one shows only by its outline, which fades.
    const plateVis = showOutlines ? 1 : this.plateVisibility();
    const pm = T(...SPOTS.plate);
    if (this.plate === 'white') {
      items.push({ ...P.whitePlate, m: pm, outlineAlpha: plateVis });
      items.push({ ...P.whiteFood, m: mul(pm, T(0, -2)), outlineAlpha: plateVis });
    } else if (this.plate === 'dark') {
      items.push({ ...P.darkPlate, m: pm, outlineAlpha: 1 });
      items.push({ ...P.darkFood, m: mul(pm, T(0, -2)), outlineAlpha: 1 });
    } else if (this.plate === 'floor') {
      const fm = T(SPOTS.sonAtRug - 34, LANE - 2);
      items.push({ ...P.darkPlate, m: fm, outlineAlpha: 1 });
      items.push({ ...P.darkFood, m: mul(fm, T(0, -2)), outlineAlpha: 1 });
    }
    if (this.glass === 'table') items.push({ ...P.glass, m: T(1396, 334), outlineAlpha: 1 });

    this.her.items(items);
    if (this.bag === 'held') {
      const [hx, hy] = this.her.hand();
      this.pushBag(items, T(hx, hy + 37));
    } else if (this.bag === 'bench') {
      this.pushBag(items, T(SPOTS.bench - 36, 406));
    }

    // What he carries in his far hand goes behind him.
    if (this.plate === 'carrying' || this.plate === 'held') {
      const [bx, by] = this.son.backHandPoint();
      const bm = mul(T(bx, by + 4), Rot(0));
      items.push({ ...P.darkPlate, m: bm, outlineAlpha: 1 });
      if (this.plate === 'held') items.push({ ...P.darkFood, m: mul(bm, T(0, -2)), outlineAlpha: 1 });
    }
    if (this.glass === 'held') {
      const [hx, hy] = this.son.hand();
      items.push({ ...P.glass, m: T(hx, hy + 6), outlineAlpha: 1 });
    }
    this.son.items(items);
    if (this.spoonShown) {
      const am = this.son.mats.arm;
      const S = this.spoonParts;
      items.push({ ...S.spoon, m: am, outlineAlpha: 1 });
      items.push({ ...S.bowl, m: am, outlineAlpha: 1 });
      if (this.spoonLoaded) items.push({ ...S.food, m: am, outline: true, outlineAlpha: 1 });
    }

    // The note pin blinks if she has been lost a long time and has not read it.
    if (this.section === 'wander' && this.bag === 'under' && this.wanderTime > 80 && !this.noteRead && Math.floor(this.elapsed * 1.2) % 2 === 0) {
      items.push({ ...P.noteGlow, m: T(SPOTS.note[0], 192), outlineAlpha: 0 });
    }

    const paper = lerpHex(TUNING.paper.day, TUNING.paper.night, this.dusk * 0.85);
    this.press.frame({
      camX: this.camX,
      drift: this.drift,
      paper,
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
    if (line.who === 'son') { const [x, y] = this.son.head(); w = [x, y - 34]; }
    else if (line.who === 'her') { const [x, y] = this.her.head(); w = [x, y - 30]; }
    else if (line.who === 'note') w = [SPOTS.note[0], 180];
    else return null;
    const [px, py] = this.press.toScreen(w[0], w[1], this.camX);
    const k = window.innerWidth / this.press.W;
    return [px * k, py * k];
  }

  // For the dev panel and the smoke test.
  debug() {
    return {
      section: this.section,
      drift: Math.round(this.drift * 1000) / 1000,
      dusk: Math.round(this.dusk * 1000) / 1000,
      spoons: this.spoons,
      plate: this.plate,
      bag: this.bag,
      her: { x: Math.round(this.her.x), pose: this.her.pose },
      son: { x: Math.round(this.son.x), pose: this.son.pose },
      speaking: this.speaking ? this.speaking.text : null,
      control: { walk: this.control.walk, use: this.control.use, hum: this.control.hum, targets: [...this.control.targets] },
      facts: this.facts,
      finished: this.finished,
    };
  }
}
