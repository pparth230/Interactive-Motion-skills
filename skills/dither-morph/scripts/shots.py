"""Take still pictures of a built page so the result can be looked at before it is shown.

    python shots.py page.html out_folder [--size 1400x900]

Writes one picture per model at rest, one with the cursor pushed into the model,
and three stages of the change from the first model to the second. Uses the page's
test hooks (?freeze, ?mouse, ?morph) and headless Chrome or Edge. No extra packages.
"""
import argparse
import json
import re
import subprocess
import sys
import tempfile
from pathlib import Path

BROWSERS = [
    r"C:\Program Files\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
    r"C:\Program Files\Microsoft\Edge\Application\msedge.exe",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser",
]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("page")
    ap.add_argument("out")
    ap.add_argument("--size", default="1400x900")
    ap.add_argument("--query", default="", help="extra settings for every shot, e.g. 'pixel=4&palette=x'")
    args = ap.parse_args()

    browser = next((b for b in BROWSERS if Path(b).exists()), None)
    if not browser:
        sys.exit("no Chrome or Edge found")
    page = Path(args.page).resolve()
    out = Path(args.out).resolve(); out.mkdir(parents=True, exist_ok=True)   # the browser needs a full path
    w, h = args.size.split("x")

    head = page.read_text(encoding="utf-8", errors="ignore")
    labels = re.findall(r'"label":"([^"]*)"', head)
    n = len(labels)

    shots = [(f"rest_{i}_{labels[i]}", f"freeze=1.5&start={i}") for i in range(n)]
    shots.append(("hover", "freeze=1.5&mouse=0.5,0.5"))
    shots.append(("hover_edge", "freeze=1.5&mouse=0.42,0.4"))
    if n > 1:
        shots += [(f"morph_{int(t * 100):02d}", f"freeze=1.5&morph=1,{t}") for t in (0.25, 0.5, 0.75)]

    profile = tempfile.mkdtemp(prefix="dm_shots_")
    for name, query in shots:
        target = out / f"{re.sub(r'[^A-Za-z0-9_]+', '_', name)}.png"
        q = query + ("&" + args.query if args.query else "") + "&ui=false"
        cmd = [browser, "--headless=new", "--hide-scrollbars", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist",
               f"--user-data-dir={profile}", f"--window-size={w},{h}", "--virtual-time-budget=4000",
               f"--screenshot={target}", page.as_uri() + "?" + q]
        subprocess.run(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=120)
        print("ok  " if target.exists() else "FAIL", target)


if __name__ == "__main__":
    main()
