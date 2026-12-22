// Chapter 1, "The paper": years before. She has just been told.
//
// She reads the clinic letter and her own list, and remembers her mother's tied hands.
// She writes what she wants and signs it. Her son won't witness it; two strangers do.
// She sews a copy into the lining of her handbag, tapes notes to her future self, sees
// her own face in the hall mirror, and puts the bag under the bed.
//
// The print is only a hair out of line. Nothing can be failed.

import { TUNING } from '../tuning.js';
import { computeDrift } from '../systems/drift.js';
import { T } from '../core/mat.js';
import { buildHouse, SPOTS, HOLES, TARGETS, NOTE_SPOTS } from '../world/house.js';
import { PHRASE_A, PHRASE_B, phraseSeconds } from '../core/audio.js';
import { wait, until } from './script.js';
import { Stage } from './stage.js';

export const SECTIONS = ['letter', 'write', 'son', 'witness', 'sew', 'notes', 'mirror', 'bag'];
const HOLD = (what) => `Hold <kbd>E</kbd> or the mouse button ${what}`;
const DRIFT = 0.08;

// Where things lie on the table, in front of her.
const ON_TABLE = { letter: [1478, 350], list: [1446, 352], paper: [1472, 351], pen: [1500, 349], bag: [1424, 352] };
const NOTE_IDS = Object.keys(NOTE_SPOTS);

// Chapter 1 has its own labels for the things she can use.
const CH1_TARGETS = [
  ...NOTE_IDS.map((id) => {
    const { at, walk } = NOTE_SPOTS[id];
    return { id: 'spot_' + id, box: [at[0] - 30, at[1] - 34, at[0] + 30, at[1] + 30], at: walk, range: 50, label: 'Tape a note here' };
  }),
  { ...TARGETS.find((t) => t.id === 'mirror') },
  { ...TARGETS.find((t) => t.id === 'bed'), label: 'Put the bag under the bed' },
];

export class Chapter1 extends Stage {
  constructor(opts) {
    super(opts);
    this.number = 1;
    this.sections = SECTIONS;
    this.scenes = SCENES;
    this.house = buildHouse({ era: 'early' });
    this.targets = CH1_TARGETS;
    this.holes = HOLES;
    this.mattress = SPOTS.mattress;
  }

  resetChapter() {
    this.notesUp = [];
    this.noteAnchor = null;
    this.table = { letter: true, list: true, paper: false, pen: true, bag: false };
    this.sonGone = false;
    this.spotsShown = false;
  }

  placeFor(section) {
    const her = this.her, son = this.son;
    const i = SECTIONS.indexOf(section);
    const at = (name) => i >= SECTIONS.indexOf(name);
    Object.assign(her.style, { clothes: 'day', hair: 'bun', buttons: 'ok', buttonCount: 5, mouth: 'neutral', mitts: null, tube: false });
    Object.assign(son.style, { age: 'young', towel: false, mouth: 'neutral' });
    // Years younger: she stands straighter and walks a little quicker.
    her.extra = { lean: 0, hunch: -0.14, neck: -0.12, head: 0.12, tilt: 0 };
    her.speed = 66;
    this.table.paper = at('write') && !at('sew');
    this.table.bag = at('sew') && !at('notes');
    this.bag = at('bag') ? 'held' : at('notes') ? 'held' : 'none';
    if (at('notes')) this.notesUp = at('mirror') ? [...(this.save.facts['ch1.notes.spots'] || ['bed', 'window', 'door'])] : [];
    this.sonGone = true;
    switch (section) {
      case 'son':
        this.sonGone = false;
        this.place(son, 'stand', 2700, -1);
        this.place(her, 'sit', SPOTS.herChair, -1);
        break;
      case 'notes':
        this.place(her, 'stand', SPOTS.herChair - 40, -1);
        break;
      case 'mirror':
        this.place(her, 'stand', 1800, 1);
        break;
      case 'bag':
        this.place(her, 'stand', 2240, -1);
        break;
      default:
        this.place(her, 'sit', SPOTS.herChair, -1);
    }
    if (this.sonGone) this.place(son, 'stand', 3000, -1);
  }

  computeDriftNow() {
    const spike = this.settings.reduceMotion ? 0 : this.spike;
    return computeDrift({ start: DRIFT, end: DRIFT, dusk: 0, spike, humDip: this.humDip });
  }

