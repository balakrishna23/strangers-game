// Words go missing: as drift rises, letters drop out of her son's lines like missing ink.
// Each letter has a fixed random number, so as drift rises more letters go, and the
// same letters always go first. Pure functions.

import { clamp01 } from './drift.js';

export function dropChance(drift, { dropStart, dropScale, dropMax }) {
  return Math.min(dropMax, clamp01((drift - dropStart) * dropScale));
}

// A small string hash, so each line gets its own pattern.
export function hashString(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

// Fixed per-letter numbers in 0..1 for one line.
export function letterNumbers(text, seed) {
  const out = new Float32Array(text.length);
  let a = seed >>> 0;
  for (let i = 0; i < text.length; i++) {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    out[i] = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  return out;
}

// True where a letter is missing. Spaces and punctuation never go missing.
export function dropMask(text, numbers, chance) {
  const mask = new Array(text.length);
  for (let i = 0; i < text.length; i++) {
    const isLetter = /[A-Za-z]/.test(text[i]);
    mask[i] = isLetter && numbers[i] < chance;
  }
  return mask;
}
