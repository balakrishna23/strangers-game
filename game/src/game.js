// The game: owns the screens (through the flow table), the chapter being played, saving
// and settings. Four chapters, each with a card before it, then the end.

import * as ink from 'inkjs/full';
import chapter1Ink from '../ink/chapter-1.ink?raw';
import chapter2Ink from '../ink/chapter-2.ink?raw';
import chapter3Ink from '../ink/chapter-3.ink?raw';
import chapter4Ink from '../ink/chapter-4.ink?raw';
import { createFlow } from './core/flow.js';
import { Input } from './core/input.js';
import { loadSave, writeSave, setFact, emptySave, clearChapterFacts } from './core/save.js';
import { Sound } from './core/audio.js';
import { startLoop } from './core/loop.js';
import { Press } from './press/press.js';
import { createLines } from './dialogue/lines.js';
import { Speech } from './ui/text.js';
import { Menus } from './ui/menu.js';
import { PaperCard } from './ui/paper.js';
import { Choices } from './ui/choice.js';
import { CHAPTERS, LAST_CHAPTER } from './chapters/index.js';

const INK = { 1: chapter1Ink, 2: chapter2Ink, 3: chapter3Ink, 4: chapter4Ink };

// Some browsers refuse storage altogether. The game still plays; it just can't save.
function browserStorage() {
  try { return window.localStorage; } catch { return null; }
}