  camTargetX() {
    const viewW = this.press.viewW;
    const s = this.section;
    const focus = ['letter', 'write', 'son', 'witness', 'sew'].includes(s) ? 1500 : this.her.x + this.her.facing * 60;
    return Math.max(0, Math.min(this.house.width - viewW, focus - viewW / 2));
  }

  paperColor() { return TUNING.paper.day; }

  speakerPoint(who) {
    if (who === 'note') return this.noteAnchor;
    if (who === 'stranger') return [this.camX + this.press.viewW * 0.78, 150];
    return null;
  }

  drawScene(items) {
    const th = this.things;
    const put = (part, m, extra = {}) => items.push({ ...part, m, outlineAlpha: 1, ...extra });

    // Notes on the walls, and (while she is choosing) a faint strip of tape where one could go.
    for (const id of this.notesUp) th.wallNote.forEach((p) => put(p, T(...NOTE_SPOTS[id].at)));
    if (this.spotsShown) {
      for (const id of NOTE_IDS) {
        if (this.notesUp.includes(id) || !this.control.targets.has('spot_' + id)) continue;
        put(th.wallNote[1], T(...NOTE_SPOTS[id].at), { outlineAlpha: 0.6 });
      }
    }

    // Her face in the mirror, in line: she knows it.
    if (Math.abs(this.her.x - SPOTS.mirror[0]) < 70) {
      const P = this.props;
      const m = T(SPOTS.mirror[0], SPOTS.mirror[1] - 6);
      for (const part of [P.mirrorShoulders, P.mirrorFace, P.mirrorHair, P.mirrorEyes, P.mirrorMouth]) items.push({ ...part, m, outlineAlpha: 1 });
    }

    if (this.bag === 'under') this.pushBag(items, T(...SPOTS.bagUnderBed));

    // The table.
    const tb = this.table;
    if (tb.list) th.list.forEach((p) => put(p, T(...ON_TABLE.list)));
    if (tb.letter) th.letter.forEach((p) => put(p, T(...ON_TABLE.letter)));
    if (tb.paper) th.paperFlat.forEach((p) => put(p, T(...ON_TABLE.paper)));
    if (tb.pen && !this.held.herN) th.pen.forEach((p) => put(p, T(...ON_TABLE.pen)));
    if (tb.bag) this.pushBag(items, T(...ON_TABLE.bag));

    this.pushBody(items, 'her');
    if (this.bag === 'held') {
      const [hx, hy] = this.her.point('gripF');
      this.pushBag(items, T(hx, hy + 37));
    }
    if (!this.sonGone) this.pushBody(items, 'son');
  }

  debugExtra() {
    return { notesUp: [...this.notesUp], bag: this.bag, paperOpen: !!(this.paperCard && this.paperCard.visible) };
  }
}

// ---------- The scenes ----------

function* letterScene(ch) {
  const her = ch.her;
  const card = ch.paperCard;
  ch.setControl(false, false);
  ch.fadeRate = 0.5;
  ch.look('her', () => ON_TABLE.letter);
  yield wait(2.2);
  yield* ch.tap('<kbd>E</kbd> or click to read the letter', 'read');
  ch.reachTo('her', 'N', [ON_TABLE.letter[0] + 4, ON_TABLE.letter[1] - 6]);
  yield wait(0.7);
  ch.sound.rustle();
  ch.table.letter = false;
  ch.held.herN = 'paper';
  ch.reachTo('her', 'N', () => { const [x, y] = her.point('chest'); return [x - 18, y + 4]; });
  yield wait(0.6);
  card.open(ch.doc('doc_letter', { kind: 'letter' }));
  yield* ch.tap('<kbd>E</kbd> or click to put it down', 'next');
  card.hide();
  yield* ch.say('c1_letter');

  // Her list, in her own hand.
  ch.held.herN = null;
  ch.table.letter = true;
  ch.reachTo('her', 'N', [ON_TABLE.list[0] + 3, ON_TABLE.list[1] - 5]);
  yield wait(0.7);
  ch.sound.rustle();
  ch.table.list = false;
  ch.held.herN = 'paper';
  ch.reachTo('her', 'N', () => { const [x, y] = her.point('chest'); return [x - 18, y + 4]; });
  card.open(ch.doc('doc_list', { kind: 'list', struck: ['Sort the photos.'] }));
  yield wait(1.2);
  yield* ch.tap('<kbd>E</kbd> or click', 'next');
  card.hide();
  yield* ch.say('c1_list');

  // Her mother's hands, tied, years ago. The print jolts.
  ch.spike = 0.22;
  card.open({ kind: 'memory', lines: [] });
  yield wait(2.8);
  card.hide();
  ch.held.herN = null;
  ch.table.list = true;
  ch.reachTo('her', 'N', null);
  yield wait(0.4);
  yield* ch.say('c1_mother');
  yield wait(0.5);
}

