"""Speed check on this laptop's graphics card, using a test copy of Chromium.

What this measures: frame times and the game's own work per frame, while she walks
through the hall at full HD, plus page load time and JavaScript memory.
What it does not measure: a real person playing in a normal browser window, graphics
memory, or other browsers. Treat the numbers as a tool check, not as the final answer.

Run (with the dev server on port 5179):  python tests/perf.py
"""

import glob
import json
import os
import sys

from playwright.sync_api import sync_playwright

URL = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:5179/"
ROOT = os.path.join(os.environ.get("LOCALAPPDATA", ""), "ms-playwright")
found = sorted(glob.glob(os.path.join(ROOT, "chromium-*", "chrome-win64", "chrome.exe")))
if not found:
    sys.exit("No Playwright Chromium found. Run: python -m playwright install chromium")

GPU_ARGS = ["--headless=new", "--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist", "--enable-gpu-rasterization"]

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=found[-1], args=GPU_ARGS)
    page = browser.new_page(viewport={"width": 1920, "height": 1080})
    page.goto(URL)
    page.wait_for_function("!!window.__strangers")
    renderer = page.evaluate(
        """() => { const g = document.createElement('canvas').getContext('webgl');
        const e = g && g.getExtension('WEBGL_debug_renderer_info');
        return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'unknown'; }"""
    )
    load_ms = page.evaluate(
        "Math.round(performance.getEntriesByType('navigation')[0].loadEventEnd)"
    )
    page.get_by_role("button", name="Begin").click()
    page.get_by_role("button", name="Continue").click()
    page.evaluate("window.__strangers.jump('wander')")
    page.evaluate("window.__strangers.game.chapter.her.walkTo(2400)")
    page.wait_for_timeout(1000)
    page.evaluate("window.__strangers.game.loop.reset()")
    page.wait_for_timeout(11000)
    stats = page.evaluate("window.__strangers.stats()")
    heap_mb = page.evaluate(
        "performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null"
    )
    size = page.evaluate("[window.__strangers.game.press.W, window.__strangers.game.press.H]")
    browser.close()

print(json.dumps({
    "label": "tool check: headless Chromium on this laptop's GPU, not a real play session",
    "gpu": renderer,
    "canvas": size,
    "load_ms_dev_server": load_ms,
    "js_heap_mb": heap_mb,
    "frame_ms": stats["frameMs"],
    "work_ms": stats["workMs"],
    "targets": {"frame_p95": 16.7, "frame_p99": 25, "worst": 50, "work": 8, "load_ms": 3000},
}, indent=2))
