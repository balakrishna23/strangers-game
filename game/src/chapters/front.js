// The front room, for chapters 3 and 4. Her bed was moved down here, by the window, with
// his armchair by her head and her packed bag on the floor in front of the bed.
//
// She can't get up. The camera sits closer (zoomed in), and she can only look left and
// right: A and D (or the arrows), or a click on either side of the screen.

import { TUNING } from '../tuning.js';
import { visibility } from '../systems/contrast.js';
import { T, R as Rot, mul } from '../core/mat.js';
import { buildHouse, FRONT, SPOTS, DEFAULT_NOTES } from '../world/house.js';
import { hexRgb, mixRgb, rgbCss } from './script.js';
import { Stage } from './stage.js';

export const ZOOM = 1.4;
const CAM_Y = 110;
const D = TUNING.drift;
const PAPER = { day: hexRgb(TUNING.paper.day), night: hexRgb(TUNING.paper.night), dawn: hexRgb(TUNING.paper.dawn) };
// Where the box sits once he puts it on the bed, by her feet.
export const BOX_ON_BED = [1282, FRONT.mattress.top + 1];

export class FrontRoom extends Stage {
  constructor(opts) {
    super(opts);
    this.notes = this.save.facts['ch1.notes.spots'] || DEFAULT_NOTES;
    this.house = buildHouse({ era: 'front', notes: this.notes });
    this.bakeArea = { zoom: ZOOM, x0: FRONT.view[0], x1: FRONT.view[1] };
    this.targets = [];
    this.holes = [];
    this.mattress = FRONT.mattress;
  }

  resetFront() {
    this.camY = CAM_Y;
    this.lookX = 0;
    this.lookRest = 0;        // where the eyes settle when the player isn't looking about
    this.lookGoal = null;
    this.lookOn = false;
    this.lookedLeft = false;
    this.lookedRight = false;
    this.camFocus = 1450;
    this.doctor = 0;          // how far the doctor's hands are in: 0 (gone) to 1
    this.bag = 'floor';       // 'floor' | 'lift' | 'lap'
    this.bagLift = 0;         // 'lift': 0 on the floor, 1 on her lap
    this.box = 'none';        // 'none' | 'lap' | 'bed'
    this.boxOpen = 0;
    this.looseMitt = false;
    this.dim = 0.3;           // 0 daylight, 1 night
    this.dawn = 0;            // morning light in the endings
    this.mirrorSplit = 0;
    this.noteAnchor = null;
    this.spoonOn = 'none';
  }

  // Her, in bed, propped on the pillows, head to the right.
  placeHer(pose = 'propped') {
    const her = this.her;
    Object.assign(her.style, { clothes: 'night', hair: 'down', buttons: 'ok', buttonCount: 5, mouth: 'neutral', mitts: null, tube: false });
    this.place(her, pose, FRONT.herInBed, -1);
    this.blanket = { from: 'over', to: 'over', t: 1 };
  }

  // ---------- Looking ----------

  handleInput(dt) {
    if (this.lookOn && !this.choices) {
      for (const c of this.input.clicks) {
        const k = c.px / this.press.W;
        if (k < 0.3) this.lookGoal = -1;
        else if (k > 0.7) this.lookGoal = 1;
        else if (Math.abs(this.lookX) > 0.2) this.lookGoal = 0;
      }
    }
    super.handleInput(dt);
  }

  updateLook(dt) {
    if (this.lookOn && !this.choices) {
      const a = this.input.axis();
      if (a !== 0) {
        this.lookGoal = null;
        this.lookX = Math.max(-1, Math.min(1, this.lookX + a * dt * 0.7));
      } else if (this.lookGoal !== null) {
        const d = this.lookGoal - this.lookX;
        const stepX = Math.sign(d) * Math.min(Math.abs(d), dt * 0.7);
        this.lookX += stepX;
        if (Math.abs(d) < 0.001) this.lookGoal = null;
      }
      if (this.lookX < -0.6) this.lookedLeft = true;
      if (this.lookX > 0.6) this.lookedRight = true;
    } else if (!this.lookOn && this.lookX !== this.lookRest) {
      // Back to the bed (or wherever the scene wants her eyes), gently.
      const d = this.lookRest - this.lookX;
      this.lookX += Math.sign(d) * Math.min(Math.abs(d), dt * 0.5);
    }
  }

  // Where her eyes go while the player looks around.
  lookPoint() {
    return [this.camX + this.press.viewW / 2, 300];
  }

  camTargetX() {
    const viewW = this.press.viewW;
    const lo = FRONT.view[0], hi = FRONT.view[1] - viewW;
    if (hi <= lo) return (FRONT.view[0] + FRONT.view[1]) / 2 - viewW / 2;
    const center = Math.max(lo, Math.min(hi, this.camFocus - viewW / 2));
    const l = this.lookX;
    const x = l < 0 ? center + (lo - center) * -l : center + (hi - center) * l;
    return Math.max(lo, Math.min(hi, x));
  }

