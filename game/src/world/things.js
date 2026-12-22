// Small things people hold or use, and the soft things that change shape (blanket, curtains).
//
// Hand-held things are drawn around (0, 0) = where the hand grips them, pointing along +x.
// The chapter places them with a matrix each frame (see placeHeld in ch2.js).

import { box, oval, rough, toPath, toPathMulti, toLines, mulberry32 } from '../press/shapes.js';

export function buildThings(seed = 11) {
  const rng = mulberry32(seed);
  const R = (pts, amt = 0.3) => toPath(rough(pts, amt, rng));
  const F = (pts) => toPath(pts);
  return {
    // A spoon: handle in the fist, bowl ahead of the thumb.
    spoon: [
      { ink: 'light', path: F([[-9, -0.8], [4, -0.9], [5, -0.4], [5, 0.4], [4, 0.9], [-9, 0.8]]), outline: true, outlineW: 0.8 },
      { ink: 'light', path: F(oval(8.6, 0, 4, 2.4, 12)), outline: true, outlineW: 0.8 },
    ],
    spoonFood: { ink: 'light', path: F(oval(8.6, -1.6, 2.6, 1.6, 10)), outline: true, outlineW: 0.6 },
    // A toothbrush; the head (+x end) goes in the mouth.
    toothbrush: [
      { ink: 'light', path: F([[-8, -0.8], [9, -0.9], [9, 0.9], [-8, 0.8]]), outline: true, outlineW: 0.7 },
      { ink: 'warm', path: F([[8.6, -3.2], [13.4, -3.2], [13.4, -0.6], [8.6, -0.6]]), outline: true, outlineW: 0.6 },
    ],
    // His hairbrush: wooden handle, wide head, bristles underneath.
    hairbrush: [
      { ink: 'warm', path: R([[-12, -1.4], [2, -1.8], [2, 1.8], [-12, 1.4]], 0.2), outline: true, outlineW: 0.8 },
      { ink: 'warm', path: R(oval(8, -0.4, 7, 3, 14), 0.2), outline: true, outlineW: 0.8 },
      { ink: 'dark', path: toLines([[[3, 2.4], [3, 4.6]], [[5.5, 2.6], [5.5, 5]], [[8, 2.6], [8, 5.2]], [[10.5, 2.6], [10.5, 5]], [[13, 2.2], [13, 4.4]]]), stroke: 0.6 },
    ],
    // Two small tablets, in a palm.
    tablets: { ink: 'light', path: toPathMulti([oval(-1.6, 0, 1.5, 1, 8), oval(1.8, 0.3, 1.3, 1.3, 8)]), outline: true, outlineW: 0.5 },
    // The two-handled cup she can hold steady. Drawn with its base at (0, 0).
    cup: [
      {
        ink: 'warm',
        path: toPathMulti([rough(oval(-9, -8, 4, 4.4, 10), 0.15, rng), oval(-9, -8, 2.2, 2.6, 10).reverse(),
          rough(oval(9, -8, 4, 4.4, 10), 0.15, rng), oval(9, -8, 2.2, 2.6, 10).reverse()]),
        rule: 'evenodd', outline: true, outlineW: 0.8,
      },
      { ink: 'warm', path: R([[-7, -15], [7, -15], [6, -1], [4, 0], [-4, 0], [-6, -1]], 0.2), outline: true, outlineW: 0.9 },
      { ink: 'light', path: R([[-4, -11], [4, -11], [4, -8], [-4, -8]], 0.1), outline: false },
    ],
    // A plain glass of water.
    glass: [
      { ink: 'light', path: R([[-5, -15], [5, -15], [4, 0], [-4, 0]], 0.2), outline: true, outlineW: 0.8 },
    ],
    // His glass on the bedside table, with the toothbrushes standing in it.
    brushCup: [
      { ink: 'light', path: R([[-5, -14], [5, -14], [4, 0], [-4, 0]], 0.2), outline: true, outlineW: 0.8 },
    ],
    brushesInCup: [
      { ink: 'light', path: toPathMulti([box(-3, -26, -1.6, -10), box(1.4, -27, 2.8, -10)]), outline: true, outlineW: 0.6 },
      { ink: 'warm', path: toPathMulti([box(-3.4, -29, -1.2, -25), box(1, -30, 3.2, -26)]), outline: true, outlineW: 0.5 },
    ],
    // The pill box: a long box with a lid for each day.
    pillBox: [
      { ink: 'light', path: R(box(-14, -6, 14, 0), 0.2), outline: true, outlineW: 0.8 },
      { ink: 'dark', path: toLines([[[-7, -5.4], [-7, -0.6]], [[0, -5.4], [0, -0.6]], [[7, -5.4], [7, -0.6]]]), stroke: 0.5 },
    ],
    pillLid: { ink: 'warm', path: R(box(0, -1.2, 7, 0), 0.1), outline: true, outlineW: 0.6 },
    // ----- Chapter 1: the paper -----
    // One of her notes, held by its top edge (base at the grip).
    note: [
      { ink: 'light', path: R(box(-1, -12, 15, 4), 0.3), outline: true, outlineW: 0.6 },
      { ink: 'dark', path: toLines([[[2, -7], [12, -7]], [[2, -3.6], [10, -3.6]], [[2, -0.2], [11, 0]]]), stroke: 0.5 },
    ],
    // A note taped to the wall, centred on (0, 0), with its tape.
    wallNote: [
      { ink: 'light', path: R([[-23, -22], [23, -24], [25, 24], [-21, 26]], 1), outline: true },
      { ink: 'light', path: R(box(-8, -28, 8, -19), 0.4), outline: true, outlineW: 0.8 },
      { ink: 'dark', path: toLines([[[-15, -10], [15, -10]], [[-15, 0], [9, 0]], [[-15, 10], [13, 10]]]), stroke: 1.6 },
    ],
    // The paper, lying on the table (base at (0, 0)), and the same paper held.
    paperFlat: [
      { ink: 'light', path: R([[-22, -3], [20, -4], [24, 0], [-20, 0]], 0.4), outline: true, outlineW: 0.8 },
    ],
    paper: [
      { ink: 'light', path: R(box(-2, -22, 18, 2), 0.3), outline: true, outlineW: 0.7 },
      { ink: 'dark', path: toLines([[[1, -17], [15, -17]], [[1, -13], [14, -13]], [[1, -9], [15, -9]], [[1, -5], [9, -5]]]), stroke: 0.45 },
    ],
    // The clinic letter and her list, on the table.
    letter: [
      { ink: 'light', path: R([[-18, -3], [16, -4], [20, 0], [-16, 0]], 0.3), outline: true, outlineW: 0.8 },
      { ink: 'dark', path: toLines([[[-12, -2], [8, -2.4]]]), stroke: 0.6 },
    ],
    list: [
      { ink: 'warm', path: R([[-10, -2.4], [10, -3], [12, 0], [-9, 0]], 0.3), outline: true, outlineW: 0.7 },
    ],
    pen: [
      { ink: 'dark', path: F([[-7, -0.7], [5, -0.7], [7.5, 0], [5, 0.7], [-7, 0.7]]), outline: false },
    ],
    // A needle with a long tail of thread.
    needle: [
      { ink: 'light', path: F([[-5, -0.35], [5, 0], [-5, 0.35]]), outline: true, outlineW: 0.4 },
      { ink: 'dark', path: toLines([[[-5, 0], [-10, 3], [-14, 9]]]), stroke: 0.4 },
    ],
    // ----- Chapters 3 and 4 -----
    // The box of her notes, on his lap (base at (0, 0)).
    box: [
      { ink: 'dark', path: R(box(-16, -14, 16, 0), 0.4), outline: true },
      { ink: 'warm', path: R(box(-12, -10, 12, -7), 0.2), outline: false },
    ],
    boxLid: { ink: 'dark', path: R(box(-17, -3, 17, 0), 0.3), outline: true },
    // An empty mitt, lying where it was worked off.
    looseMitt: { ink: 'light', path: R([[-12, -6], [8, -7], [13, -3], [12, 1], [-12, 1]], 0.3), outline: true, outlineW: 0.8 },
    // A hand reaching in from the edge of the frame: the hand at (0, 0), pointing along +x,
    // the sleeve running far back (off screen).
    edgeHand: [
      { ink: 'dark', path: R([[-240, -9], [-6, -8], [-5, 8], [-240, 9]], 0.6), outline: true },
      { ink: 'light', path: R([[-12, -8.6], [-4, -8.4], [-3.6, 8.4], [-12, 8.6]], 0.3), outline: true, outlineW: 0.8 },
      { ink: 'warm', path: R([[-4, -7], [8, -7.4], [15, -4.6], [17, -1], [12, 1.2], [14, 5], [8, 7.4], [-4, 7]], 0.3), outline: true, outlineW: 1 },
      { ink: 'dark', path: toLines([[[8, -3], [14, -2]], [[7, 0.4], [12, 1]]]), stroke: 0.5 },
    ],
    // The white porridge bowl (the same white as the cloth, like the plate at dusk).
    bowl: { ink: 'light', path: R([[-15, -10], [15, -10], [13, -4], [8, -0.6], [-8, -0.6], [-13, -4]], 0.3), outline: true },
    porridge: { ink: 'light', path: R([[-12, -10], [-6, -13.4], [6, -13.6], [12, -10]], 0.3), outline: true },
    // Her clothes, laid out in order on the chest of drawers.
    clothes: [
      { ink: 'light', path: R(box(-34, -10, 30, 0), 0.4), outline: true },
      { ink: 'dark', path: R(box(-30, -18, 26, -10), 0.4), outline: true },
    ],
  };
}

