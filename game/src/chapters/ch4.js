// Chapter 4, "The clear moment": that night. For the first time, every ink lines up.
//
// She looks around: the corner marks meet, the white plate shows on the white cloth, the
// mirror shows her own face. She works one hand out of a mitt, reaches her bag, opens
// the lining and finds the copy she signed. She wakes her son, shows him, and chooses
// with one of two lines. No timer: the longer she waits, the more the corner marks creep
// apart, but never past 0.1 before she speaks.
//
// Ending A, keep it: the tube comes out, small tastes from a spoon, she hums the half he
// never learned, the print stays in line. Ending B, take it back: the tube stays, the
// morning drifts again, he hums and she hums along out of tune. Either way, he opens the
// box: he kept every note.

import { TUNING } from '../tuning.js';
import { computeDrift } from '../systems/drift.js';
import { FRONT } from '../world/house.js';
import { PHRASE_A, PHRASE_B, phraseSeconds } from '../core/audio.js';
import { wait, until } from './script.js';
import { FrontRoom, BOX_ON_BED } from './front.js';

export const SECTIONS = ['wake', 'mitt', 'bag', 'son', 'choice', 'ending'];
const HOLD = (what) => `Hold <kbd>E</kbd> or the mouse button ${what}`;
const LOOK = 'Look around: <kbd>A</kbd><kbd>D</kbd>, or click either side';
const CREEP_MAX = 0.1;
const CREEP_SECONDS = 90;   // how long waiting takes to reach the most it can creep
// Where he kneels: by her knees, facing her as she sits up; by her side as she lies back.
const SON_KNEEL = 1356;
const SON_SPOON = 1452;

export class Chapter4 extends FrontRoom {
  constructor(opts) {
    super(opts);
    this.number = 4;
    this.sections = SECTIONS;
    this.scenes = SCENES;
    this.devPromise = null;   // the dev panel can pick an ending to jump to
  }

  resetChapter() {
    this.resetFront();
    this.dim = 0.85;
    this.baseDrift = 0;
    this.creep = 0;
    this.waiting = false;
    this.mirrorSplit = 0;
  }

  placeFor(section) {
    const her = this.her, son = this.son;
    const at = (name) => SECTIONS.indexOf(section) >= SECTIONS.indexOf(name);
    this.placeHer(at('choice') ? 'sitBed' : 'propped');
    if (her.pose === 'sitBed') this.blanket = { from: 'lap', to: 'lap', t: 1 };
    her.style.tube = true;
    her.style.mitts = { N: !at('bag'), F: true };
    this.looseMitt = at('bag');
    Object.assign(son.style, { age: 'late', towel: false, mouth: 'neutral' });
    this.bag = at('son') ? 'lap' : 'floor';
    if (at('choice')) {
      this.place(son, 'kneel', SON_KNEEL, 1);
      this.box = 'bed';
      this.held.sonN = 'paper';
    } else {
      this.place(son, 'asleep', FRONT.chair, -1);
      son.eyesClosed = true;
      this.box = 'lap';
      if (at('son')) this.held.herN = 'paper';
    }
  }

  computeDriftNow() {
    const spike = this.settings.reduceMotion ? 0 : this.spike;
    const base = Math.max(this.baseDrift, this.creep);
    return computeDrift({ start: base, end: base, dusk: 0, spike, humDip: this.humDip });
  }

  chapterUpdate(dt) {
    this.updateLook(dt);
    if (this.waiting) this.creep = Math.min(CREEP_MAX, this.creep + (CREEP_MAX / CREEP_SECONDS) * dt);
  }

  debugExtra() {
    return { ...super.debugExtra(), creep: Math.round(this.creep * 1000) / 1000, promise: this.facts['ch4.promise'] || null };
  }
}

// ---------- The scenes ----------

