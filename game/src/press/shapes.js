// Shapes for the print: plain point lists, nudged by hand so no line is perfectly straight.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function rng() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function box(x1, y1, x2, y2) {
  return [[x1, y1], [x2, y1], [x2, y2], [x1, y2]];
}

export function oval(cx, cy, rx, ry, n = 18) {
  const p = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    p.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]);
  }
  return p;
}

export function shift(pts, dx, dy) {
  return pts.map(([x, y]) => [x + dx, y + dy]);
}

// Nudge every corner a little, and add a few wobbly points along long edges.
export function rough(pts, amt, rng) {
  const out = [];
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    const q = pts[(i + 1) % pts.length];
    out.push([p[0] + (rng() - 0.5) * amt, p[1] + (rng() - 0.5) * amt]);
    const n = Math.min(5, Math.floor(Math.hypot(q[0] - p[0], q[1] - p[1]) / 60));
    for (let k = 1; k <= n; k++) {
      const f = k / (n + 1) + (rng() - 0.5) * 0.08;
      out.push([
        p[0] + (q[0] - p[0]) * f + (rng() - 0.5) * amt,
        p[1] + (q[1] - p[1]) * f + (rng() - 0.5) * amt,
      ]);
    }
  }
  return out;
}

export function toPath(pts) {
  const path = new Path2D();
  path.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) path.lineTo(pts[i][0], pts[i][1]);
  path.closePath();
  return path;
}

// Several point lists in one path (for rings, such as the mirror frame).
export function toPathMulti(list) {
  const path = new Path2D();
  for (const pts of list) {
    path.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) path.lineTo(pts[i][0], pts[i][1]);
    path.closePath();
  }
  return path;
}

// An open line (for strokes: wrinkles, finger lines, hair strands).
export function toLine(pts) {
  const path = new Path2D();
  path.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) path.lineTo(pts[i][0], pts[i][1]);
  return path;
}

// Several small dots in one path (stubble, buttons).
export function toDots(list, r) {
  const path = new Path2D();
  for (const [x, y] of list) {
    path.moveTo(x + r, y);
    path.arc(x, y, r, 0, Math.PI * 2);
  }
  return path;
}

// Several open lines in one path.
export function toLines(list) {
  const path = new Path2D();
  for (const pts of list) {
    path.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) path.lineTo(pts[i][0], pts[i][1]);
  }
  return path;
}