function* writeScene(ch) {
  const her = ch.her;
  const card = ch.paperCard;
  ch.setControl(false, false);
  ch.table.paper = true;
  ch.look('her', () => ON_TABLE.paper);
  yield* ch.say('c1_write');
  // The pen.
  ch.reachTo('her', 'N', [ON_TABLE.pen[0], ON_TABLE.pen[1] - 4]);
  yield wait(0.6);
  ch.held.herN = 'pen';
  const doc = ch.doc('doc_will', { kind: 'will', signLabel: 'Signed', witnesses: 2, shown: 0 });
  card.open(doc);
  const writing = (on) => ch.reachTo('her', 'N', on
    ? () => [ON_TABLE.paper[0] - 8 + Math.sin(ch.elapsed * 2.1) * 9, ON_TABLE.paper[1] - 4 + Math.sin(ch.elapsed * 17) * 1.2]
    : [ON_TABLE.paper[0] - 6, ON_TABLE.paper[1] - 6]);
  writing(false);
  let acc = 0;
  yield* ch.hold(7, HOLD('to write it'), {
    step: (p, held, dt) => {
      card.setShown(Math.floor(p * card.totalChars));
      writing(held);
      if (held) { acc += dt; if (acc > 0.28) { acc = 0; ch.sound.pen(); } }
    },
  });
  card.setShown(Infinity);
  writing(false);

  // Her signature: drawn with the mouse, or written for her while E is held.
  card.beginSigning();
  ch.hint('Sign it: draw with the mouse, or hold <kbd>E</kbd>');
  let p = 0, still = 0;
  yield {
    tick: (dt) => {
      if (ch.input.isHeld('use')) {
        p = Math.min(1, p + dt / 2.4);
        card.autoSign(p);
        writing(true);
        acc += dt;
        if (acc > 0.25) { acc = 0; ch.sound.pen(); }
        return p >= 1;
      }
      writing(!!card.live);
      if (card.live) { still = 0; acc += dt; if (acc > 0.25) { acc = 0; ch.sound.pen(); } } else still += dt;
      return card.signed && !card.live && still > 0.7;
    },
  };
  ch.hint(null);
  card.endSigning();
  ch.facts['ch1.signature'] = card.signature;
  writing(false);
  yield wait(0.6);
  yield* ch.say('c1_written');
  card.hide();
  ch.held.herN = null;
  ch.reachTo('her', 'N', null);
  ch.look('her', null);
  yield wait(0.5);
}

function* sonScene(ch) {
  const her = ch.her, son = ch.son;
  ch.setControl(false, false);
  // He lets himself in.
  ch.sound.door();
  ch.sonGone = false;
  son.x = 2700;
  son.facing = -1;
  yield wait(0.6);
  son.walkTo(1436);
  yield until(() => son.x < 2020);
  ch.look('her', () => son.point('head'));
  yield until(() => son.arrived);
  son.facing = 1;
  ch.look('son', () => her.point('head'));
  yield* ch.say('c1_son_in');
  // He picks up the paper and reads it.
  son.setPose('bend', {}, 0.7);
  ch.reachTo('son', 'N', [ON_TABLE.paper[0] - 6, ON_TABLE.paper[1] - 4]);
  yield wait(0.8);
  ch.table.paper = false;
  ch.held.sonN = 'paper';
  ch.sound.rustle();
  son.setPose('stand', {}, 0.7);
  ch.reachTo('son', 'N', () => { const [x, y] = son.point('chest'); return [x + 16, y + 8]; });
  ch.look('son', () => son.point('gripN'));
  yield wait(1.2);
  yield* ch.say('c1_son_reads');
  ch.look('son', () => her.point('head'));
  yield* ch.say('c1_son_no');
  // He puts it down and goes.
  son.setPose('bend', {}, 0.6);
  ch.reachTo('son', 'N', [ON_TABLE.paper[0] - 6, ON_TABLE.paper[1] - 4]);
  yield wait(0.7);
  ch.held.sonN = null;
  ch.table.paper = true;
  ch.reachTo('son', 'N', null);
  son.setPose('stand', {}, 0.5);
  ch.look('son', null);
  yield wait(0.4);
  son.facing = 1;
  son.walkTo(2820);
  yield until(() => son.x > 2100);
  ch.look('her', null);
  yield until(() => son.arrived);
  ch.sound.door();
  ch.sonGone = true;
  yield wait(1.6);
  ch.look('her', () => ON_TABLE.paper);
  yield* ch.say('c1_after_door');
}