function* wakeScene(ch) {
  const her = ch.her, son = ch.son;
  ch.setControl(false, false);
  ch.fadeRate = 0.25;
  yield until(() => ch.fade < 0.3);
  yield* ch.say('c4_wake');
  ch.lookOn = true;
  ch.look('her', () => ch.lookPoint());
  ch.hint(LOOK);
  // Everything is sharp. Look about; then her eyes find him.
  let t = 0;
  yield { tick: (dt) => (t += dt) > 16 || (t > 4 && ch.lookedLeft && ch.lookedRight) };
  ch.hint(null);
  ch.lookOn = false;
  ch.look('her', () => son.point('head'));
  yield wait(1.6);
  yield* ch.say('c4_son_seen');
  yield wait(0.4);
}

function* mittScene(ch) {
  const her = ch.her;
  ch.setControl(false, false);
  ch.look('her', () => her.point('gripN'));
  const rest = () => { const [x, y] = her.point('chest'); return [x - 14, y + 20]; };
  let wig = 0;
  ch.reachTo('her', 'N', () => { const [x, y] = rest(); return [x + wig * 7, y - Math.abs(wig) * 3]; });
  ch.hint('Work her hand free: tap <kbd>A</kbd> and <kbd>D</kbd>, or move the mouse from side to side');
  ch.input.takeMoveX();
  let p = 0, lastKey = null, lastDir = 0, travel = 0, noise = 0;
  yield {
    tick: (dt) => {
      let got = 0;
      if (ch.input.consume('left')) { if (lastKey !== 'left') got += 0.07; lastKey = 'left'; wig = -1; }
      if (ch.input.consume('right')) { if (lastKey !== 'right') got += 0.07; lastKey = 'right'; wig = 1; }
      const mx = ch.input.takeMoveX();
      if (Math.abs(mx) > 0.5) {
        const dir = Math.sign(mx);
        travel += Math.abs(mx);
        if (dir !== lastDir) {
          if (lastDir !== 0 && travel > 24) got += 0.055;
          lastDir = dir;
          travel = 0;
        }
        wig = Math.max(-1, Math.min(1, wig + dir * 0.25));
      }
      // Holding E works it free too, slowly.
      if (ch.input.isHeld('use')) { got += dt / 9; wig = Math.sin(ch.elapsed * 9); }
      p = Math.min(1, p + got);
      noise -= dt;
      if (got > 0.02 && noise <= 0) { ch.sound.rustle(); noise = 0.35; }
      wig *= Math.exp(-4 * dt);
      return p >= 1;
    },
  };
  ch.hint(null);
  her.style.mitts = { N: false, F: true };
  ch.looseMitt = true;
  ch.sound.slide();
  ch.reachTo('her', 'N', null);
  yield wait(0.6);
  yield* ch.say('c4_mitt_free');
  ch.look('her', null);
}