// ---------- Soft things, worked out each frame ----------

const lerp = (a, b, t) => a + (b - a) * t;
export const lerpPts = (A, B, t) => A.map((p, i) => [lerp(p[0], B[i][0], t), lerp(p[1], B[i][1], t)]);

// The blanket over her. Always seven points, so one shape can turn into another.
// mattress: { x0, x1, top, bottom }.
export function blanketShape(state, her, mattress) {
  // With her head to the right (facing left), work it out mirrored, then mirror it back.
  if (her.facing < 0) {
    const flip = (x) => mattress.x0 + mattress.x1 - x;
    const mirrored = { at: (bone, x, y) => { const [wx, wy] = her.at(bone, x, y); return [flip(wx), wy]; } };
    return blanketShapeRight(state, mirrored, mattress).map(([x, y]) => [flip(x), y]);
  }
  return blanketShapeRight(state, her, mattress);
}

function blanketShapeRight(state, her, mattress) {
  const { x1, top, bottom } = mattress;
  if (state === 'back' || state === 'made') {
    // Folded back to the foot of the bed.
    const x0 = x1 - 96;
    return [[x0, top - 9], [x0 + 30, top - 12], [x0 + 64, top - 12], [x1 - 2, top - 10], [x1 + 3, top - 4], [x1 + 4, bottom], [x0 - 4, bottom]];
  }
  // Over her body ('over') or just her legs ('lap'), following the shape underneath.
  const P = (bone, x, y) => her.at(bone, x, y);
  const start = state === 'over' ? P('spineUp', 6, -150) : P('pelvis', 4, -110);
  const hipTop = P('pelvis', 15, -112);
  const kneeTop = P('thighN', 8, -58);
  const toes = P('footN', 10, -10);
  const lo = (p, d) => [p[0], Math.min(p[1] - d, bottom - 2)];
  return [
    [start[0] - 3, Math.min(start[1], top) - 3],
    state === 'over' ? lo(hipTop, 3) : lo([lerp(hipTop[0], kneeTop[0], 0.5), lerp(hipTop[1], kneeTop[1], 0.5)], 4),
    lo(kneeTop, 4),
    lo(toes, 4),
    [Math.max(toes[0] + 14, x1 - 6), Math.min(toes[1], top) - 1],
    [x1 + 4, bottom],
    [start[0] - 6, bottom],
  ];
}

// The bedroom curtains: open 0 = drawn shut, 1 = pulled back. Returns two panels.
export function curtainShapes(open, x1, x2, top = 92, bottom = 318) {
  const mid = (x1 + x2) / 2;
  const leftEdge = lerp(mid + 4, x1 + 6, open);
  const rightEdge = lerp(mid - 4, x2 - 6, open);
  return [
    [[x1 - 26, top], [leftEdge, top], [leftEdge + 4 - 6 * open, bottom], [x1 - 34, bottom]],
    [[rightEdge, top], [x2 + 26, top], [x2 + 34, bottom], [rightEdge - 4 + 6 * open, bottom]],
  ];
}
