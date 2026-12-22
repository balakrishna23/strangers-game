// Game flow: the one place that decides which screen the game is on.
// Every change goes through send(); anything not in the table is refused, with a reason.

export const FLOW_TABLE = [
  ['boot', 'loaded', 'title'],
  ['title', 'begin', 'note'],             // a new game, from chapter 1
  ['title', 'carryOn', 'between'],        // carry on from the saved chapter
  ['note', 'continue', 'between'],
  ['between', 'continue', 'chapter'],     // the chapter card, then the chapter
  ['chapter', 'pause', 'paused'],
  ['paused', 'resume', 'chapter'],
  ['paused', 'quit', 'title'],
  ['chapter', 'chapterDone', 'between'],  // on to the next chapter's card
  ['chapter', 'storyDone', 'ending'],     // after chapter 4
  ['ending', 'replay', 'note'],
  ['ending', 'toTitle', 'title'],
];

export function createFlow(table = FLOW_TABLE, hooks = {}) {
  let state = 'boot';
  // Each fresh visit to a chapter gets a new number. Late work from an old visit
  // checks this number and does nothing if it has changed.
  let epoch = 0;
  const log = [];

  function send(event) {
    const row = table.find(([from, ev]) => from === state && ev === event);
    if (!row) {
      const reason = `no move from "${state}" on "${event}"`;
      log.push({ from: state, event, accepted: false, reason });
      return { accepted: false, reason };
    }
    const [from, , to] = row;
    if (hooks.onExit) hooks.onExit(from, to, event);
    const fresh = to === 'chapter' && from !== 'paused';
    if (fresh) epoch += 1;
    state = to;
    log.push({ from, event, to, accepted: true, epoch });
    if (hooks.onEnter) hooks.onEnter(to, from, event, { fresh, epoch });
    return { accepted: true, from, to };
  }

  return {
    send,
    get state() { return state; },
    get epoch() { return epoch; },
    get log() { return log; },
  };
}
