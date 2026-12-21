// Dev panel (F2). Only in development builds. Everything here is a helper for building
// and testing; nothing recorded with it counts as a real playthrough.

import { SECTIONS } from '../chapters/ch2.js';

export function createDevPanel(root, game) {
  const panel = document.createElement('div');
  panel.id = 'dev';
  panel.hidden = true;
  panel.innerHTML = `
    <div class="label">DEV PANEL (F2) - helper only</div>
    <label><input type="checkbox" data-k="override"> drift override <span data-k="dv">0.50</span></label>
    <input type="range" min="0" max="1" step="0.01" value="0.5" data-k="drift">
    <label><input type="checkbox" data-k="outlines"> show hidden outlines</label>
    <div class="row">jump: ${SECTIONS.map((s) => `<button data-jump="${s}">${s}</button>`).join('')}</div>
    <div data-k="state"></div>
    <div data-k="stats"></div>
  `;
  root.appendChild(panel);
  const q = (k) => panel.querySelector(`[data-k="${k}"]`);
  const override = q('override'), slider = q('drift'), dv = q('dv'), outlines = q('outlines');

  const apply = () => {
    const ch = game.chapter;
    if (!ch) return;
    ch.devDrift = override.checked ? Number(slider.value) : null;
    ch.showOutlines = outlines.checked;
    dv.textContent = Number(slider.value).toFixed(2);
  };
  override.addEventListener('change', apply);
  slider.addEventListener('input', apply);
  outlines.addEventListener('change', apply);
  panel.querySelectorAll('[data-jump]').forEach((b) =>
    b.addEventListener('click', () => { game.devJump(b.dataset.jump); apply(); b.blur(); }));

  let t = 0;
  return {
    toggle() { panel.hidden = !panel.hidden; },
    get open() { return !panel.hidden; },
    tick(dt) {
      if (panel.hidden) return;
      t += dt;
      if (t < 0.5) return;
      t = 0;
      const ch = game.chapter;
      const d = ch ? ch.debug() : null;
      q('state').textContent = d
        ? `flow ${game.flow.state} | ${d.section} | drift ${d.drift} | dusk ${d.dusk} | spoons ${d.spoons} | her ${d.her.x} ${d.her.pose}`
        : `flow ${game.flow.state}`;
      const s = game.loop.stats();
      q('stats').textContent =
        `frame ms p50 ${s.frameMs.p50} p95 ${s.frameMs.p95} p99 ${s.frameMs.p99} worst ${s.frameMs.worst} | ` +
        `work ms p95 ${s.workMs.p95} (n=${s.frameMs.count})`;
    },
  };
}
