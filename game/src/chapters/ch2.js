// Chapter 2, "The spoon": one day, from waking to night.
//
// Morning: her son gets her up, helps with her teeth, her buttons, her hair, her tablets,
// and she feeds herself. The day passes. Dusk: he feeds her, she goes looking for home,
// the rug is a hole, he hums, one more spoon, night.
//
// The shared machinery is in stage.js. This file places people, keeps the day's clock and
// draws the chapter's things. The scenes are in ch2-morning.js and ch2-dusk.js.

import { TUNING } from '../tuning.js';
import { computeDrift, approach, clamp01 } from '../systems/drift.js';
import { visibility } from '../systems/contrast.js';
import { T, R as Rot, mul } from '../core/mat.js';
import { buildHouse, SPOTS, HOLES, TARGETS, DEFAULT_NOTES } from '../world/house.js';
import { curtainShapes } from '../world/things.js';
import { toPath } from '../press/shapes.js';
import { hexRgb, mixRgb, rgbCss } from './script.js';
import { Stage, LANE } from './stage.js';
import { MORNING_SCENES } from './ch2-morning.js';
import { DUSK_SCENES } from './ch2-dusk.js';

export const MORNING = ['wake', 'teeth', 'dress', 'walk', 'hair', 'pills', 'breakfast', 'day'];
export const DUSK = ['table', 'wander', 'rug', 'last'];
export const SECTIONS = [...MORNING, ...DUSK];
const SCENES = { ...MORNING_SCENES, ...DUSK_SCENES };

const D = TUNING.drift;
const BED_HIP = SPOTS.mattress.top - 2 - LANE;   // hip height sitting on the bed edge
// The rooms where he can be on the far side of the table.
const DINING = new Set(['walk', 'hair', 'pills', 'breakfast', 'day', 'table']);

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

export class Chapter2 extends Stage {
  constructor(opts) {
    super(opts);
    this.number = 2;
    this.sections = SECTIONS;
    this.scenes = SCENES;
    const notes = this.save.facts['ch1.notes.spots'] || DEFAULT_NOTES;
    this.house = buildHouse({ era: 'late', notes });
    this.targets = TARGETS;
    this.holes = HOLES;
    this.mattress = SPOTS.mattress;
    this.her.onHalt = () => {
      this.haltLock = 1;
      if (this.haltTimer > 0) return;
      this.events.push('halt');
      this.sound.gasp();
      this.her.setPose('halt', {}, 0.3);
      this.haltTimer = 1.3;
    };
  }

  resetChapter(section) {
    this.phase = MORNING.includes(section) ? 'morning' : 'dusk';
    const ds = DUSK_SETUP[section] || { spoons: 0, clock: 0 };
    this.spoons = ds.spoons;
    this.duskClock = ds.clock;
    this.dayT = CLOCK[section] ?? TUNING.morning.dayEnd;
    this.dayTarget = null;
    this.dusk = this.phase === 'dusk' ? clamp01(this.duskClock * TUNING.dusk.perSecond + this.spoons * TUNING.dusk.perSpoon) : 0;
    this.haltTimer = 0;
    this.haltLock = 0;
    this.sonReturning = false;
    this.wanderTime = 0;
    this.noteRead = false;
    this.fade = section === 'wake' || section === 'table' ? 1 : 0.6;
  }

  // Put everyone and everything where a section starts.
  placeFor(section) {
    const her = this.her, son = this.son;
    const i = SECTIONS.indexOf(section);
    const at = (name) => i >= SECTIONS.indexOf(name);

    // Things.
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
    son.style.towel = !at('walk');
    son.style.age = 'late';
    Object.assign(her.style, {
      clothes: at('walk') ? 'day' : 'night',
      hair: at('pills') ? 'bun' : 'down',
      buttons: 'off',
      buttonCount: 5,
      mouth: 'neutral',
      mitts: null,
      tube: false,
    });
    const place = (b, pose, x, facing, opts) => this.place(b, pose, x, facing, opts);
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
  }

  // The clock: a slow morning, a quick afternoon, then dusk.
  updateClock(dt) {
    if (this.phase === 'morning') {
      if (this.dayTarget !== null) this.dayT = approach(this.dayT, this.dayTarget, 1 / TUNING.morning.montageSeconds, dt);
      else this.dayT = Math.min(TUNING.morning.dayEnd, this.dayT + TUNING.morning.perSecond * dt);
    } else {
      this.duskClock += dt;
      this.dusk = clamp01(this.duskClock * TUNING.dusk.perSecond + this.spoons * TUNING.dusk.perSpoon);
    }
  }

