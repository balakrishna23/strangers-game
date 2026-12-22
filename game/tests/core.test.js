import test from 'node:test';
import assert from 'node:assert/strict';
import { SAVE_KEY, emptySave, migrate, loadSave, writeSave, setFact, clearChapterFacts } from '../src/core/save.js';
import { createFlow, FLOW_TABLE } from '../src/core/flow.js';
import { actionForKey, walkAxis } from '../src/core/input.js';
import { T, R, mul, about, apply } from '../src/core/mat.js';
import { percentile, summarize } from '../src/core/loop.js';
import { PHRASE_A, BEAT, phraseSeconds } from '../src/core/audio.js';

function fakeStorage() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), map: m };
}

test('save: a fresh game, a round trip, and a fact by its fixed name', () => {
  const st = fakeStorage();
  assert.deepEqual(loadSave(st), emptySave());
  let s = setFact(emptySave(), 'ch2.hummed_along', true);
  assert.ok(writeSave(st, s));
  assert.equal(loadSave(st).facts['ch2.hummed_along'], true);
});

test('save: broken or odd data never crashes and never keeps bad values', () => {
  const st = fakeStorage();
  st.setItem(SAVE_KEY, '{not json');
  assert.deepEqual(loadSave(st), emptySave());
  const m = migrate({ chapter: 9, settings: { volume: 'loud', textScale: 1.5 }, facts: null });
  assert.equal(m.chapter, 1);
  assert.equal(m.settings.volume, 0.8);
  assert.equal(m.settings.textScale, 1.5);
  const broken = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('full'); } };
  assert.deepEqual(loadSave(broken), emptySave());
  assert.equal(writeSave(broken, emptySave()), false);
});

test('flow: the normal path through all four chapters', () => {
  const seen = [];
  const f = createFlow(FLOW_TABLE, { onEnter: (to, from, ev, info) => seen.push([to, info.fresh, info.epoch]) });
  const path = ['loaded', 'begin', 'continue', 'continue', 'pause', 'resume', 'chapterDone', 'continue',
    'chapterDone', 'continue', 'chapterDone', 'continue', 'storyDone', 'replay', 'continue', 'continue'];
  for (const ev of path) assert.ok(f.send(ev).accepted, ev);
  assert.equal(f.state, 'chapter');
  // Resuming from pause is not a fresh start; each new chapter is.
  const chapters = seen.filter(([to]) => to === 'chapter');
  assert.deepEqual(chapters.map((c) => c[1]), [true, false, true, true, true, true]);
  assert.equal(f.epoch, 5);
  assert.equal(seen.filter(([to]) => to === 'between').length, 5);
});

test('flow: carrying on from the title skips the content note', () => {
  const f = createFlow();
  f.send('loaded');
  assert.ok(f.send('carryOn').accepted);
  assert.equal(f.state, 'between');
  assert.ok(f.send('continue').accepted);
  assert.equal(f.state, 'chapter');
  assert.equal(f.send('carryOn').accepted, false);
});

test('save: starting a chapter again clears only its own facts', () => {
  let s = setFact(emptySave(), 'ch1.signature', [[0, 0]]);
  s = setFact(s, 'ch2.hummed_along', true);
  s = setFact(s, 'ch2.brushed', true);
  const c = clearChapterFacts(s, 2);
  assert.deepEqual(Object.keys(c.facts), ['ch1.signature']);
  assert.equal(Object.keys(s.facts).length, 3);
});

test('flow: moves that are not in the table are refused with a reason', () => {
  const f = createFlow();
  const r = f.send('pause');
  assert.equal(r.accepted, false);
  assert.match(r.reason, /boot/);
  assert.equal(f.state, 'boot');
  f.send('loaded');
  assert.equal(f.send('chapterDone').accepted, false);
  assert.equal(f.state, 'title');
});

test('input: keys map to actions, and opposite keys cancel out', () => {
  assert.equal(actionForKey('KeyA'), 'left');
  assert.equal(actionForKey('ArrowRight'), 'right');
  assert.equal(actionForKey('KeyE'), 'use');
  assert.equal(actionForKey('KeyH'), 'hum');
  assert.equal(actionForKey('Escape'), 'menu');
  assert.equal(actionForKey('KeyQ'), null);
  assert.equal(walkAxis(new Set(['left'])), -1);
  assert.equal(walkAxis(new Set(['left', 'right'])), 0);
  assert.equal(walkAxis(new Set()), 0);
});

test('matrices: turning about a pin keeps the pin still', () => {
  const m = mul(T(10, 5), about(0, -90, 0.7));
  const [x, y] = apply(m, 0, -90);
  assert.ok(Math.abs(x - 10) < 1e-9 && Math.abs(y + 85) < 1e-9);
  const [rx, ry] = apply(R(Math.PI / 2), 1, 0);
  assert.ok(Math.abs(rx) < 1e-9 && Math.abs(ry - 1) < 1e-9);
});

test('frame stats: percentiles of a known list', () => {
  const vals = Array.from({ length: 100 }, (_, i) => i + 1);
  assert.equal(percentile(vals, 0.5), 50);
  assert.equal(percentile(vals, 0.95), 95);
  assert.equal(percentile(vals, 0.99), 99);
  const s = summarize(new Float32Array([16.7, 16.6, 16.8, 33.3]));
  assert.equal(s.worst, 33.3);
  assert.equal(s.count, 4);
});

test('the song phrase is about 13 seconds and ends on a rest', () => {
  const secs = phraseSeconds(PHRASE_A);
  assert.ok(secs > 12 && secs < 15, `${secs}`);
  assert.equal(PHRASE_A[PHRASE_A.length - 1][0], null);
  assert.equal(BEAT, 0.42);
});
