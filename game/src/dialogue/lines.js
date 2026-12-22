// Reads dialogue out of the ink story, one knot at a time.
// The ink source is compiled when the game loads (it is small).

export const SPEAKERS = new Set(['son', 'her', 'narration', 'note', 'stranger', 'doctor']);

export function createLines(ink, source) {
  const story = new ink.Compiler(source).Compile();
  return {
    story,
    // Every line in a knot, as { who, text }.
    knot(name) {
      story.ChoosePathString(name);
      const out = [];
      while (story.canContinue) {
        const text = story.Continue().trim();
        if (!text) continue;
        const tags = story.currentTags || [];
        const who = tags.map((t) => t.trim()).find((t) => SPEAKERS.has(t)) || 'narration';
        out.push({ who, text });
      }
      return out;
    },
  };
}
