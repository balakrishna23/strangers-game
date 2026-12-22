// The Press: draws the house like a print made from a few inks.
//
// When a scene loads, each ink gets its own hidden canvas, and the still shapes are drawn
// into it once. Every frame, each ink canvas is slid by its own drift offset, the moving
// things (people, plates, the bag) are added, ink is rubbed out in speckles, and the
// layers are stacked onto the screen.
//
// Shapes in front "knock out" every ink behind them, as in real print separations, so
// when the layers drift apart, gaps of bare paper show along the edges.

import { INKS, TUNING } from '../tuning.js';
import { layerOffset } from '../systems/drift.js';

const PASSES = ['warm', 'light', 'dark', 'key'];
const NOISE = 512;
// Which way each ink slides when one item is misprinted on its own (the mirror).
const SPLIT_DIR = { warm: [0.8, -0.5], light: [-0.9, 0.3], dark: [0.3, 0.9], key: [-0.6, -0.8] };

export class Press {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.scratch = document.createElement('canvas');
    this.sctx = this.scratch.getContext('2d');
    this.layers = null;
    this.pieces = null;
    this.houseWidth = TUNING.world.houseWidth;
    this.speck = [];
    this.grain = null;
    // The baked area and zoom: a chapter can look at part of the house, closer up.
    this.zoom = 1;
    this.x0 = 0;
    this.view = { camX: 0, camY: 0 };
    this.resize();
  }

  // Size the canvas to the window, capped at 1080 pixels tall.
  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let W = Math.round(window.innerWidth * dpr);
    let H = Math.round(window.innerHeight * dpr);
    const cap = 1080;
    if (H > cap) { W = Math.round((W * cap) / H); H = cap; }
    this.canvas.width = this.scratch.width = W;
    this.canvas.height = this.scratch.height = H;
    this.W = W;
    this.H = H;
    this.s = H / TUNING.world.height;     // screen pixels per world unit, before zoom
    this.makeTextures();
    if (this.pieces) this.bake(this.pieces, this.houseWidth, { zoom: this.zoom, x0: this.x0, x1: this.x1 });
  }

  // How much of the house is visible, in world units.
  get viewW() { return this.W / (this.s * this.zoom); }
  get viewH() { return this.H / (this.s * this.zoom); }

  // Speckle masks (missing ink) at four strengths, and the paper grain.
  makeTextures() {
    const coverage = [0.006, 0.02, 0.045, 0.08];
    const dotScale = Math.max(0.8, this.s / 1.4);
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    this.speck = coverage.map((c) => {
      const cv = document.createElement('canvas');
      cv.width = cv.height = NOISE;
      const g = cv.getContext('2d');
      g.fillStyle = '#000';
      const count = Math.round((c * NOISE * NOISE) / (Math.PI * 1.6 * 1.6 * dotScale * dotScale));
      for (let i = 0; i < count; i++) {
        const x = rnd() * NOISE, y = rnd() * NOISE;
        const r = (0.5 + rnd() * 1.8) * dotScale;
        g.beginPath();
        g.ellipse(x, y, r, r * (0.6 + rnd() * 0.6), rnd() * Math.PI, 0, Math.PI * 2);
        g.fill();
        if (rnd() < 0.3) { // small clusters, like ink that didn't take
          g.beginPath();
          g.arc(x + (rnd() - 0.5) * 4 * dotScale, y + (rnd() - 0.5) * 4 * dotScale, r * 0.7, 0, Math.PI * 2);
          g.fill();
        }
      }
      return this.ctx.createPattern(cv, 'repeat');
    });
    const gv = document.createElement('canvas');
    gv.width = gv.height = NOISE;
    const gg = gv.getContext('2d');
    const img = gg.createImageData(NOISE, NOISE);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = 205 + Math.floor(rnd() * 50);
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
    gg.putImageData(img, 0, 0);
    this.grain = this.ctx.createPattern(gv, 'repeat');
  }

  // Draw the still shapes of the house into one canvas per ink, once.
  // pieces: [{ ink, path (Path2D, world units), outline, rule }], back to front.
  // A closer zoom is baked at that size (so it stays sharp), for the part x0..x1 only.
  bake(pieces, houseWidth, { zoom = 1, x0 = 0, x1 = houseWidth } = {}) {
    this.pieces = pieces;
    this.houseWidth = houseWidth;
    this.zoom = zoom;
    this.x0 = x0;
    this.x1 = x1;
    const s = this.s * zoom;
    const w = Math.ceil((x1 - x0) * s);
    const h = Math.ceil(TUNING.world.height * s);
    const layers = {};
    for (const ink of PASSES) {
      const cv = (this.layers && this.layers[ink]) || document.createElement('canvas');
      cv.width = w;
      cv.height = h;
      const g = cv.getContext('2d');
      g.setTransform(s, 0, 0, s, -x0 * s, 0);
      g.lineJoin = 'round';
      layers[ink] = { cv, g };
    }
    for (const p of pieces) {
      const rule = p.rule || 'nonzero';
      for (const ink of PASSES) {
        const g = layers[ink].g;
        g.globalCompositeOperation = 'destination-out';
        g.fill(p.path, rule);
      }
      const g = layers[p.ink].g;
      g.globalCompositeOperation = 'source-over';
      g.fillStyle = INKS[p.ink];
      g.fill(p.path, rule);
      if (p.outline) {
        const k = layers.key.g;
        k.globalCompositeOperation = 'source-over';
        k.strokeStyle = INKS.dark;
        k.lineWidth = 2;
        k.stroke(p.path);
      }
    }
    this.layers = {};
    for (const ink of PASSES) this.layers[ink] = layers[ink].cv;
  }

  // Free the baked canvases (when a chapter ends).
  release() {
    if (this.layers) for (const ink of PASSES) { this.layers[ink].width = 0; this.layers[ink].height = 0; }
    this.layers = null;
    this.pieces = null;
  }

  // One frame.
  // scene: { camX, camY, drift, paper, keyAlpha, items, marks }
  // item: { path, ink, m (DOMMatrix, local to world units), outline, outlineAlpha, rule,
  //         split (extra misprint for this item only, world units), hidden,
  //         stroke (draw as a line this wide instead of a fill), outlineW }
  frame(scene) {
    const { ctx, sctx, s, W, H } = this;
    const z = this.zoom;
    const camY = scene.camY || 0;
    this.view = { camX: scene.camX, camY };
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.fillStyle = scene.paper;
    ctx.fillRect(0, 0, W, H);
    if (!this.layers) return;

    const level = Math.min(3, Math.floor(scene.drift * 4));
    for (const ink of PASSES) {
      const [ox, oy, orot] = layerOffset(TUNING.offsets, ink, scene.drift);
      // The layer's own slide: a small turn about the screen centre, then a shift.
      const base = new DOMMatrix()
        .translateSelf(W / 2, H / 2)
        .rotateSelf((orot * 180) / Math.PI)
        .translateSelf(-W / 2 + ox * s, -H / 2 + oy * s);

      // 'copy' replaces the whole scratch canvas with this ink's layer in one step.
      sctx.globalAlpha = 1;
      sctx.setTransform(base);
      sctx.globalCompositeOperation = 'copy';
      sctx.drawImage(this.layers[ink], (this.x0 - scene.camX) * s * z, -camY * s * z);

      for (const it of scene.items) {
        if (it.hidden) continue;
        this.itemTransform(sctx, base, it, scene.camX, camY, ink);
        if (it.stroke) {
          // A line (wrinkle, finger, strand): knocked out and printed as a stroke.
          sctx.lineWidth = it.stroke;
          sctx.lineCap = 'round';
          sctx.lineJoin = 'round';
          sctx.globalCompositeOperation = 'destination-out';
          sctx.strokeStyle = '#000'; // knockouts need solid paint (the last style may be a speckle pattern)
          sctx.stroke(it.path);
          if (it.ink === ink) {
            sctx.globalCompositeOperation = 'source-over';
            sctx.strokeStyle = INKS[ink] || INKS.dark;
            sctx.stroke(it.path);
          }
          continue;
        }
        sctx.globalCompositeOperation = 'destination-out';
        sctx.fillStyle = '#000';
        sctx.fill(it.path, it.rule || 'nonzero');
        if (ink === 'key') {
          if (it.outline && it.outlineAlpha > 0) {
            sctx.globalCompositeOperation = 'source-over';
            sctx.globalAlpha = Math.min(1, it.outlineAlpha);
            sctx.strokeStyle = INKS.dark;
            sctx.lineWidth = it.outlineW || 2;
            sctx.lineJoin = 'round';
            sctx.stroke(it.path);
            sctx.globalAlpha = 1;
          }
        } else if (it.ink === ink) {
          sctx.globalCompositeOperation = 'source-over';
          sctx.fillStyle = INKS[ink];
          sctx.fill(it.path, it.rule || 'nonzero');
        }
      }

      if (scene.marks) this.registrationMarks(sctx, base, ink === 'key' ? INKS.dark : INKS[ink]);

      // Missing ink, fixed to the layer so it moves with it.
      sctx.setTransform(base);
      sctx.globalCompositeOperation = 'destination-out';
      const pat = this.speck[level];
      pat.setTransform(new DOMMatrix([1, 0, 0, 1, -((scene.camX * s) % NOISE), 0]));
      sctx.fillStyle = pat;
      sctx.fillRect(-80, -80, W + 160, H + 160);

      ctx.globalAlpha = ink === 'key' ? scene.keyAlpha : 1;
      ctx.drawImage(this.scratch, 0, 0);
      ctx.globalAlpha = 1;
    }

    // Paper grain over everything.
    ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = 0.22;
    this.grain.setTransform(new DOMMatrix([1, 0, 0, 1, -((scene.camX * s) % NOISE), 0]));
    ctx.fillStyle = this.grain;
    ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  // Item transform: the layer's slide, the camera, the item's own misprint, then its matrix.
  itemTransform(g, base, it, camX, camY, ink) {
    const s = this.s * this.zoom;
    g.setTransform(base);
    g.scale(s, s);
    g.translate(-camX, -camY);
    if (it.split) {
      const d = SPLIT_DIR[ink];
      g.translate(d[0] * it.split, d[1] * it.split);
    }
    const m = it.m;
    if (m) g.transform(m.a, m.b, m.c, m.d, m.e, m.f);
  }

  // The small crosshair targets printers use to line up inks, one in each corner.
  registrationMarks(g, base, color) {
    const { W, H } = this;
    const m = H * 0.05;
    const r = H * 0.011;
    const len = H * 0.026;
    g.setTransform(base);
    g.globalCompositeOperation = 'source-over';
    g.strokeStyle = color;
    g.lineWidth = Math.max(1, H * 0.0018);
    for (const [cx, cy] of [[m, m], [W - m, m], [m, H - m], [W - m, H - m]]) {
      g.beginPath();
      g.arc(cx, cy, r, 0, Math.PI * 2);
      g.moveTo(cx - len, cy); g.lineTo(cx + len, cy);
      g.moveTo(cx, cy - len); g.lineTo(cx, cy + len);
      g.stroke();
    }
  }

  // World to screen, and back (for clicks and text), for the camera of the last frame.
  toScreen(wx, wy) {
    const k = this.s * this.zoom;
    return [(wx - this.view.camX) * k, (wy - this.view.camY) * k];
  }
  toWorld(px, py) {
    const k = this.s * this.zoom;
    return [this.view.camX + px / k, this.view.camY + py / k];
  }
}
