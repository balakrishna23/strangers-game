import test from 'node:test';
import assert from 'node:assert/strict';
import { TUNING } from '../src/tuning.js';
import { clamp01, computeDrift, decaySpike, approach, layerOffset } from '../src/systems/drift.js';
import { visibility, isUsable, keyAlpha, holeActive, stopAtHoles } from '../src/systems/contrast.js';
import { dropChance, dropMask, hashString, letterNumbers } from '../src/systems/letters.js';

const D = TUNING.drift;
const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

test('drift starts and ends where the design says for chapter 2', () => {
  close(computeDrift({ start: D.ch2Start, end: D.ch2End, dusk: 0 }), 0.45);
  close(computeDrift({ start: D.ch2Start, end: D.ch2End, dusk: 1 }), 0.85);
  close(computeDrift({ start: D.ch2Start, end: D.ch2End, dusk: 0.5 }), 0.65);
});

test('drift stays between 0 and 1 whatever is added', () => {
  assert.equal(computeDrift({ start: 0.9, end: 1, dusk: 1, spike: 0.5 }), 1);
  assert.equal(computeDrift({ start: 0.1, end: 0.2, dusk: 0, humDip: 0.5 }), 0);
  assert.equal(clamp01(-3), 0);
  assert.equal(clamp01(7), 1);
});

test('a cough jolt fades back to nothing over its decay time', () => {
  let s = D.coughSpike;
  for (let i = 0; i < 60; i++) s = decaySpike(s, D.coughDecay / 120, D.coughSpike, D.coughDecay);
  close(s, D.coughSpike / 2, 1e-6);
  for (let i = 0; i < 70; i++) s = decaySpike(s, D.coughDecay / 120, D.coughSpike, D.coughDecay);
  assert.equal(s, 0);
});

test('approach never overshoots', () => {
  assert.equal(approach(0, 0.15, 0.6, 1), 0.15);
  close(approach(0, 0.15, 0.6, 0.1), 0.06);
  assert.equal(approach(0.15, 0, 0.6, 1), 0);
});

test('layers line up exactly at drift 0, the clear moment', () => {
  for (const ink of ['warm', 'light', 'dark', 'key']) {
    const [x, y, r] = layerOffset(TUNING.offsets, ink, 0);
    assert.equal(Math.abs(x) + Math.abs(y) + Math.abs(r), 0);
  }
  const [x] = layerOffset(TUNING.offsets, 'key', 1);
  assert.equal(x, TUNING.offsets.key[0]);
});

test('contrast: different inks always show, the white plate fades on the white cloth', () => {
  assert.equal(visibility('dark', 'light', 1, D.sameInkFadeStart, D.sameInkFadeEnd), 1);
  assert.equal(visibility('light', 'light', 0.3, D.sameInkFadeStart, D.sameInkFadeEnd), 1);
  assert.equal(visibility('light', 'light', 0.7, D.sameInkFadeStart, D.sameInkFadeEnd), 0);
  const atStart = visibility('light', 'light', D.ch2Start, D.sameInkFadeStart, D.sameInkFadeEnd);
  // The plate must be clearly visible when the chapter starts, so the player sees it go.
  assert.ok(atStart > 0.6, `plate visibility at chapter start is ${atStart}`);
  assert.ok(isUsable(0.5, TUNING.usable));
  assert.ok(!isUsable(0.1, TUNING.usable));
});

test('outlines weaken as drift rises, fully there at 0', () => {
  assert.equal(keyAlpha(0), 1);
  assert.ok(keyAlpha(0.85) < keyAlpha(0.45));
  assert.ok(keyAlpha(1) > 0);
});

test('the rug is a hole only above the threshold', () => {
  assert.ok(!holeActive(0.3, D.hole));
  assert.ok(holeActive(D.ch2Start, D.hole), 'chapter 2 starts above the hole threshold');
});

test('she stops at the near edge of a hole, from either side', () => {
  const holes = [{ x0: 100, x1: 200 }];
  assert.deepEqual(stopAtHoles(80, 95, holes, true), { x: 92, halted: true });
  assert.deepEqual(stopAtHoles(220, 205, holes, true), { x: 208, halted: true });
  assert.deepEqual(stopAtHoles(80, 95, holes, false), { x: 95, halted: false });
  assert.deepEqual(stopAtHoles(40, 50, holes, true), { x: 50, halted: false });
  // Standing at the edge and pushing again still holds her there.
  assert.deepEqual(stopAtHoles(92, 93, holes, true), { x: 92, halted: true });
});

test('letters: none drop below the start, never more than the cap', () => {
  assert.equal(dropChance(0.3, TUNING.text), 0);
  assert.equal(dropChance(1, TUNING.text), TUNING.text.dropMax);
  assert.ok(dropChance(0.7, TUNING.text) > 0);
});

test('letters: the same letters go first, and more go as drift rises', () => {
  const text = 'You are home. This is your house.';
  const nums = letterNumbers(text, hashString(text));
  const low = dropMask(text, nums, 0.15);
  const high = dropMask(text, nums, 0.45);
  for (let i = 0; i < text.length; i++) if (low[i]) assert.ok(high[i], 'a dropped letter came back');
  assert.ok(high.filter(Boolean).length > low.filter(Boolean).length);
  // Spaces and punctuation never drop.
  const all = dropMask(text, nums, 1);
  for (let i = 0; i < text.length; i++) if (!/[A-Za-z]/.test(text[i])) assert.equal(all[i], false);
  // Same text, same pattern, every time.
  assert.deepEqual(Array.from(letterNumbers(text, hashString(text))), Array.from(nums));
});
