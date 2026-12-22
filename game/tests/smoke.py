"""Smoke test: opens the game in a real (headless) browser and plays it from the title to the
end: chapters 1, 3 and 4 by acting on each prompt, chapter 2's morning the same way and its
dusk with the dev helpers. Then the other ending, from chapter 4's choice. Takes screenshots
and checks for errors.

This proves the page loads and the script can reach both endings. It does NOT prove the game
is fun, clear or smooth: that needs people playing it, and frame times on the real laptop.

Run (with the dev server on port 5179):  python tests/smoke.py
"""

import glob
import json
import os
import re
import sys
import time
from pathlib import Path

from playwright.sync_api import sync_playwright

URL = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:5179/"
OUT = Path(__file__).parent / "output"
OUT.mkdir(exist_ok=True)

errors = []
results = {}


def state(page):
    return page.evaluate("window.__strangers.state()")


def wait_for(page, js, timeout=60, what=""):
    end = time.time() + timeout
    while time.time() < end:
        try:
            if page.evaluate(js):
                return True
        except Exception as e:
            # The dev server may reload the page once while it starts; keep waiting.
            if "context was destroyed" not in str(e):
                raise
        page.wait_for_timeout(200)
    raise AssertionError(f"timed out waiting for {what or js}")


def shot(page, name):
    page.screenshot(path=str(OUT / f"{name}.png"))


def launch(p):
    args = ["--autoplay-policy=no-user-gesture-required"]
    try:
        return p.chromium.launch(args=args)
    except Exception:
        # The installed browser may be a newer build than this Playwright expects: use it.
        root = os.path.join(os.environ.get("LOCALAPPDATA", ""), "ms-playwright")
        found = sorted(glob.glob(os.path.join(root, "chromium_headless_shell-*", "*", "chrome-headless-shell.exe")))
        if not found:
            raise
        return p.chromium.launch(args=args, executable_path=found[-1])


MORNING = ["wake", "teeth", "dress", "walk", "hair", "pills", "breakfast", "day"]


def play_morning(page, limit=480):
    """Act on what the game asks for, the way a player would, until the dusk table starts.
    Takes a picture at the start of each morning section and part way into each long press."""
    end = time.time() + limit
    holding, held_since, seen, shots = None, 0.0, [], set()
    while time.time() < end:
        c = state(page)["chapter"]
        sec = c["section"]
        if sec == "table":
            break
        if sec not in seen:
            seen.append(sec)
            shot(page, f"m{MORNING.index(sec) + 1:02d}-{sec}")
        hint = c["hint"] or ""
        want = None
        if "Hold <kbd>E" in hint:
            want = "KeyE"
        elif "<kbd>H" in hint:
            want = "KeyH"
        elif sec == "walk" and c["control"]["walk"]:
            want = "KeyD"
        if want != holding:
            if holding:
                page.keyboard.up(holding)
            if want:
                page.keyboard.down(want)
                held_since = time.time()
            holding = want
        if holding and time.time() - held_since > 1.5:
            what = re.sub(r"[^a-z]+", "-", re.sub(r"<[^>]+>", " ", hint).lower().split(" to ")[-1]).strip("-")
            name = f"m{MORNING.index(sec) + 1:02d}-{sec}-{what}"
            if name not in shots:
                shots.add(name)
                shot(page, name)
        if not want and c["control"]["use"] and len(c["control"]["targets"]) == 1 and not c["speaking"]:
            page.keyboard.press("KeyE")
            page.wait_for_timeout(300)
        page.wait_for_timeout(150)
    if holding:
        page.keyboard.up(holding)
    return {"sections_seen": seen}


def slug(text):
    return re.sub(r"[^a-z0-9]+", "-", re.sub(r"<[^>]+>", " ", text or "").lower()).strip("-")[:40]


