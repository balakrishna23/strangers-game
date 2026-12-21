// Sound, made in code (no sound files yet).
// Owner: the game. Caps: at most 8 short sounds at once, one hum voice each.
// Released: stopAll() on quit, suspend() on pause.

const midiHz = (m) => 440 * Math.pow(2, (m - 69) / 12);

// Her song, first half (her son only ever learned this half). An original tune.
// [midi note, beats]; null is a rest.
export const PHRASE_A = [
  [62, 2], [65, 1], [67, 1], [69, 2], [67, 1], [65, 1], [64, 2], [65, 1], [62, 1], [60, 3], [null, 1],
  [62, 2], [65, 1], [67, 1], [69, 1], [72, 1], [69, 2], [67, 1], [65, 1], [64, 1], [62, 4], [null, 1],
];
export const BEAT = 0.42;
export const phraseSeconds = (phrase) => phrase.reduce((t, [, b]) => t + b, 0) * BEAT;

export class Sound {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.active = 0;
    this.maxShort = 8;
    this.volume = 0.8;
    this.voices = {};
    this.breath = null;
  }

  // Browsers only allow sound after a click or key press, so this runs on "Begin".
  start() {
    if (this.ctx) { this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.volume;
    this.master.connect(this.ctx.destination);
    this.noise = this.makeNoise(3);
    this.brown = this.makeBrown(4);
    this.roomTone();
  }

  setVolume(v) {
    this.volume = v;
    if (this.master) this.master.gain.setTargetAtTime(v, this.ctx.currentTime, 0.05);
  }

  suspend() { this.ctx && this.ctx.state === 'running' && this.ctx.suspend(); }
  resume() { this.ctx && this.ctx.state === 'suspended' && this.ctx.resume(); }

  get now() { return this.ctx ? this.ctx.currentTime : 0; }

  makeNoise(seconds) {
    const n = Math.floor(this.ctx.sampleRate * seconds);
    const buf = this.ctx.createBuffer(1, n, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  makeBrown(seconds) {
    const n = Math.floor(this.ctx.sampleRate * seconds);
    const buf = this.ctx.createBuffer(1, n, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < n; i++) {
      last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
      d[i] = last * 3.5;
    }
    return buf;
  }

  // The quiet hum of a room in the evening.
  roomTone() {
    const src = this.ctx.createBufferSource();
    src.buffer = this.brown;
    src.loop = true;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 380;
    this.room = this.ctx.createGain();
    this.room.gain.value = 0.0;
    this.room.gain.setTargetAtTime(0.06, this.ctx.currentTime, 1.5);
    src.connect(lp).connect(this.room).connect(this.master);
    src.start();
    this.roomSrc = src;
  }

  setRoom(level) {
    if (this.room) this.room.gain.setTargetAtTime(level, this.ctx.currentTime, 0.8);
  }

  // A short sound, if there is room under the cap.
  short(build, seconds) {
    if (!this.ctx || this.active >= this.maxShort) return false;
    this.active++;
    build(this.ctx.currentTime);
    setTimeout(() => { this.active--; }, seconds * 1000 + 50);
    return true;
  }

  noiseBurst(t, { dur, freq, q = 1, gain, type = 'bandpass', attack = 0.01 }) {
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    const f = this.ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(this.master);
    src.start(t, Math.random() * 2);
    src.stop(t + dur + 0.05);
  }

  // A spoon touching a plate.
  clink() {
    this.short((t) => {
      for (const [hz, gain] of [[2350, 0.05], [3720, 0.03], [5100, 0.012]]) {
        const o = this.ctx.createOscillator();
        o.frequency.value = hz * (0.98 + Math.random() * 0.04);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(gain, t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
        o.connect(g).connect(this.master);
        o.start(t);
        o.stop(t + 0.4);
      }
    }, 0.4);
  }

  // A soft cough; `big` is a longer fit.
  cough(big = false) {
    const n = big ? 4 : 2;
    this.short((t) => {
      for (let i = 0; i < n; i++) {
        const at = t + i * (0.26 + Math.random() * 0.08);
        this.noiseBurst(at, { dur: 0.18, freq: 700 + Math.random() * 300, q: 0.9, gain: big ? 0.12 : 0.07, attack: 0.012 });
        this.noiseBurst(at, { dur: 0.12, freq: 240, q: 1.2, gain: big ? 0.06 : 0.03, type: 'lowpass', attack: 0.01 });
      }
    }, n * 0.34 + 0.2);
  }

  // A footstep on a wooden floor; slow and soft for her.
  step(soft = true) {
    this.short((t) => {
      this.noiseBurst(t, { dur: 0.09, freq: soft ? 180 : 140, q: 0.8, gain: soft ? 0.05 : 0.07, type: 'lowpass', attack: 0.004 });
    }, 0.12);
  }

  // A sharp breath in, when the floor is a hole.
  gasp() {
    this.short((t) => {
      this.noiseBurst(t, { dur: 0.5, freq: 1600, q: 0.7, gain: 0.05, attack: 0.18 });
    }, 0.55);
  }

  // A soft paper sound (the note, the bag).
  rustle() {
    this.short((t) => {
      for (let i = 0; i < 3; i++) this.noiseBurst(t + i * 0.07, { dur: 0.08, freq: 3200, q: 0.6, gain: 0.025, attack: 0.005 });
    }, 0.35);
  }

  // A hummed voice: one oscillator gliding between notes, through a soft filter.
  // `octave` -1 is her son, 0 is her. Returns the gain to open or close (for her).
  voice(name, octave, level) {
    if (!this.ctx) return null;
    if (this.voices[name]) return this.voices[name];
    const o = this.ctx.createOscillator();
    o.type = 'triangle';
    const o2 = this.ctx.createOscillator();
    o2.type = 'sine';
    const vib = this.ctx.createOscillator();
    vib.frequency.value = 4.6 + Math.random() * 0.6;
    const vibAmt = this.ctx.createGain();
    vibAmt.gain.value = octave < 0 ? 1.2 : 2.4;
    vib.connect(vibAmt);
    vibAmt.connect(o.frequency);
    vibAmt.connect(o2.frequency);
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = octave < 0 ? 620 : 1100;
    f.Q.value = 2.5;
    const env = this.ctx.createGain();
    env.gain.value = 0;
    const gate = this.ctx.createGain();
    gate.gain.value = level;
    const mix2 = this.ctx.createGain();
    mix2.gain.value = 0.5;
    o.connect(f);
    o2.connect(mix2).connect(f);
    f.connect(env).connect(gate).connect(this.master);
    o.start();
    o2.start();
    vib.start();
    const v = { o, o2, vib, env, gate, octave };
    this.voices[name] = v;
    return v;
  }

  // Schedule a phrase on a voice, starting at time t (audio clock).
  sing(name, phrase, t, { octave = 0, loud = 0.16 } = {}) {
    const v = this.voices[name];
    if (!v) return 0;
    let at = t;
    for (const [note, beats] of phrase) {
      const dur = beats * BEAT;
      if (note === null) {
        v.env.gain.setTargetAtTime(0, at, 0.05);
      } else {
        const hz = midiHz(note + 12 * octave);
        v.o.frequency.setTargetAtTime(hz, at, 0.025);
        v.o2.frequency.setTargetAtTime(hz * 2, at, 0.025);
        v.env.gain.setTargetAtTime(loud, at, 0.04);
        v.env.gain.setTargetAtTime(loud * 0.55, at + Math.min(0.25, dur * 0.5), 0.12);
        v.env.gain.setTargetAtTime(loud * 0.2, at + dur - 0.06, 0.03);
      }
      at += dur;
    }
    v.env.gain.setTargetAtTime(0, at, 0.08);
    return at;
  }

  // Open or close her humming (the hum button).
  gate(name, open) {
    const v = this.voices[name];
    if (v) v.gate.gain.setTargetAtTime(open ? 1 : 0, this.ctx.currentTime, 0.06);
  }

  stopVoice(name) {
    const v = this.voices[name];
    if (!v) return;
    const t = this.ctx.currentTime;
    v.env.gain.cancelScheduledValues(t);
    v.env.gain.setTargetAtTime(0, t, 0.1);
    v.o.stop(t + 0.6);
    v.o2.stop(t + 0.6);
    v.vib.stop(t + 0.6);
    delete this.voices[name];
  }

  // Her breathing at night: slow, rough. Quiet, never graphic.
  startBreath() {
    if (!this.ctx || this.breath) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 520;
    bp.Q.value = 0.8;
    const amp = this.ctx.createGain();
    amp.gain.value = 0.035;
    // Slow in-and-out.
    const lfo = this.ctx.createOscillator();
    lfo.frequency.value = 0.22;
    const lfoAmt = this.ctx.createGain();
    lfoAmt.gain.value = 0.035;
    lfo.connect(lfoAmt).connect(amp.gain);
    // A slight rattle in it.
    const rattle = this.ctx.createOscillator();
    rattle.frequency.value = 23;
    const rAmt = this.ctx.createGain();
    rAmt.gain.value = 0.012;
    rattle.connect(rAmt).connect(amp.gain);
    const out = this.ctx.createGain();
    out.gain.value = 0;
    out.gain.setTargetAtTime(1, this.ctx.currentTime, 2);
    src.connect(bp).connect(amp).connect(out).connect(this.master);
    src.start();
    lfo.start();
    rattle.start();
    this.breath = { src, lfo, rattle, out };
  }

  stopBreath() {
    if (!this.breath) return;
    const t = this.ctx.currentTime;
    this.breath.out.gain.setTargetAtTime(0, t, 0.3);
    for (const n of [this.breath.src, this.breath.lfo, this.breath.rattle]) n.stop(t + 1.5);
    this.breath = null;
  }

  stopAll() {
    for (const name of Object.keys(this.voices)) this.stopVoice(name);
    this.stopBreath();
  }
}
