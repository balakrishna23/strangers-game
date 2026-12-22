// Her: a small, stooped woman in her eighties. White hair (loose in the morning, a bun
// later), a soft jaw, fine wrinkles. In the morning a light nightdress; for the day a dark
// cardigan over a light dress. Dark stockings and light slippers. Skin is the warm ink.
//
// Everything is drawn standing, facing right, feet at y = 0 (see body.js).

import { oval, rough, toPath, toLine, toLines, toDots, mulberry32 } from '../press/shapes.js';

const J = {
  hip: [0, -106], waist: [0, -132], neck: [2, -164], skull: [3, -172], crown: [3, -201],
  shoulder: [1, -160], elbow: [2, -122], wrist: [3, -89], fingers: [3, -74],
  knee: [1, -57], ankle: [0, -8], toe: [15, -1],
};

export const HER_WALK = 50;

export function herSpec() {
  const rng = mulberry32(71);
  const P = (pts, amt = 0.3) => toPath(rough(pts, amt, rng));
  const F = (pts) => toPath(pts);
  const parts = [];
  const add = (bone, ink, path, opts = {}) => parts.push({ bone, ink, path, ...opts });
  const line = (bone, ink, pts, w, opts = {}) => parts.push({ bone, ink, path: toLine(pts), stroke: w, ...opts });
  const lines = (bone, ink, list, w, opts = {}) => parts.push({ bone, ink, path: toLines(list), stroke: w, ...opts });
  const day = (b) => b.style.clothes === 'day';
  const night = (b) => b.style.clothes !== 'day';

  // ----- Arm shapes (used for both arms) -----
  const upperSleeve = [[-5.2, -158], [-3.8, -162.6], [0.8, -164.2], [4.8, -163], [6.6, -158.6], [6.5, -141], [5.6, -122], [-3.2, -121], [-5.2, -141]];
  const elbowCap = oval(2, -122, 4.6, 4.6, 10);
  const foreSleeve = [[-3, -125], [6.4, -125], [6.6, -104], [6.4, -92], [-0.4, -91], [-2.6, -104]];
  const cuff = [[-1.2, -95.5], [6.8, -95.5], [6.9, -91], [-0.8, -90.6]];
  const hand = [[-1.4, -92], [5.6, -92], [6.9, -86.5], [8.3, -81.5], [6.4, -80.6], [5.5, -83.4],
    [5.3, -77.5], [3.7, -73.8], [0.9, -74], [-1, -77.4], [-2, -85.5]];
  const fingerLines = [[[1.4, -83], [1.8, -75.2]], [[3.4, -83.2], [3.6, -74.8]]];
  const knuckle = [[0.2, -86.2], [5, -86.4]];

  // Soft mitts over her hands (chapters 3 and 4), so she can't pull at the tube.
  const mitt = [[-3.2, -96], [7.6, -96], [9.6, -88], [9.4, -78], [6.4, -71.6], [0.6, -71.4], [-2.6, -76], [-3.8, -86]];
  const mittCuff = [[-3.6, -97.5], [8, -97.5], [8.2, -93], [-3.8, -93]];
  const mitted = (s) => (b) => !!(b.style.mitts && b.style.mitts[s]);

  function arm(s) {
    const up = 'upper' + s, fo = 'fore' + s, ha = 'hand' + s;
    const edge = s === 'N';
    const bare = (b) => !mitted(s)(b);
    add(up, 'dark', P(upperSleeve), { show: day, edge });
    add(up, 'light', P(upperSleeve), { show: night, edge });
    add(up, 'dark', P(elbowCap, 0.1), { show: day, outline: false });
    add(up, 'light', P(elbowCap, 0.1), { show: night, outline: false });
    add(fo, 'dark', P(foreSleeve), { show: day, edge });
    add(fo, 'light', P(foreSleeve), { show: night, edge });
    add(fo, 'dark', P(cuff, 0.1), { show: day, edge: true });
    add(ha, 'warm', P(hand, 0.15), { edge, show: bare });
    lines(ha, 'dark', fingerLines, 0.45, { show: bare });
    line(ha, 'dark', knuckle, 0.4, { show: bare });
    add(ha, 'light', P(mitt, 0.2), { edge: true, show: mitted(s) });
    add(ha, 'light', P(mittCuff, 0.1), { edge: true, show: mitted(s) });
    line(ha, 'dark', [[0.4, -88], [6, -88.6]], 0.4, { show: mitted(s) });
  }

  // ----- Leg shapes -----
  const thigh = [[-7.5, -107], [7.5, -107], [6.6, -80], [5.8, -56], [-5.8, -56], [-6.8, -80]];
  const kneeCap = oval(0.8, -57, 5.6, 5.4, 10);
  const shin = [[-5, -59], [5.4, -59], [5, -40], [4.2, -20], [3.4, -10], [-3.4, -10], [-5, -22], [-6.6, -40]];
  const slipper = [[-6.6, -11], [3, -11], [9.5, -7], [16, -3.6], [17.5, 0], [-7.4, 0], [-7.6, -5]];
  const slipperLine = [[-3, -10.6], [4.5, -8.6]];

  function leg(s) {
    const th = 'thigh' + s, sh = 'shin' + s, ft = 'foot' + s;
    const edge = s === 'N';
    add(th, 'dark', P(thigh), { edge });
    add(sh, 'dark', P(kneeCap, 0.1), { outline: false });
    add(sh, 'dark', P(shin), { edge });
    add(ft, 'light', P(slipper, 0.2), { edge });
    line(ft, 'dark', slipperLine, 0.5);
  }

  arm('F');
  leg('F');
  leg('N');

  // ----- Skirt: worked out each frame from where her hips and knees are -----
  parts.push({ cloth: (b) => skirt(b, day(b) ? 20 : 46), ink: 'light', toPath: (pts) => toPath(pts) });

  // ----- Torso -----
  const belly = [[-11.6, -137], [10.8, -137], [12.2, -126], [13.2, -116], [13.8, -104], [-13.8, -104], [-13.2, -118], [-12.4, -128]];
  const chest = [[-11, -163], [0, -165.5], [7, -164.5], [10.4, -160], [12.6, -153], [12.5, -146], [11.2, -139], [10.8, -132], [-10.9, -132], [-12.6, -142], [-13.3, -152], [-12.6, -159]];
  add('pelvis', 'dark', P(belly), { show: day });
  add('pelvis', 'light', P(belly), { show: night });
  add('spineUp', 'dark', P(chest), { show: day });
  add('spineUp', 'light', P(chest), { show: night });
  // Cardigan: buttons along the front edge, a pocket, and the hem hanging low at the front
  // when the buttons are done up one hole off. Undone, the dress shows down the front.
  const undone = (b) => day(b) && (b.style.buttons === 'open' || b.style.buttons === 'doing');
  add('spineUp', 'light', P([[7.4, -161], [11.6, -159], [12.4, -133], [8, -133]], 0.1), { show: undone, outline: false });
  add('pelvis', 'light', P([[8, -133], [12.6, -133], [13.8, -105], [8.6, -105]], 0.1), { show: undone, outline: false });
  add('pelvis', 'dark', P([[9, -106], [13.8, -105], [14.6, -99.5], [10.5, -101]], 0.1), { show: (b) => day(b) && b.style.buttons === 'off' });
  const BUTTONS = [
    ['spineUp', [11.9, -155], [11.9, -155]], ['spineUp', [11.6, -146], [11.6, -146]], ['spineUp', [11, -137.5], [11, -137.5]],
    ['pelvis', [11.9, -127], [12.3, -123]], ['pelvis', [12.8, -116.5], [13.3, -112.5]],
  ];
  BUTTONS.forEach(([bone, okAt, offAt], i) => {
    const shown = (b) => day(b) && (b.style.buttons === 'ok' || b.style.buttons === 'off' ||
      (b.style.buttons === 'doing' && i < (b.style.buttonCount || 0)));
    // The lower ones sit one hole off once she has done them herself.
    const off = (b) => b.style.buttons === 'off' || b.style.buttons === 'doing';
    parts.push({ bone, ink: 'light', path: toDots([okAt], 0.95), outline: false, show: (b) => shown(b) && !off(b) });
    parts.push({ bone, ink: 'light', path: toDots([offAt], 0.95), outline: false, show: (b) => shown(b) && off(b) });
  });
  line('pelvis', 'light', [[2, -118], [9.5, -118.4]], 0.5, { show: day });
  line('spineUp', 'dark', [[11.8, -158], [11.4, -133]], 0.4, { show: night });
  // Collar of the dress (day) or the nightdress neckline (night).
  add('spineUp', 'light', P([[1, -166.5], [8.6, -164.4], [9.6, -160.6], [5.6, -161.4], [2.4, -163.6]], 0.1), { show: day });
  line('spineUp', 'dark', [[2, -165], [6, -161.6], [9.6, -161.4]], 0.45, { show: night });

  // ----- Neck and head -----
  add('neck', 'warm', P([[-5.6, -175], [5, -169.5], [8.2, -166], [9.4, -161], [-6.4, -161], [-7.2, -167]], 0.15));
  lines('neck', 'dark', [[[4.6, -166.4], [7.4, -165.6]], [[3.8, -163.6], [7.8, -163.2]]], 0.4);
  const head = [[-5, -172], [-10, -179.5], [-12.2, -187.5], [-10.4, -195], [-4.4, -199.6], [3, -201.2], [10, -198.4],
    [13.8, -193.4], [15.4, -188.6], [14.6, -185.8], [15.4, -184], [19.4, -179.6], [16.2, -177.6], [16.5, -176.2],
    [16.9, -175.2], [15.7, -174.5], [16.4, -173.4], [15.2, -172.4], [15.8, -170.3], [13.6, -167.4], [10.4, -166.6],
    [7.6, -166.8], [4.4, -168.4]];
  add('head', 'warm', F(head));
  // Ear.
  add('head', 'warm', F(oval(-1, -183, 3.6, 5.2, 12)), { edge: true });
  line('head', 'dark', [[-0.4, -186], [0.8, -183.4], [-0.2, -180.6]], 0.45);
  // Wrinkles: around the eye, from nose to mouth, the forehead, the jaw.
  lines('head', 'dark', [
    [[13.6, -186.7], [15, -187.5]], [[13.8, -185.6], [15.1, -185.1]],
    [[14.4, -181.2], [13.9, -178.3], [14.3, -175.6]],
    [[7.6, -194.6], [12.6, -194.8]], [[8.4, -192.4], [12, -192.6]],
    [[10.6, -170.6], [12.2, -168.6]],
  ], 0.5);
  // Eye: open, or shut (asleep, blinking).
  add('head', 'dark', F([[10.3, -186.4], [12.7, -186.8], [13.3, -185.9], [10.7, -185.5]]), { outline: false, show: (b) => !b.eyesShut });
  line('head', 'dark', [[9.6, -187.6], [11.6, -188.2], [13.3, -187.5]], 0.6, { show: (b) => !b.eyesShut });
  line('head', 'dark', [[10, -186.2], [11.7, -185.3], [13.3, -186]], 0.75, { show: (b) => b.eyesShut });
  // White eyebrow.
  line('head', 'light', [[9.2, -189.4], [11.4, -190.5], [13.8, -190.1]], 0.85);
  // Mouth: closed, open (talking), or a small smile.
  line('head', 'dark', [[14.6, -174.6], [16.2, -174.7]], 0.7, { show: (b) => !b.mouthOpen && b.style.mouth !== 'smile' });
  line('head', 'dark', [[14.4, -175.4], [15.4, -174.6], [16.3, -174.8]], 0.7, { show: (b) => !b.mouthOpen && b.style.mouth === 'smile' });
  add('head', 'dark', F([[14.8, -175.1], [16.6, -175.3], [16.4, -173.4], [15, -173.6]]), { outline: false, show: (b) => b.mouthOpen });

  // ----- Hair -----
  const bunHair = [[12.6, -196.4], [9, -200.4], [3, -203], [-4, -201.8], [-10.2, -197.4], [-13.2, -190.4], [-12.8, -183],
    [-9.8, -177.6], [-6.2, -176.4], [-4.6, -181], [-3, -187.4], [3, -191.2], [8.2, -193.2], [11.6, -194.4]];
  const downHair = [[12.6, -196.4], [9, -200.4], [3, -203], [-4, -201.8], [-11.2, -197.4], [-14.4, -189], [-15.4, -178],
    [-15.6, -166], [-13.6, -156.6], [-8.4, -155.4], [-6.4, -162.6], [-5.4, -172], [-4.2, -181], [-3, -187.4], [3, -191.2],
    [8.2, -193.2], [11.6, -194.4]];
  const isBun = (b) => b.style.hair === 'bun';
  add('head', 'light', P(downHair, 0.35), { show: (b) => !isBun(b) });
  lines('head', 'light', [[[-14, -185], [-18.6, -181.4]], [[-12.4, -197.4], [-15.8, -201.4]], [[-13.4, -160], [-17, -157.6]]], 0.9, { show: (b) => !isBun(b) });
  add('head', 'light', P(bunHair, 0.25), { show: isBun });
  // The bun: he isn't good at it, so it sits a little crooked.
  add('head', 'light', P(oval(-15.2, -195.6, 6.4, 5.8, 12), 0.25), { show: isBun });
  line('head', 'dark', [[-19, -198.4], [-11.4, -192.4]], 0.6, { show: isBun });
  lines('head', 'dark', [
    [[9.4, -198.6], [2, -200.4], [-5, -199]], [[6.4, -195.6], [-1, -196.6], [-8.6, -194]],
    [[2, -192.6], [-5.6, -192], [-10.6, -187.6]],
  ], 0.4);

  // The feeding tube: a thin line from her nose, taped to her cheek, back over her ear.
  // Small, and never in close-up.
  const tubed = (b) => !!b.style.tube;
  line('head', 'light', [[16.4, -180.2], [12.6, -178.4], [6, -178.6], [0.4, -180.2], [-3.4, -176], [-5.2, -168], [-6.4, -160]], 0.9, { show: tubed });
  add('head', 'light', P(box4(7, -181.4, 11.4, -176.6), 0.1), { outline: false, show: tubed });

  // ----- Near arm, in front of everything -----
  arm('N');

  return {
    joints: J,
    style: { clothes: 'day', hair: 'bun', buttons: 'ok', mouth: 'neutral' },
    breath: 4.6,
    gait: { step: 26, stance: 0.68, lift: 2.4, toe: 0.12, armSwing: 0.1, lean: 0.05, reach: 0.965 },
    points: {
      mouth: ['head', 16.6, -174.6],
      head: ['head', 2, -184],
      top: ['head', 3, -203],
      backHead: ['head', -13, -190],
      nape: ['head', -8, -176],
      bun: ['head', -15, -196],
      gripN: ['handN', 3.2, -81],
      gripF: ['handF', 3.2, -81],
      lap: ['thighN', 4, -84],
      chest: ['spineUp', 12, -148],
      upperBack: ['spineUp', -12.5, -152],
      shoulder: ['spineUp', 1, -160],
      forearmN: ['foreN', 2, -104],
      forearmF: ['foreF', 2, -104],
    },
    poses: {
      stand: {
        gait: true, feet: { N: [3], F: [-4] }, lean: 0.06, hunch: 0.24, neck: 0.22, head: -0.3,
        arms: { N: { sh: 0.04, el: 0.45 }, F: { sh: -0.02, el: 0.4 } },
      },
      halt: {
        feet: { N: [3], F: [-7] }, lean: -0.07, hunch: 0.14, neck: 0.04, head: -0.12,
        arms: { N: { sh: 0.6, el: 0.6 }, F: { sh: 0.42, el: 0.75 } },
      },
      // Holding her son's forearms, ready to stand or just stood.
      held: {
        feet: { N: [4], F: [-3] }, lean: 0.12, hunch: 0.22, neck: 0.14, head: -0.24,
        arms: { N: { sh: 0.9, el: 0.55 }, F: { sh: 0.8, el: 0.65 } },
      },
      sit: {
        hipY: -66, feet: { N: [34], F: [28] }, lean: 0.02, hunch: 0.26, neck: 0.18, head: -0.22,
        hands: { N: [24, -77], F: [20, -77] },
      },
      // "Nose over your toes": leaning forward before standing.
      sitLean: {
        hipY: -66, feet: { N: [30], F: [26] }, lean: 0.72, hunch: 0.16, neck: 0.1, head: -0.5,
        arms: { N: { sh: 0.95, el: 0.45 }, F: { sh: 0.85, el: 0.55 } },
      },
      lie: {
        hipY: -90, tilt: -Math.PI / 2, lean: 0, hunch: 0.04, neck: 0.04, head: -0.04,
        legs: { N: { hip: 0, knee: 0.08, ankle: 0.05 }, F: { hip: 0.03, knee: 0.14, ankle: 0.05 } },
        arms: { N: { sh: -0.06, el: -0.02 }, F: { sh: -0.04, el: 0 } },
      },
      // Lying propped on pillows, head and shoulders raised a little (chapters 3 and 4).
      // The body leans back 0.39 from lying flat, so the hips bend forward by as much and
      // the legs lie along the mattress. Hands rest on her middle.
      propped: {
        hipY: -90, tilt: -1.18, lean: 0, hunch: 0.1, neck: 0.12, head: -0.1,
        legs: { N: { hip: 0.39, knee: 0.08, ankle: 0.05 }, F: { hip: 0.42, knee: 0.14, ankle: 0.05 } },
        arms: { N: { sh: 0.1, el: 0.75 }, F: { sh: 0.06, el: 0.8 } },
      },
      // Sitting up in bed, legs still along the mattress.
      sitBed: {
        hipY: -88, tilt: 0, lean: 0.22, hunch: 0.3, neck: 0.16, head: -0.36,
        legs: { N: { hip: 1.52, knee: 0.16, ankle: 0 }, F: { hip: 1.5, knee: 0.22, ankle: 0 } },
        arms: { N: { sh: 0.72, el: 0.9 }, F: { sh: 0.62, el: 1.0 } },
      },
      crouch: {
        hipX: 4, hipY: -58, feet: { N: [24], F: [-8] }, lean: 0.75, hunch: 0.3, neck: 0.15, head: -0.5,
        arms: { N: { sh: 1.1, el: 0.3 }, F: { sh: 0.8, el: 0.5 } },
      },
    },
    parts,
  };
}

