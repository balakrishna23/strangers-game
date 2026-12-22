// Her son: in his fifties, tired. Short dark hair going grey at the temple, a few days'
// stubble, a light shirt with the sleeves rolled up, a watch, dark trousers and shoes.

import { oval, rough, toPath, toLine, toLines, toDots, mulberry32 } from '../press/shapes.js';

const J = {
  hip: [0, -126], waist: [0, -156], neck: [2, -196], skull: [3, -205], crown: [3, -241],
  shoulder: [1, -192], elbow: [2, -146], wrist: [3, -106], fingers: [3, -87],
  knee: [1, -68], ankle: [0, -9], toe: [19, -1],
};

export const SON_WALK = 92;

export function sonSpec() {
  const rng = mulberry32(83);
  const P = (pts, amt = 0.3) => toPath(rough(pts, amt, rng));
  const F = (pts) => toPath(pts);
  const parts = [];
  const add = (bone, ink, path, opts = {}) => parts.push({ bone, ink, path, ...opts });
  const line = (bone, ink, pts, w, opts = {}) => parts.push({ bone, ink, path: toLine(pts), stroke: w, ...opts });
  const lines = (bone, ink, list, w, opts = {}) => parts.push({ bone, ink, path: toLines(list), stroke: w, ...opts });

  const upperSleeve = [[-6.2, -189], [-4.6, -193.6], [0.6, -195.2], [5.4, -194], [7.6, -189.4], [7.6, -172], [6.8, -151], [-4.2, -150], [-6.2, -172]];
  const rolled = [[-5.4, -154], [7.4, -154], [7.8, -144.5], [-5.6, -144]];
  const forearm = [[-3.8, -147], [6.6, -147], [6.6, -128], [6.2, -109], [-0.6, -107.6], [-3.2, -127]];
  const watch = [[-1, -113.4], [6.5, -113.4], [6.6, -108.6], [-0.8, -108.4]];
  const hand = [[-2.2, -109], [6.8, -109], [8.4, -102], [10, -95.6], [7.9, -94.6], [6.9, -97.8], [6.6, -91],
    [4.4, -87], [0.8, -87.4], [-1.4, -91.6], [-2.7, -101]];
  const fingerLines = [[[1.6, -98], [1.9, -88.6]], [[4, -98.4], [4.3, -88.4]]];

  function arm(s) {
    const up = 'upper' + s, fo = 'fore' + s, ha = 'hand' + s;
    const edge = s === 'N';
    add(up, 'light', P(upperSleeve), { edge });
    add(fo, 'warm', P(forearm), { edge });
    add(up, 'light', P(rolled, 0.15), { edge: true });
    lines(up, 'dark', [[[-5, -149.6], [7.4, -149.4]]], 0.45);
    if (s === 'F') add(fo, 'dark', P(watch, 0.1), { outline: false });
    add(ha, 'warm', P(hand, 0.15), { edge });
    lines(ha, 'dark', fingerLines, 0.5);
  }

  const thigh = [[-9.4, -130], [10, -130], [9.2, -100], [7.8, -68], [-7.2, -68], [-8.6, -100]];
  const kneeCap = oval(1, -68, 7.4, 7, 10);
  const shin = [[-7, -71], [7.8, -71], [6.8, -32], [6.2, -11], [-5.6, -11], [-7, -34]];
  const shoe = [[-7.4, -13], [5, -13], [13.6, -8.6], [20.4, -4.6], [21.6, 0], [-8.4, 0], [-8.6, -6]];

  function leg(s) {
    const edge = s === 'N';
    add('thigh' + s, 'dark', P(thigh), { edge });
    add('shin' + s, 'dark', P(kneeCap, 0.1), { outline: false });
    add('shin' + s, 'dark', P(shin), { edge });
    add('foot' + s, 'dark', P(shoe, 0.2), { edge: true });
    line('foot' + s, 'light', [[-8, -1], [21, -1]], 0.9);
  }

  arm('F');
  leg('F');
  leg('N');

  // Neck (behind the collar).
  add('neck', 'warm', P([[-6.4, -207], [7, -201], [10, -196], [11, -186], [-7.4, -186], [-8.4, -198]], 0.15));

  // Shirt, tucked in, and a belt.
  add('pelvis', 'light', P([[-13.6, -162], [13.6, -162], [14.2, -148], [13.8, -131], [-13.8, -131], [-14.2, -147]]));
  add('pelvis', 'dark', P([[-14.2, -135], [14.2, -135], [14.4, -129.4], [-14.4, -129.4]], 0.1));
  add('pelvis', 'light', P([[8.6, -134.4], [12.4, -134.4], [12.4, -130], [8.6, -130]], 0.1), { outline: false });
  add('spineUp', 'light', P([[-13, -195], [0, -197.6], [9, -196.6], [13.4, -191], [15.2, -181], [15.2, -168],
    [13.8, -157], [-13.2, -157], [-15.2, -170], [-15.8, -182], [-14.8, -191]]));
  line('spineUp', 'dark', [[14.4, -189.6], [14.8, -176], [13.8, -159]], 0.45);
  parts.push({ bone: 'spineUp', ink: 'dark', path: toDots([[13.6, -184], [14.3, -175], [14.2, -166]], 0.75), outline: false });
  // A towel over his shoulder in the morning.
  add('spineUp', 'warm', P([[-9, -198], [3, -198.6], [5.6, -194], [3, -170], [-2, -168.4], [-4, -186], [-10, -190]], 0.3),
    { show: (b) => b.style.towel, edge: true });
  lines('spineUp', 'dark', [[[-3, -190], [2.6, -189.6]], [[-2.4, -184], [3.2, -183.6]]], 0.4, { show: (b) => b.style.towel });
  // Collar.
  add('spineUp', 'light', P([[1.6, -199], [10.4, -195.4], [11, -190.4], [6.4, -192], [3, -195]], 0.1), { edge: true });

  // Head.
  const head = [[-6, -205], [-12, -213.4], [-14.4, -223.6], [-12.4, -233.4], [-5.2, -239.6], [4, -241.4], [12, -238.4],
    [16, -232.6], [17.6, -226.4], [18.2, -222], [17.1, -219.6], [18, -217.8], [22.2, -212], [18.7, -209.6], [18.9, -208.1],
    [19.4, -206.8], [18, -205.8], [19.1, -204.6], [17.9, -203.6], [18.8, -201], [17.4, -197.4], [10, -196.6], [4, -199]];
  add('head', 'warm', F(head));
  // Short dark hair with sideburns, grey coming in at the temple. The ear sits on top.
  add('head', 'dark', P([[14.6, -231], [12.4, -238.6], [5, -242.8], [-4, -242.4], [-11, -237.8], [-14.6, -229.4], [-15, -220.4],
    [-13.4, -212.6], [-10.6, -209.4], [-8.6, -212.2], [-6.4, -218.6], [-2.6, -222.4], [1.8, -222], [2.6, -214.6], [4.8, -214.8],
    [5, -223.4], [8.2, -228.2], [13, -229.4]], 0.2));
  // Years before (chapter 1) there is no grey yet, and no stubble.
  const older = (b) => b.style.age !== 'young';
  lines('head', 'light', [[[2.9, -220.8], [3.3, -216.2]], [[4, -221.6], [4.2, -216.6]], [[6.4, -226], [9.4, -228.2]]], 0.5, { show: older });
  lines('head', 'dark', [[[11.8, -236.4], [3, -240.4], [-6, -239.4]], [[-9.6, -233.6], [-12.6, -224.6]]], 0.4, { outline: false });
  add('head', 'warm', F(oval(-1.4, -216, 3.8, 5.8, 12)), { edge: true });
  line('head', 'dark', [[-0.8, -219.4], [0.6, -216.4], [-0.6, -213]], 0.5);
  // Stubble along the jaw and chin.
  const stubble = [];
  for (let i = 0; i < 46; i++) {
    const t = rng();
    const x = 5 + t * 13.4;
    const y = -199 - t * 4.6 - rng() * 5.4 * (0.4 + 0.6 * t);
    stubble.push([x + (rng() - 0.5), y]);
  }
  for (let i = 0; i < 7; i++) stubble.push([16 + rng() * 2.8, -208.2 - rng() * 1.2]);
  parts.push({ bone: 'head', ink: 'dark', path: toDots(stubble, 0.3), outline: false, show: older });
  // Eye, brow, the bag under a tired eye.
  add('head', 'dark', F([[12.6, -219.4], [15.4, -219.8], [16, -218.9], [13, -218.5]]), { outline: false, show: (b) => !b.eyesShut });
  line('head', 'dark', [[12.8, -218.8], [14.4, -218.2], [16, -218.8]], 0.75, { show: (b) => b.eyesShut });
  add('head', 'dark', F([[11, -222.8], [16.6, -223.6], [17, -222.4], [11.4, -221.8]]), { outline: false });
  line('head', 'dark', [[13, -217], [15.8, -217.2]], 0.45);
  lines('head', 'dark', [[[16.6, -213.4], [16.2, -208.6]], [[9.6, -227.6], [14.6, -228]]], 0.45);
  // Mouth.
  line('head', 'dark', [[17.1, -206.3], [19.1, -206.5]], 0.75, { show: (b) => !b.mouthOpen && b.style.mouth !== 'smile' });
  line('head', 'dark', [[16.8, -207.1], [18, -206.3], [19.1, -206.6]], 0.75, { show: (b) => !b.mouthOpen && b.style.mouth === 'smile' });
  add('head', 'dark', F([[17.2, -207], [19.4, -207.2], [19.1, -205], [17.4, -205.2]]), { outline: false, show: (b) => b.mouthOpen });

  arm('N');

  return {
    joints: J,
    style: { towel: false, mouth: 'neutral' },
    breath: 3.8,
    gait: { step: 40, stance: 0.6, lift: 8, toe: 0.3, armSwing: 0.28, lean: 0.03, reach: 0.985 },
    points: {
      mouth: ['head', 19, -206.4],
      head: ['head', 3, -218],
      top: ['head', 3, -243],
      gripN: ['handN', 3.6, -96],
      gripF: ['handF', 3.6, -96],
      forearmN: ['foreN', 2, -126],
      forearmF: ['foreF', 2, -126],
      chest: ['spineUp', 14, -178],
      shoulder: ['spineUp', 1, -192],
      lap: ['thighN', 4, -100],
    },
    poses: {
      stand: {
        gait: true, feet: { N: [4], F: [-5] }, lean: 0.03, hunch: 0.08, neck: 0.05, head: -0.05,
        arms: { N: { sh: 0.05, el: 0.25 }, F: { sh: 0, el: 0.2 } },
      },
      stool: {
        hipY: -72, feet: { N: [44], F: [38] }, lean: 0.12, hunch: 0.12, neck: 0.1, head: -0.1,
        hands: { N: [38, -82], F: [33, -82] },
      },
      // Sitting on the floor, knees up, forearms resting on them.
      floor: {
        hipY: -15, feet: { N: [62], F: [54] }, lean: 0.12, hunch: 0.22, neck: 0.1, head: -0.14,
        hands: { N: [52, -60], F: [47, -57] },
      },
      kneel: {
        hipY: -66, feet: { N: [34], F: [-50, -7] }, lean: 0.1, hunch: 0.12, neck: 0.08, head: -0.12,
        arms: { N: { sh: 0.5, el: 0.8 }, F: { sh: 0.4, el: 0.9 } },
      },
      // Standing in front of her, forearms out for her to hold.
      offer: {
        feet: { N: [8], F: [-14] }, lean: 0.22, hunch: 0.12, neck: 0.12, head: -0.1,
        arms: { N: { sh: 0.95, el: 0.35 }, F: { sh: 0.85, el: 0.45 } },
      },
      // In the armchair by her bed, awake: sitting back, hands on his knees.
      armchair: {
        hipY: -66, feet: { N: [40], F: [34] }, lean: -0.12, hunch: 0.18, neck: 0.16, head: -0.04,
        hands: { N: [30, -96], F: [26, -96] },
      },
      // Asleep in the armchair, the box on his lap, his head dropped forward.
      asleep: {
        hipY: -64, feet: { N: [44], F: [36] }, lean: -0.2, hunch: 0.3, neck: 0.55, head: 0.35,
        hands: { N: [24, -94], F: [20, -94] },
      },
      // Bending over the bed or a low thing.
      bend: {
        feet: { N: [6], F: [-10] }, hipX: -4, lean: 0.6, hunch: 0.15, neck: 0.1, head: -0.3,
        arms: { N: { sh: 0.6, el: 0.3 }, F: { sh: 0.4, el: 0.4 } },
      },
    },
    parts,
  };
}