function* witnessScene(ch) {
  const card = ch.paperCard;
  ch.setControl(false, false);
  ch.fadeRate = 1.2;
  ch.fadeTarget = 1;
  yield until(() => ch.fade > 0.97);
  yield* ch.say('c1_afternoon');
  ch.sound.knock();
  yield wait(0.8);
  const doc = ch.doc('doc_will', { kind: 'will', signLabel: 'Signed', witnesses: 2, signature: ch.facts['ch1.signature'] || ch.save.facts['ch1.signature'] || null });
  card.open(doc);
  ch.fadeRate = 0.8;
  ch.fadeTarget = 0;
  yield wait(1.0);
  // Two hands at the edge of the paper: people she barely knows.
  for (const [i, knot] of [[0, 'c1_witness_1'], [1, 'c1_witness_2']]) {
    let acc = 0;
    yield* ch.say(knot);
    yield ch.tween(2.4, (e) => {
      card.witness(i, e);
      acc += 1 / 60;
      if (acc > 0.25) { acc = 0; ch.sound.pen(); }
    });
    card.witness(i, 1);
    yield wait(0.5);
  }
  yield wait(0.8);
  card.hide();
  yield* ch.say('c1_witnesses_gone');
}

function* sewScene(ch) {
  const her = ch.her;
  ch.setControl(false, false);
  ch.table.bag = true;
  ch.table.paper = true;
  ch.look('her', () => ON_TABLE.bag);
  yield* ch.say('c1_sew');
  // The copy goes into the lining.
  ch.reachTo('her', 'N', [ON_TABLE.paper[0], ON_TABLE.paper[1] - 4]);
  yield wait(0.6);
  ch.table.paper = false;
  ch.held.herN = 'paper';
  ch.reachTo('her', 'N', [ON_TABLE.bag[0] + 8, ON_TABLE.bag[1] - 16]);
  yield wait(0.8);
  ch.held.herN = 'needle';
  ch.sound.rustle();
  // She hums all of it while she sews: the half he learns, and the half he never will.
  hum(ch);
  let acc = 0;
  yield* ch.hold(5, HOLD('to sew it into the lining'), {
    step: (p, held, dt) => {
      ch.reachTo('her', 'N', held
        ? () => [ON_TABLE.bag[0] + 6 + Math.sin(ch.elapsed * 3) * 7, ON_TABLE.bag[1] - 14 - Math.abs(Math.sin(ch.elapsed * 3)) * 10]
        : [ON_TABLE.bag[0] + 8, ON_TABLE.bag[1] - 16]);
      if (held) { acc += dt; if (acc > 1.0) { acc = 0; ch.sound.stitch(); } }
    },
  });
  ch.held.herN = null;
  ch.reachTo('her', 'N', null);
  yield wait(0.4);
  yield* ch.say('c1_sewn');
  // Up, with the bag.
  ch.table.bag = false;
  ch.bag = 'held';
  her.setPose('stand', {}, 1.4);
  yield until(() => !her.moving);

  yield wait(0.3);
}

// Her whole song, quietly, in her own voice.
function hum(ch) {
  const s = ch.sound;
  if (!s.ctx || ch.once.has('hum')) return;
  ch.once.add('hum');
  s.voice('her', 0, 0.8);
  const t0 = s.now + 0.3;
  s.sing('her', PHRASE_A, t0, { loud: 0.11 });
  s.sing('her', PHRASE_B, t0 + phraseSeconds(PHRASE_A), { loud: 0.11 });
}

