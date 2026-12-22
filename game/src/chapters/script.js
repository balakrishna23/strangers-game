// Small building blocks for chapter scripts.
//
// A scene is a generator. It yields "waiters": objects with tick(dt) that return true
// when the scene may go on. The chapter calls tick every frame.

export const wait = (s) => { let t = 0; return { tick: (dt) => (t += dt) >= s }; };
export const until = (fn) => ({ tick: () => fn() });

// Run several things each frame until `done()` says stop.
export const during = (fn, done) => ({ tick: (dt) => { fn(dt); return done(); } });

export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

// "#rrggbb" -> [r, g, b]
export function hexRgb(h) {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function mixRgb(a, b, t) {
  return [0, 1, 2].map((i) => a[i] + (b[i] - a[i]) * t);
}

export const rgbCss = (c) => `rgb(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])})`;
