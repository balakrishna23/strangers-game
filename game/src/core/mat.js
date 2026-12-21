// Tiny 2D transform helper, in the same layout canvas uses:
// x' = a*x + c*y + e,  y' = b*x + d*y + f.
// Plain objects, so the puppet maths can be tested without a browser.

export const I = () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 });
export const T = (x, y) => ({ a: 1, b: 0, c: 0, d: 1, e: x, f: y });
export const S = (x, y) => ({ a: x, b: 0, c: 0, d: y, e: 0, f: 0 });

export function R(rad) {
  const c = Math.cos(rad), s = Math.sin(rad);
  return { a: c, b: s, c: -s, d: c, e: 0, f: 0 };
}

// m then n (n is applied first to a point).
export function mul(m, n) {
  return {
    a: m.a * n.a + m.c * n.b,
    b: m.b * n.a + m.d * n.b,
    c: m.a * n.c + m.c * n.d,
    d: m.b * n.c + m.d * n.d,
    e: m.a * n.e + m.c * n.f + m.e,
    f: m.b * n.e + m.d * n.f + m.f,
  };
}

// Turn about a pivot point.
export function about(px, py, rad) {
  return mul(T(px, py), mul(R(rad), T(-px, -py)));
}

export function apply(m, x, y) {
  return [m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f];
}