function* notesScene(ch) {
  const her = ch.her;
  ch.setControl(false, false);
  her.facing = -1;
  yield* ch.say('c1_notes');
  ch.spotsShown = true;
  const chosen = [];
  const tapeOne = function* (id) {
    const spot = NOTE_SPOTS[id];
    ch.setControl(false, false);
    her.stop();
    her.facing = spot.at[0] >= her.x ? 1 : -1;
    ch.held.herN = 'note';
    ch.reachTo('her', 'N', [spot.at[0] - her.facing * 4, Math.max(spot.at[1], her.y - 190)]);
    yield wait(0.8);
    ch.sound.tape();
    ch.notesUp.push(id);
    chosen.push(id);
    ch.held.herN = null;
    yield wait(0.3);
    ch.reachTo('her', 'N', null);
    ch.noteAnchor = [spot.at[0], spot.at[1] - 40];
    yield* ch.say('note_' + id);
  };
  // The first by her bed.
  ch.setControl(true, true, ['spot_bed']);
  ch.hint('Walk to her bed: <kbd>A</kbd><kbd>D</kbd> or click');
  yield ch.nextEvent(['spot_bed']);
  ch.hint(null);
  yield* tapeOne('bed');
  yield* ch.say('c1_notes_more');
  // Two more, wherever the player chooses.
  for (let k = 0; k < 2; k++) {
    const left = NOTE_IDS.filter((id) => !chosen.includes(id)).map((id) => 'spot_' + id);
    ch.setControl(true, true, left);
    if (k === 0) { ch.hint('Choose a place for a note'); ch.hintTimer = 6; }
    const ev = ch.nextEvent(left);
    yield { tick: (dt) => { if (ch.hintTimer > 0 && (ch.hintTimer -= dt) <= 0) ch.hint(null); return ev.tick(); } };
    ch.hint(null);
    yield* tapeOne(ev.value.slice(5));
  }
  ch.spotsShown = false;
  ch.facts['ch1.notes.spots'] = chosen;
  ch.setControl(false, false);
  yield* ch.say('c1_notes_done');
}

function* mirrorScene(ch) {
  const her = ch.her;
  ch.setControl(true, true, ['mirror']);
  ch.hint('The hall: <kbd>A</kbd><kbd>D</kbd> or click');
  const ev = ch.nextEvent(['mirror']);
  yield { tick: () => { if (Math.abs(her.x - SPOTS.mirror[0]) < 260 && ch.hintText && ch.hintText.startsWith('The hall')) ch.hint(null); return ev.tick(); } };
  ch.hint(null);
  ch.setControl(false, false);
  her.stop();
  her.facing = 1;
  ch.look('her', [SPOTS.mirror[0] + 10, SPOTS.mirror[1]]);
  yield wait(0.8);
  her.style.mouth = 'smile';
  yield* ch.say('c1_mirror');
  her.style.mouth = 'neutral';
  ch.look('her', null);
  yield wait(0.4);
}

function* bagScene(ch) {
  const her = ch.her;
  ch.setControl(true, true, ['bed']);
  ch.hint('Back to the bedroom: <kbd>A</kbd><kbd>D</kbd> or click');
  const ev = ch.nextEvent(['bed']);
  yield { tick: () => { if (her.x < 960 && ch.hintText && ch.hintText.startsWith('Back')) ch.hint(null); return ev.tick(); } };
  ch.hint(null);
  ch.setControl(false, false);
  her.stop();
  her.facing = 1;
  her.setPose('crouch', {}, 1.0);
  yield wait(1.0);
  ch.reachTo('her', 'F', [SPOTS.bagUnderBed[0], SPOTS.bagUnderBed[1] - 10]);
  yield wait(0.7);
  ch.bag = 'under';
  ch.sound.rustle();
  ch.reachTo('her', 'F', null);
  yield wait(0.5);
  her.setPose('stand', {}, 1.3);
  yield until(() => !her.moving);
  yield* ch.say('c1_bag');
  yield wait(0.6);
  ch.fadeRate = 0.35;
  ch.fadeTarget = 1;
  yield until(() => ch.fade > 0.97);
  yield wait(0.8);
}

const SCENES = {
  letter: letterScene, write: writeScene, son: sonScene, witness: witnessScene,
  sew: sewScene, notes: notesScene, mirror: mirrorScene, bag: bagScene,
};

