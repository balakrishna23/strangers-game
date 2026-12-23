# Strangers: how it's built

Version 1, 2026-12-22. Written as a plan before the code; the status notes in sections 11, 13 and 15 say what is built so far.
What the game does is in [game-design.md](game-design.md). This page says how it does it. If you are new to the code, read [the developer notes](../docs/DEVELOPER-NOTES.md) first.

## 1. The tools

| Job | Tool | Why |
|---|---|---|
| Language | Plain JavaScript | It runs in every browser, it's already on this laptop through Node 24, and you see every moving part |
| Drawing | The browser's canvas (2D) | Enough for flat ink layers; nothing to install |
| Running it while we work | Vite 8 (free, MIT licence) | One command starts it, and the page reloads by itself when code changes |
| Dialogue | inkjs 2.4 (free, MIT licence) | The writing language many story games use. Lines stay in their own files, apart from the code |
| Sound | The browser's Web Audio | Built in; handles the hum, the room sound and the effects |
| Saving | The browser's own storage | No server needed |
| Tests | Node's built-in test runner, and Playwright (already installed) | Logic tests, plus one "does it start" check |
| History | git | A save history for the code, so any step can be undone |

**Why not a full game engine?**
- **Phaser** and **Godot** bring physics, tile maps and sprite sheets we won't use, plus a lot to learn.
- **Unreal** is too heavy for this laptop.
- This game is four small scenes, two people and one rendering trick. Plain code is smaller than an engine here, and you learn how a game actually works.
- If the test slice misses its speed targets, the planned upgrade is a small WebGL shader (a program that runs on the graphics card) just for combining the ink layers. Nothing else would change.

## 2. How a game runs: the loop

A game is a loop that runs about 60 times a second:

1. **Read input:** which keys and buttons are down.
2. **Update:** move her, advance time, change drift, run the chapter's script.
3. **Draw:** paint the frame.

Updates run at a fixed 60 steps a second, whatever the screen does, so the game behaves the same on any machine. Drawing happens whenever the browser is ready to show a frame.

## 3. The parts and how they talk

```
 keyboard / mouse
        |
     [Input] ---- turns keys into actions: walk, use, hum, look, draw, menu
        |
   [Game flow] -- title -> content note -> chapter card -> chapter 1..4 -> the end
        |
 [Chapter script] -- the beats of the chapter, in order
    |        |
    |    [Dialogue] -- ink files: every spoken line and the final choice
    |
 [Systems] -- drift, contrast, floor holes, missing letters, mirror, notes, hum
    |
 [World] -- rooms, objects and people, as data
    |
 [Press] -- draws the ink layers and slides them by drift
    |
  screen          [Audio] and [Save] sit to the side, called when needed
```

Each part has one job, and only the part that owns something may change it. For example, only the Press touches the canvases, and only Save touches stored progress.

## 4. Folders

```
game dev/
  docs/              the full story, the developer notes, screenshots
  design/            these planning documents
  story/             the story project (research, characters, chapters)
  game/              the game itself
    index.html
    package.json
    src/
      main.js        starts everything; runs the loop
      core/          loop, input, game flow, save (with the settings), audio
      press/         the ink-layer renderer, hand-jitter, print marks, paper grain
      world/         the house's rooms, objects, floor patches
      people/        her and her son: a jointed body (body.js) and each one's shape and poses
      systems/       drift, contrast, missing letters
      chapters/      stage.js: the machinery every chapter shares (running the scenes, hands,
                     eyes, holding E, choosing, the song, drawing bodies, the camera)
                     ch1.js ... ch4.js: one per chapter (its house, sections, scenes, drawing);
                     chapter 2's scenes are in ch2-morning.js and ch2-dusk.js
                     front.js: the front room that chapters 3 and 4 share
                     index.js: the four chapters, their titles and sections
                     script.js: small helpers (wait, until, colours)
      dev/           the body sample page (sample.html), working copy only
      ui/            printed text with missing letters, menus and chapter cards, the paper seen
                     up close (paper.js: letters, signing, the copy), the final choice (choice.js)
      tuning.js      every number we'll adjust in playtests, in one place
    ink/             chapter-1.ink ... chapter-4.ink (all the words)
    tests/           logic tests
```

