"""Take still pictures of a built forge-reveal page so the result can be checked before handing off.

    python shots.py page.html out_folder [--size 1200x1200]

Writes four reveal stages (22%, 48%, 76%, 100% — early sparks, mid-build, late build,
and settled clay with lingering CAD traces), one cursor X-ray probe picture on the
finished object, and one completed picture for any additional models.
Uses the page's test hooks (?freeze, ?progress, ?mouse, ?start) and headless Chrome or Edge.
"""
import argparse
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
    ap.add_argument("--size", default="1200x1200")
    ap.add_argument("--query", default="", help="extra settings for every shot, e.g. 'palette=plasma&yaw=-1.2'")
    args = ap.parse_args()

    browser = next((b for b in BROWSERS if Path(b).exists()), None)
    if not browser:
        sys.exit("no Chrome or Edge found")
    page = Path(args.page).resolve()
    out = Path(args.out).resolve()
    out.mkdir(parents=True, exist_ok=True)
    w, h = args.size.split("x")

    head = page.read_text(encoding="utf-8", errors="ignore")
    labels = re.findall(r'"label":"([^"]*)"', head)
    n = max(1, len(labels))

    shots = [
        ("reveal_22", "freeze=2.2&progress=0.22"),
        ("reveal_48", "freeze=2.8&progress=0.48"),
        ("reveal_76", "freeze=3.4&progress=0.76"),
        ("reveal_100", "freeze=4.0&progress=1.0"),
        ("hover_probe", "freeze=4.0&progress=1.0&mouse=0.48,0.47"),
    ]
    for i in range(1, n):
        shots.append((f"model_{i}_{labels[i]}", f"freeze=3.0&start={i}&progress=0.55"))

    profile = tempfile.mkdtemp(prefix="fr_shots_")
    for name, query in shots:
        target = out / f"{re.sub(r'[^A-Za-z0-9_]+', '_', name)}.png"
        q = query + ("&" + args.query if args.query else "") + "&ui=false"
        cmd = [
            browser, "--headless=new", "--hide-scrollbars",
            "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist",
            f"--user-data-dir={profile}", f"--window-size={w},{h}",
            "--virtual-time-budget=4500", f"--screenshot={target}",
            page.as_uri() + "?" + q,
        ]
        subprocess.run(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=120)
        print("ok  " if target.exists() else "FAIL", target)


if __name__ == "__main__":
    main()
