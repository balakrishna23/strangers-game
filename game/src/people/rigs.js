// The two people, as cut-out parts. Facing right, feet at (0, 0), up is negative y.
// Her: white hair in a bun, dark cardigan over a light dress, dark stockings.
// Her son: dark hair, light shirt, dark trousers. Skin is the warm ink for both.

import { oval, rough, toPath, toPathMulti, mulberry32 } from '../press/shapes.js';

function maker(seed) {
  const rng = mulberry32(seed);
  return {
    P: (pts, amt = 0.8) => toPath(rough(pts, amt, rng)),
    multi: (list, amt = 0.6) => toPathMulti(list.map((pts) => rough(pts, amt, rng))),
  };
}

export function herRig() {
  const { P, multi } = maker(31);
  const legPaths = {
    stand: P([[-7, -94], [7, -94], [6, -6], [14, -4], [14, 0], [-6, 0], [-6, -6]]),
    sit: P([[-8, -69], [42, -69], [47, -62], [46, -6], [55, -4], [55, 0], [37, 0], [37, -55], [-8, -55]]),
    crouch: P([[-8, -62], [30, -66], [36, -58], [28, -8], [36, -4], [36, 0], [16, 0], [18, -46], [-8, -50]]),
  };
  const backLegPaths = {
    stand: legPaths.stand,
    sit: P([[-8, -67], [38, -67], [43, -60], [42, -6], [50, -4], [50, 0], [33, 0], [33, -54], [-8, -54]]),
    crouch: P([[-8, -60], [-4, -44], [-14, -6], [-6, -4], [-6, 0], [-24, 0], [-22, -8], [-12, -52]]),
  };
  const sleeve = () => P([[-3, -163], [7, -163], [7, -112], [-3, -112]], 0.5);
  const hand = () => P(oval(2, -106, 5, 6, 10), 0.4);
  return {
    hip: [0, -92],
    shoulder: [2, -160],
    hand: [2, -106],
    head: [3, -180],
    mouth: [13, -173],
    legHips: { stand: [0, -92], sit: [0, -62], crouch: [0, -56] },
    poses: {
      stand: { legs: 'stand', upperDy: 0, lean: 0.08, arm: 1.45, backArm: 1.55 },
      sit: { legs: 'sit', upperDy: 30, lean: 0.03, arm: 0.75, backArm: 0.85 },
      crouch: { legs: 'crouch', upperDy: 36, lean: 0.55, arm: 1.05, backArm: 1.3 },
      halt: { legs: 'stand', upperDy: 0, lean: -0.09, arm: 0.55, backArm: 0.9 },
    },
    parts: [
      { role: 'backArm', ink: 'dark', path: sleeve() },
      { role: 'backArm', ink: 'warm', path: hand() },
      { role: 'backLeg', ink: 'dark', paths: backLegPaths },
      { role: 'frontLeg', ink: 'dark', paths: legPaths },
      { role: 'upper', ink: 'light', path: P([[-15, -158], [13, -158], [22, -66], [-20, -66]], 1) },
      { role: 'upper', ink: 'dark', path: P([[-17, -167], [15, -167], [17, -110], [-19, -110]], 0.8) },
      { role: 'upper', ink: 'warm', path: P(oval(3, -180, 12, 14, 14), 0.6) },
      {
        role: 'upper',
        ink: 'light',
        path: multi([
          [[-11, -177], [-10, -190], [-2, -196], [8, -195], [14, -188], [15, -183], [8, -188], [0, -188], [-6, -181]],
          oval(-12, -188, 7, 7, 10),
        ]),
      },
      { role: 'upper', ink: 'dark', path: P(oval(10, -181, 1.6, 1.6, 6), 0.1), outline: false },
      { role: 'arm', ink: 'dark', path: sleeve() },
      { role: 'arm', ink: 'warm', path: hand() },
    ],
  };
}

export function sonRig() {
  const { P } = maker(47);
  const legPaths = {
    stand: P([[-9, -110], [9, -110], [8, -6], [18, -4], [18, 0], [-8, 0], [-8, -6]]),
    sit: P([[-9, -68], [44, -68], [49, -60], [48, -6], [58, -4], [58, 0], [39, 0], [39, -52], [-9, -52]]),
    floor: P([[-10, -20], [26, -46], [36, -42], [48, -6], [58, -3], [58, 0], [36, 0], [26, -30], [-10, -4]]),
    kneel: P([[-8, -68], [36, -66], [40, -58], [40, -6], [48, -4], [48, 0], [30, 0], [30, -54], [-8, -54]]),
  };
  const backLegPaths = {
    stand: legPaths.stand,
    sit: P([[-9, -66], [40, -66], [45, -58], [44, -6], [53, -4], [53, 0], [35, 0], [35, -50], [-9, -50]]),
    floor: P([[-10, -18], [20, -40], [30, -36], [40, -6], [50, -3], [50, 0], [30, 0], [20, -26], [-10, -2]]),
    kneel: P([[-8, -68], [8, -68], [10, -8], [4, 0], [-30, 0], [-30, -6], [-6, -10]]),
  };
  const sleeve = () => P([[-5, -197], [5, -197], [5, -136], [-5, -136]], 0.5);
  const hand = () => P(oval(0, -130, 5, 6, 10), 0.4);
  return {
    hip: [0, -108],
    shoulder: [0, -194],
    hand: [0, -128],
    spoonTip: [0, -108],
    head: [4, -214],
    mouth: [14, -206],
    legHips: { stand: [0, -108], sit: [0, -60], floor: [0, -12], kneel: [0, -62] },
    poses: {
      stand: { legs: 'stand', upperDy: 0, lean: 0.02, arm: 1.5, backArm: 1.6 },
      stool: { legs: 'sit', upperDy: 48, lean: 0.06, arm: 1.0, backArm: 1.1 },
      floor: { legs: 'floor', upperDy: 96, lean: 0.14, arm: 0.6, backArm: 0.7 },
      kneel: { legs: 'kneel', upperDy: 46, lean: 0.08, arm: 1.1, backArm: 0.9 },
    },
    parts: [
      { role: 'backArm', ink: 'light', path: sleeve() },
      { role: 'backArm', ink: 'warm', path: hand() },
      { role: 'backLeg', ink: 'dark', paths: backLegPaths },
      { role: 'frontLeg', ink: 'dark', paths: legPaths },
      { role: 'upper', ink: 'light', path: P([[-16, -199], [15, -199], [14, -102], [-15, -102]], 1) },
      { role: 'upper', ink: 'warm', path: P(oval(4, -214, 12, 15, 14), 0.6) },
      { role: 'upper', ink: 'dark', path: P([[-10, -212], [-9, -226], [0, -231], [10, -230], [16, -222], [16, -216], [8, -222], [-2, -220]], 0.5) },
      { role: 'upper', ink: 'dark', path: P(oval(11, -215, 1.6, 1.6, 6), 0.1), outline: false },
      { role: 'arm', ink: 'light', path: sleeve() },
      { role: 'arm', ink: 'warm', path: hand() },
    ],
  };
}

// The spoon, drawn in the son's arm coordinates so it turns with his hand.
export function spoonParts() {
  const { P } = maker(59);
  return {
    spoon: { ink: 'light', path: P([[-1.2, -134], [1.2, -134], [1.2, -113], [-1.2, -113]], 0.2), outline: true },
    bowl: { ink: 'light', path: P(oval(0, -108, 4, 6, 10), 0.3), outline: true },
    food: { ink: 'light', path: P(oval(0, -109, 2.6, 3.4, 8), 0.2), outline: false },
  };
}
