// Saving progress in the browser's own storage.
// The storage is passed in, so tests can use a fake one.

export const SAVE_KEY = 'strangers.save.v1';
export const SAVE_VERSION = 1;

export const DEFAULT_SETTINGS = {
  fullWords: false,
  reduceMotion: false,
  textScale: 1,
  volume: 0.8,
};

export function emptySave() {
  return {
    version: SAVE_VERSION,
    chapter: 1,                 // the next chapter to play
    facts: {},
    settings: { ...DEFAULT_SETTINGS },
  };
}

// Bring an old or partial save up to the current shape.
export function migrate(data) {
  if (!data || typeof data !== 'object') return emptySave();
  const out = emptySave();
  if (Number.isInteger(data.chapter) && data.chapter >= 1 && data.chapter <= 4) out.chapter = data.chapter;
  if (data.facts && typeof data.facts === 'object') out.facts = { ...data.facts };
  if (data.settings && typeof data.settings === 'object') {
    for (const k of Object.keys(DEFAULT_SETTINGS)) {
      if (typeof data.settings[k] === typeof DEFAULT_SETTINGS[k]) out.settings[k] = data.settings[k];
    }
  }
  return out;
}

export function loadSave(storage) {
  try {
    const raw = storage.getItem(SAVE_KEY);
    if (!raw) return emptySave();
    return migrate(JSON.parse(raw));
  } catch {
    return emptySave();
  }
}

export function writeSave(storage, data) {
  try {
    storage.setItem(SAVE_KEY, JSON.stringify({ ...migrate(data), version: SAVE_VERSION }));
    return true;
  } catch {
    return false;
  }
}

// Facts use fixed names (for example `ch2.hummed_along`), never line text or menu order.
// Starting a chapter again clears only that chapter's own facts.
export function clearChapterFacts(data, n) {
  const facts = {};
  for (const [k, v] of Object.entries(data.facts)) if (!k.startsWith(`ch${n}.`)) facts[k] = v;
  return { ...data, facts };
}

export function setFact(data, name, value) {
  return { ...data, facts: { ...data.facts, [name]: value } };
}
