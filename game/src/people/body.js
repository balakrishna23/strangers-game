// A jointed body: a 2D skeleton with real joints (spine, neck, shoulders, elbows, wrists,
// hips, knees, ankles), moved the way bodies move:
//   - feet stay planted while walking (no sliding), and the hips rise and fall with each step;
//   - hands and feet are placed with inverse kinematics (IK): give a point, and the elbow
//     or knee angle is worked out, the way a real arm reaches for a cup;
//   - poses blend smoothly, so sitting down or standing up moves through real positions;
//   - small signs of life: breathing, blinking, looking at things, a mouth that moves when talking.
//
// Shapes are drawn in a standing "rest" pose (facing right, feet at 0, up is negative y).
// Each shape is pinned to a bone and follows it, like a cut-paper puppet with real joints.

import { T, S, mul, about, apply } from '../core/mat.js';

// name, parent, pivot joint, end joint
export const BONES = [
  ['pelvis', 'root', 'hip', 'waist'],
  ['spineUp', 'pelvis', 'waist', 'neck'],
  ['neck', 'spineUp', 'neck', 'skull'],
  ['head', 'neck', 'skull', 'crown'],
  ['thighN', 'root', 'hip', 'knee'], ['shinN', 'thighN', 'knee', 'ankle'], ['footN', 'shinN', 'ankle', 'toe'],
  ['thighF', 'root', 'hip', 'knee'], ['shinF', 'thighF', 'knee', 'ankle'], ['footF', 'shinF', 'ankle', 'toe'],
  ['upperN', 'spineUp', 'shoulder', 'elbow'], ['foreN', 'upperN', 'elbow', 'wrist'], ['handN', 'foreN', 'wrist', 'fingers'],
  ['upperF', 'spineUp', 'shoulder', 'elbow'], ['foreF', 'upperF', 'elbow', 'wrist'], ['handF', 'foreF', 'wrist', 'fingers'],
];

const SIDES = ['N', 'F'];
const lerp = (a, b, t) => a + (b - a) * t;
const lerp2 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
const smooth = (t) => t * t * (3 - 2 * t);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const rotOf = (m) => Math.atan2(m.b, m.a);

// Two-bone IK. From a root joint at (sx, sy), bones of length a and b, reach (tx, ty).
// bend +1 puts the middle joint clockwise of the line (elbows), -1 anticlockwise (knees).
// Returns the absolute angles of the two bones.
export function ik2(sx, sy, tx, ty, a, b, bend) {
  const dx = tx - sx, dy = ty - sy;
  const d = clamp(Math.hypot(dx, dy), Math.abs(a - b) + 1e-4, a + b - 1e-4);
  const base = Math.atan2(dy, dx);
  const cosA = clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1);
  const t1 = base + bend * Math.acos(cosA);
  const ex = sx + a * Math.cos(t1), ey = sy + a * Math.sin(t1);
  const t2 = Math.atan2(sy + d * Math.sin(base) - ey, sx + d * Math.cos(base) - ex);
  return [t1, t2];
}

// Precompute rest angles and lengths for a skeleton.
export function makeSkeleton(joints) {
  const rest = {};
  for (const [name, parent, j0, j1] of BONES) {
    const p0 = joints[j0], p1 = joints[j1];
    rest[name] = {
      parent, pivot: p0,
      angle: Math.atan2(p1[1] - p0[1], p1[0] - p0[0]),
      length: Math.hypot(p1[0] - p0[0], p1[1] - p0[1]),
    };
  }
  return rest;
}

export class Body {
  constructor(spec, { x, y, facing = 1, pose = 'stand', speed = 60, style = {} }) {
    this.spec = spec;
    this.rest = makeSkeleton(spec.joints);
    this.J = spec.joints;
    this.x = x;
    this.y = y;
    this.facing = facing;
    this.speed = speed;
    this.style = { ...spec.style, ...style };
    this.legLen = this.rest.thighN.length + this.rest.shinN.length;
    this.ankleH = -spec.joints.ankle[1];

    // Walking.
    this.target = null;
    this.walking = false;
    this.phase = 0;
    this.gaitW = 0;
    this.lastP = { N: 0, F: 0.5 };
    this.onStep = null;
    this.onHalt = null;

    // Extra adjustments the script can set: a lean toward a spoon, a nod.
    this.extra = { lean: 0, hunch: 0, neck: 0, head: 0, tilt: 0 };
    this.reach = { N: null, F: null };
    this.reachW = { N: 0, F: 0 };
    this.reachLast = { N: null, F: null };
    this.lookAt = null;
    this.lookW = 0;
    this.eyesClosed = false;
    this.talking = false;
    this.mouthOpen = false;
    this.time = Math.random() * 10;
    this.blinkIn = 2 + Math.random() * 3;
    this.blinking = 0;
    this.mouthTimer = 0;

    this.poseName = pose;
    this.poseOpts = {};
    this.trans = null;
    // How fast a pose change plays: 1 normal, 0 paused, below 0 eases back (for "hold to do").
    this.transRate = 1;
    this.frame = null;
    this.frame = this.resolve(0);
    this.solve(this.frame);
  }

