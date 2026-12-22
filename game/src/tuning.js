// Every number we expect to adjust after playtests lives here.
// They are starting guesses, not facts.

export const INKS = {
  warm: '#d4843f',
  light: '#ebe6da',
  dark: '#1e2630',
};

export const TUNING = {
  world: { height: 600, floorY: 430, laneY: 462, houseWidth: 2880 },

  walk: { her: 50, son: 92 },

  drift: {
    morningStart: 0.12,   // drift when she wakes: the clearest she will be all day
    ch2Start: 0.45,       // drift when the dusk part of chapter 2 begins
    ch2End: 0.85,         // drift when it is fully dark
    coughSpike: 0.25,     // a coughing fit jolts the layers this much
    coughDecay: 1.6,      // seconds for the jolt to fade
    humDip: 0.15,         // humming along with her son lowers drift this much
    humRate: 0.6,         // how fast the dip comes and goes (per second)
    hole: 0.4,            // above this, dark floor patches are holes
    mirror: 0.5,          // above this, the mirror shows a stranger
    sameInkFadeStart: 0.4, // same-ink objects (white plate on white cloth) start to fade here
    sameInkFadeEnd: 0.62,  // and are gone here
    songDip: 0.05,        // his humming alone calms her this much
  },

  dusk: { perSecond: 1 / 420, perSpoon: 0.07 },

  // The morning creeps on slowly; the afternoon passes in a few seconds (the day scene).
  morning: { perSecond: 1 / 1800, dayEnd: 0.2, montageSeconds: 14 },

  // How far each ink layer slides at drift 1: [x, y, turn in degrees].
  offsets: {
    warm: [6, -5, 0.5],
    light: [-7, 4, -0.4],
    dark: [3, 7, 0.25],
    key: [-11, -8, -0.6],
  },

  paper: { dawn: '#4c5f62', day: '#6c8a86', night: '#3e5158' },

  text: {
    baseSize: 17,         // world units; scaled to the screen
    secondsBase: 1.5,
    secondsPerChar: 0.055,
    dropStart: 0.45,      // letters start to drop above this drift
    dropScale: 1.1,
    dropMax: 0.6,
  },

  usable: 0.2,            // an object must be at least this visible to be used

  plateSwapBelow: 0.3,    // her son swaps to the dark plate once the white one is this faint
  humAlong: 0.3,          // share of the song she must hum for it to count
};
