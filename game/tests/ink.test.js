import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as ink from 'inkjs/full';
import { createLines } from '../src/dialogue/lines.js';

const source = readFileSync(new URL('../ink/chapter-2.ink', import.meta.url), 'utf8');

test('chapter 2 ink compiles and every knot the script uses has lines', () => {
  const lines = createLines(ink, source);
  const knots = [
    'm_curtains', 'm_wake', 'm_sit_up', 'm_legs', 'm_teeth', 'm_teeth_done', 'm_teeth_later', 'm_dress',
    'm_buttons', 'm_buttons_done', 'm_stand', 'm_stand_count', 'm_stood', 'm_walk', 'm_hair', 'm_hair_done', 'm_pills',
    'm_cup', 'm_breakfast', 'm_eat_1', 'm_eat_2', 'm_eat_3',
    'offer', 'spoon_1', 'cough', 'spoon_3', 'plate_swap', 'spoon_4', 'spoon_5', 'who_are_you',
    'wants_home', 'you_are_home', 'note', 'note_again', 'lost', 'bed_empty', 'bag', 'hooks',
    'mirror_stranger', 'mirror_self', 'photo', 'not_without_bag', 'rug_hole', 'son_arrives',
    'after_hum_yes', 'after_hum_no', 'come_sit', 'last_spoon', 'there', 'night',
  ];
  for (const k of knots) {
    const got = lines.knot(k);
    assert.ok(got.length > 0, `knot ${k} is empty`);
    for (const l of got) assert.ok(['son', 'her', 'narration', 'note'].includes(l.who), `${k}: ${l.who}`);
  }
});

test('lines keep their speakers', () => {
  const lines = createLines(ink, source);
  assert.deepEqual(lines.knot('spoon_5'), [{ who: 'son', text: 'Good. Do you want some water now?' }]);
  const arrive = lines.knot('son_arrives');
  assert.equal(arrive[1].who, 'her');
  assert.equal(lines.knot('night')[0].who, 'narration');
});

// Plain words only: no names and no places. Any capital letter in the middle of a line
// would be a name or a place, so only "I" and "Mother" are allowed there.
test('dialogue names nobody and nowhere', () => {
  const allowed = new Set(['I', "I'm", "I'll", 'Mother']);
  for (const raw of source.split('\n')) {
    const line = raw.replace(/#.*$/, '').trim();
    if (!line || line.startsWith('//') || line.startsWith('=') || line.startsWith('-')) continue;
    const words = line.split(/\s+/);
    words.forEach((w, i) => {
      const prev = words[i - 1] || '';
      const sentenceStart = i === 0 || /[.?!]$/.test(prev);
      const clean = w.replace(/[^A-Za-z']/g, '');
      if (!sentenceStart && /^[A-Z]/.test(clean)) assert.ok(allowed.has(clean), `capitalised word "${clean}" in: ${line}`);
    });
  }
});
