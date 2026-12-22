// The house, seen from the side like a cut-away: bedroom, dining room, hall.
// World units: 600 tall. The back wall is bare paper, the floor is warm ink,
// and the cut edge of the floor at the bottom is dark (speech sits there).
//
// Still shapes go into `pieces` and are drawn once per ink (see press.js).
// Things that move or change are built in `props` and drawn every frame.

import { box, oval, rough, shift, toPath, toPathMulti, mulberry32 } from '../press/shapes.js';
import { TUNING } from '../tuning.js';

const W = TUNING.world.houseWidth;
const FLOOR = TUNING.world.floorY;     // where the wall meets the floor
const FEET = 446;                      // where furniture stands

// Places the chapter script needs.
export const SPOTS = {
  bedroom: [0, 960],
  dining: [960, 1920],
  hall: [1920, W],
  // Bedroom, morning.
  window: [120, 260],
  sonAtWindow: 196,
  herInBed: 520,                        // her hip lying in bed (head on the pillow, to the left)
  sonBedside: 664,                      // sitting on the bed, facing her
  sonInFront: 566,                      // standing in front of her as she sits on the bed edge
  chest: 860,
  bedsideTable: [296, 370],
  mattress: { x0: 398, x1: 738, top: 384, bottom: 404 },
  // Dining room.
  herChair: 1556,                       // her hip when seated at the table (facing left)
  sonStool: 1446,                       // his hip on the stool, across the corner of the table from her
  sonBehind: 1604,                      // standing behind her chair
  plate: [1492, 344],
  bowl: [1508, 347],                    // her porridge, in front of her
  bowlEnd: [1330, 347],                 // where he leaves it to cool
  cup: [1486, 347],                     // her two-handled cup
  pillBox: [1456, 347],                 // in front of him
  glassOnTable: [1398, 347],
  cupboard: 1840,
  note: [443, 222],                     // the last note, by the bed
  bed: [384, 752],
  bagUnderBed: [560, FEET],
  bagByBed: [790, FEET],
  hooks: [2030, 2140],
  mirror: [2200, 190],
  bench: 2345,
  rug: { x0: 2462, x1: 2748 },
  photo: [2626, 202],
  door: [2770, 2860],
  sonAtRug: 2366,
  sonAtBench: 2452,
};

export const HOLES = [SPOTS.rug];

// The six places she can tape a note in chapter 1 (the first always goes by the bed).
// `at` is the note's centre; `walk` is where she stands to reach it.
export const NOTE_SPOTS = {
  bed: { at: [443, 222], walk: 470 },
  chest: { at: [846, 262], walk: 820 },
  window: { at: [1222, 236], walk: 1222 },
  cupboard: { at: [1812, 352], walk: 1770 },
  coats: { at: [1998, 236], walk: 2000 },
  door: { at: [2706, 262], walk: 2690 },
};
export const DEFAULT_NOTES = ['bed', 'window', 'door'];

// The front room, for chapters 3 and 4: her bed was moved down here, head to the right,
// with his armchair by her head.
export const FRONT = {
  mattress: { x0: 1246, x1: 1566, top: 384, bottom: 404 },
  herInBed: 1446,                       // her hip lying in bed (head on the pillow, to the right)
  chair: 1636,                          // his hip in the armchair, facing her
  bedsideTable: [1150, 1214],
  plate: [1182, 370],                   // the white plate on the white cloth
  cup: [1200, 373],
  bagByBed: [1440, FEET + 1],           // on the floor in front of the bed
  view: [960, 2400],                    // the part of the house baked for these chapters
};