def play_prompts(page, chapter, choice="1", limit=420):
    """Play one chapter by doing what its prompts ask: hold E, hold H, tap A and D, look
    around, walk to the thing and press E, press E, pick a line. Stops when the chapter ends.
    Takes a picture at each new section, each new prompt, the paper and the choice."""
    end = time.time() + limit
    holding = None
    seen, hints, said = [], set(), []
    look_t, taps, spoke_at, last_line = 0.0, 0, 0.0, None
    paper_shot = choice_shot = False

    def hold(key):
        nonlocal holding
        if key != holding:
            if holding:
                page.keyboard.up(holding)
            if key:
                page.keyboard.down(key)
            holding = key

    while time.time() < end:
        s = state(page)
        c = s["chapter"]
        if s["flow"] != "chapter" or c["chapter"] != chapter or c["finished"]:
            break
        sec, hint, ctl = c["section"], c["hint"] or "", c["control"]
        if sec not in seen:
            seen.append(sec)
            page.wait_for_timeout(300)
            shot(page, f"c{chapter}-{len(seen):02d}-{sec}")
        if hint and hint not in hints:
            hints.add(hint)
            shot(page, f"c{chapter}-{len(seen):02d}-{sec}-{slug(hint)}")
        if c.get("paperOpen") and not paper_shot:
            page.wait_for_timeout(900)
            shot(page, f"c{chapter}-{len(seen):02d}-{sec}-paper")
            paper_shot = True
        elif not c.get("paperOpen"):
            paper_shot = False
        if c["choices"]:
            hold(None)
            if not choice_shot:
                page.wait_for_timeout(1500)
                shot(page, f"c{chapter}-choice")
                choice_shot = True
            page.keyboard.press("Digit" + choice)
            page.wait_for_timeout(500)
            continue
        if c["speaking"] != last_line:
            last_line, spoke_at = c["speaking"], time.time()
            if c["speaking"]:
                said.append(c["speaking"])
        want = None
        if "Hold <kbd>E" in hint or "Sign it" in hint:
            want = "KeyE"
        elif ctl["hum"]:
            want = "KeyH"
        elif "<kbd>A</kbd> and <kbd>D</kbd>" in hint:
            hold(None)
            page.keyboard.press("KeyA" if taps % 2 == 0 else "KeyD")
            taps += 1
            page.wait_for_timeout(120)
            continue
        elif "Look around" in hint:
            look_t += 0.15
            want = "KeyD" if look_t < 2.5 else "KeyA" if look_t < 6.5 else None
        elif ctl["walk"] and c.get("targets"):
            at, x = c["targets"][0]["at"], c["her"]["x"]
            if abs(x - at) > 20:
                want = "KeyD" if at > x else "KeyA"
            else:
                hold(None)
                page.wait_for_timeout(150)
                page.keyboard.press("KeyE")
                page.wait_for_timeout(400)
                continue
        hold(want)
        if not want and ctl["use"] and not c["speaking"] and not ctl["walk"]:
            page.keyboard.press("KeyE")
            page.wait_for_timeout(350)
        elif c["speaking"] and not want and time.time() - spoke_at > 0.9:
            # A reader who has finished the line moves it on.
            page.keyboard.press("KeyE")
            spoke_at = time.time() + 5
        page.wait_for_timeout(150)
    hold(None)
    s = state(page)
    return {"sections_seen": seen, "lines": len(said), "flow_after": s["flow"], "facts": s["chapter"]["facts"] if s["chapter"] else None}


def next_card(page, number):
    """The card before a chapter: check it names the right chapter, then press Continue."""
    wait_for(page, "window.__strangers.state().flow === 'between'", 60, f"card for chapter {number}")
    page.wait_for_timeout(1200)
    text = page.inner_text(".screen.between")
    assert f"Chapter {number}" in text, text
    shot(page, f"card-{number}")
    page.get_by_role("button", name="Continue").click()
    wait_for(page, f"window.__strangers.state().flow === 'chapter' && window.__strangers.state().chapter.chapter === {number}", 20, f"chapter {number} to start")
    page.wait_for_timeout(1200)


