// A paper puppet: flat ink parts that turn about pins (hip, shoulder), like a cut-out.
// Shapes are drawn facing right with the feet at (0, 0); facing left is a mirror flip.
//
// Angles: an arm angle of 0 points forward, PI/2 points straight down.

import { T, S, mul, about, apply } from '../core/mat.js';
import { TUNING } from '../tuning.js';

const ease = (v, t, k, dt) => v + (t - v) * (1 - Math.exp(-k * dt));

export class Puppet {
  constructor(rig, { x, y, facing = 1, pose = 'stand', speed }) {
    this.rig = rig;
    this.x = x;
    this.y = y;
    this.facing = facing;
    this.speed = speed;
    this.pose = pose;
    const p = rig.poses[pose];
    this.upperDy = p.upperDy;
    this.lean = p.lean;
    this.arm = p.arm;
    this.backArm = p.backArm;
    this.legs = p.legs;
    this.extraLean = 0;          // a nod, a lean toward the spoon
    this.armTarget = null;       // an angle that overrides the pose
    this.reach = null;           // a world point the front arm reaches for
    this.target = null;          // where it is walking to
    this.walking = false;
    this.phase = 0;
    this.lastStep = 0;
    this.onStep = null;
    this.mats = null;
    this.update(0);
  }

  setPose(pose) {
    if (!this.rig.poses[pose]) throw new Error(`unknown pose ${pose}`);
    this.pose = pose;
    this.legs = this.rig.poses[pose].legs;
  }

  walkTo(x) {
    this.target = x;
    if (this.pose !== 'stand') this.setPose('stand');
  }

  stop() {
    this.target = null;
    this.walking = false;
  }

  get arrived() {
    return this.target === null;
  }

  // Move toward the target. `limit(fromX, toX)` may shorten the step (holes, walls).
  update(dt, limit) {
    const pose = this.rig.poses[this.pose];
    this.walking = false;
    if (this.target !== null && dt > 0) {
      const dx = this.target - this.x;
      if (Math.abs(dx) < 0.5) {
        this.x = this.target;
        this.target = null;
      } else {
        this.facing = dx > 0 ? 1 : -1;
        const step = Math.sign(dx) * Math.min(Math.abs(dx), this.speed * dt);
        let to = this.x + step;
        let halted = false;
        if (limit) ({ x: to, halted } = limit(this.x, to));
        const moved = Math.abs(to - this.x);
        this.x = to;
        if (halted) {
          this.target = null;
          this.onHalt && this.onHalt();
        } else if (moved > 0) {
          this.walking = true;
          this.phase += moved * 0.085;
          const n = Math.floor(this.phase / Math.PI);
          if (n !== this.lastStep) {
            this.lastStep = n;
            this.onStep && this.onStep(this);
          }
        }
      }
    }

    const k = 7;
    this.upperDy = ease(this.upperDy, pose.upperDy, k, dt);
    this.lean = ease(this.lean, pose.lean + this.extraLean, k, dt);
    let armT = this.armTarget ?? pose.arm;
    if (this.reach) armT = this.angleTo(this.reach[0], this.reach[1]);
    const swing = this.walking ? Math.sin(this.phase) : 0;
    this.arm = ease(this.arm, armT + (this.reach || this.armTarget !== null ? 0 : -0.22 * swing), 9, dt);
    this.backArm = ease(this.backArm, pose.backArm + 0.22 * swing, 9, dt);
    if (!this.walking) this.phase = ease(this.phase, Math.round(this.phase / Math.PI) * Math.PI, 6, dt);
    this.mats = this.computeMats(swing);
  }

  // The front arm angle that points the hand (or spoon) at a world point.
  angleTo(wx, wy) {
    const m = this.mats || this.computeMats(0);
    const [sx, sy] = apply(m.upper, this.rig.shoulder[0], this.rig.shoulder[1]);
    return Math.atan2(wy - sy, (wx - sx) * this.facing) - this.lean;
  }

  computeMats(swing) {
    const r = this.rig;
    const bob = this.walking ? -1.2 * Math.abs(Math.sin(this.phase)) : 0;
    const root = mul(T(this.x, this.y), S(this.facing, 1));
    const upper = mul(root, mul(T(0, this.upperDy + bob), about(r.hip[0], r.hip[1], this.lean)));
    const legHip = r.legHips[this.legs] || r.hip;
    const legs = this.walking ? 0.32 * swing : 0;
    return {
      root,
      upper,
      frontLeg: mul(root, about(legHip[0], legHip[1], legs)),
      backLeg: mul(root, about(legHip[0], legHip[1], -legs)),
      arm: mul(upper, about(r.shoulder[0], r.shoulder[1], this.arm - Math.PI / 2)),
      backArmM: mul(upper, about(r.shoulder[0], r.shoulder[1], this.backArm - Math.PI / 2)),
    };
  }

  // A point on the front arm (in the arm's own drawing coordinates) in world units.
  armPoint(x, y) {
    return apply(this.mats.arm, x, y);
  }

  hand() {
    return this.armPoint(this.rig.hand[0], this.rig.hand[1]);
  }

  backHandPoint() {
    return apply(this.mats.backArmM, this.rig.hand[0], this.rig.hand[1]);
  }

  head() {
    return apply(this.mats.upper, this.rig.head[0], this.rig.head[1]);
  }

  mouth() {
    return apply(this.mats.upper, this.rig.mouth[0], this.rig.mouth[1]);
  }

  // Push this puppet's parts onto the frame's item list, back to front.
  items(out, extra = {}) {
    const m = this.mats;
    for (const part of this.rig.parts) {
      let mat;
      if (part.role === 'backArm') mat = m.backArmM;
      else if (part.role === 'arm') mat = m.arm;
      else if (part.role === 'frontLeg') mat = m.frontLeg;
      else if (part.role === 'backLeg') mat = m.backLeg;
      else mat = m.upper;
      const path = part.paths ? part.paths[this.legs] || part.paths.stand : part.path;
      out.push({ path, ink: part.ink, m: mat, outline: part.outline !== false, outlineAlpha: 1, ...extra });
    }
  }
}

export const SPEED = TUNING.walk;
