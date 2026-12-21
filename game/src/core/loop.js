// The game loop: game logic runs in fixed 1/60 s steps (so it behaves the same on any
// screen), and drawing happens once per screen refresh.
// It also keeps the last 600 frame times, only while the tab is visible.

const SIZE = 600;

export function percentile(sorted, p) {
  if (!sorted.length) return 0;
  const i = Math.min(sorted.length - 1, Math.max(0, Math.ceil(p * sorted.length) - 1));
  return sorted[i];
}

export function summarize(values) {
  const s = Array.from(values).sort((a, b) => a - b);
  const r = (x) => Math.round(x * 100) / 100;
  return {
    count: s.length,
    p50: r(percentile(s, 0.5)),
    p95: r(percentile(s, 0.95)),
    p99: r(percentile(s, 0.99)),
    worst: r(s.length ? s[s.length - 1] : 0),
  };
}

export function startLoop({ update, render, step = 1 / 60 }) {
  const frames = new Float32Array(SIZE);
  const work = new Float32Array(SIZE);
  let n = 0, count = 0, acc = 0, last = performance.now(), running = true;

  function frame(now) {
    if (!running) return;
    const dtMs = now - last;
    last = now;
    acc += Math.min(0.25, dtMs / 1000);
    const t0 = performance.now();
    while (acc >= step) {
      update(step);
      acc -= step;
    }
    render();
    const spent = performance.now() - t0;
    if (document.visibilityState === 'visible' && dtMs < 1000) {
      frames[n] = dtMs;
      work[n] = spent;
      n = (n + 1) % SIZE;
      count = Math.min(SIZE, count + 1);
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  return {
    stats() {
      return {
        frameMs: summarize(frames.slice(0, count)),
        workMs: summarize(work.slice(0, count)),
      };
    },
    reset() { n = 0; count = 0; },
    stop() { running = false; },
  };
}
