// Entry point: load the font and styles, then start the game.

import '@fontsource/atkinson-hyperlegible/400.css';
import '@fontsource/atkinson-hyperlegible/700.css';
import '@fontsource/atkinson-hyperlegible/400-italic.css';
import './ui/style.css';
import { Game } from './game.js';

const dev = import.meta.env.DEV;

const game = new Game({
  canvas: document.getElementById('game'),
  ui: document.getElementById('ui'),
  hintEl: document.getElementById('hint'),
  live: document.getElementById('speech'),
  dev,
});

if (dev) {
  import('./dev/panel.js').then(({ createDevPanel }) => {
    game.devPanel = createDevPanel(document.getElementById('ui'), game);
  });
  // For the smoke test and for poking at things in the browser console.
  window.__strangers = {
    game,
    state: () => ({ flow: game.flow.state, chapter: game.chapter ? game.chapter.debug() : null }),
    stats: () => game.loop.stats(),
    send: (ev) => game.flow.send(ev),
    // jump(chapter, section), or jump(section) to stay in this chapter.
    jump: (a, b) => game.devJump(a, b),
  };
}