function* bagScene(ch) {
  const her = ch.her;
  const card = ch.paperCard;
  ch.setControl(false, false);
  ch.look('her', [FRONT.bagByBed[0], FRONT.bagByBed[1] - 20]);
  ch.setBlanket('lap');
  yield* ch.holdPose(her, 'sitBed', {}, 2.4, HOLD('to sit up'));
  yield* ch.tap('<kbd>E</kbd> or click: reach for her bag', 'bag');
  // She leans over the edge for it, takes the handle and swings it up onto her lap; her
  // hand stays on the handle the whole way.
  ch.reachTo('her', 'N', () => ch.bagHandle());
  yield ch.tween(1.0, (e) => { her.extra.lean = 0.45 * e; her.extra.hunch = 0.12 * e; });
  ch.sound.rustle();
  ch.bag = 'lift';
  yield ch.tween(0.9, (e) => {
    ch.bagLift = e;
    her.extra.lean = 0.45 * (1 - e);
    her.extra.hunch = 0.12 * (1 - e);
  });
  ch.bag = 'lap';
  ch.reachTo('her', 'N', () => { const [x, y] = her.point('lap'); return [x - 10, y - 14]; });
  ch.look('her', () => her.point('lap'));
  yield wait(0.6);
  yield* ch.say('c4_bag');

  // The lining.
  let acc = 0;
  yield* ch.hold(3, HOLD('to open the lining'), {
    step: (p, held, dt) => {
      ch.reachTo('her', 'N', held
        ? () => { const [x, y] = her.point('lap'); return [x - 10 + Math.sin(ch.elapsed * 6) * 5, y - 16]; }
        : () => { const [x, y] = her.point('lap'); return [x - 10, y - 14]; });
      if (held) { acc += dt; if (acc > 0.5) { acc = 0; ch.sound.rustle(); } }
    },
  });
  ch.held.herN = 'paper';
  ch.reachTo('her', 'N', () => { const [x, y] = her.point('chest'); return [x - 22, y + 2]; });
  ch.sound.rustle();
  yield wait(0.6);
  const signature = ch.save.facts['ch1.signature'] || null;
  card.open(ch.doc('doc_copy', { kind: 'copy', signLabel: 'Signed', witnesses: 2, witnessP: [1, 1], signature }));
  if (!signature) card.autoSign(1);
  yield wait(2.2);
  yield* ch.say('c4_found');
  yield* ch.tap('<kbd>E</kbd> or click to fold it', 'next');
  card.hide();
  yield wait(0.4);
}

function* sonScene(ch) {
  const her = ch.her, son = ch.son;
  ch.setControl(false, false);
  // Tired, she lies back. He is right there, by her head.
  ch.setBlanket('over');
  her.setPose('propped', {}, 1.6);
  ch.reachTo('her', 'N', () => { const [x, y] = her.point('chest'); return [x - 12, y + 18]; });
  yield until(() => !her.trans);
  ch.look('her', () => son.point('head'));
  const [hx, hy] = son.point('gripN');
  ch.targets = [{ id: 'sonHand', at: her.x, range: 999, label: 'his hand', box: [hx - 26, hy - 26, hx + 26, hy + 26] }];
  yield* ch.tap('<kbd>E</kbd> or click his hand to wake him', 'sonHand');
  ch.targets = [];
  ch.reachTo('her', 'N', () => { const [x, y] = son.point('gripN'); return [x - 6, y - 6]; });
  yield wait(0.8);
  yield* ch.say('c4_wake_him');
  // He wakes.
  son.eyesClosed = false;
  son.setPose('armchair', {}, 1.2);
  ch.reachTo('her', 'N', () => { const [x, y] = her.point('chest'); return [x - 16, y + 10]; });
  yield wait(1.0);
  ch.look('son', () => her.point('head'));
  yield* ch.say('c4_he_wakes');
  // He puts the box on the bed by her feet, and kneels where she can see him.
  son.setPose('stand', {}, 0.8);
  yield wait(0.8);
  son.facing = -1;
  son.walkTo(BOX_ON_BED[0] + 40);
  yield until(() => son.arrived);
  ch.box = 'bed';
  ch.sound.rustle();
  yield wait(0.4);
  son.walkTo(SON_KNEEL);
  yield until(() => son.arrived);
  son.facing = 1;
  son.setPose('kneel', {}, 0.9);
  // She sits up to face him.
  ch.setBlanket('lap');
  her.setPose('sitBed', {}, 1.6);
  ch.look('her', () => son.point('head'));
  yield until(() => !her.trans);
  yield wait(0.4);
  // She shows him.
  yield* ch.say('c4_show_her');
  ch.reachTo('son', 'N', () => her.point('gripN'));
  yield wait(0.7);
  ch.held.herN = null;
  ch.held.sonN = 'paper';
  ch.sound.rustle();
  ch.reachTo('her', 'N', null);
  ch.reachTo('son', 'N', () => { const [x, y] = son.point('chest'); return [x + son.facing * 18, y + 4]; });
  ch.look('son', () => son.point('gripN'));
  yield wait(1.4);
  yield* ch.say('c4_show_son');
  ch.look('son', () => her.point('head'));
  yield wait(0.4);
  yield* ch.say('c4_ask');
}