with sync_playwright() as p:
    browser = launch(p)
    page = browser.new_page(viewport={"width": 1280, "height": 720})
    page.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))
    page.on("console", lambda m: m.type == "error" and errors.append(f"console: {m.text}"))

    page.goto(URL)
    wait_for(page, "!!window.__strangers", 20, "game to load")
    page.wait_for_timeout(800)
    assert state(page)["flow"] == "title", state(page)
    shot(page, "01-title")

    page.get_by_role("button", name="Begin").click()
    page.wait_for_timeout(300)
    assert state(page)["flow"] == "note"
    shot(page, "02-content-note")
    page.get_by_role("button", name="Continue").click()

    # Chapter 1: the paper.
    next_card(page, 1)
    results["chapter1"] = play_prompts(page, 1)
    saved = json.loads(page.evaluate("localStorage.getItem('strangers.save.v1')"))
    assert saved["chapter"] == 2, saved
    assert saved["facts"]["ch1.notes.spots"][0] == "bed", saved["facts"]
    assert len(saved["facts"]["ch1.notes.spots"]) == 3, saved["facts"]
    assert saved["facts"].get("ch1.signature"), "no signature saved"

    # Chapter 2: the spoon.
    next_card(page, 2)
    s = state(page)
    assert s["flow"] == "chapter" and s["chapter"]["section"] == "wake", s
    shot(page, "03-wake-start")

    # The morning: do whatever the game asks (hold E, hold H, walk right, press E) until dusk.
    results["morning"] = play_morning(page)
    c = state(page)["chapter"]
    assert c["section"] == "table", c
    for fact in ("ch2.brushed", "ch2.buttons_herself", "ch2.stood", "ch2.ate_herself"):
        assert c["facts"].get(fact) is True, (fact, c["facts"])
    page.wait_for_timeout(1500)
    shot(page, "20-dusk-table-start")

    # Take spoons with E until the plate has been swapped and five spoons are eaten.
    end = time.time() + 150
    swapped_shot = False
    while time.time() < end:
        c = state(page)["chapter"]
        if c["section"] != "table":
            break
        if "spoon" in c["control"]["targets"]:
            page.keyboard.press("KeyE")
        if c["plate"] == "dark" and not swapped_shot:
            page.wait_for_timeout(400)
            shot(page, "04-dark-plate")
            swapped_shot = True
        page.wait_for_timeout(250)
    c = state(page)["chapter"]
    results["table"] = {"spoons": c["spoons"], "plate": c["plate"], "section_after": c["section"]}
    assert c["spoons"] == 5, c
    page.wait_for_timeout(1200)
    shot(page, "05-she-stands")

    # Wander: read the note, find the bag, look in the mirror (helpers move her there).
    wait_for(page, "window.__strangers.state().chapter.control.walk", 30, "walk control")
    page.evaluate("window.__strangers.game.chapter.her.x = 450")
    page.wait_for_timeout(1500)
    page.keyboard.press("KeyE")
    page.wait_for_timeout(1200)
    shot(page, "06-note")
    wait_for(page, "!window.__strangers.state().chapter.speaking", 15, "note to finish")
    page.evaluate("window.__strangers.game.chapter.her.x = 540")
    page.wait_for_timeout(600)
    page.keyboard.press("KeyE")
    wait_for(page, "window.__strangers.state().chapter.bag === 'held'", 10, "bag in hand")
    page.wait_for_timeout(1200)
    shot(page, "07-bag")
    wait_for(page, "window.__strangers.state().chapter.control.walk", 15, "walk control again")
    page.evaluate("window.__strangers.game.chapter.her.x = 2180")
    page.wait_for_timeout(1500)
    shot(page, "08-mirror")
    wait_for(page, "!window.__strangers.state().chapter.speaking", 15, "mirror line to finish")

    # Walk right onto the rug with the keyboard: it should stop her.
    page.evaluate("window.__strangers.game.chapter.her.x = 2380")
    page.keyboard.down("KeyD")
    wait_for(page, "window.__strangers.state().chapter.section === 'rug'", 20, "rug to stop her")
    page.keyboard.up("KeyD")
    c = state(page)["chapter"]
    results["rug_stop_x"] = c["her"]["x"]
    assert c["her"]["x"] <= 2462, c
    page.wait_for_timeout(800)
    shot(page, "09-rug-stop")

    # The song: hum along for part of it.
    wait_for(page, "window.__strangers.state().chapter.control.hum", 40, "song to start")
    page.wait_for_timeout(1500)
    shot(page, "10-song")
    page.keyboard.down("KeyH")
    page.wait_for_timeout(12000)
    shot(page, "11-humming")
    page.keyboard.up("KeyH")
    wait_for(page, "!window.__strangers.state().chapter.control.hum", 40, "song to end")
    c = state(page)["chapter"]
    results["facts_after_song"] = c["facts"]

    # Walk to the bench and sit.
    wait_for(page, "window.__strangers.state().chapter.control.targets.includes('bench')", 20, "bench")
    page.evaluate("window.__strangers.game.chapter.her.x = 2350")
    page.wait_for_timeout(400)
    page.keyboard.press("KeyE")
    wait_for(page, "window.__strangers.state().chapter.section === 'last'", 30, "last spoon")
    wait_for(page, "window.__strangers.state().chapter.control.targets.includes('spoon')", 30, "spoon offered")
    shot(page, "12-last-spoon")
    page.keyboard.press("KeyE")

    # Chapter 3: the tube. Chapter 4: the clear moment, and the first ending.
    next_card(page, 3)
    results["chapter3"] = play_prompts(page, 3)
    next_card(page, 4)
    results["chapter4_keep"] = play_prompts(page, 4, choice="1")
    wait_for(page, "window.__strangers.state().flow === 'ending'", 60, "ending")
    page.wait_for_timeout(600)
    shot(page, "13-ending")
    saved = json.loads(page.evaluate("localStorage.getItem('strangers.save.v1')"))
    assert saved["facts"].get("ch4.promise") == "keep", saved["facts"]
    for fact in ("ch1.notes.spots", "ch1.signature", "ch2.hummed_along"):
        assert fact in saved["facts"], (fact, saved["facts"])
    results["save"] = saved

    # The other ending, from the choice (dev helper jump).
    page.evaluate("window.__strangers.jump(4, 'choice')")
    page.wait_for_timeout(800)
    results["chapter4_take_back"] = play_prompts(page, 4, choice="2")
    wait_for(page, "window.__strangers.state().flow === 'ending'", 60, "second ending")
    saved = json.loads(page.evaluate("localStorage.getItem('strangers.save.v1')"))
    assert saved["facts"].get("ch4.promise") == "take_back", saved["facts"]
    results["take_back_hummed"] = saved["facts"].get("ch4.hummed_along")

    # Pause and settings, and a jump with the drift override (dev helpers).
    page.get_by_role("button", name="Play again").click()
    page.get_by_role("button", name="Continue").click()
    next_card(page, 1)
    page.keyboard.press("Escape")
    page.wait_for_timeout(300)
    assert state(page)["flow"] == "paused"
    shot(page, "14-pause")
    page.keyboard.press("Escape")
    page.wait_for_timeout(300)
    assert state(page)["flow"] == "chapter"
    page.evaluate("window.__strangers.jump(2, 'wander')")
    page.evaluate("window.__strangers.game.chapter.devDrift = 0")
    page.wait_for_timeout(800)
    shot(page, "15-drift-0-helper")
    page.evaluate("window.__strangers.game.chapter.devDrift = 1")
    page.wait_for_timeout(800)
    shot(page, "16-drift-1-helper")

    results["frame_stats_headless"] = page.evaluate("window.__strangers.stats()")
    browser.close()

results["errors"] = errors
print(json.dumps(results, indent=2))
if errors:
    sys.exit(1)