export class Game {
  constructor({ canvas, ui, hintEl, live, storage = browserStorage(), dev = false }) {
    this.canvas = canvas;
    this.hintEl = hintEl;
    this.storage = storage;
    this.save = loadSave(storage);
    this.settings = this.save.settings;
    this.press = new Press(canvas);
    this.input = new Input(canvas);
    this.sound = new Sound();
    this.sound.volume = this.settings.volume;
    this.lines = {};
    for (const n of Object.keys(INK)) this.lines[n] = createLines(ink, INK[n]);
    this.speech = new Speech(ui, live, this.settings);
    this.paperCard = new PaperCard(ui);
    this.choices = new Choices(ui);
    this.scriptHint = null;
    this.shownHint = '';
    this.chapter = null;
    this.dev = dev;
    this.devWant = null;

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
    // Leaving the tab pauses a chapter, and quiets every other screen until the player is back.
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState !== 'visible') {
        if (this.flow.state === 'chapter') this.flow.send('pause');
        else this.sound.suspend();
      } else if (this.flow.state !== 'paused') this.sound.resume();
    });

    this.showBackdrop();
    this.loop = startLoop({
      update: (dt) => this.update(dt),
      render: () => this.render(),
    });
    this.flow.send('loaded');
  }

  // The next chapter to play, from the save.
  get next() { return Math.min(LAST_CHAPTER, Math.max(1, this.save.chapter || 1)); }

  makeChapter(n) {
    if (this.chapter) this.chapter.release();
    const C = CHAPTERS[n].make;
    this.chapter = new C({
      press: this.press,
      sound: this.sound,
      lines: this.lines[n],
      speech: this.speech,
      input: this.input,
      settings: this.settings,
      hint: (html) => { this.scriptHint = html; },
      onDone: (facts) => this.chapterDone(facts),
      save: this.save,
      paper: this.paperCard,
      choices: this.choices,
    });
    this.chapter.bake();
  }

  // Behind the title, the dining room sits still, lightly out of line.
  showBackdrop() {
    if (!this.chapter || this.chapter.number !== 2) this.makeChapter(2);
    this.chapter.start('wake');
    this.chapter.fade = 0.35;
    this.chapter.fadeTarget = 0.35;
    this.scriptHint = null;
  }

  enter(to, from, info) {
    this.menus.showPauseButton(to === 'chapter');
    if (to === 'title') {
      if (from !== 'boot') this.showBackdrop();
      const n = this.next;
      this.menus.title(n > 1 ? { n, title: CHAPTERS[n].title } : null);
    } else if (to === 'note') {
      // A new game: chapter 1, nothing remembered (settings kept).
      this.sound.start();
      const fresh = emptySave();
      fresh.settings = this.settings;
      this.save = fresh;
      writeSave(this.storage, this.save);
      this.menus.note();
    } else if (to === 'between') {
      this.sound.start();
      this.input.releaseAll();
      if (this.chapter) this.chapter.fadeTarget = 1;
      this.scriptHint = null;
      const n = this.devWant ? this.devWant.n : this.next;
      this.menus.between(n, CHAPTERS[n].title, CHAPTERS[n].when);
    } else if (to === 'chapter') {
      this.menus.hide();
      this.canvas.focus();
      if (info.fresh) {
        const want = this.devWant;
        this.devWant = null;
        const n = want ? want.n : this.next;
        this.save = clearChapterFacts(this.save, n);
        this.makeChapter(n);
        this.chapter.start(want && want.section ? want.section : CHAPTERS[n].sections[0]);
      } else {
        this.sound.resume();
        if (this.chapter.choices) this.choices.box.hidden = false;
        if (this.chapter.paperCard && this.chapter.paperCard.visible) this.paperCard.cv.hidden = false;
      }
    } else if (to === 'paused') {
      this.sound.suspend();
      this.choices.box.hidden = true;
      this.paperCard.cv.hidden = true;
      this.menus.pause();
    } else if (to === 'ending') {
      this.paperCard.hide();
      this.menus.ending(this.save.facts);
    }
  }

  exit(from, to) {
    if (from === 'chapter' && to !== 'paused') this.input.releaseAll();
    if (from === 'paused' && to === 'title') {
      this.sound.resume();
      this.paperCard.hide();
      this.choices.hide();
    }
    if (from === 'ending') this.sound.stopAll();
  }

  chapterDone(facts) {
    const n = this.chapter.number;
    let save = this.save;
    for (const [k, v] of Object.entries(facts)) save = setFact(save, k, v);
    save = { ...save, chapter: n < LAST_CHAPTER ? n + 1 : 1 };
    this.save = save;
    writeSave(this.storage, this.save);
    this.flow.send(n < LAST_CHAPTER ? 'chapterDone' : 'storyDone');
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
    } else if (this.chapter && (state === 'title' || state === 'note' || state === 'between' || state === 'ending')) {
      // Behind a screen: the house drawn, nothing moving.
      this.input.takeClicks();
      this.chapter.fade += (this.chapter.fadeTarget - this.chapter.fade) * 0.05;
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
    if (inChapter && this.paperCard.visible) this.paperCard.draw(this.chapter.drift);
    const hint = this.flow.state === 'chapter' ? (this.scriptHint ?? this.chapter.hintFor() ?? '') : '';
    if (hint !== this.shownHint) {
      this.hintEl.innerHTML = hint;
      this.shownHint = hint;
    }
  }

  // Dev panel: jump to a chapter and a section. jump(section) stays in this chapter.
  devJump(n, section) {
    if (typeof n === 'string') { section = n; n = this.chapter ? this.chapter.number : 2; }
    const keep = this.chapter ? { devDrift: this.chapter.devDrift, showOutlines: this.chapter.showOutlines } : {};
    if (this.flow.state === 'chapter' || this.flow.state === 'paused') {
      if (this.flow.state === 'paused') this.flow.send('resume');
      if (this.chapter.number !== n) {
        this.save = clearChapterFacts(this.save, n);
        this.makeChapter(n);
      }
      this.chapter.start(section || CHAPTERS[n].sections[0]);
    } else {
      this.devWant = { n, section };
      if (this.flow.state === 'ending') this.flow.send('toTitle');
      if (this.flow.state === 'title') this.flow.send('carryOn');
      if (this.flow.state === 'note') this.flow.send('continue');
      if (this.flow.state === 'between') this.flow.send('continue');
    }
    Object.assign(this.chapter, keep);
  }
}
