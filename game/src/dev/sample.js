// Dev only: both bodies in every pose, printed by the Press, to judge the look.
// Open /sample.html?drift=0.2&zoom=2&walk=1 on the dev server.

import { Press } from '../press/press.js';
import { Body } from '../people/body.js';
import { herSpec } from '../people/her.js';
import { sonSpec } from '../people/son.js';
import { box, toPath } from '../press/shapes.js';
import { mul, T, S } from '../core/mat.js';
import { TUNING } from '../tuning.js';

const q = new URLSearchParams(location.search);
const drift = Number(q.get('drift') ?? 0.15);
const zoom = Number(q.get('zoom') ?? 1);
const focusX = Number(q.get('x') ?? 0);
const focusY = Number(q.get('y') ?? 0);
const clothes = q.get('clothes') ?? 'day';
const hair = q.get('hair') ?? 'bun';
const walkOn = q.get('walk') === '1';

const canvas = document.getElementById('game');
const press = new Press(canvas);

const rowA = 250, rowB = 560;
const pieces = [
  { ink: 'dark', path: toPath(box(0, rowA, 2000, rowA + 12)), outline: false },
  { ink: 'dark', path: toPath(box(0, rowB, 2000, rowB + 40)), outline: false },
  // A chair seat and a stool to sit on.
  { ink: 'warm', path: toPath(box(300, rowA - 68, 352, rowA - 60)), outline: true },
  { ink: 'warm', path: toPath(box(296, rowB - 64, 340, rowB - 56)), outline: true },
];
press.bake(pieces, 2000);

const H = herSpec(), Sn = sonSpec();
const style = { clothes, hair };
const her = [
  ['stand', 70], ['stand', 170, 'walk'], ['sit', 330], ['sitLean', 450], ['halt', 560], ['held', 650], ['crouch', 750],
  ['lie', 900], ['sitBed', 1000],
].map(([pose, x, walk]) => {
  const b = new Body(H, { x, y: rowA, facing: pose === 'sit' || pose === 'sitLean' ? -1 : 1, style, speed: 50 });
  b.snapPose(pose);
  if (walk) b.walkTo(walkOn ? x + 4000 : x);
  if (pose === 'sit' || pose === 'sitLean') b.x = 340;
  b.x = pose === 'sitLean' ? 452 : b.x;
  return b;
});
const son = [
  ['stand', 70], ['stand', 170, 'walk'], ['stool', 330], ['offer', 450], ['bend', 560], ['kneel', 680], ['floor', 820],
].map(([pose, x, walk]) => {
  const b = new Body(Sn, { x, y: rowB, facing: 1, speed: 92, style: { towel: q.get('towel') === '1' } });
  b.snapPose(pose);
  if (pose === 'stool') b.x = 318;
  if (walk) b.walkTo(walkOn ? x + 4000 : x);
  return b;
});
const all = [...her, ...son];
// The walkers loop in place so they stay on screen.
const walkers = [her[1], son[1]];
const home = walkers.map((b) => b.x);

// Zoom so the focus point sits in the middle of the screen.
const Z = zoom === 1 ? T(0, 0) : mul(T(press.viewW / 2, 300), mul(S(zoom, zoom), T(-focusX, -focusY)));
let last = performance.now();
function tick(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  for (const b of all) b.update(dt);
  walkers.forEach((b, i) => { if (b.x > home[i] + 60) b.x -= 120; });
  let items = [];
  for (const b of all) b.items(items);
  if (window.__filter) items = window.__filter(items);
  for (const it of items) it.m = mul(Z, it.m);
  press.frame({ camX: 0, drift, paper: TUNING.paper.day, keyAlpha: 1, items, marks: false });
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
window.__sample = { her, son, press };
