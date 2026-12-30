# Strangers

A short story game about a grandmother living with dementia, her son who looks after her, and a promise she made to herself years earlier. It runs in a desktop web browser.

![Title screen](docs/images/title.jpg)

> **Content note.** The story deals with dementia, the end of a life, feeding tubes and a choice about dying. It shows no graphic detail.

You play the grandmother, over four chapters in her own house. The house is drawn like a print made from three flat inks and an outline. As her mind slips, the ink layers slide out of line with each other. They line up perfectly only once, on the one clear night when she has to decide something.

| A clear morning | The same day, at dusk |
|---|---|
| ![Her son brushes her hair in the morning; the print is almost in line](docs/images/morning.jpg) | ![Her son feeds her at dusk; the ink layers have slid apart](docs/images/dusk.jpg) |

## Where things stand

Version 0.1.0, December 2026. All four chapters and both endings are built and joined into one game.

| | |
|---|---|
| **Checked** | 51 automated tests pass. A scripted browser plays the whole game, and both endings, with no page errors. Speed is well inside its targets on one laptop (RTX 3050). |
| **Not checked** | No person has played it from start to finish. Nobody has listened to the sound. No doctor, lawyer, carer or person living with dementia has reviewed the story. |

Treat it as a complete first draft, not a finished game.

## Run it

You need [Node.js](https://nodejs.org) 20.19 or newer (22.12 or newer if you are on version 22). It was built with Node 24.

```sh
git clone https://github.com/balakrishna23/strangers-game.git
cd strangers-game/game
npm install
npm run dev
```

Open the address it prints, usually http://localhost:5173/. Headphones help.

| Command (inside `game/`) | What it does |
|---|---|
| `npm run dev` | Runs the game and reloads when code changes. F2 opens the dev panel. |
| `npm test` | Runs the 51 tests. No browser needed. |
| `npm run build` | Makes the finished web page in `game/dist/`. |
| `npm run preview` | Serves that finished page, so you can check it. |
| `npm run share` | Packs the whole game into one file, `game/share/Strangers.html`. Send it to someone and they open it with a double-click. |

## Controls

| Action | Keyboard | Mouse |
|---|---|---|
| Walk | A / D or the arrow keys | Click the floor |
| Look around (chapters 3 and 4) | A / D or the arrow keys | Click either side of the screen |
| Use, or move a line on | E, Space or Enter | Click |
| Do something herself | Hold E | Hold the left button |
| Hum | Hold H | Hold the right button |
| Sign the paper | Hold E | Draw with the mouse |
| Choose | A / D then E, or 1 / 2 | Click the line |
| Pause and settings | Esc | The Pause button, top right |

Nothing can be failed and nothing is timed. The settings can turn off the missing letters, reduce motion, make text larger and change the volume. Progress saves in the browser at the end of each chapter.

## Taking over this project?

Read these in order:

1. **[docs/STORY.md](docs/STORY.md)**: the whole story, both endings, and what each part is for. Full of spoilers. Play the game once first if you can.
2. **[docs/DEVELOPER-NOTES.md](docs/DEVELOPER-NOTES.md)**: how the code works, how to change things, what is known to be rough, and what to do next.
3. **[design/game-design.md](design/game-design.md)**: the design rules and each chapter in detail.
4. **[design/architecture.md](design/architecture.md)**: the technical plan, the reasons behind it, and the speed targets.

The [`story/`](story/) folder holds the writer's material: characters, plot, continuity and seven research notes with their sources.

## What it's made with

Plain JavaScript and the browser's own canvas and sound, with no game engine. The three packages it uses are [Vite](https://vite.dev) (MIT) to run and build it, [inkjs](https://github.com/y-lohse/inkjs) (MIT) for the dialogue files, and the [Atkinson Hyperlegible](https://www.brailleinstitute.org/freefont/) font (SIL Open Font Licence 1.1). All art, sound and music is drawn or played by the code; there are no image or sound files.

## Licence

No licence has been chosen for the game itself yet. Until one is added, all rights stay with the owner: you can read the code here, but ask before reusing it.
