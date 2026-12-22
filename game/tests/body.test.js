import test from 'node:test';
import assert from 'node:assert/strict';

// The shape files build Path2D objects. Node has none, so give it a stand-in.
globalThis.Path2D ??= class { moveTo() {} lineTo() {} arc() {} closePath() {} };

const { Body, ik2, BONES } = await import('../src/people/body.js');
const { herSpec } = await import('../src/people/her.js');
const { sonSpec } = await import('../src/people/son.js');
const { apply } = await import('../src/core/mat.js');

const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b}`);
const run = (b, secs, limit) => { for (let i = 0; i < Math.round(secs * 60); i++) b.update(1 / 60, limit); };

test('two-bone IK puts the end exactly on a reachable target', () => {
  const [a, b] = [40, 36];
  for (const [tx, ty, bend] of [[50, 20, 1], [-30, 40, -1], [10, -60, 1]]) {
    const [t1, t2] = ik2(0, 0, tx, ty, a, b, bend);
    const ex = a * Math.cos(t1) + b * Math.cos(t2);
    const ey = a * Math.sin(t1) + b * Math.sin(t2);
    near(ex, tx, 1e-6, 'x');
    near(ey, ty, 1e-6, 'y');
  }
});

test('IK bends the middle joint the way it is told', () => {
  // Reaching straight right: bend +1 puts the elbow below the line (y down is positive).
  const [up] = ik2(0, 0, 60, 0, 40, 36, 1);
  assert.ok(Math.sin(up) > 0);
  const [down] = ik2(0, 0, 60, 0, 40, 36, -1);
  assert.ok(Math.sin(down) < 0);
});

for (const [name, make] of [['her', herSpec], ['son', sonSpec]]) {
  test(`${name}: every shape is pinned to a real bone`, () => {
    const spec = make();
    const bones = new Set(BONES.map((b) => b[0]));
    for (const part of spec.parts) {
      if (part.cloth) continue;
      assert.ok(bones.has(part.bone), `unknown bone ${part.bone}`);
    }
    for (const [pt, [bone]] of Object.entries(spec.points)) assert.ok(bones.has(bone), `${pt} on ${bone}`);
  });

  test(`${name}: every pose solves to finite numbers`, () => {
    const b = new Body(make(), { x: 500, y: 462 });
    for (const pose of Object.keys(b.spec.poses)) {
      b.snapPose(pose);
      run(b, 0.2);
      const out = [];
      b.items(out);
      assert.ok(out.length > 20, 'drawn shapes');
      for (const it of out) {
        for (const k of ['a', 'b', 'c', 'd', 'e', 'f']) assert.ok(Number.isFinite(it.m[k]), `${pose} ${k}`);
      }
    }
  });

  test(`${name}: feet stay planted while walking (no sliding)`, () => {
    const b = new Body(make(), { x: 200, y: 462, speed: 80 });
    b.walkTo(900);
    run(b, 1.0); // up to full stride
    const beta = b.spec.gait.stance;
    let worst = 0, checked = 0, prev = null;
    for (let i = 0; i < 180; i++) {
      b.update(1 / 60);
      const ph = b.phase % 1;
      const ankle = b.at('shinN', b.J.ankle[0], b.J.ankle[1]);
      // Only frames well inside the stance part of the step.
      if (ph > 0.05 && ph < beta - 0.05) {
        if (prev) { worst = Math.max(worst, Math.abs(ankle[0] - prev[0])); checked++; }
        prev = ankle;
      } else prev = null;
    }
    assert.ok(checked > 20, 'enough stance frames');
    assert.ok(worst < 0.2, `foot slid ${worst} per frame`);
  });

  test(`${name}: the hips rise and fall while walking`, () => {
    const b = new Body(make(), { x: 200, y: 462, speed: 80 });
    b.walkTo(900);
    run(b, 1.0);
    let lo = Infinity, hi = -Infinity;
    for (let i = 0; i < 120; i++) {
      b.update(1 / 60);
      const y = b.frame.hip[1];
      lo = Math.min(lo, y); hi = Math.max(hi, y);
    }
    assert.ok(hi - lo > 0.3, `bob ${hi - lo}`);
    assert.ok(hi - lo < 8, `bob ${hi - lo}`);
  });

  test(`${name}: walking arrives and stops`, () => {
    const b = new Body(make(), { x: 300, y: 462 });
    b.walkTo(340);
    run(b, 4);
    assert.equal(b.x, 340);
    assert.ok(b.arrived);
    b.walkTo(310);
    b.update(1 / 60);
    assert.equal(b.facing, -1);
  });
}

test('a hole stops her walk and calls onHalt once', () => {
  const b = new Body(herSpec(), { x: 0, y: 462, speed: 60 });
  let halts = 0;
  b.onHalt = () => halts++;
  b.walkTo(100);
  const limit = (from, to) => (to > 20 ? { x: 20, halted: true } : { x: to, halted: false });
  run(b, 3, limit);
  assert.equal(b.x, 20);
  assert.equal(halts, 1);
});

test('sitting puts her feet where the pose says', () => {
  const b = new Body(herSpec(), { x: 1000, y: 462, facing: -1 });
  b.snapPose('sit');
  const want = b.spec.poses.sit.feet.N[0];
  const [lx, ly] = b.local('shinN', b.J.ankle[0], b.J.ankle[1]);
  near(lx, want, 0.01, 'ankle x');
  near(ly, -b.ankleH, 0.01, 'ankle y');
  near(b.frame.hip[1], -66, 1e-9, 'hip height');
});

test('a reach brings the hand to a point in front of her', () => {
  const b = new Body(herSpec(), { x: 1000, y: 462, facing: -1 });
  b.snapPose('sit');
  const target = [1000 - 30, 462 - 120]; // in front (she faces left) and at chest height
  b.setReach('N', target);
  run(b, 1);
  const wrist = b.at('foreN', b.J.wrist[0], b.J.wrist[1]);
  near(wrist[0], target[0], 0.5, 'wrist x');
  near(wrist[1], target[1], 0.5, 'wrist y');
  b.setReach('N', null);
  run(b, 1);
  const back = b.at('foreN', b.J.wrist[0], b.J.wrist[1]);
  assert.ok(Math.hypot(back[0] - target[0], back[1] - target[1]) > 5, 'hand goes back to her lap');
});

test('blending between poses keeps the planted feet still', () => {
  // Stand to "held" (both place feet by IK): the near ankle should only move as far as the
  // pose targets differ, never jump.
  const b = new Body(herSpec(), { x: 600, y: 462 });
  b.snapPose('sit');
  b.setPose('sitLean', {}, 0.6);
  let prev = b.local('shinN', b.J.ankle[0], b.J.ankle[1]);
  let worst = 0;
  for (let i = 0; i < 40; i++) {
    b.update(1 / 60);
    const now = b.local('shinN', b.J.ankle[0], b.J.ankle[1]);
    worst = Math.max(worst, Math.hypot(now[0] - prev[0], now[1] - prev[1]));
    prev = now;
  }
  assert.ok(worst < 0.5, `ankle moved ${worst} in one frame`);
});

test('lying down turns the whole body on its side', () => {
  const b = new Body(herSpec(), { x: 500, y: 462 });
  b.snapPose('lie');
  const head = b.local('head', 3, -184);
  const ankle = b.local('shinN', b.J.ankle[0], b.J.ankle[1]);
  // Head and feet at about the same height, far apart sideways.
  assert.ok(Math.abs(head[1] - ankle[1]) < 20, `heights ${head[1]} ${ankle[1]}`);
  assert.ok(Math.abs(head[0] - ankle[0]) > 120, `spread ${head[0]} ${ankle[0]}`);
});

test('the grip matrix follows the hand', () => {
  const b = new Body(sonSpec(), { x: 400, y: 462 });
  const m = b.gripMatrix('N');
  const [gx, gy] = apply(m, 0, 0);
  const p = b.point('gripN');
  near(gx, p[0], 1e-6, 'x');
  near(gy, p[1], 1e-6, 'y');
});