function* choiceScene(ch) {
  const her = ch.her, son = ch.son;
  ch.setControl(false, false);
  ch.look('her', () => son.point('head'));
  ch.look('son', () => her.point('head'));
  ch.waiting = true;
  const picked = yield* ch.choose([
    { id: 'keep', text: 'Take it out.' },
    { id: 'take_back', text: 'Leave it in. Stay.' },
  ]);
  ch.waiting = false;
  ch.facts['ch4.promise'] = picked;
  // Whatever crept apart while she waited settles again.
  yield ch.tween(1.5, (e) => { ch.creep = ch.creep * (1 - e); });
  ch.creep = 0;
}

function* endingScene(ch) {
  const promise = ch.facts['ch4.promise'] || ch.devPromise || ch.save.facts['ch4.promise'] || 'keep';
  ch.facts['ch4.promise'] = promise;
  if (promise === 'keep') yield* keepEnding(ch);
  else yield* stayEnding(ch);
}

// ---------- Ending A: keep it ----------

function* keepEnding(ch) {
  const her = ch.her, son = ch.son;
  ch.setControl(false, false);
  yield* ch.say('c4_keep');
  ch.reachTo('son', 'N', () => her.point('gripN'));
  yield* ch.say('c4_keep_son');
  yield wait(1.2);
  yield* toMorning(ch, 'c4_keep_morning', () => {
    // The tube is gone, and the mitts. She lies back on the pillows.
    her.style.tube = false;
    her.style.mitts = null;
    ch.looseMitt = false;
    ch.placeHer('propped');
    ch.bag = 'floor';
    ch.held.sonN = 'spoon';
    ch.spoonOn = 'full';
    ch.place(son, 'kneel', SON_SPOON, 1);
    ch.reachTo('son', 'N', null);
    ch.reachTo('her', 'N', null);
    ch.look('son', () => her.point('head'));
    ch.look('her', () => son.point('head'));
  });

  // Small tastes from a spoon.
  yield* ch.say('c4_taste');
  yield* ch.tap('<kbd>E</kbd> or click: a taste', 'taste');
  ch.reachTo('son', 'N', () => ch.spoonTarget());
  yield wait(1.1);
  ch.spoonOn = 'empty';
  her.style.mouth = 'smile';
  ch.sound.clink();
  yield wait(0.8);
  ch.reachTo('son', 'N', null);
  yield wait(1.4);
  ch.held.sonN = null;
  ch.spoonOn = 'none';
  her.style.mouth = 'neutral';

  // He hums the half he knows. She can hum the rest.
  ch.startSong(1, { phrase: PHRASE_A, lead: 'son', herLevel: 0 });
  yield until(() => ch.songOver());
  ch.stopSong();
  yield* humTheRest(ch);
  yield* ch.say('c4_keep_song');
  yield* openBox(ch);
  yield* closing(ch, 'c4_keep_end');
}

// She hums the second half, the part he never learned. Held H opens her voice; if the
// player never holds it, she hums it anyway after a while.
function* humTheRest(ch) {
  const s = ch.sound;
  ch.setControl(false, false, [], true);
  ch.hint('Hold <kbd>H</kbd> or the right mouse button to hum the rest');
  const len = phraseSeconds(PHRASE_B);
  let started = false, opened = false, t = 0, since = 0;
  yield {
    tick: (dt) => {
      t += dt;
      if (!started && (ch.humming || t > 15)) {
        // Once begun it carries on by itself, held or not.
        started = true;
        ch.hint(null);
        ch.setControl(false, false);
        if (s.ctx) {
          s.voice('her', 0, 0);
          s.sing('her', PHRASE_B, s.now + 0.15, { loud: 0.14 });
        }
      }
      if (!started) return false;
      since += dt;
      if (!opened && since > 0.05) { opened = true; if (s.ctx) s.gate('her', true); }
      return since > len + 0.8;
    },
  };
  ch.setControl(false, false);
  if (s.ctx) s.stopVoice('her');
  ch.humming = false;
}