  // ---------- Script controls ----------

  setPose(name, opts = {}, dur = 0.5) {
    if (!this.spec.poses[name]) throw new Error(`unknown pose ${name}`);
    this.poseName = name;
    this.poseOpts = opts;
    this.trans = dur > 0 ? { from: this.frame, t: 0, dur, ease: opts.ease || smooth } : null;
    if (!this.spec.poses[name].gait) this.target = null;
  }

  // Jump straight to a pose (for setting up a scene).
  snapPose(name, opts = {}) {
    this.setPose(name, opts, 0);
    this.frame = this.resolve(0);
    this.solve(this.frame);
  }

  get pose() { return this.poseName; }
  get moving() { return !!this.trans; }
  // How far through the current pose change (1 when there is none).
  get poseProgress() { return this.trans ? clamp(this.trans.t / this.trans.dur, 0, 1) : 1; }

  walkTo(x) {
    if (!this.spec.poses[this.poseName].gait) this.setPose('stand', {}, 0.35);
    this.target = x;
  }

  stop() { this.target = null; }
  get arrived() { return this.target === null; }

  setReach(side, worldPoint) {
    this.reach[side] = worldPoint;
    if (worldPoint) this.reachLast[side] = worldPoint;
  }

  // World point -> the body's own coordinates (facing right, feet at 0).
  toLocal(wx, wy) { return [(wx - this.x) * this.facing, wy - this.y]; }
  toWorld(lx, ly) { return [this.x + lx * this.facing, this.y + ly]; }

  // ---------- Each frame ----------

  update(dt, limit) {
    this.time += dt;
    const spec = this.spec;
    const poseSpec = spec.poses[this.poseName];

    // Walk toward the target.
    this.walking = false;
    if (this.target !== null && poseSpec.gait && dt > 0) {
      const dx = this.target - this.x;
      if (Math.abs(dx) < 0.5) {
        this.x = this.target;
        this.target = null;
      } else {
        this.facing = dx > 0 ? 1 : -1;
        let to = this.x + Math.sign(dx) * Math.min(Math.abs(dx), this.speed * dt * (0.35 + 0.65 * this.gaitW));
        let halted = false;
        if (limit) ({ x: to, halted } = limit(this.x, to));
        const moved = Math.abs(to - this.x);
        this.x = to;
        if (halted) {
          this.target = null;
          this.onHalt && this.onHalt(this);
        } else if (moved > 0) {
          this.walking = true;
          this.phase += moved / (2 * spec.gait.step);
        }
      }
    }
    this.gaitW = clamp(this.gaitW + (this.walking ? 4 : -3.5) * dt, 0, 1);

    // Footsteps: a foot lands when its phase wraps round.
    for (const s of SIDES) {
      const p = (this.phase + (s === 'N' ? 0 : 0.5)) % 1;
      if (this.walking && p < this.lastP[s]) this.onStep && this.onStep(this, s);
      this.lastP[s] = p;
    }

    // Small signs of life.
    this.blinkIn -= dt;
    if (this.blinkIn <= 0) { this.blinking = 0.13; this.blinkIn = 2.5 + Math.random() * 4; }
    if (this.blinking > 0) this.blinking -= dt;
    if (this.talking) {
      this.mouthTimer -= dt;
      if (this.mouthTimer <= 0) { this.mouthOpen = !this.mouthOpen; this.mouthTimer = 0.07 + Math.random() * 0.11; }
    } else this.mouthOpen = this.style.mouth === 'open';

    for (const s of SIDES) {
      this.reachW[s] = clamp(this.reachW[s] + (this.reach[s] ? 1 : -1) * dt / 0.35, 0, 1);
    }
    this.lookW = clamp(this.lookW + (this.lookAt ? 1 : -1) * dt / 0.4, 0, 1);

    // Pose: the target pose, blended from the last one while changing.
    const target = this.resolve(dt);
    let frame = target;
    if (this.trans) {
      this.trans.t = Math.max(0, this.trans.t + dt * this.transRate);
      const e = this.trans.ease(clamp(this.trans.t / this.trans.dur, 0, 1));
      frame = this.blend(this.trans.from, target, e);
      if (this.trans.t >= this.trans.dur) this.trans = null;
    }
    this.frame = frame;
    this.solve(frame);
  }

