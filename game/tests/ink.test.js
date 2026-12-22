import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as ink from 'inkjs/full';
import { createLines, SPEAKERS } from '../src/dialogue/lines.js';

const read = (n) => readFileSync(new URL(`../ink/chapter-${n}.ink`, import.meta.url), 'utf8');
const source = read(2);
const NOTES = ['note_bed', 'note_chest', 'note_window', 'note_cupboard', 'note_coats', 'note_door'];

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

// Every knot each chapter's script asks for.
const KNOTS = {
  1: ['doc_letter', 'doc_list', 'doc_will', 'c1_letter', 'c1_list', 'c1_mother', 'c1_write', 'c1_written',
    'c1_son_in', 'c1_son_reads', 'c1_son_no', 'c1_after_door', 'c1_afternoon', 'c1_witness_1', 'c1_witness_2',
    'c1_witnesses_gone', 'c1_sew', 'c1_sewn', 'c1_notes', 'c1_notes_more', 'c1_notes_done', 'c1_mirror', 'c1_bag', ...NOTES],
  3: ['c3_doctor_1', 'c3_her', 'c3_doctor_2', 'c3_son_no', 'c3_doctor_3', 'c3_pull', 'c3_mitts', 'c3_slide', 'c3_night'],
  4: ['doc_copy', 'c4_wake', 'c4_son_seen', 'c4_mitt_free', 'c4_bag', 'c4_found', 'c4_wake_him', 'c4_he_wakes',
    'c4_show_her', 'c4_show_son', 'c4_ask', 'c4_keep', 'c4_keep_son', 'c4_keep_morning', 'c4_taste', 'c4_keep_song',
    'c4_keep_end', 'c4_stay', 'c4_stay_son', 'c4_stay_morning', 'c4_stay_song', 'c4_stay_end', 'c4_box', ...NOTES],
};

for (const n of [1, 3, 4]) {
  test(`chapter ${n} ink compiles and every knot the script uses has lines`, () => {
    const lines = createLines(ink, read(n));
    for (const k of KNOTS[n]) {
      const got = lines.knot(k);
      assert.ok(got.length > 0, `knot ${k} is empty`);
      for (const l of got) assert.ok(SPEAKERS.has(l.who), `${k}: ${l.who}`);
    }
  });
}

test('the copy in the lining says what she wrote in chapter 1', () => {
  const one = createLines(ink, read(1)).knot('doc_will').map((l) => l.text);
  const four = createLines(ink, read(4)).knot('doc_copy').map((l) => l.text);
  assert.deepEqual(four, one);
});

test('the notes read the same in chapter 1 and chapter 4', () => {
  const one = createLines(ink, read(1));
  const four = createLines(ink, read(4));
  for (const k of NOTES) assert.deepEqual(four.knot(k), one.knot(k), k);
});

test('the right people speak in chapters 1, 3 and 4', () => {
  assert.equal(createLines(ink, read(1)).knot('c1_witness_1')[0].who, 'stranger');
  assert.equal(createLines(ink, read(3)).knot('c3_doctor_2')[0].who, 'doctor');
  assert.equal(createLines(ink, read(4)).knot('c4_keep_end')[0].who, 'narration');
});

// Plain words only: no names and no places. Any capital letter in the middle of a line
// would be a name or a place, so only "I" and "Mother" are allowed there.
for (const n of [1, 2, 3, 4]) {
  test(`chapter ${n} dialogue names nobody and nowhere`, () => {
    const allowed = new Set(['I', "I'm", "I'll", "I've", 'Mother', "Mother's"]);
    for (const raw of read(n).split('\n')) {
      const line = raw.replace(/#.*$/, '').trim();
      if (!line || line.startsWith('//') || line.startsWith('=') || line.startsWith('-')) continue;
      const words = line.split(/\s+/);
      words.forEach((w, i) => {
        const prev = words[i - 1] || '';
        const sentenceStart = i === 0 || /[.?!:]$/.test(prev);
        const clean = w.replace(/[^A-Za-z']/g, '');
        if (!sentenceStart && /^[A-Z]/.test(clean)) assert.ok(allowed.has(clean), `capitalised word "${clean}" in: ${line}`);
      });
    }
  });
}