Story words live in the ink files, shapes in the world data, and shared numbers in tuning.js, so most of the writing and tuning can change without touching code. A few words live in code: menus and the content note (`ui/menu.js`), the on-screen hints, and the two final choices (`ch4.js`).

## 5. Game flow

| From | Event | To | On the way |
|---|---|---|---|
| Boot | files loaded | Title | Start the audio only after the first click (browsers require this) |
| Title | "Begin" (or "Begin again") | Content note | A new game: chapter 1, all facts cleared, settings kept |
| Title | "Carry on: Chapter n" | Chapter card | Only shown when a later chapter is saved |
| Content note | "Continue" | Chapter card | |
| Chapter card | "Continue" | Chapter n | Clear only chapter n's own facts; build and bake its house |
| Chapter n (1 to 3) | its last scene ends | Chapter card for n+1 | Save its facts and the next chapter number; free the old canvases when the next starts |
| Chapter 4 | its ending ends | The end | Save `ch4.promise`; the next chapter goes back to 1 |
| The end | "Play again" / "Title" | Content note / Title | The closing line about talking to someone |
| Any chapter | Esc | Paused (inside the chapter) | Stop humming, stop held actions, quiet the sound, hide the paper and the choice. **Not built yet:** pausing when the tab is hidden |
| Paused | resume | the same chapter, where it was | A key must be pressed fresh; nothing old is replayed |

- **The chapter card** names the chapter and when it happens ("Years before", "Years later", "The next day", "That night"). The last picture of the chapter before fades to dark behind it, and its sound (the breathing at the end of chapter 2) carries on under the card.
- **Late callbacks:** each chapter visit gets a number. Anything that finishes loading late, after the player has moved on, checks that number and quietly does nothing.

## 6. The Press (the renderer)

This is the one unusual part.

1. **When a scene loads,** each ink gets its own hidden canvas: warm, light, dark and the outline layer.
   - The room's still shapes are drawn into those canvases once. Each shape's corners are nudged slightly by a fixed random pattern, so lines are never perfectly straight.
   - The paper grain is drawn once.
2. **Every frame:**
   - Draw the paper colour.
   - Draw each ink canvas, slid by its own drift offset and a tiny turn.
   - Draw the people's shapes into each ink, with the same offsets.
   - Rub out ink with a noise pattern, more as drift rises (the speckle).
   - Fade the outline layer as drift rises.
   - Add the corner print marks, each slid with its own ink.
3. **Who owns what:** the Press owns these canvases. At most two scenes are kept (the current one and the next). The old one is freed when a chapter ends.

**Cutting out before filling:** before a person or a moving thing is drawn into an ink, the space it takes is cut out of the other inks, so the layers never mix. The cut must use solid paint. Until 2026-12-22 it reused whatever paint was set last, often the speckle pattern, so parts of outlines showed through the bodies. That bug was in the first slice too; it is fixed.

**Closer in:** chapters 3 and 4 look at part of the house (the front room and the hall), closer up: `bake` draws only that part, at 1.4 times the size, so it stays sharp, and the camera can also sit lower or higher (`camY`). Clicks and speech cards use the same camera, so they still land in the right place.

**The contrast rule:** an object can be seen and used only if its ink differs from its background's ink, or its outline is still strong enough. The same number decides both what you see and what you can use, so they can never disagree.

## 7. The bodies

Her and her son are jointed bodies, not stick figures. The code is in `src/people/body.js`; their shapes and poses are in `her.js` and `son.js`.

- **A skeleton:** 16 bones hung from the hips: two for the body, one each for the neck and head, and two each of upper arm, forearm, hand, thigh, shin and foot. Each body part is a flat shape fixed to one bone, drawn in one print ink.
- **Bending limbs (IK):** to put a hand or foot on a spot, the code works out the knee or elbow angle that reaches it. IK (inverse kinematics) means working back from where the hand must be to how the joints bend.
- **Poses:** each pose (lying, sitting, standing, bending...) is a set of joint angles or hand and foot spots. Changing pose blends from one to the next over a set time.
- **Walking:** each foot is either planted on the floor or swinging forward, so feet never slide. The hips rise and fall with each step.
- **Reaching and looking:** a scene can send either hand to a point, or a point that moves every frame (her mouth, his forearm). The head turns to look at a point.
- **Small life:** breathing, blinking, and the mouth moving while someone talks.
- **Hold to do:** a pose change can pause when the player lets go and ease back if they wait, so "hold E to sit up" is her own effort.
- **Outline:** each body gets one thick outline around its whole shape, and thin lines only where a near arm or leg crosses the body, so it reads clearly without busy inner lines.