  // Turn a pose description into numbers for this frame (with walking added).
  resolve() {
    const spec = this.spec;
    const p = spec.poses[this.poseName];
    const o = this.poseOpts || {};
    const f = {
      hip: [o.hipX ?? p.hipX ?? 0, 0],
      tilt: (o.tilt ?? p.tilt ?? 0) + this.extra.tilt,
      lean: (o.lean ?? p.lean ?? 0) + this.extra.lean,
      hunch: (o.hunch ?? p.hunch ?? 0) + this.extra.hunch,
      neck: (o.neck ?? p.neck ?? 0) + this.extra.neck,
      head: (o.head ?? p.head ?? 0) + this.extra.head,
      legs: {},
      arms: {},
    };
    // Breathing: the upper back rises and falls.
    f.hunch += 0.014 * Math.sin((this.time * 2 * Math.PI) / (spec.breath || 4.2));

    for (const s of SIDES) {
      const fk = (o.legs && o.legs[s]) || (p.legs && p.legs[s]);
      const foot = (o.feet && o.feet[s]) || (p.feet && p.feet[s]);
      if (fk) f.legs[s] = { mode: 'fk', hip: fk.hip || 0, knee: fk.knee || 0, ankle: fk.ankle || 0 };
      else f.legs[s] = { mode: 'ik', at: [foot[0], foot[1] ?? -this.ankleH], pitch: 0 };

      const hand = (o.hands && o.hands[s]) || (p.hands && p.hands[s]);
      const arm = (o.arms && o.arms[s]) || (p.arms && p.arms[s]) || { sh: 0, el: 0.3, wr: 0 };
      if (hand) f.arms[s] = { mode: 'ik', at: hand.slice(0, 2), wr: hand[2] || 0 };
      else f.arms[s] = { mode: 'fk', sh: arm.sh || 0, el: arm.el || 0, wr: arm.wr || 0 };
    }

    // Walking: feet follow the step cycle, the arms swing, the body leans a little more.
    if (p.gait && this.gaitW > 0) {
      const g = spec.gait, w = this.gaitW, S2 = 2 * g.step, beta = g.stance;
      for (const s of SIDES) {
        const leg = f.legs[s];
        if (leg.mode !== 'ik') continue;
        const ph = (this.phase + (s === 'N' ? 0 : 0.5)) % 1;
        let gx, gy, pitch = 0;
        if (ph < beta) {
          gx = S2 * beta * (0.5 - ph / beta);
          gy = -this.ankleH;
        } else {
          const u = (ph - beta) / (1 - beta);
          gx = S2 * beta * (-0.5 + smooth(u));
          gy = -this.ankleH - g.lift * Math.sin(Math.PI * u);
          pitch = -g.toe * Math.sin(Math.PI * u);
        }
        leg.at = [lerp(leg.at[0], gx, w), lerp(leg.at[1], gy, w)];
        leg.pitch = pitch * w;
        const arm = f.arms[s];
        if (arm.mode === 'fk') arm.sh += -g.armSwing * Math.cos(2 * Math.PI * ph) * w;
      }
      f.lean += g.lean * w;
    }

    // Standing: the hips sit as high as both legs allow, with soft knees.
    const hipY = o.hipY ?? p.hipY;
    if (hipY === undefined || hipY === 'auto') {
      const L = this.legLen * (spec.gait ? spec.gait.reach : 0.97);
      let y = -Infinity;
      for (const s of SIDES) {
        const leg = f.legs[s];
        if (leg.mode !== 'ik') continue;
        const dx = leg.at[0] - f.hip[0];
        y = Math.max(y, leg.at[1] - Math.sqrt(Math.max(1, L * L - dx * dx)));
      }
      f.hip[1] = Number.isFinite(y) ? y : this.J.hip[1];
    } else {
      f.hip[1] = hipY;
    }
    return f;
  }

