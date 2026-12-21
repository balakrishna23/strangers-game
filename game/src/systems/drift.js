// Drift: how far out of line the print is. 0 = perfectly lined up, 1 = badly drifted.
// Pure functions, so they can be tested without a browser.

export function clamp01(x) {
  return x < 0 ? 0 : x > 1 ? 1 : x;
}

// Chapter drift from the time of day (dusk 0..1), a cough jolt and the humming dip.
export function computeDrift({ start, end, dusk, spike = 0, humDip = 0 }) {
  return clamp01(start + (end - start) * clamp01(dusk) + spike - humDip);
}

// A cough jolt fades linearly back to zero over `decay` seconds.
export function decaySpike(spike, dt, peak, decay) {
  if (spike <= 0) return 0;
  return Math.max(0, spike - (peak / decay) * dt);
}

// Move `value` toward `target` at `rate` per second, never overshooting.
export function approach(value, target, rate, dt) {
  const step = rate * dt;
  if (value < target) return Math.min(target, value + step);
  return Math.max(target, value - step);
}

// How far one ink layer slides at this drift: [x, y, turn in radians].
export function layerOffset(offsets, ink, drift) {
  const [x, y, deg] = offsets[ink];
  return [x * drift, y * drift, (deg * drift * Math.PI) / 180];
}