// era: 'early' (chapter 1, years before), 'late' (chapter 2), 'front' (chapters 3 and 4).
// notes: the spots chosen in chapter 1. Later, the notes are gone and tape marks stay.
export function buildHouse({ era = 'late', notes = DEFAULT_NOTES, seed = 2 } = {}) {
  const rng = mulberry32(seed);
  const R = (pts, amt = 2.2) => toPath(rough(pts, amt, rng));
  const pieces = [];
  const add = (ink, path, outline = true, rule) => pieces.push({ ink, path, outline, rule });

  // Floor, floor edge, ceiling beam.
  add('warm', R([[0, FLOOR], [W, FLOOR], [W, 522], [0, 522]], 1.5), false);
  add('dark', R([[0, 520], [W, 520], [W, 600], [0, 600]], 1.5), false);
  add('dark', R([[0, 0], [W, 0], [W, 28], [0, 28]], 1.5), false);
  // Skirting along the back wall.
  add('dark', R(box(0, FLOOR - 8, W, FLOOR + 2), 1), false);

  // Partitions: door frames between the rooms.
  for (const x of [960, 1920]) {
    add('dark', R(box(x - 48, 120, x + 48, 134), 1.2));
    add('dark', R(box(x - 48, 120, x - 36, FLOOR), 1.2));
    add('dark', R(box(x + 36, 120, x + 48, FLOOR), 1.2));
  }

  // Tape marks where notes used to be (none yet in chapter 1; in chapter 2 the one by the
  // bed is still up).
  if (era !== 'early') {
    for (const id of notes) {
      if (id === 'bed' && era === 'late') continue;
      const spot = NOTE_SPOTS[id];
      if (spot) tape(add, R, spot.at[0] - 23, spot.at[1] - 27, rng);
    }
  }

  // ---------- Bedroom ----------
  window_(add, R, 120, 260, false);
  add('dark', R(box(80, 86, 300, 92), 0.6), false); // curtain rail
  // Bedside table.
  add('warm', R(box(302, 384, 364, FEET), 1));
  add('warm', R(box(296, 376, 370, 385), 0.8));
  add('dark', R(box(310, 404, 356, 407), 0.4), false);
  // Bed: the dark gap underneath (where the bag is), headboard, footboard, mattress, pillow.
  // In chapters 3 and 4 it has been moved to the front room.
  if (era !== 'front') {
    add('dark', R(box(404, 404, 732, FEET), 1.2), false);
    add('warm', R(box(384, 300, 404, FEET)));
    add('warm', R(box(732, 340, 752, FEET)));
    add('warm', R(box(398, 403, 738, 410), 0.8));
    add('light', R(box(398, 384, 738, 404)));
    add('light', R(oval(434, 377, 30, 9, 14)));
  }
  // The last note, low by the bed where nobody looked. Its words are drawn by the UI.
  if (era === 'late') {
    add('light', R([[420, 200], [466, 198], [468, 246], [422, 248]], 1.2));
    add('light', R(box(426, 192, 440, 202), 0.6));
    add('dark', toPathMulti([
      rough(box(428, 212, 458, 214), 0.6, rng),
      rough(box(428, 222, 452, 224), 0.6, rng),
      rough(box(428, 232, 456, 234), 0.6, rng),
    ]), false);
  }
  // Small chest of drawers.
  add('warm', R(box(820, 330, 900, FEET)));
  add('dark', R(box(830, 350, 890, 354), 0.6), false);
  add('dark', R(box(830, 392, 890, 396), 0.6), false);

  // ---------- Dining room (the front room in chapters 3 and 4) ----------
  window_(add, R, 1020, 1180);
  // Hanging lamp.
  add('dark', R(box(1229, 28, 1233, 150), 0.4), false);
  add('warm', R([[1206, 150], [1256, 150], [1268, 178], [1194, 178]]));
  let clothFront = null;
  if (era === 'front') frontRoom(add, R);
  else clothFront = diningRoom(add, R, pieces);
  // Cupboards, with picture labels (a cup, a plate) once she needs them.
  add('warm', R(box(1780, 230, 1904, FEET), 1.6));
  add('dark', R(box(1840, 236, 1844, FEET - 4), 0.5), false);
  if (era !== 'early') {
    label(add, R, 1798, 290, 'cup', rng);
    label(add, R, 1858, 290, 'plate', rng);
  }

  // ---------- Hall ----------
  // Coat hooks. Years before, the coats hang there; later they are put away, out of sight
  // of the door.
  add('dark', R(box(2030, 170, 2140, 178), 0.6));
  for (const x of [2046, 2085, 2124]) add('dark', R([[x, 176], [x + 4, 176], [x + 6, 196], [x + 1, 196]], 0.4), false);
  if (era === 'early') {
    add('dark', R([[2036, 178], [2058, 178], [2068, 300], [2028, 302]], 1.2));
    add('warm', R([[2076, 180], [2096, 180], [2104, 286], [2068, 288]], 1.2));
  }
  hall(add, R, rng);

  return { pieces, holes: HOLES, spots: SPOTS, width: W, clothFront, era };
}

function diningRoom(add, R, pieces) {
  // Table: top seen slightly from above, cloth hanging, legs.
  add('dark', R(box(1250, 400, 1260, FEET), 0.8));
  add('dark', R(box(1500, 400, 1510, FEET), 0.8));
  add('light', R([[1236, 334], [1516, 334], [1524, 356], [1228, 356]], 1.4));
  add('light', R([[1228, 356], [1524, 356], [1520, 404], [1232, 404]], 1.6));
  // The cloth's front is drawn again over him when he sits on the far side of the table.
  const clothFront = pieces[pieces.length - 1];
  // His stool, on the far side of the table, so he faces her across the corner.
  add('warm', R(box(1424, 398, 1468, 406), 1));
  add('warm', R(box(1428, 406, 1434, FEET), 0.6));
  add('warm', R(box(1458, 406, 1464, FEET), 0.6));
  // Her chair at the end of the table (she sits facing the table, so its back is on her right).
  add('warm', R(box(1536, 402, 1592, 410), 1));
  add('warm', R(box(1584, 296, 1592, FEET), 0.8));
  add('warm', R(box(1538, 410, 1544, FEET), 0.8));
  return clothFront;
}

