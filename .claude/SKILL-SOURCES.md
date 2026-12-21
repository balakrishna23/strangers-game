# Skills installed in this project

These skills are installed in `.claude/skills/` and apply to this game project only.
Each one was downloaded and read before install on 2026-12-22. The files are copies of the exact commits listed below.

| Skill folder(s) | From | Commit | Licence | What we use it for |
|---|---|---|---|---|
| `writers-room-story-engine` | github.com/jackterror/writers-room-story-engine | f146ab0 | see LICENSE in folder | Building the story in stages: premise, protagonist, Story Spine, beats, scenes, revision |
| 25 story-skills folders (`premise-workshop`, `theme-craft`, `interactive-fiction`, `reader-panel`, `story-init`, `story-maintenance` and the others) | github.com/danjdewhurst/story-skills | f71b80e | MIT | Theme, branching (Ink/Twine) story, simulated reader reactions, continuity checks |
| `humanizer` | github.com/blader/humanizer | 772ddef | MIT | Making dialogue and text sound human, not AI-written |
| `antialgorithm` | github.com/mankidev/antialgorithm | c40b602 | MIT | Avoiding the first, most average idea in story, names and visuals |
| `plinkfx` | github.com/maximilianfeix/plinkfx | 0ddad9d | MIT code, CC0 sounds | Game sound effects written as code |
| `music-production` | github.com/owoevan-dev/music-skill | a1ac2f3 | MIT (some scripts GPL-3.0) | Composing the game's music note by note |

## Not done yet

- `music-production` needs a one-time setup of about 4 GB (FluidSynth, Surge XT and sound banks). It has not been run. Do it at the music step, only after the user agrees.
- `plinkfx` downloads its tool from npm the first time it is used (`npx plinkfx`).
- `antialgorithm` scripts say `python3`. On this PC use `py` (Python 3.12). It keeps a small history file in `~/.local/state/antialgorithm/`.

## Reviewed and skipped

- haowjy/creative-writing-skills: large multi-agent system that mostly repeats the two story skills above.
- Donchitos/Claude-Code-Game-Studios: 49 agents and hooks; too heavy for a first small game. Its narrative rules are worth reading.
- gamedev-skills/awesome-gamedev-agent-skills: repeats the `open-game-skills` pack already installed globally.
- Sunghwan0112/spritecast: needs a paid OpenAI key.

## To remove one

Delete its folder from `.claude/skills/`.