  // ---------- Places ----------

  doctorHand(i) {
    // The doctor stands just past the left edge of what she can see.
    const x = this.camX - 20 + this.doctor * (i === 0 ? 150 : 118);
    const bob = this.doctorTalk ? Math.sin(this.elapsed * 3.1 + i) * 2.4 : 0;
    return [x, (i === 0 ? 318 : 342) + bob];
  }

  boxPoint() {
    if (this.box === 'lap') {
      const [x, y] = this.son.point('lap');
      return [x - 6, y + 2];
    }
    return BOX_ON_BED;
  }

  // Where the bag sits. Lifting, it swings up in an arc from the floor to her lap.
  bagSpot() {
    const [fx, fy] = FRONT.bagByBed;
    const [lx, ly] = this.her.point('lap');
    const lap = [lx - 14, Math.min(ly + 2, FRONT.mattress.top)];
    if (this.bag === 'floor') return [fx, fy];
    if (this.bag === 'lap') return lap;
    const t = this.bagLift;
    return [fx + (lap[0] - fx) * t, fy + (lap[1] - fy) * t - 22 * Math.sin(Math.PI * t)];
  }

  // The top of the bag's handle, where a hand would hold it.
  bagHandle() {
    const [x, y] = this.bagSpot();
    return [x + 2, y - 36];
  }

  speakerPoint(who) {
    if (who === 'doctor') return [this.camX + 150, 240];
    if (who === 'note') return this.noteAnchor;
    return null;
  }

  // Where his hand goes so the spoon's bowl is at her mouth.
  spoonTarget() {
    const [mx, my] = this.her.point('mouth');
    return [mx - this.son.facing * 10, my + 1];
  }

  // ---------- Drawing ----------

  drawScene(items) {
    const P = this.props;
    const th = this.things;
    const put = (part, m, extra = {}) => items.push({ ...part, m, outlineAlpha: 1, ...extra });

    // The hall mirror, far off to the right: her own face, or a stranger's.
    if (this.camX + this.press.viewW > SPOTS.mirror[0] - 50) {
      const [mx, my] = SPOTS.mirror;
      const m = T(mx, my - 6);
      for (const part of [P.mirrorShoulders, P.mirrorFace, P.mirrorHair, P.mirrorEyes, P.mirrorMouth]) {
        items.push({ ...part, m, split: this.mirrorSplit, outlineAlpha: 1 });
      }
    }

    // The small table at the foot of the bed: a white plate on a white cloth, and a cup.
    const whiteVis = this.showOutlines ? 1 : visibility('light', 'light', this.drift, D.sameInkFadeStart, D.sameInkFadeEnd);
    const pm = T(...FRONT.plate);
    put(P.whitePlate, pm, { outlineAlpha: whiteVis });
    th.cup.forEach((p) => put(p, T(...FRONT.cup)));

    // The bag, on the floor in front of the bed.
    if (this.bag === 'floor') this.pushBag(items, T(...FRONT.bagByBed));

    // Her, under the blanket.
    this.pushBody(items, 'her');
    this.pushBlanket(items);
    if (this.looseMitt) put(th.looseMitt, T(FRONT.herInBed - 30, FRONT.mattress.top - 6));
    if (this.bag !== 'floor') this.pushBag(items, T(...this.bagSpot()));

    // The box of notes.
    if (this.box !== 'none') {
      const [bx, by] = this.boxPoint();
      const m = T(bx, by);
      th.box.forEach((p) => put(p, m));
      const lid = this.boxOpen > 0
        ? mul(T(bx + 18 * this.boxOpen, by - 14 - 6 * Math.sin(this.boxOpen * Math.PI)), Rot(0.5 * this.boxOpen))
        : T(bx, by - 14);
      put(th.boxLid, lid);
      if (this.boxOpen > 0.6) {
        // The notes inside, their edges showing.
        for (let i = 0; i < 3; i++) put(th.note[0], mul(T(bx - 8 + i * 7, by - 12 - i * 1.5), Rot(-0.2 + i * 0.18)), { outlineAlpha: 0.9 });
      }
    }

    // Him: in the armchair, kneeling by the bed or standing.
    this.pushBody(items, 'son');

    // The doctor: a pair of hands at the edge of what she can see.
    if (this.doctor > 0.01) {
      for (const i of [1, 0]) {
        const [hx, hy] = this.doctorHand(i);
        th.edgeHand.forEach((p) => put(p, T(hx, hy)));
      }
    }
  }

  paperColor() {
    const night = mixRgb(PAPER.day, PAPER.night, this.dim);
    return rgbCss(this.dawn > 0 ? mixRgb(night, mixRgb(PAPER.dawn, PAPER.day, 0.6), this.dawn) : night);
  }

  debugExtra() {
    const r = (v) => Math.round(v * 1000) / 1000;
    return { lookX: r(this.lookX), camX: Math.round(this.camX), bag: this.bag, box: this.box, paperOpen: !!(this.paperCard && this.paperCard.visible) };
  }
}