// Her bed by the window, head to the right; a small table with a white cloth at its foot;
// his armchair by her head.
function frontRoom(add, R) {
  const m = FRONT.mattress;
  const [t0, t1] = FRONT.bedsideTable;
  // The small table, under a white cloth.
  add('warm', R(box(t0 + 8, 384, t1 - 8, FEET), 1));
  add('light', R([[t0 - 4, 376], [t1 + 4, 376], [t1 + 8, 404], [t0 - 8, 404]], 1));
  // Bed: dark gap, footboard (left), headboard (right), frame, mattress, pillow.
  add('dark', R(box(m.x0 + 6, 404, m.x1 - 6, FEET), 1.2), false);
  add('warm', R(box(m.x0 - 14, 340, m.x0 + 6, FEET)));
  add('warm', R(box(m.x1 - 6, 300, m.x1 + 14, FEET)));
  add('warm', R(box(m.x0, 403, m.x1, 410), 0.8));
  add('light', R(box(m.x0, m.top, m.x1, m.bottom)));
  add('light', R(oval(m.x1 - 36, 377, 30, 9, 14)));
  // His armchair: seat, back, arms, legs.
  const c = FRONT.chair;
  add('warm', R(box(c - 26, 394, c + 34, 412), 1.2));
  add('warm', R(box(c + 22, 300, c + 40, 412), 1.2));
  add('warm', R(box(c - 30, 360, c - 16, 400), 1));
  add('dark', R(box(c - 24, 412, c - 18, FEET), 0.5));
  add('dark', R(box(c + 30, 412, c + 36, FEET), 0.5));
}

function hall(add, R, rng) {
  // Mirror: frame ring and glass.
  const [mx, my] = SPOTS.mirror;
  add('warm', toPathMulti([rough(oval(mx, my, 42, 58, 22), 1.4, rng), oval(mx, my, 34, 50, 22).reverse()]), true, 'evenodd');
  add('light', R(oval(mx, my, 34, 50, 22), 0.8));
  add('dark', R(box(mx - 2, 120, mx + 2, my - 58), 0.3), false);
  // Bench.
  add('warm', R(box(2290, 406, 2400, 414), 1));
  add('dark', R(box(2296, 414, 2304, FEET), 0.5));
  add('dark', R(box(2386, 414, 2394, FEET), 0.5));
  // The dark rug in front of the door.
  add('dark', R([[2470, 452], [2740, 452], [2756, 500], [2454, 500]], 2));
  // Her mother's photo, by the door.
  add('dark', R(box(2600, 168, 2652, 236), 1));
  add('light', R(box(2606, 174, 2646, 230), 0.8));
  add('warm', R(oval(2626, 198, 9, 11, 12), 0.6), false);
  add('dark', R([[2614, 192], [2620, 182], [2634, 182], [2640, 194], [2638, 200], [2614, 200]], 0.6), false);
  add('dark', R([[2610, 230], [2614, 214], [2638, 214], [2642, 230]], 0.6), false);
  // Front door.
  add('dark', R(box(2760, 140, 2870, FLOOR + 2), 1));
  add('warm', R(box(2772, 152, 2858, FLOOR), 1.4));
  add('dark', R(box(2780, 168, 2850, 280), 1), false);
  add('warm', R(box(2786, 174, 2844, 274), 1), false);
  add('light', R(oval(2846, 316, 5, 5, 8), 0.4));
}

function window_(add, R, x1, x2, curtains = true) {
  add('dark', R(box(x1 - 8, 102, x2 + 8, 298), 1.2));
  add('warm', R(box(x1, 110, x2, 290), 1.6));
  add('dark', R(box((x1 + x2) / 2 - 3, 110, (x1 + x2) / 2 + 3, 290), 0.6), false);
  add('dark', R(box(x1, 196, x2, 202), 0.6), false);
  if (!curtains) return; // the bedroom curtains move, so they are drawn each frame
  add('light', R([[x1 - 26, 92], [x1 + 6, 92], [x1 - 2, 318], [x1 - 34, 318]], 2));
  add('light', R([[x2 - 6, 92], [x2 + 26, 92], [x2 + 34, 318], [x2 + 2, 318]], 2));
  add('dark', R(box(x1 - 40, 86, x2 + 40, 92), 0.6), false);
}

