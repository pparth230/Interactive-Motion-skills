"""Take verification pictures of a built fluid-glass page across its embedded GPU fluid modes and cursor stir.

    python shots.py page.html out_folder [--size auto]

Automatically uses 1360x780 widescreen framing for multi-card Fintech Kits and 1000x1080
for single cards, capturing deterministic stills across Silk, Ink, Wave, Ferro, Caustic,
and active cursor stirring in headless Chrome or Edge.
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
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("page")
    ap.add_argument("out")
    ap.add_argument("--size", default="auto")
    ap.add_argument("--query", default="", help="extra query settings, e.g. 'palette=fintech'")
    args = ap.parse_args()

    browser = next((b for b in BROWSERS if Path(b).exists()), None)
    if not browser:
        sys.exit("no Chrome or Edge found")

    page = Path(args.page).resolve()
    out = Path(args.out).resolve()
    out.mkdir(parents=True, exist_ok=True)

    html_text = page.read_text(encoding="utf-8", errors="ignore")
    is_kit = "kit-card" in html_text
    size = ("1320x740" if is_kit else "1000x1080") if args.size == "auto" else args.size
    w, h = size.split("x")

    if is_kit:
        shots = [
            ("kit_mixed", "freeze=2.8&stir=0.30,0.74->0.68,0.62"),
            ("fluid_silk", "fluid=silk&freeze=2.6"),
            ("fluid_wave", "fluid=wave&freeze=2.8&stir=0.32,0.74->0.66,0.66"),
            ("fluid_ferro", "fluid=ferro&freeze=2.6&stir=0.44,0.78->0.56,0.60"),
            ("fluid_ink", "fluid=ink&freeze=3.2"),
            ("fluid_caustic", "fluid=caustic&freeze=2.6&stir=0.30,0.72->0.70,0.64"),
        ]
    else:
        shots = [
            ("fluid_silk", "fluid=silk&freeze=2.6"),
            ("fluid_ink", "fluid=ink&freeze=3.2"),
            ("fluid_wave", "fluid=wave&freeze=2.8&stir=0.32,0.74->0.66,0.68"),
            ("fluid_ferro", "fluid=ferro&freeze=2.6&stir=0.45,0.78->0.56,0.60"),
            ("fluid_caustic", "fluid=caustic&freeze=2.6&stir=0.30,0.72->0.70,0.64"),
            ("hover_stir", "fluid=silk&freeze=3.0&stir=0.28,0.78->0.68,0.60"),
        ]

    profile = tempfile.mkdtemp(prefix="fg_shots_")
    for name, query in shots:
        target = out / f"{re.sub(r'[^A-Za-z0-9_]+', '_', name)}.png"
        q = query + ("&" + args.query if args.query else "") + "&ui=false"
        cmd = [
            browser,
            "--headless=new",
            "--hide-scrollbars",
            "--enable-unsafe-swiftshader",
            "--ignore-gpu-blocklist",
            f"--user-data-dir={profile}",
            f"--window-size={w},{h}",
            "--virtual-time-budget=3800",
            f"--screenshot={target}",
            page.as_uri() + "?" + q,
        ]
        subprocess.run(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=90)
        print("ok  " if target.exists() else "FAIL", target)


if __name__ == "__main__":
    main()
