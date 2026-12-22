// Chapter 3, "The tube": the next day, in the front room. Drift 0.9, its worst.
//
// She can only look left and right. The doctor is a voice and a pair of hands; words
// drop out. "Did she ever write anything down?" Her son says no. A cut: she has a tube.
// If the player reaches toward it, she pulls at it, and soft mitts go on her hands
// because of that reach. With mitts on, nothing can be held. Night: he falls asleep in
// the chair with a box on his lap.
//
// The controls never hurt: she just can't grip. Nothing can be failed.

import { computeDrift } from '../systems/drift.js';
import { FRONT } from '../world/house.js';
import { wait, until } from './script.js';
import { FrontRoom } from './front.js';

export const SECTIONS = ['doctor', 'tube', 'mitts', 'night'];
const DRIFT = 0.9;
const HOLD = (what) => `Hold <kbd>E</kbd> or the mouse button ${what}`;
const LOOK = 'Look around: <kbd>A</kbd><kbd>D</kbd>, or click either side';

export class Chapter3 extends FrontRoom {
  constructor(opts) {
    super(opts);
    this.number = 3;
    this.sections = SECTIONS;
    this.scenes = SCENES;
  }

  resetChapter(section) {
    this.resetFront();
    this.mirrorSplit = 2 + (DRIFT - 0.5) * 16;
    this.dim = section === 'night' ? 0.75 : 0.3;
    this.doctorTalk = false;
  }

  placeFor(section) {
    const her = this.her, son = this.son;
    const at = (name) => SECTIONS.indexOf(section) >= SECTIONS.indexOf(name);
    this.placeHer('propped');
    her.style.tube = at('tube');
    her.style.mitts = at('mitts') ? { N: true, F: true } : null;
    Object.assign(son.style, { age: 'late', towel: false, mouth: 'neutral' });
    if (section === 'doctor') this.place(son, 'stand', 1604, -1);
    else this.place(son, 'armchair', FRONT.chair, -1);
    this.box = section === 'night' ? 'lap' : 'none';
  }

  computeDriftNow() {
    const spike = this.settings.reduceMotion ? 0 : this.spike;
    return computeDrift({ start: DRIFT, end: DRIFT, dusk: 0, spike, humDip: this.humDip });
  }

  chapterUpdate(dt) {
    this.updateLook(dt);
  }
}

// ---------- The scenes ----------

function* doctorScene(ch) {
  const her = ch.her, son = ch.son;
  ch.setControl(false, false);
  ch.fadeRate = 0.4;
  ch.lookOn = true;
  ch.look('her', () => ch.lookPoint());
  ch.hint(LOOK);
  yield until(() => ch.fade < 0.1);
  // Wait for her to look about, or a little while.
  let t = 0;
  yield { tick: (dt) => (t += dt) > 9 || (t > 3 && (ch.lookedLeft || ch.lookedRight)) };
  ch.hint(null);

  // The doctor: hands at the left edge, a voice. Her eyes go to them.
  ch.lookOn = false;
  ch.lookRest = -0.3;
  yield ch.tween(1.4, (e) => { ch.doctor = e; });
  ch.look('son', () => ch.doctorHand(0));
  ch.look('her', () => ch.doctorHand(0));
  ch.doctorTalk = true;
  yield* ch.say('c3_doctor_1');
  ch.doctorTalk = false;
  yield wait(0.4);
  yield* ch.say('c3_her');
  yield wait(0.3);
  ch.doctorTalk = true;
  yield* ch.say('c3_doctor_2');
  ch.doctorTalk = false;
  // He looks at her before he answers.
  ch.look('son', () => her.point('head'));
  yield wait(1.4);
  ch.look('son', () => ch.doctorHand(0));
  yield* ch.say('c3_son_no');
  ch.doctorTalk = true;
  yield* ch.say('c3_doctor_3');
  ch.doctorTalk = false;
  yield wait(0.4);
  yield ch.tween(1.2, (e) => { ch.doctor = 1 - e; });
  ch.lookRest = 0;
  // He sits down by her.
  son.walkTo(FRONT.chair);
  ch.look('son', null);
  yield until(() => son.arrived);
  son.facing = -1;
  son.setPose('armchair', {}, 1.2);
  yield wait(1.4);
  // A cut.
  ch.fadeRate = 0.9;
  ch.fadeTarget = 1;
  yield until(() => ch.fade > 0.97);
  yield wait(0.8);
}

