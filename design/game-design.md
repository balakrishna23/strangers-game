# Strangers: game design document

Version 1, 2026-12-22. Written as a plan before the code; section 11 says what is built so far.
The story from start to finish is in [docs/STORY.md](../docs/STORY.md); the working plot notes are in [story/plot/_index.md](../story/plot/_index.md).

## 1. The game in one breath

A short story game played in the browser. You play a grandmother living with dementia, over four chapters in her own house. The house is drawn like a print made from a few inks. The ink layers drift apart as her mind slips, and line up only once, in her one clear moment. At the end you choose whether she keeps the promise she made years earlier, or takes it back.

- **Length:** planned for about 35 minutes. Not timed with a person yet; the scripted test player takes about 15.
- **Played on:** desktop browser, keyboard and mouse.
- **View:** side-on, like looking into a doll's house with the front wall removed.
- **Players:** adults who like quiet story games. There is a content note at the start.

## 2. Pillars

These are the rules every later decision is checked against.

1. **Her eyes, not ours.** The screen shows only what she can see. If she can't see it, the player can't see it or use it.
2. **Small, true, findable.** Every behaviour comes from the research, and the hidden details reward players who look.
3. **Nothing to win.** No failing, no score, no puzzles to beat. Waiting is always allowed.
4. **One choice.** Only the last choice changes the story. Earlier player touches, such as where the notes go and the drawn signature, come back as details, not branches.

**Not in this game:**
- combat;
- puzzles you can fail;
- an inventory screen, map or achievements;
- voice acting (version 1);
- named people or places;
- any medical procedure on screen.

## 3. What the player does (verbs)

