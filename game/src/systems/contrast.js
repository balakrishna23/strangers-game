// The contrast rule: what she can see is what the player can see and use.
// Pure functions.

import { clamp01 } from './drift.js';

// How visible an object is, 0..1.
// Different ink from its background: always visible.
// Same ink (a white plate on a white cloth): only its outline shows it, and the outline
// fades out as drift rises from `fadeStart` to `fadeEnd`.
export function visibility(objInk, bgInk, drift, fadeStart, fadeEnd) {
  if (objInk !== bgInk) return 1;
  if (fadeEnd <= fadeStart) return drift < fadeStart ? 1 : 0;
  return clamp01(1 - (drift - fadeStart) / (fadeEnd - fadeStart));
}

export function isUsable(vis, threshold) {
  return vis >= threshold;
}

// How strong the printed outlines are overall.
export function keyAlpha(drift) {
  return clamp01(1 - 0.86 * drift);
}

// Dark patches on the floor read as holes above the threshold.
export function holeActive(drift, threshold) {
  return drift > threshold;
}

// Stop a walker at the edge of any active hole.
// Returns { x, halted } where x is the allowed position.
export function stopAtHoles(fromX, toX, holes, active, footHalf = 8) {
  if (!active) return { x: toX, halted: false };
  for (const h of holes) {
    if (toX > fromX && fromX + footHalf <= h.x0 + 0.001 && toX + footHalf > h.x0) {
      return { x: h.x0 - footHalf, halted: true };
    }
    if (toX < fromX && fromX - footHalf >= h.x1 - 0.001 && toX - footHalf < h.x1) {
      return { x: h.x1 + footHalf, halted: true };
    }
  }
  return { x: toX, halted: false };
}