// Two strips of old tape and nothing between them.
function tape(add, R, x, y, rng) {
  const t = (rng() - 0.5) * 0.3;
  add('light', R([[x, y], [x + 14, y + t * 10], [x + 14, y + 6 + t * 10], [x, y + 6]], 0.6), false);
  add('light', R([[x + 32, y + 2], [x + 46, y + 1], [x + 46, y + 7], [x + 32, y + 8]], 0.6), false);
}

// A light card with a small dark picture on it, taped to a cupboard door.
function label(add, R, x, y, kind, rng) {
  add('light', R(box(x, y, x + 28, y + 28), 0.8));
  if (kind === 'cup') {
    add('dark', R([[x + 7, y + 9], [x + 19, y + 9], [x + 18, y + 21], [x + 8, y + 21]], 0.4), false);
    add('dark', R(box(x + 19, y + 12, x + 23, y + 17), 0.3), false);
  } else {
    add('dark', R(oval(x + 14, y + 15, 10, 4, 12), 0.4), false);
  }
}

// ---------- Moving and changing things ----------

export function buildProps(seed = 5) {
  const rng = mulberry32(seed);
  const R = (pts, amt = 1) => toPath(rough(pts, amt, rng));
  const [px, py] = SPOTS.plate;
  return {
    whitePlate: { ink: 'light', path: R(oval(0, 0, 30, 6, 16), 0.6), outline: true },
    whiteFood: { ink: 'light', path: R([[-14, -2], [-8, -7], [6, -8], [14, -3], [10, 0], [-10, 0]], 0.6), outline: true },
    darkPlate: { ink: 'dark', path: R(oval(0, 0, 30, 6, 16), 0.6), outline: true },
    darkFood: { ink: 'light', path: R([[-14, -2], [-8, -7], [6, -8], [14, -3], [10, 0], [-10, 0]], 0.6), outline: false },
    platePos: [px, py],
    glass: { ink: 'light', path: R([[-6, -18], [6, -18], [5, 0], [-5, 0]], 0.5), outline: true },
    bag: { ink: 'warm', path: R([[-20, -24], [20, -24], [24, 0], [-24, 0]], 1.2), outline: true },
    bagHandle: {
      ink: 'dark',
      path: toPathMulti([rough(oval(0, -26, 13, 12, 14), 0.6, rng), oval(0, -26, 9, 8, 14).reverse()]),
      rule: 'evenodd',
      outline: false,
    },
    bagClasp: { ink: 'light', path: R(box(-3, -24, 3, -19), 0.3), outline: false },
    // Her face in the mirror, seen from the front.
    mirrorFace: { ink: 'warm', path: R(oval(0, 0, 14, 18, 16), 0.8), outline: true },
    mirrorHair: {
      ink: 'light',
      path: R([[-17, -4], [-16, -16], [-8, -24], [8, -24], [16, -16], [17, -4], [12, -10], [0, -14], [-12, -10]], 0.8),
      outline: true,
    },
    mirrorEyes: { ink: 'dark', path: toPathMulti([oval(-5, -2, 1.8, 1.8, 8), oval(5, -2, 1.8, 1.8, 8)]), outline: false },
    mirrorMouth: { ink: 'dark', path: R(box(-4, 8, 4, 9.4), 0.2), outline: false },
    mirrorShoulders: { ink: 'dark', path: R([[-26, 34], [-16, 18], [16, 18], [26, 34]], 1), outline: true },
    // A warm glow that pulses on the note when she has been lost for a while.
    noteGlow: { ink: 'warm', path: R(box(-4, -4, 4, 4), 0.4), outline: false },
  };
}

// Where a click lands: the things she can use, with their hit boxes (world units).
export const TARGETS = [
  { id: 'note', box: [410, 186, 478, 256], at: 443, range: 60, label: 'Read the note' },
  { id: 'bed', box: [384, 300, 752, FEET + 10], at: 540, range: 90, label: 'Look under the bed' },
  { id: 'hooks', box: [2024, 160, 2146, 204], at: 2085, range: 70, label: 'Look at the hooks' },
  { id: 'mirror', box: [2156, 130, 2244, 250], at: 2200, range: 60, label: 'Look in the mirror' },
  { id: 'photo', box: [2596, 164, 2656, 240], at: 2440, range: 80, label: 'Look at the photo' },
  { id: 'bench', box: [2286, 376, 2404, FEET + 6], at: 2345, range: 60, label: 'Sit on the bench' },
  { id: 'door', box: [2760, 140, 2870, FLOOR], at: 2440, range: 60, label: 'Go to the door' },
  { id: 'chair', box: [1530, 290, 1600, FEET + 6], at: 1556, range: 60, label: 'Sit down' },
];