function* tubeScene(ch) {
  const her = ch.her, son = ch.son;
  ch.setControl(false, false);
  her.style.tube = true;
  ch.fadeRate = 0.5;
  ch.fadeTarget = 0;
  ch.lookOn = true;
  ch.look('her', () => ch.lookPoint());
  yield until(() => ch.fade < 0.1);
  yield wait(2.5);
  ch.lookOn = false;
  ch.look('her', null);

  // Her hand goes up to her face. The player's reach, or, after a while, her own.
  const rest = () => { const [x, y] = her.point('chest'); return [x - 14, y + 20]; };
  const face = () => { const [x, y] = her.point('mouth'); return [x + 6, y - 2]; };
  let p = 0;
  ch.reachTo('her', 'N', () => { const a = rest(), b = face(); return [a[0] + (b[0] - a[0]) * p, a[1] + (b[1] - a[1]) * p]; });
  const raised = yield* ch.hold(3, HOLD('to raise her hand'), {
    giveUp: 25,
    step: (prog, held, dt) => { p = held ? prog : Math.max(prog, p - dt * 0.2); },
  });
  if (!raised) yield ch.tween(2.2, (e) => { p = Math.max(p, e); });
  p = 1;

  // She pulls at it.
  ch.spike = 0.2;
  ch.sound.rustle();
  let tug = 0;
  ch.reachTo('her', 'N', () => { const [x, y] = face(); return [x + 4 - Math.abs(Math.sin(tug * 7)) * 10, y + 2]; });
  yield ch.tween(1.4, (e) => { tug = e * 3; });
  // He is there at once.
  son.setPose('stand', {}, 0.5);
  yield wait(0.5);
  son.walkTo(FRONT.chair - 40);
  yield until(() => son.arrived);
  son.facing = -1;
  son.setPose('bend', {}, 0.5);
  ch.reachTo('son', 'N', () => her.point('gripN'));
  ch.look('son', () => her.point('gripN'));
  yield wait(0.5);
  yield* ch.say('c3_pull');
  // He brings her hand down.
  ch.reachTo('her', 'N', rest);
  yield wait(1.0);

  // The mitts, because she reached.
  ch.sound.rustle();
  her.style.mitts = { N: true, F: false };
  yield wait(0.9);
  ch.reachTo('son', 'N', () => her.point('gripF'));
  yield wait(0.8);
  ch.sound.rustle();
  her.style.mitts = { N: true, F: true };
  ch.reachTo('son', 'N', null);
  ch.reachTo('her', 'N', null);
  ch.look('son', () => her.point('head'));
  son.setPose('stand', {}, 0.6);
  yield* ch.say('c3_mitts');
  son.walkTo(FRONT.chair);
  yield until(() => son.arrived);
  son.facing = -1;
  son.setPose('armchair', {}, 1.0);
  ch.look('son', null);
  yield wait(1.2);
}

function* mittsScene(ch) {
  const her = ch.her, son = ch.son;
  ch.setControl(false, false);
  yield until(() => ch.fade < 0.2);
  yield wait(0.8);
  // Three things in reach. Each one slides out of the mitt.
  const sonHand = son.point('gripN');
  const top = her.point('top');
  const things = {
    blanket: { at: [FRONT.herInBed - 20, FRONT.mattress.top - 8], label: 'the blanket' },
    hand: { at: sonHand, label: 'his hand' },
    hair: { at: [top[0] - 4, top[1] + 8], label: 'her hair' },
  };
  ch.targets = Object.entries(things).map(([id, t], i) => ({
    id, at: her.x + i, range: 999, label: t.label,
    box: [t.at[0] - 24, t.at[1] - 24, t.at[0] + 24, t.at[1] + 24],
  }));
  let left = Object.keys(things);
  let tries = 0, t = 0;
  ch.setControl(false, true, left);
  ch.hint('<kbd>E</kbd> or click: reach for something');
  while (left.length && tries < 3) {
    const ev = ch.nextEvent(left);
    yield { tick: (dt) => (t += dt) > 30 || ev.tick() };
    if (!ev.value) break;
    ch.hint(null);
    const id = ev.value;
    left = left.filter((x) => x !== id);
    ch.setControl(false, false);
    tries++;
    const goal = things[id].at;
    ch.look('her', goal);
    ch.reachTo('her', 'N', goal);
    yield wait(0.9);
    // It slides away.
    ch.sound.slide();
    let slip = 0;
    ch.reachTo('her', 'N', () => [goal[0] + slip * 4, goal[1] + slip * 16]);
    if (id === 'hand') {
      // He holds her hand anyway, mitt and all.
      ch.reachTo('son', 'N', () => her.point('gripN'));
    }
    yield ch.tween(0.6, (e) => { slip = e; });
    if (tries === 1) yield* ch.say('c3_slide');
    else yield wait(0.6);
    if (id === 'hand') {
      yield wait(1.6);
      ch.reachTo('son', 'N', null);
    }
    ch.reachTo('her', 'N', null);
    ch.look('her', null);
    yield wait(0.6);
    if (left.length && tries < 3) {
      ch.setControl(false, true, left);
      if (tries === 1) ch.hint('<kbd>E</kbd> or click: reach for something');
    }
  }
  ch.hint(null);
  ch.setControl(false, false);
  ch.targets = [];
  yield wait(0.8);
}

function* nightScene(ch) {
  const son = ch.son;
  ch.setControl(false, false);
  // The light goes. He has a box on his lap.
  ch.box = 'lap';
  yield ch.tween(5, (e) => { ch.dim = 0.75 + 0.2 * e; });
  ch.look('son', () => ch.boxPoint());
  yield wait(0.8);
  yield* ch.say('c3_night');
  ch.look('son', null);
  // He falls asleep.
  son.setPose('asleep', {}, 3.0);
  yield wait(2.0);
  son.eyesClosed = true;
  ch.her.eyesClosed = true;
  ch.sound.startBreath();
  yield wait(5);
  ch.fadeRate = 0.18;
  ch.fadeTarget = 1;
  yield until(() => ch.fade > 0.97);
  yield wait(1.2);
}

const SCENES = { doctor: doctorScene, tube: tubeScene, mitts: mittsScene, night: nightScene };
