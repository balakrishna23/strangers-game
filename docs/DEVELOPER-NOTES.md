# Developer notes

For the developer taking over Strangers. It covers how the code works, how to change things, what is known to be rough, and what to do next. For setup and controls see the [README](../README.md); for the plot see [STORY.md](STORY.md).

**Contents**

1. [The five things to know first](#1-the-five-things-to-know-first)
2. [How the parts fit together](#2-how-the-parts-fit-together)
3. [Where everything is](#3-where-everything-is)
4. [How a chapter works](#4-how-a-chapter-works)
5. [How to change things](#5-how-to-change-things)
6. [The main systems](#6-the-main-systems)
7. [Dev tools](#7-dev-tools)
8. [Tests](#8-tests)
9. [Traps](#9-traps)
10. [Known gaps and rough spots](#10-known-gaps-and-rough-spots)
11. [What to do next](#11-what-to-do-next)

## 1. The five things to know first

1. **One number runs the game: drift.** It goes from 0 (she is clear) to 1 (she is lost). It decides how far the ink layers slide, how many letters fall out of people's speech, whether the white plate can be seen, whether the rug is a hole, and what the mirror shows.
2. **A chapter is a script that reads top to bottom.** Scenes are JavaScript generator functions. Each `yield` means "wait here until this is done".
3. **There is no engine and there are no asset files.** People, rooms, sound and music are all made in code.
4. **Nothing can be failed.** Every scene must reach its end even if the player does nothing clever. Most waits have a fallback. Keep it that way.
5. **It has only been tested by machines.** Assume the pacing, the sound and the clarity all need work once people play it.

The code was written with an AI coding assistant (Claude Code) working from the owner's direction. Comments explain why things are as they are, so read the header of each file first.

## 2. How the parts fit together

```
keyboard, mouse
      |
   Input          keys and clicks become actions: use, hum, left, right, menu
      |
   Game           owns the save, the settings and the current chapter
      |  \
      |   Flow    a table of allowed moves between screens
      |
   Chapter        ch1..ch4, each built on Stage: runs scenes, moves people, sets drift
      |  \
      |   Lines   reads dialogue from the ink files
      |
   Press          draws the ink layers, slid apart by drift
      |
   screen         plus Sound, Speech, PaperCard and Choices, called when needed
```

`src/core/loop.js` calls `update` at a fixed 60 steps a second and `render` once per screen frame. `src/game.js` receives both and passes them on.

**The path through the game** is a table in `src/core/flow.js`:

```
title -> content note -> chapter card -> chapter -> chapter card -> ... -> chapter 4 -> ending
```

Moves that aren't in the table are refused and logged. To add a screen, add its rows there first, then handle it in `Game.enter()`.

## 3. Where everything is

```
README.md              what the game is and how to run it
docs/                  this file, STORY.md, screenshots
design/                the design document and the technical plan
story/                 characters, plot, continuity, research with sources
game/
  index.html           the page
  sample.html          a page that shows only the two bodies (dev server only)
  ink/                 chapter-1.ink ... chapter-4.ink: the dialogue
  src/
    main.js            starts the game; adds the dev tools in development
    game.js            screens, chapters, saving, settings
    tuning.js          the shared numbers to adjust after playtests
    core/              flow, input, loop, save, audio, matrix helpers
    chapters/
      stage.js         what every chapter shares: START HERE
      script.js        wait, until, during and colour helpers
      index.js         the four chapters, their titles and sections
      ch1.js           chapter 1
      ch2.js           chapter 2: placing people, the day's clock, drawing
      ch2-morning.js   chapter 2: the morning scenes
      ch2-dusk.js      chapter 2: the dusk scenes
      front.js         the front room that chapters 3 and 4 share
      ch3.js, ch4.js   chapters 3 and 4 (both endings are in ch4.js)
    people/            body.js (the skeleton), her.js, son.js (shapes and poses)
    press/             press.js (the renderer), shapes.js (drawing helpers)
    systems/           drift, contrast and missing letters, as plain functions
    world/             house.js (rooms and positions), things.js (small objects)
    dialogue/lines.js  reads the ink files
    ui/                speech cards, menus, the paper close-up, the final choice
    dev/               the F2 panel and the body sample page
  tests/               see section 8
```

**A good reading order:** `chapters/script.js`, `chapters/stage.js`, `chapters/ch3.js` (the shortest chapter), then `press/press.js` and `people/body.js` when you need them.

## 4. How a chapter works

Each chapter is a class that extends `Stage` and fills in these hooks:

| Hook | What it does |
|---|---|
| `resetChapter(section)` | Resets the chapter's own values |
| `placeFor(section)` | Puts everyone and everything where they should be **at the start of that section** |
| `updateClock(dt)` | Moves the chapter's time forward |
| `chapterUpdate(dt)` | Anything else to do each frame |
| `computeDriftNow()` | Returns the current drift |
| `camTargetX()` | Where the camera should be |
| `paperColor()` | The wall colour (time of day) |
| `drawScene(items)` | Adds everything that moves to the list of things to draw |
| `speakerPoint(who)` | Where a speech card should sit for a speaker without a body, such as the doctor |
| `debugExtra()` | Extra values for the dev panel and tests |

A chapter has an ordered list, `SECTIONS`, and a scene function for each. `Stage.run()` plays them in order. When the last one ends, it hands the chapter's facts to the game, which saves them and moves on.

### Writing a scene

This is a complete scene:

```js
function* waterScene(ch) {
  const { her, son } = ch;
  ch.setControl(false, false);                    // the player can't walk or use things
  ch.look('her', () => son.point('head'));        // her eyes follow his face
  yield* ch.say('c1_water');                      // speak every line in this ink knot
  yield* ch.tap('<kbd>E</kbd> or click: drink');  // wait for one press
  ch.sound.sip();
  yield ch.tween(0.8, (e) => { her.extra.lean = 0.2 * e; });
  yield wait(1);                                  // one second
}
```

Use `yield*` for helpers that are generators, and plain `yield` for the ones that return a single wait.

| Call | Use |
|---|---|
| `yield wait(2)` | Wait two seconds |
| `yield until(() => son.arrived)` | Wait for something to be true |
| `yield ch.tween(1, fn)` | Call `fn` with 0 to 1, eased, over one second |
| `yield* ch.say('knot')` | Speak a knot, line by line |
| `yield* ch.tap(hint)` | Wait for E or a click |
| `yield* ch.hold(3, hint, { step, giveUp })` | Wait for E to be held for three seconds in total. `giveUp` ends it after that many idle seconds |
| `yield* ch.holdPose(her, 'sitBed', {}, 2.4, hint)` | The body moves only while E is held |
| `yield* ch.choose([{ id, text }])` | Show the lines and return the `id` picked |
| `ch.setControl(walk, use, ids, hum)` | What the player may do now, and which targets are live |
| `yield ch.nextEvent(['mirror'])` | Wait for the player to use a target |
| `her.setPose('sit', {}, 1.2)` | Move into a pose over 1.2 seconds |
| `son.walkTo(1636)` | Walk to a spot. Wait for `son.arrived` |
| `ch.reachTo('her', 'N', point)` | Send a hand to a point, or a function that returns one. `null` lets go |
| `ch.look('son', point)` | Turn a head the same way |
| `ch.startSong()`, `ch.stopSong()` | Play the song. `stopSong` returns the share she hummed along to |
| `ch.facts['ch1.thing'] = true` | Remember something. It is saved when the chapter ends |

`'N'` is the near arm or leg (closest to the player) and `'F'` is the far one.

### Positions

- The world is 600 units tall and 2,880 wide: bedroom 0 to 960, dining room 960 to 1,920, hall 1,920 to 2,880. The y value grows downwards.
- `facing` is 1 for right and -1 for left.
- Positions of furniture and people are in `SPOTS`, `FRONT` and `NOTE_SPOTS` in `world/house.js`.

## 5. How to change things

**Change a line of dialogue.** Edit it in `game/ink/`. Each line ends with its speaker: `#her`, `#son`, `#doctor`, `#stranger`, `#note` or `#narration`. Two things appear twice and must match, and tests check both: her paper (`doc_will` in chapter 1, `doc_copy` in chapter 4) and the six notes (chapters 1 and 4).

**Add a line.** Add a knot to the ink file, call `yield* ch.say('your_knot')`, and add its name to the knot list in `tests/ink.test.js`.

A few words are not in the ink files:
- the two final choices are in `choiceScene` in `ch4.js` (the spoken versions are `c4_keep` and `c4_stay`);
- on-screen hints are written where they are used;
- menus, the content note and the closing message are in `ui/menu.js`.

**Change how confused she seems.** Shared numbers are in `src/tuning.js`. The fixed drift of chapters 1 and 3 is a `DRIFT` constant at the top of each file, and chapter 4's slow creep is `CREEP_MAX` and `CREEP_SECONDS` in `ch4.js`.

**Add a section to a chapter.**
1. Write the scene function.
2. Add its name to `SECTIONS` in play order, and to the chapter's `SCENES` map.
3. Handle it in `placeFor()`, so that jumping straight to it works.

The dev panel then shows a button for it.

**Add or change a pose.** Poses are at the bottom of `her.js` and `son.js`. Each gives joint angles in radians, or points for hands and feet to reach. Check it on the sample page before using it in a scene: http://localhost:5173/sample.html?drift=0.2&zoom=2.

**Add an object.**
- Something that never moves: draw it in `buildHouse()` in `house.js`. It is drawn once, when the chapter loads.
- Something that moves: build its shape in `things.js`, then add it in the chapter's `drawScene()`. Order matters, because later items cover earlier ones.
- Something the player can use: add a target with an `id`, a click `box`, a spot to stand (`at`), a `range` and a `label`.

**Add a saved fact.** Name it `chN.something` and set it on `ch.facts`. The `chN.` part matters: starting a chapter clears every fact with that chapter's prefix. In a later chapter, read it from `this.save.facts` and always give a default, because the player may have jumped there.

## 6. The main systems

**The Press (`press/press.js`).** There are three inks (`warm`, `light`, `dark`) and an outline layer called `key`. Each still room is drawn once into four hidden canvases. Every frame, each canvas is slid and turned a little by drift, moving things are added, specks of ink are rubbed out, and the four are stacked. Shapes cut a hole in every ink behind them, which is why bare wall shows at the edges when the layers separate.

**Bodies (`people/body.js`).** Both people share a 16-bone skeleton. Give a hand a point and the code works out the elbow (this is called inverse kinematics, or IK). Poses blend into each other, and feet stay planted while walking. `body.extra` adds a lean or a nod on top of any pose.

**Contrast (`systems/contrast.js`).** An object in the same ink as its background can only be seen by its outline, which fades as drift rises. Today only the white plate uses this.

**Missing letters (`systems/letters.js`, `ui/text.js`).** Letters start dropping above drift 0.45. The same letters always go first. Her own lines, her notes and the narration stay whole. Screen readers always get the full text.

**Sound (`core/audio.js`).** Every sound is generated with the browser's Web Audio. The song is original, in two halves: `PHRASE_A`, which he knows, and `PHRASE_B`, which only she knows.

**Saving (`core/save.js`).** The save is one entry in the browser's local storage, `strangers.save.v1`. It holds the next chapter to play, the facts and the settings. `migrate()` tidies old or damaged saves. If you change its shape, raise `SAVE_VERSION` and convert old saves there.

| Fact | Used for |
|---|---|
| `ch1.signature` | Drawn again on the copy in chapter 4 |
| `ch1.notes.spots` | Where tape marks show, and which notes are in the box |
| `ch4.promise` | `keep` or `take_back`: picks the ending |
| `ch4.hummed_along` | Saved in the second ending only. Nothing reads it later |
| `ch2.*` | Saved but **not used yet**. Meant for later chapters to refer back to |

## 7. Dev tools

These exist only under `npm run dev`, never in the built game.

**F2** opens a panel with a jump button for every section of every chapter, a button for each ending, a drift slider, an option to show hidden outlines, and frame times. If the drift looks stuck, check that "drift override" is off.

**In the browser console:**

```js
__strangers.jump(4, 'choice')   // go to a chapter and section
__strangers.state()             // what the game thinks is happening
__strangers.stats()             // frame times
__strangers.game.chapter        // the running chapter
```

To start completely fresh, run `localStorage.removeItem('strangers.save.v1')` and reload.

## 8. Tests

| Test | Run it (inside `game/`) | What it proves |
|---|---|---|
| Logic, dialogue and bodies | `npm test` | The rules work, every line exists, and limbs reach their targets. 51 tests, under a second. |
| Whole game | `python tests/smoke.py` | A scripted browser can play from the title to both endings with no page errors. Allow about 20 minutes. Screenshots go to `tests/output/`. |
| Speed | `python tests/perf.py` | Frame times in three scenes. **Windows only as written:** it looks for the browser in a Windows folder and uses Windows graphics settings. |

The two Python tests need Playwright and a dev server on port 5179:

```sh
pip install playwright
python -m playwright install chromium
npm run dev -- --port 5179 --strictPort --host 127.0.0.1
```

You can pass a different address as the first argument, for example `python tests/smoke.py http://localhost:5173/`.

The whole-game test follows the on-screen prompts like a player, except at dusk in chapter 2, where it moves her with dev helpers. **It can't tell you whether the game is clear, moving or any good.** It has only been run on Windows.

**Last results (December 2026):** all 51 tests passed, and the whole-game test passed with no errors. After that run, one small animation changed (she now lifts the bag onto her lap in chapter 4), so chapters 3 and 4 were played again by script, with both endings, and passed with no errors. In the speed test, 95% of frames took 11.2 ms or less on an RTX 3050 laptop at 1920 × 1080; the target is 16.7 ms.

## 9. Traps

- **Don't save files while a browser test is running.** The dev server reloads the page and the test fails for no real reason.
- **`placeFor()` and the scene before it must agree.** If a scene ends with her sitting, the next section's `placeFor()` must also start her sitting. Otherwise the game looks right when played through and wrong when jumped to, or the other way round.
- **Holding E does nothing while someone is speaking.** This is deliberate.
- **`setControl()` drops waiting events** for targets that are no longer live. Call it before you wait, not after.
- **A pose with `gait: true` can walk; others can't.** Calling `walkTo()` from any other pose makes the person stand up first.
- **The final choice starts with nothing picked,** so a stray key press can't decide the ending. Keep it that way.
- **Hints are inserted as HTML.** Only ever pass text written in the code.
- **Putting the game in a sub-folder of a website** (GitHub Pages, for example) needs a `base` setting in a Vite config file. There isn't one yet.

## 10. Known gaps and rough spots

**Never checked by a person**
- Nobody has played it from start to finish. The design aimed for about 35 minutes. The scripted player, which never stops to look around, took about 15, so expect a real playthrough to land somewhere between. Nobody has timed one.
- Nobody has listened to the sound or the song. They may need a lot of work.
- It has only been run in Chromium. Firefox and Safari are untested. It isn't made for phones.

**Missing**
- There is no on-screen pause button, so a player using only the mouse can't pause.
- Hiding the browser tab lets go of held keys but doesn't pause the game, so sound can carry on.
- "Reduce motion" only turns off the jolt when she coughs. The layers still slide.
- The facts from chapter 2 are saved but nothing later mentions them.

**Looks rough**
- Where people stand and kneel was worked out from screenshots.
- In chapter 4 her arm passes in front of the mattress when she reaches down for the bag.
- The doctor's hands are fixed to the edge of the screen, not to a body.

**Planning files that lag behind**
- Some files in `story/` still say "planned" or "outline" for things that are built.

## 11. What to do next

1. **Play it all the way through once, with sound on.** Write down every place you are bored, lost or unsure what to press.
2. **Watch three to five people play** without helping them. Warn them about the subject first. Then ask: What did you think was happening to her? What did the rug do? Did the last choice feel like yours?
3. **Fix what they trip over.** Expect to spend most of this time in `tuning.js` and on pacing.
4. **Work on the sound.** The song carries a lot of the feeling.
5. **Close the gaps above,** starting with the pause button and pausing when the tab is hidden.
6. **Get the story reviewed** by a doctor, a lawyer, and people living with dementia or their carers. Ask the owner before contacting anyone.
7. **Then prepare a release:** choose a licence, choose where to publish (itch.io is one idea), include the font's licence text, and test other browsers.

When you write new dialogue, follow the [writing rules](STORY.md#rules-for-writing-new-lines). The most important one: no names, and nothing tied to a particular country, region or culture.