  // Blend two pose frames. Where both place a foot (or hand) by IK, the target points
  // are blended so the foot stays put; otherwise the joint angles are blended.
  blend(a, b, t) {
    const out = {
      hip: lerp2(a.hip, b.hip, t),
      tilt: lerp(a.tilt, b.tilt, t),
      lean: lerp(a.lean, b.lean, t),
      hunch: lerp(a.hunch, b.hunch, t),
      neck: lerp(a.neck, b.neck, t),
      head: lerp(a.head, b.head, t),
      legs: {},
      arms: {},
    };
    for (const s of SIDES) {
      const la = a.legs[s], lb = b.legs[s];
      if (la.mode === 'ik' && lb.mode === 'ik') {
        out.legs[s] = { mode: 'ik', at: lerp2(la.at, lb.at, t), pitch: lerp(la.pitch, lb.pitch, t) };
      } else {
        const fa = la.mode === 'fk' ? la : this.legToFk(a, s);
        const fb = lb.mode === 'fk' ? lb : this.legToFk(b, s);
        out.legs[s] = { mode: 'fk', hip: lerp(fa.hip, fb.hip, t), knee: lerp(fa.knee, fb.knee, t), ankle: lerp(fa.ankle, fb.ankle, t) };
      }
      const aa = a.arms[s], ab = b.arms[s];
      if (aa.mode === 'ik' && ab.mode === 'ik') {
        out.arms[s] = { mode: 'ik', at: lerp2(aa.at, ab.at, t), wr: lerp(aa.wr, ab.wr, t) };
      } else {
        const fa = aa.mode === 'fk' ? aa : this.armToFk(a, s, aa.at, aa.wr);
        const fb = ab.mode === 'fk' ? ab : this.armToFk(b, s, ab.at, ab.wr);
        out.arms[s] = { mode: 'fk', sh: lerp(fa.sh, fb.sh, t), el: lerp(fa.el, fb.el, t), wr: lerp(fa.wr, fb.wr, t) };
      }
    }
    return out;
  }

  // Joint angles for a leg placed by IK in frame f.
  legToFk(f, s) {
    const R = this.rest;
    const leg = f.legs[s];
    const [t1, t2] = ik2(f.hip[0], f.hip[1], leg.at[0], leg.at[1], R.thighN.length, R.shinN.length, -1);
    const dThigh = t1 - f.tilt - R.thighN.angle;
    const dShin = t2 - t1 - (R.shinN.angle - R.thighN.angle);
    const dFoot = (leg.pitch || 0) - (f.tilt + dThigh + dShin);
    return { mode: 'fk', hip: -dThigh, knee: dShin, ankle: -dFoot };
  }

  // Joint angles for an arm whose wrist reaches (tx, ty) (local) in frame f.
  armToFk(f, s, at, wr = 0) {
    const R = this.rest;
    const D = this.torsoMats(f);
    const [sx, sy] = apply(D.spineUp, this.J.shoulder[0], this.J.shoulder[1]);
    const up = R['upper' + s], fore = R['fore' + s];
    const [t1, t2] = ik2(sx, sy, at[0], at[1], up.length, fore.length, 1);
    const phi = rotOf(D.spineUp);
    const dUp = t1 - phi - up.angle;
    const dFore = t2 - t1 - (fore.angle - up.angle);
    return { mode: 'fk', sh: -dUp, el: -dFore, wr };
  }

  torsoMats(f) {
    const J = this.J;
    const root = mul(T(f.hip[0] - J.hip[0], f.hip[1] - J.hip[1]), about(J.hip[0], J.hip[1], f.tilt));
    const pelvis = mul(root, about(J.hip[0], J.hip[1], f.lean));
    const spineUp = mul(pelvis, about(J.waist[0], J.waist[1], f.hunch));
    return { root, pelvis, spineUp };
  }