## 8. Input

| Action | Keyboard | Mouse |
|---|---|---|
| walk | A / D, arrows | click the floor |
| use | E, Space | click the thing |
| do it herself (hold) | hold E | hold the left button |
| hum (hold) | H | right button |
| look | A / D | mouse near an edge |
| draw | hold E (signs automatically) | drag |
| menu | Esc | menu button (**not built yet**) |

- **When several things can be used:** the nearest one is picked. (The plan was a person first, then what is in her hand; no scene has needed it.)
- **Switching tabs or clicking away** releases everything held, so humming can never get stuck.
- **The signature drag** ends cleanly if the browser cancels it.
- There is no mouse capture and no gamepad in version 1.

## 9. Sound

- Sound starts only after the player's first click (a browser rule).
- **Volume:** one slider for everything. (The plan was three groups: room, effects and music.)
- **Limits:** at most 8 effects at once, 1 hum for her and 1 for her son. Each sound is freed when it ends.
- Sound pauses with the pause screen. **Not built yet:** pausing it when the tab is hidden.

## 10. Saving

- Saves sit in the browser under one name: `strangers.save.v1`.
- What's saved:
  - the save version;
  - the next chapter to play;
  - the facts from the design document (section 6 there): note spots, signature, the morning tasks, hummed along, and the promise;
  - the settings.
- It saves when each chapter ends (its facts and the next chapter number), and starting a chapter clears only that chapter's own facts, so replaying it can't leave old answers behind.
- If the save format changes later, the version number goes up, with a small converter for old saves.

## 11. Speed targets

- **Test machine:** Dell G15 laptop (RTX 3050), latest Chrome or Edge, 1920 × 1080, plugged in, tab in front.
- **Representative test:** the chapter 2 dusk scene, with walking, a coughing fit and humming, played for 2 minutes after a 10-second warm-up.
- **Targets:**

| Measure | Target |
|---|---|
| Frame time, 95% of frames | 16.7 ms or less (a steady 60 frames a second) |
| Frame time, 99% of frames | 25 ms or less |
| Worst single stutter | under 50 ms |
| Main-thread work per frame, 95% of frames | 8 ms or less |
| Memory for the tab, peak | under 500 MB |
| Chapter load | under 3 seconds |

- A measurement taken with the tab hidden or minimised doesn't count.
- **Status (2026-12-22):** only a tool check so far. The real test above (a person playing in a normal browser window for 2 minutes) has **not been run**.
  - Tool check: `game/tests/perf.py`, a test copy of Chromium on this laptop's RTX 3050, 1920 × 1080, 10 seconds of walking through the hall.
  - Result for revision 1 (stick figures): frame time p95 5.7 ms, p99 5.7 ms, worst 11.2 ms; main-thread work p95 1.3 ms; page load 225 ms from the dev server; JavaScript memory 9 MB.
  - Result for revision 2 (jointed bodies), 10 seconds each of two scenes:
    - hall walk at dusk: frame time p95 11.1 ms, p99 11.2 ms, worst 16.7 ms; work p95 5.2 ms;
    - bedroom in the morning, both bodies moving: frame time p95 11.2 ms, p99 16.6 ms, worst 16.8 ms; work p95 4.5 ms;
    - page load 232 ms; JavaScript memory 12 MB.
    - Both scenes meet every target, but the bodies cost about four times the work of the stick figures. Watch this as more is added.
  - Result with all four chapters, 10 seconds each of three scenes:
    - hall walk at dusk: frame time p95 11.1 ms, p99 11.2 ms, worst 16.7 ms; work p95 4.4 ms;
    - bedroom in the morning: frame time p95 11.2 ms, p99 11.2 ms, worst 16.7 ms; work p95 4.5 ms;
    - front room (chapter 3), looking side to side with the camera closer in: frame time p95 11.2 ms, p99 11.3 ms, worst 16.6 ms; work p95 4.3 ms;
    - page load 338 ms; JavaScript memory 12 MB.
    - All three meet every target.
  - Not measured: graphics memory, a coughing fit or humming during the measurement, other browsers.