// ---------- Ending B: take it back ----------

function* stayEnding(ch) {
  const her = ch.her, son = ch.son;
  ch.setControl(false, false);
  yield* ch.say('c4_stay');
  ch.reachTo('son', 'N', () => her.point('gripN'));
  yield* ch.say('c4_stay_son');
  yield wait(1.2);
  yield* toMorning(ch, 'c4_stay_morning', () => {
    // The tube stays. The mitts go back on. The print drifts again.
    ch.looseMitt = false;
    ch.placeHer('propped');
    her.style.tube = true;
    her.style.mitts = { N: true, F: true };
    ch.bag = 'floor';
    ch.held.sonN = null;
    ch.held.herN = null;
    ch.place(son, 'armchair', FRONT.chair, -1);
    ch.reachTo('son', 'N', null);
    ch.reachTo('her', 'N', null);
    ch.look('her', null);
    ch.look('son', () => her.point('head'));
    ch.baseDrift = 0.6;
    ch.mirrorSplit = 2 + (0.6 - 0.5) * 16;
  });

  // He hums. She can hum along, out of tune.
  ch.setControl(false, false, [], true);
  ch.hint('Hold <kbd>H</kbd> or the right mouse button to hum along');
  ch.startSong(2, { phrase: PHRASE_A, lead: 'son', herLevel: 0, detune: 45 });
  let hinted = true;
  yield {
    tick: () => {
      if (hinted && ch.humming) { hinted = false; ch.hint(null); }
      return ch.songOver();
    },
  };
  ch.hint(null);
  const share = ch.stopSong();
  ch.setControl(false, false);
  ch.facts['ch4.hummed_along'] = share >= TUNING.humAlong;
  if (share >= TUNING.humAlong) yield* ch.say('c4_stay_song');
  else yield wait(0.8);
  yield* openBox(ch);
  yield* closing(ch, 'c4_stay_end');
}

// ---------- Both endings ----------

// Dark, a line of narration, then morning light.
function* toMorning(ch, knot, setUp) {
  ch.fadeRate = 0.5;
  ch.fadeTarget = 1;
  yield until(() => ch.fade > 0.97);
  setUp();
  ch.box = 'bed';
  ch.boxOpen = 0;
  yield* ch.say(knot);
  ch.dim = 0.15;
  ch.dawn = 1;
  ch.fadeRate = 0.35;
  ch.fadeTarget = 0;
  yield until(() => ch.fade < 0.15);
  yield wait(0.8);
}

// He opens the box. He kept every note.
function* openBox(ch) {
  ch.look('son', BOX_ON_BED);
  ch.look('her', BOX_ON_BED);
  yield wait(0.8);
  yield ch.tween(1.2, (e) => { ch.boxOpen = e; });
  ch.sound.rustle();
  yield* ch.say('c4_box');
  const ids = ['bed', ...ch.notes.filter((id) => id !== 'bed')].slice(0, 3);
  ch.noteAnchor = [BOX_ON_BED[0], BOX_ON_BED[1] - 60];
  for (const id of ids) {
    yield* ch.say('note_' + id);
    yield wait(0.3);
  }
  ch.noteAnchor = null;
  ch.look('son', null);
  yield wait(0.6);
}

function* closing(ch, knot) {
  yield wait(1.0);
  ch.fadeRate = 0.2;
  ch.fadeTarget = 1;
  yield until(() => ch.fade > 0.97);
  yield* ch.say(knot);
  yield wait(1.5);
}

const SCENES = { wake: wakeScene, mitt: mittScene, bag: bagScene, son: sonScene, choice: choiceScene, ending: endingScene };
