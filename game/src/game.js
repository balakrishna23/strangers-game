// The game: owns the screens (through the flow table), the chapter, saving and settings.

import * as ink from 'inkjs/full';
import chapter2Ink from '../ink/chapter-2.ink?raw';
import { createFlow } from './core/flow.js';
import { Input } from './core/input.js';
import { loadSave, writeSave, setFact } from './core/save.js';
import { Sound } from './core/audio.js';
import { startLoop } from './core/loop.js';
import { Press } from './press/press.js';
import { createLines } from './dialogue/lines.js';
import { Speech } from './ui/text.js';
import { Menus } from './ui/menu.js';
import { Chapter2 } from './chapters/ch2.js';

export class Game {
  constructor({ canvas, ui, hintEl, live, storage = window.localStorage, dev = false }) {
    this.canvas = canvas;
    this.hintEl = hintEl;
    this.storage = storage;
    this.save = loadSave(storage);
    this.settings = this.save.settings;
    this.press = new Press(canvas);
    this.input = new Input(canvas);
    this.sound = new Sound();
    this.sound.volume = this.settings.volume;
    this.lines = createLines(ink, chapter2Ink);
    this.speech = new Speech(ui, live, this.settings);
    this.scriptHint = null;
    this.shownHint = '';
    this.chapter = null;
    this.dev = dev;

    this.menus = new Menus(ui, {
      onSend: (ev) => this.flow.send(ev),
      getSettings: () => this.settings,
      setSettings: (patch) => this.updateSettings(patch),
    });

    this.flow = createFlow(undefined, {
      onEnter: (to, from, ev, info) => this.enter(to, from, info),
      onExit: (from, to) => this.exit(from, to),
    });

    window.addEventListener('resize', () => this.press.resize());

    // Behind the title, the dining room sits still, lightly out of line.
    this.makeChapter();
    this.chapter.start('table');
    this.chapter.fade = 0.35;
    this.chapter.fadeTarget = 0.35;

    this.loop = startLoop({
      update: (dt) => this.update(dt),
      render: () => this.render(),
    });
    this.flow.send('loaded');
  }

  makeChapter() {
    if (this.chapter) this.chapter.release();
    this.chapter = new Chapter2({
      press: this.press,
      sound: this.sound,
      lines: this.lines,
      speech: this.speech,
      input: this.input,
      settings: this.settings,
      hint: (html) => { this.scriptHint = html; },
      onDone: (facts) => this.chapterDone(facts),
    });
    this.chapter.bake();
  }

  enter(to, from, info) {
    if (to === 'title') {
      this.menus.title();
      if (from !== 'boot') {
        this.chapter.start('table');
        this.chapter.fadeTarget = 0.35;
      }
      this.titleIdle = true;
    } else if (to === 'note') {
      this.sound.start();
      this.menus.note();
    } else if (to === 'chapter') {
      this.menus.hide();
      this.titleIdle = false;
      this.canvas.focus();
      if (info.fresh) {
        this.chapter.start('table');
      } else {
        this.sound.resume();
      }
    } else if (to === 'paused') {
      this.sound.suspend();
      this.menus.pause();
    } else if (to === 'ending') {
      this.menus.ending(this.save.facts);
    }
  }

  exit(from, to) {
    if (from === 'chapter' && to !== 'paused') this.input.releaseAll();
    if (from === 'paused' && to === 'title') this.sound.resume();
    if (from === 'ending') this.sound.stopAll();
  }

  chapterDone(facts) {
    let save = this.save;
    for (const [k, v] of Object.entries(facts)) save = setFact(save, k, v);
    save.chapter = 2;
    this.save = save;
    writeSave(this.storage, this.save);
    this.flow.send('chapterDone');
  }

  updateSettings(patch) {
    Object.assign(this.settings, patch);
    if ('volume' in patch) this.sound.setVolume(this.settings.volume);
    this.save.settings = this.settings;
    writeSave(this.storage, this.save);
  }

  update(dt) {
    const state = this.flow.state;
    if (this.input.consume('dev') && this.devPanel) this.devPanel.toggle();
    if (this.input.consume('menu')) {
      if (state === 'chapter') this.flow.send('pause');
      else if (state === 'paused') this.flow.send('resume');
    }
    if (state === 'chapter' && this.chapter) {
      this.chapter.update(dt);
    } else if (this.chapter && (state === 'title' || state === 'note')) {
      // The title backdrop: the house drawn, nothing moving.
      this.input.takeClicks();
      this.chapter.fade += (this.chapter.fadeTarget - this.chapter.fade) * 0.05;
    } else if (state === 'ending' && this.chapter) {
      this.input.takeClicks();
    }
    if (this.devPanel) this.devPanel.tick(dt);
    this.input.endFrame();
  }

  render() {
    if (!this.chapter) return;
    this.chapter.render();
    const inChapter = this.flow.state === 'chapter' || this.flow.state === 'paused';
    if (inChapter) this.speech.update(this.chapter.drift, this.chapter.speechAnchor());
    else this.speech.hide();
    const hint = inChapter ? (this.scriptHint ?? this.chapter.hintFor() ?? '') : '';
    if (hint !== this.shownHint) {
      this.hintEl.innerHTML = hint;
      this.shownHint = hint;
    }
  }

  // Dev panel: jump to a section of the chapter.
  devJump(section) {
    if (this.flow.state !== 'chapter') {
      if (this.flow.state === 'title') this.flow.send('begin');
      if (this.flow.state === 'note') this.flow.send('continue');
      if (this.flow.state === 'paused') this.flow.send('resume');
      if (this.flow.state === 'ending') { this.flow.send('replay'); this.flow.send('continue'); }
    }
    const keep = { devDrift: this.chapter.devDrift, showOutlines: this.chapter.showOutlines };
    this.chapter.start(section);
    Object.assign(this.chapter, keep);
  }
}