  computeDriftNow() {
    const spike = this.settings.reduceMotion ? 0 : this.spike;
    if (this.phase === 'morning') {
      return computeDrift({ start: D.morningStart, end: D.ch2Start, dusk: this.dayT, spike, humDip: this.humDip });
    }
    return computeDrift({ start: D.ch2Start, end: D.ch2End, dusk: this.dusk, spike, humDip: this.humDip });
  }

  chapterUpdate(dt) {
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
        this.bark('lost');
      }
    }
    if (this.hintTimer > 0) {
      this.hintTimer -= dt;
      if (this.hintTimer <= 0 && this.section === 'wander') this.hint(null);
    }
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

  speakerPoint(who) {
    return who === 'note' ? [SPOTS.note[0], 180] : null;
  }

  // ---------- Drawing ----------

  drawScene(items) {
    const P = this.props;
    const th = this.things;
    const put = (part, m, extra = {}) => items.push({ ...part, m, outlineAlpha: 1, ...extra });

    // Bedroom curtains.
    const [wx1, wx2] = SPOTS.window;
    for (const pts of curtainShapes(this.curtain, wx1, wx2)) {
      items.push({ ink: 'light', path: toPath(pts), m: null, outline: true, outlineAlpha: 1 });
    }

    // The face in the mirror, when she stands near it.
    if (Math.abs(this.her.x - SPOTS.mirror[0]) < 70) this.pushMirrorFace(items, this.drift > D.mirror ? 2 + (this.drift - D.mirror) * 16 : 0);

    if (this.bag === 'under') this.pushBag(items, T(...SPOTS.bagUnderBed));

    // Bedside table, chest of drawers.
    const bt = T((SPOTS.bedsideTable[0] + SPOTS.bedsideTable[1]) / 2 + 12, 376);
    th.brushCup.forEach((p) => put(p, bt));
    if (this.brushes === 'cup') th.brushesInCup.forEach((p) => put(p, bt));
    if (this.clothes) th.clothes.forEach((p) => put(p, T(SPOTS.chest, 330)));

    // In the dining room he is on the far side of the table: he goes first, then the
    // cloth's front again (hiding his legs), then the things on the table, then her.
    const x = this.son.x;
    const sonBehind = DINING.has(this.section) && (this.sonBack || (x > 1200 && x < 1620));
    if (sonBehind) {
      this.pushBody(items, 'son');
      const c = this.house.clothFront;
      items.push({ ink: c.ink, path: c.path, m: null, outline: true, outlineAlpha: 1 });
    }

    // The table. White things on the white cloth show only by their outlines, which fade.
    const whiteVis = this.showOutlines ? 1 : this.plateVisibility();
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

    const herGroup = () => {
      if (!this.inBed) this.pushBlanket(items);
      this.pushBody(items, 'her');
      if (this.inBed) this.pushBlanket(items);
      if (this.bag === 'held') {
        const [hx, hy] = this.her.point('gripN');
        this.pushBag(items, T(hx, hy + 37));
      } else if (this.bag === 'bench') {
        this.pushBag(items, T(SPOTS.bench - 36, 406));
      }
      if (this.cup.held) {
        const m = mul(T(...this.cup.at), Rot(-this.her.facing * this.cup.tilt));
        th.cup.forEach((p) => put(p, m));
      }
    };
    if (sonBehind) herGroup();
    else { herGroup(); this.pushBody(items, 'son'); }

    // The note pin blinks if she has been lost a long time and has not read it.
    if (this.section === 'wander' && this.bag === 'under' && this.wanderTime > 80 && !this.noteRead && Math.floor(this.elapsed * 1.2) % 2 === 0) {
      items.push({ ...P.noteGlow, m: T(SPOTS.note[0], 192), outlineAlpha: 0 });
    }
  }

  // Her face in the hall mirror. Split apart when the print drifts: a stranger.
  pushMirrorFace(items, split) {
    const P = this.props;
    const [mx, my] = SPOTS.mirror;
    const m = T(mx, my - 6);
    for (const part of [P.mirrorShoulders, P.mirrorFace, P.mirrorHair, P.mirrorEyes, P.mirrorMouth]) {
      items.push({ ...part, m, split, outlineAlpha: 1 });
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

  debugExtra() {
    const r = (v) => Math.round(v * 1000) / 1000;
    return { phase: this.phase, dusk: r(this.dusk), day: r(this.dayT), spoons: this.spoons, plate: this.plate, bowl: this.bowl, bag: this.bag };
  }
}