| Action | Keyboard | Mouse | Used in |
|---|---|---|---|
| Walk | A / D or arrow keys | click the floor to walk there | Ch 1, 2 |
| Use / touch | E or Space | click the thing | all |
| Do it herself | hold E | hold the left button | Ch 2 morning: sit up, brush, buttons, stand |
| Hum | hold H | hold the right button | Ch 2, 4 |
| Look | A / D | move the mouse to an edge | Ch 3 (she can't move) |
| Draw | none (hold E to sign automatically) | drag | Ch 1 signature |
| Menu | Esc | menu button (not built yet) | all |

- **One "use" button.** When several things are in reach, it picks the nearest.
- **Accessibility:**
  - everything can be done with the mouse alone, or the keyboard alone (except pausing with the mouse, not built yet);
  - no action is timed;
  - letting go of the hum button, or switching to another tab, always stops humming cleanly.

## 4. The systems

These are the rules the game runs on. Each is small on purpose.

### 4.1 Drift (how out of line the print is)

- One number from 0 (perfectly lined up) to 1 (badly drifted). It controls:
  - how far apart the ink layers slide;
  - how faint the outlines are;
  - how much ink is missing in speckles.
- Each chapter has a starting drift:
  - Ch 1: 0.08 (a hair out of line);
  - Ch 2: 0.45, rising to 0.85 by dark;
  - Ch 3: 0.9;
  - Ch 4: 0, the first time it is ever zero.
- **What moves it:**
  - time passing in Ch 2 raises it (evenings are worse: sundowning);
  - a coughing fit raises it for a few seconds;
  - humming with her son lowers it a little.
- These numbers are starting guesses. Playtests will tune them.

### 4.2 Contrast decides what exists

- Every object is printed in one ink and sits on a background ink.
- If the two inks are different, the object is visible and can be used.
- If they are the same, for example a white plate on a white cloth, only its outline shows it. The outline fades as drift rises. Above about 0.5 drift, the object can't be seen or used.
- This is the research finding about plate contrast, turned into a rule. Her son's dark plate isn't a puzzle solution. It's something he does for her.

### 4.3 Dark floors are holes

- A patch of dark ink on the floor, such as the hall rug, reads as a hole once drift is above 0.4. She stops at its edge and won't step on.
- There is no message and no prompt. She just stops.

### 4.4 Words go missing

- Her son's lines appear as printed text. As drift rises, letters drop out like missing ink.
- A setting called "Always show full words" turns this off, for players who need it.
- Open research question: how speech understanding changes in late-stage dementia. This must be checked before the effect is final.

### 4.5 The mirror

Above 0.5 drift, the hall mirror shows a stranger. In Ch 4 it shows her own face.

### 4.6 Her notes

- In Ch 1 the player tapes three notes, choosing the spots from six.
- Later chapters remember those spots:
  - Ch 2: one note is left, and the other spots show tape marks;
  - Ch 3: only tape marks;
  - Ch 4: the notes are in the box on her son's lap.

### 4.7 The song

- One short original tune, written for this game. Never use a real song: rights, and the plain-words rule.
- She hums all of it in Ch 1.
- In Ch 2 her son hums the first half. If the player holds Hum while he does, she joins in, and drift dips.
- In Ch 4 she can hum the second half, the part he never learned.

## 5. Chapter by chapter

### Chapter 1: The paper (about 8 minutes)

- **Where:** kitchen and hall, morning. Drift 0.08.
- **Player does:**
  1. Reads the clinic letter and her list on the table.
  2. Writes the paper: the text fills in as the player presses Use. Then the player signs by dragging the mouse, and the signature is saved.
  3. Asks her son to sign. He refuses and leaves, and the door closes.
  4. Two strangers sign. We see only their hands at the edge of the frame. This keeps the cast tiny, and makes "strangers" literal.
  5. Sews the copy into her handbag lining (hold Use).
  6. Tapes three notes around the house: the first always by her bed ("My bag is under the bed."), then two more in places the player picks from five (the chest of drawers, the window, the cupboard, the coat hooks, the front door).
  7. Passes the mirror and sees her own face.
- **Ends:** she puts the handbag away under the bed.
- **As built:** she hums the whole tune while she sews, not at the mirror, so the sewing and the song belong together. She stands straighter and walks a little quicker than in later chapters, and her son is younger (no grey).

### Chapter 2: The spoon (about 20 minutes). This was the test slice

One whole day in the same house, years later. The morning is the clearest she will be all day; by dusk she is lost. Playing both halves lets the player feel the slide instead of being told about it.

- **Morning (drift 0.12 rising to 0.45).** Her son gets her up the way carers are taught: one step at a time, showing rather than telling, letting her do what she still can. Holding E (or the mouse button) is her doing it herself. Letting go pauses it, and nothing is ever failed.
  1. He opens the curtains. She wakes and tells him her dream. Hold to sit up, with his hand behind her shoulders.
  2. He sits facing her and brushes his own teeth slowly. Hold to copy him.
  3. Dressing happens off screen. Hold to do her own buttons. One goes into the wrong hole; he reaches to fix it, stops, and leaves it.
  4. Hold to stand, her hands on his forearms, on his count.
  5. Walk to the table. Reaching her chair is enough: she sits.
  6. He brushes her hair and hums her song. Hold H to hum along. He puts her hair up, a little crooked.
  7. Press E to take the tablets from his hand, and again to drink from the cup with two handles.
  8. Press E to feed herself breakfast, three spoons.
  9. The day goes by in a short sequence: the light moves, she dozes, the rain starts.
- **Dusk (drift 0.45 rising to 0.85).**
  1. At the table, presses Use to take each spoon. Sometimes she coughs, and the screen shakes the layers apart for a moment.
  2. The white plate vanishes on the white cloth. Her son quietly swaps in a dark plate.
  3. As the light goes, his words lose letters and the mirror shows a stranger. She wants to go home to her mother, whose photo is by the door.
  4. Walks to the bedroom, finds the handbag under the bed and packs it. This is the coats-hidden trick failing.
  5. Walks to the front door. At the rug she stops: it's a hole.
  6. Her son sits on the floor by the rug and hums. The player can hum along.
  7. She takes one more spoon from his hand. He leaves her packed bag by her bed.
- **The echo:** in the morning she feeds herself; at dusk she can't hold the spoon. The same song is hummed in both halves.
- **Ends:** night. Her breathing turns rough, and the fever starts. This is sound only.

### Chapter 3: The tube (about 6 minutes)

- **Where:** the front room, where her bed has been moved. Afternoon into night. Drift 0.9.
- **Player does:**
  1. Can only look left and right; she can't get up.
  2. The doctor is a voice and a pair of hands. Words drop out. "Did she ever write anything down?" Her son says no.
  3. A cut. She has a tube. If the player reaches toward it, she pulls at it. Then soft mitts go on her hands, because of the player's own reach.
  4. With mitts on, "use" slides off things. She can't hold anything.
  5. Night: her son is asleep in the chair, with a box on his lap.
- **Rule:** this chapter must not copy the earlier pitch's "pain in the controls" idea. Here she can't grip; the controls themselves don't hurt.
- **As built:** the camera sits closer than in the other chapters. Looking right shows the hall mirror far off, with a stranger's face in it. If the player never reaches for the tube, after 25 seconds she reaches for it herself, so the story always goes on. With mitts on, three things slide out of her hand (the blanket, his hand, her hair); he holds her hand anyway. It moves on after three tries or 30 seconds.

### Chapter 4: The clear moment (about 6 minutes, plus a 3-minute ending)

- **Where:** the same room, that night. Drift 0, for the first time in the game.
- **Player does:**
  1. Looks around. Everything is sharp:
     - the print marks in the corners meet;
     - the white plate shows on the white cloth;
     - the mirror shows her own face.
  2. Works one hand out of the mitt (wiggle: move the mouse back and forth, or tap A and D).
  3. Reaches the handbag by the bed and opens the lining. The copy carries the signature the player drew in Ch 1.
  4. Wakes her son (Use on his hand).
  5. Chooses, by saying one of two lines:
     - "Take it out."
     - "Leave it in. Stay."
- **Gentle pressure, no timer:** the longer she waits, the more the corner marks creep apart, but drift never rises past 0.1 before she speaks. Nothing is lost by waiting.
- **As built:** after reading the copy she lies back, and wakes him with her free hand (he is asleep by her head). He puts the box on the bed by her feet and kneels by her knees; she sits up to face him. The two lines start with neither picked, so a stray key press can't choose for her.
- **Ending A (keep it):** the tube comes out. He gives her small tastes from a spoon. The player can hum the second half. The print stays in line. The scene ends while she is still alive. Her death is days later, off-screen: one line of narration says so.
- **Ending B (take it back):** the tube stays. Morning comes and the layers drift again (to 0.6). He hums, and she can hum along out of tune.
- **Both endings:** he opens the box. He kept every note.

## 6. Choices and saved facts

Each fact has a fixed name, so saving and loading can't mix them up.

| Name | What it holds | Effect |
|---|---|---|
| `ch1.notes.spots` | the three spots chosen | flavour only: where tape marks appear later |
| `ch1.signature` | the drawn signature | flavour only: shown on the copy in Ch 4 |
| `ch2.hummed_along` | yes or no | flavour only: not used yet (planned: her son mentions it in Ch 4) |
| `ch2.brushed`, `ch2.buttons_herself`, `ch2.stood`, `ch2.ate_herself`, `ch2.morning_hum` | yes or no, for each morning task | flavour only: not used yet; kept for later chapters to call back to |
| `ch4.promise` | `keep` or `take_back` | decides which ending plays |
| `ch4.hummed_along` | yes or no, ending B only | flavour only: he says "That's our song" if she did |

- The game saves when each chapter ends, in the browser's own storage, and the title offers to carry on from the next chapter.
- Replaying a chapter resets only that chapter's facts.

## 7. Places, people and things to make

- **House:** one side-on cross-section with three rooms in a row:
  - kitchen and dining room (table, window, lamp);
  - hall (mirror, rug, front door, her mother's photo);
  - bedroom (bed, handbag).
  - The dining room is reused as the front room with her bed for Ch 3 and 4.
- **Her and her son** are jointed bodies, not stick figures: a skeleton of 16 bones with bending knees and elbows, drawn in the flat print inks.
  - Her: lying, sitting up in bed, sitting, leaning forward to stand, being held, standing, walking with a stoop, crouching.
  - Her son: standing, bending, sitting on a stool or the bed, offering his arms, kneeling, sitting on the floor.
- **Others:** the doctor's hands and the two witnesses' hands only.
- **Things:**
  - plates (white and dark), spoon, cup;
  - the paper and its copy, the handbag, three notes, tape marks;
  - the box, the mitts, the tube (seen small, never in close-up).
- **Sound:**
  - room tone for each chapter;
  - spoon on plate, a soft cough, breathing at night, the door closing;
  - the tune, hummed by her and by him.
  - As built: all of it is generated in code (`game/src/core/audio.js`). Nobody has listened to it yet.

## 8. First test slice

- **Slice name:** `slice-ch2-dusk`, revision 2 (revision 1 was the dusk only).
- **What it is:** all of Chapter 2, from waking to the spoon after the rug.
- **Why this one:** it uses almost every system at once (drift, contrast, the rug, missing words, the mirror, humming), and it's the emotional heart.
- **Start:** she wakes in bed as her son opens the curtains.
- **End:** she takes one more spoon after the rug.
- **The decision:** whether to hum along with him. What follows from it: drift dips, and she calms enough to eat.
- **No-fail rule:** every path reaches the end. Waiting is allowed.
- **Done when:**
  - three to five people play it without help;
  - most of them notice the plate vanish and the rug stop her;
  - nobody gets stuck;
  - it runs smoothly on this laptop.
- **Tested so far (2026-12-22):** built, and a scripted test browser can play the whole day from start to end. **Not tested yet:** no person has played it, so none of the "done when" points above are met.
- **Since then:** the other three chapters and both endings were built around the slice before it was playtested (see section 11). So the slice is no longer tested on its own first; the first playtests will cover the whole game.

## 9. Testing plan

- **Playtests:** watch silently and note where people look, where they stop and what they try. Then ask them three things:
  - What did you think was happening to her?
  - What did the rug do?
  - Did the last choice feel like yours?
- **Who:** adults who have seen the content note. Don't recruit anyone who is currently caring for a dying parent unless they choose to take part, knowing the subject.
- **Before release:**
  - people living with dementia or carers review the game;
  - a doctor and a lawyer check the details in the research notes.
- **Technical checks (later):** steady frame rate on this laptop, saving and loading at each chapter, and the hum button never stuck after switching tabs.

## 10. Risks

| Risk | What we do |
|---|---|
| It hurts someone who is living through this | Content note; a gentle line at the end; no graphic detail |
| It looks like a copy of a known film or game | No moving furniture, no recast faces, no colour returning with memories |
| Medical or legal mistakes | Research notes with sources; expert review before release |
| Too big for a first game | One house, two characters, about 35 minutes; build the test slice first |
| Slow on the laptop | Draw each ink layer once, then only slide the layers. Built this way; the tool check runs well under the limits (architecture.md, section 11) |

## 11. Next steps

Status on 2026-12-22:

1. **How it's built:** done. See [architecture.md](architecture.md).
2. **The test slice:** done. All of Chapter 2, morning and dusk.
3. **Playtest the slice:** not done. It was skipped, so the first playtests will cover the whole game.
4. **Chapters 1, 3 and 4, then the endings:** built. A scripted test browser plays the whole game and both endings with no errors. No person has played them.
5. **Sound and music:** the sounds and the song are made in code, but nobody has listened to them yet.
6. **Expert and lived-experience review:** not started.
7. **Polish, then release:** not started.

The next real step is 3: three to five people play the whole game with no help, and we note where they get lost.
