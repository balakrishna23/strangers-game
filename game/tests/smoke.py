"""Smoke test: opens the slice in a real (headless) browser, plays the whole day (morning by
acting on each prompt, dusk with the dev helpers), takes screenshots and checks for errors.

This proves the page loads and the script can reach the end. It does NOT prove the game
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
    page.wait_for_timeout(1500)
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
    wait_for(page, "window.__strangers.state().flow === 'ending'", 60, "ending")
    page.wait_for_timeout(600)
    shot(page, "13-ending")
    results["save"] = page.evaluate("localStorage.getItem('strangers.save.v1')")

    # Pause and settings, and a jump with the drift override (dev helpers).
    page.get_by_role("button", name="Play again").click()
    page.get_by_role("button", name="Continue").click()
    page.wait_for_timeout(800)
    page.keyboard.press("Escape")
    page.wait_for_timeout(300)
    assert state(page)["flow"] == "paused"
    shot(page, "14-pause")
    page.keyboard.press("Escape")
    page.wait_for_timeout(300)
    assert state(page)["flow"] == "chapter"
    page.evaluate("window.__strangers.jump('wander')")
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
