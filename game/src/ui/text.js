// Speech cards. Other people's words lose letters as the print drifts, like missing ink.
// Her own words and her notes stay whole: she knows what she means.
// A hidden copy of every line, always in full words, goes to screen readers.

import { TUNING } from '../tuning.js';
import { dropChance, dropMask, hashString, letterNumbers } from '../systems/letters.js';

const LABEL = {
  son: 'Her son', her: 'She', note: 'Her note, in her own writing', narration: '',
  stranger: 'A stranger', doctor: 'The doctor',
};
// Whose words drop letters: everyone but her (she knows what she means) and the narrator.
const DROPS = new Set(['son', 'stranger', 'doctor']);

export class Speech {
  constructor(root, live, settings) {
    this.root = root;
    this.live = live;
    this.settings = settings;
    this.card = document.createElement('div');
    this.card.className = 'card';
    this.card.setAttribute('aria-hidden', 'true');
    this.card.hidden = true;
    root.appendChild(this.card);
    this.line = null;
    this.spans = [];
    this.numbers = null;
    this.lastChance = -1;
  }

  show(line) {
    this.line = line;
    this.card.className = `card ${line.who}`;
    this.card.replaceChildren();
    this.spans = [];
    for (const ch of line.text) {
      const s = document.createElement('span');
      s.textContent = ch;
      this.card.appendChild(s);
      this.spans.push(s);
    }
    this.numbers = letterNumbers(line.text, hashString(line.text));
    this.lastChance = -1;
    this.card.hidden = false;
    this.card.style.fontSize = `${this.fontPx()}px`;
    const label = LABEL[line.who];
    this.live.textContent = label ? `${label}: ${line.text}` : line.text;
  }

  hide() {
    this.line = null;
    this.card.hidden = true;
  }

  fontPx() {
    const base = TUNING.text.baseSize * (window.innerHeight / TUNING.world.height);
    return Math.max(15, Math.round(base * this.settings.textScale));
  }

  // Place the card (CSS pixels) and drop letters for this drift.
  update(drift, anchor) {
    if (!this.line) return;
    let chance = 0;
    if (DROPS.has(this.line.who) && !this.settings.fullWords) {
      chance = Math.round(dropChance(drift, TUNING.text) * 50) / 50;
    }
    if (chance !== this.lastChance) {
      const mask = dropMask(this.line.text, this.numbers, chance);
      for (let i = 0; i < this.spans.length; i++) this.spans[i].classList.toggle('gone', mask[i]);
      this.lastChance = chance;
    }
    const c = this.card;
    if (this.line.who === 'narration' || !anchor) {
      c.style.left = '50%';
      c.style.top = '42%';
      c.style.transform = 'translate(-50%, -50%)';
      return;
    }
    const w = c.offsetWidth, h = c.offsetHeight;
    const x = Math.min(window.innerWidth - w / 2 - 12, Math.max(w / 2 + 12, anchor[0]));
    const y = Math.max(12, anchor[1] - h);
    c.style.left = `${x}px`;
    c.style.top = `${y}px`;
    c.style.transform = 'translate(-50%, 0)';
  }
}

// How long a line stays up if nobody presses anything.
export function lineSeconds(text) {
  return TUNING.text.secondsBase + TUNING.text.secondsPerChar * text.length;
}