  // Work out every bone's matrix for this frame.
  solve(f) {
    const J = this.J;
    const D = this.torsoMats(f);
    // Look toward something: turn the neck and head a little.
    let neck = f.neck, head = f.head;
    const lookPt = this.lookAt || this.lookLast;
    if (lookPt && this.lookW > 0) {
      this.lookLast = lookPt;
      const nm = mul(D.spineUp, about(J.neck[0], J.neck[1], neck));
      const [hx, hy] = apply(nm, J.skull[0], J.skull[1]);
      const [lx, ly] = this.toLocal(lookPt[0], lookPt[1]);
      const want = clamp(Math.atan2(ly - hy, Math.max(4, lx - hx)) - rotOf(nm) - (this.spec.faceAngle || 0), -0.6, 0.6);
      neck += want * 0.4 * this.lookW;
      head += want * 0.6 * this.lookW;
    }
    D.neck = mul(D.spineUp, about(J.neck[0], J.neck[1], neck));
    D.head = mul(D.neck, about(J.skull[0], J.skull[1], head));

    const angles = {};
    for (const s of SIDES) {
      const leg = f.legs[s].mode === 'fk' ? f.legs[s] : this.legToFk(f, s);
      D['thigh' + s] = mul(D.root, about(J.hip[0], J.hip[1], -leg.hip));
      D['shin' + s] = mul(D['thigh' + s], about(J.knee[0], J.knee[1], leg.knee));
      D['foot' + s] = mul(D['shin' + s], about(J.ankle[0], J.ankle[1], -leg.ankle));

      let arm = f.arms[s].mode === 'fk' ? f.arms[s] : this.armToFk(f, s, f.arms[s].at, f.arms[s].wr);
      const w = this.reachW[s];
      const pt = this.reach[s] || this.reachLast[s];
      if (w > 0 && pt) {
        const r = this.armToFk(f, s, this.toLocal(pt[0], pt[1]), arm.wr);
        const e = smooth(w);
        arm = { sh: lerp(arm.sh, r.sh, e), el: lerp(arm.el, r.el, e), wr: arm.wr };
      }
      angles[s] = arm;
      D['upper' + s] = mul(D.spineUp, about(J.shoulder[0], J.shoulder[1], -arm.sh));
      D['fore' + s] = mul(D['upper' + s], about(J.elbow[0], J.elbow[1], -arm.el));
      D['hand' + s] = mul(D['fore' + s], about(J.wrist[0], J.wrist[1], -arm.wr));
    }
    this.D = D;
    this.W = mul(T(this.x, this.y), S(this.facing, 1));
    this.armAngles = angles;
  }

  // ---------- Where things are ----------

  // A rest-pose point pinned to a bone, in world units.
  at(bone, x, y) {
    const [lx, ly] = apply(this.D[bone], x, y);
    return this.toWorld(lx, ly);
  }

  // A rest-pose point pinned to a bone, in the body's own coordinates.
  local(bone, x, y) { return apply(this.D[bone], x, y); }

  point(name) {
    const P = this.spec.points;
    const [bone, x, y] = P[name];
    return this.at(bone, x, y);
  }

  // A matrix for a thing held in a hand. Its +x axis points along the hand.
  gripMatrix(side, upright = false) {
    const [bone, gx, gy] = this.spec.points['grip' + side];
    if (upright) {
      const [wx, wy] = this.at(bone, gx, gy);
      return T(wx, wy);
    }
    const handAngle = this.rest['hand' + side].angle;
    return mul(this.W, mul(this.D[bone], mul(T(gx, gy), about(0, 0, handAngle))));
  }

  // ---------- Drawing ----------

  // The outline goes round the whole body, not round every piece: each filled piece first
  // adds a thick dark line round itself, then all the fills are laid on top, so only the
  // outer half of the line shows at the edge of the figure. Pieces marked "edge" (the near
  // arm and leg, the ear, a collar) also get their own thin line on top, so they read
  // against the body behind them.
  items(out) {
    const W = this.W;
    const M = {};
    for (const [name] of BONES) M[name] = mul(W, this.D[name]);
    M.root = mul(W, this.D.root);
    const ow = this.spec.outlineW || 1.2;
    const sil = this.spec.silhouetteW || 2.8;
    const shown = [];
    for (const part of this.spec.parts) {
      if (part.show && !part.show(this)) continue;
      if (part.cloth) {
        const pts = part.cloth(this);
        if (!pts) continue;
        shown.push({ part, path: part.toPath(pts), m: W });
      } else {
        shown.push({ part, path: part.path, m: M[part.bone] });
      }
    }
    for (const { part, path, m } of shown) {
      if (part.stroke || part.outline === false) continue;
      out.push({ path, ink: 'key', m, stroke: sil, outline: false });
    }
    for (const { part, path, m } of shown) {
      out.push({
        path, ink: part.ink, m, stroke: part.stroke,
        outline: !!part.edge && !part.stroke, outlineAlpha: 1, outlineW: ow,
      });
    }
  }

  get eyesShut() { return this.eyesClosed || this.blinking > 0; }
}