## 12. Accessibility

- An "Always show full words" setting.
- A text size setting.
- All dialogue is also copied into hidden page text that screen readers can read.
- A "Reduce motion" setting turns off the coughing shake.
- The game can be played with the mouse alone or the keyboard alone (except that the mouse can't pause it yet), and nothing is timed.

## 13. Tests

- **Logic tests,** run on the laptop with no browser:
  - drift numbers;
  - the contrast rule;
  - save and load, including old saves;
  - the input map;
  - every game flow move in section 5, including the full path through four chapter cards to the ending;
  - the ink files: every knot the chapters ask for exists, the copy of the will in chapter 4 matches the one she writes in chapter 1, the notes read the same in both, and no line uses a name.
- **Body tests:** the bending limbs reach their spots, feet stay planted while walking, poses blend, sitting puts the feet where asked.
- **Scripted run:** `game/tests/smoke.py` opens the game in a test browser and plays it from the title to the end: all four chapters, with the chapter cards between them, then chapter 4 again for the other ending. It acts on each prompt the way a player would (holds E, holds H, taps A and D, walks to a spot, presses E, picks a choice); for the chapter 2 dusk it uses dev helpers to move her. It checks the save after each chapter, takes screenshots and fails on any page error.
- **Real playtests:** people playing with no help. Only these show whether the game works for players.
- **Status (2026-12-22):** 51 logic, ink and body tests pass. The scripted run plays the whole game and both endings with no page errors. No playtests yet.

## 14. Dev tools (working copy only, never shipped)

Press F2 to open a labelled dev panel with:
- a drift slider;
- a jump to any section of any chapter, and to either ending of chapter 4;
- "show hidden outlines";
- a frame-time meter.

Anything recorded with the panel's help is marked as such, never passed off as a real playthrough.

## 15. Building the test slice, step by step

Each step ends with something you can see in the browser.

1. **Setup:** git, the `game/` folder, and Vite. Result: a blank page that opens.
2. **Loop and input:** a box you can walk left and right.
3. **The Press:** one room drawn in ink layers, with a dev slider for drift.
4. **Her:** her shape walks. The rug stops her once drift is above 0.4.
5. **The table:** the spoon, the white plate vanishing, and the dark plate swap.
6. **Her son and his words:** ink dialogue, with letters dropping out.
7. **Hum and sound:** hold to hum along. Drift dips. Room sound and effects.
8. **Dusk:** time passing, the mirror changing, the bag, the door.
9. **Check it:** speed measurements (section 11), the logic tests, then 3 to 5 playtests.

**Build status (2026-12-22):** steps 1 to 8 are built on the `slice-ch2-dusk` branch. In step 9, the logic tests pass, a scripted run in a test browser plays the slice from start to end with no errors, and the speed tool check is done. The playtests and the real speed test have not been run.

**Revision 2 (2026-12-22):** the stick figures were replaced by the jointed bodies in section 7, and the morning was added before the dusk, so chapter 2 is now one whole day. The scripted run plays the whole day. Still not done: playtests, listening to the sound, and the real speed test.

**All four chapters (2026-12-22):** chapters 1, 3 and 4 and both endings are built, and the four chapters are joined into one game with a card before each chapter, a title screen that offers to carry on, and an end screen. Chapters 3 and 4 share one room, the front room (`front.js`), seen closer in than the rest of the house. The scripted run plays everything with no errors, and the speed tool check passes in all three scenes. Still not done: playtests, listening to the sound, and the real speed test.

**One change from the plan:** the white plate now fades between drift 0.4 and 0.62, not at 0.55. Chapter 2 starts at 0.45, so with the old rule the plate was nearly invisible from the first frame and the player could never see it go.

## 16. Still open

- ~~How to turn ink files into game data.~~ Settled: inkjs compiles them in the browser when the game loads.
- The font: the installed package says SIL Open Font Licence 1.1. Include the licence text with the released game.
- Where to release (for example itch.io). Decide later.