function box4(x0, y0, x1, y1) { return [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]; }

// The skirt as one shape from hips to hem, following both legs.
function skirt(b, hemLen) {
  const L = (bone, x, y) => b.local(bone, x, y);
  const waistBack = L('pelvis', -13.6, -112);
  const waistFront = L('pelvis', 13.8, -112);
  const hip = L('thighN', J.hip[0], J.hip[1]);
  const legs = ['N', 'F'].map((s) => {
    const k = L('thigh' + s, J.knee[0], J.knee[1]);
    const a = L('shin' + s, J.ankle[0], J.ankle[1]);
    const ul = Math.hypot(a[0] - k[0], a[1] - k[1]) || 1;
    const u = [(a[0] - k[0]) / ul, (a[1] - k[1]) / ul];
    const vl = Math.hypot(k[0] - hip[0], k[1] - hip[1]) || 1;
    const v = [(k[0] - hip[0]) / vl, (k[1] - hip[1]) / vl];
    return { k, u, v, pu: [u[1], -u[0]], pv: [v[1], -v[0]] };
  });
  const [front, back] = legs[0].k[0] >= legs[1].k[0] ? legs : [legs[1], legs[0]];
  const add = (p, d, s) => [p[0] + d[0] * s, p[1] + d[1] * s];
  const mid = [(hip[0] + front.k[0]) / 2, (hip[1] + front.k[1]) / 2];
  const backHem = add(add(back.k, back.u, hemLen + 1), back.pu, -9.5);
  // Under a bent knee the cloth hangs straight down to the hem rather than tucking in.
  const underKnee = add(back.k, back.pv, -8);
  if (underKnee[0] > backHem[0]) underKnee[0] = backHem[0] + 0.5;
  return [
    waistBack,
    waistFront,
    add(mid, front.pv, 9.5),
    add(add(front.k, front.pv, 7.5), front.v, 1.5),
    add(add(front.k, front.u, hemLen), front.pu, 8.5),
    backHem,
    underKnee,
    add(add(hip, back.v, 22), back.pv, -12.5),
  ];
}
