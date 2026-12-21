import test from 'node:test';
import assert from 'node:assert/strict';
import { Puppet } from '../src/people/puppet.js';

// A rig with no drawings: enough to test walking, poses and reaching.
const rig = {
  hip: [0, -92],
  shoulder: [2, -160],
  hand: [2, -106],
  head: [3, -180],
  mouth: [13, -173],
  legHips: { stand: [0, -92], sit: [0, -62] },
  poses: {
    stand: { legs: 'stand', upperDy: 0, lean: 0.08, arm: 1.45, backArm: 1.55 },
    sit: { legs: 'sit', upperDy: 30, lean: 0.03, arm: 0.75, backArm: 0.85 },
  },
  parts: [],
};

test('walks to a point at its own speed and stops there', () => {
  const p = new Puppet(rig, { x: 0, y: 462, speed: 60 });
  p.walkTo(30);
  for (let i = 0; i < 30; i++) p.update(1 / 60);
  assert.ok(Math.abs(p.x - 30) < 1.01 * 30 / 2 + 1);
  for (let i = 0; i < 60; i++) p.update(1 / 60);
  assert.equal(p.x, 30);
  assert.ok(p.arrived);
});

test('turns to face where it walks', () => {
  const p = new Puppet(rig, { x: 100, y: 462, speed: 60, facing: 1 });
  p.walkTo(50);
  p.update(1 / 60);
  assert.equal(p.facing, -1);
});

test('a hole stops the walk and calls onHalt once', () => {
  const p = new Puppet(rig, { x: 0, y: 462, speed: 60 });
  let halts = 0;
  p.onHalt = () => halts++;
  p.walkTo(100);
  const limit = (from, to) => (to > 20 ? { x: 20, halted: true } : { x: to, halted: false });
  for (let i = 0; i < 120; i++) p.update(1 / 60, limit);
  assert.equal(p.x, 20);
  assert.equal(halts, 1);
});

test('reaching points the arm at the target', () => {
  const p = new Puppet(rig, { x: 0, y: 462, speed: 60, facing: 1 });
  // Straight ahead of the shoulder, so the hand should end up level with it.
  const [sx, sy] = [2, 462 - 160];
  p.reach = [sx + 200, sy];
  for (let i = 0; i < 120; i++) p.update(1 / 60);
  const [hx, hy] = p.hand();
  assert.ok(hx > sx + 40, `hand x ${hx}`);
  assert.ok(Math.abs(hy - sy) < 12, `hand y ${hy} vs shoulder ${sy}`);
});

test('sitting lowers the upper body by the pose amount', () => {
  const p = new Puppet(rig, { x: 0, y: 462, speed: 60, pose: 'stand' });
  const standing = p.head()[1];
  p.setPose('sit');
  for (let i = 0; i < 120; i++) p.update(1 / 60);
  const sitting = p.head()[1];
  assert.ok(sitting - standing > 25, `${standing} -> ${sitting}`);
});
