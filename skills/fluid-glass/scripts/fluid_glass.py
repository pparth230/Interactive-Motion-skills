"""fluid-glass: fintech & optical frosted glass cards with real-time GPU bottom fluid simulations.

    python fluid_glass.py --demo --open
    python fluid_glass.py --label "Scheduled Payments" --action --value "$12,480" --sublabel "Creative Cloud" --right-value "08" --right-sublabel "Aug" --orbital --bottom-label "Cloud Storage" --bottom-value "$8,940" --bottom-right-label "Sep" --bottom-right-value "21" --open
    python fluid_glass.py metrics.json --layout grid --open

Needs only Python 3.9+ (zero third-party packages). Builds a standalone HTML file,
a drop-in <fluid-glass> web component embed folder, and verification stills across
all 5 GPU fluid simulations if Chrome or Edge is installed.
"""
import re
import subprocess
import sys
import webbrowser
from pathlib import Path

HERE = Path(__file__).resolve().parent


def slugify(text: str) -> str:
    s = re.sub(r"[^a-z0-9]+", "_", text.lower()).strip("_")
    return s or "fluid_glass"


def main():
    args = sys.argv[1:]
    if not args or args[0] in ("-h", "--help"):
        print(__doc__)
        if args:
            subprocess.run([sys.executable, str(HERE / "build.py"), "--help"])
        return

    open_browser = False
    no_shots = False
    filtered = []
    for a in args:
        if a == "--open":
            open_browser = True
        elif a == "--no-shots":
            no_shots = True
        else:
            filtered.append(a)

    stem = "scheduled_payments" if "--demo" in filtered else "fluid_glass"
    if "--label" in filtered:
        idx = filtered.index("--label")
        if idx + 1 < len(filtered):
            stem = slugify(filtered[idx + 1])
    else:
        for a in filtered:
            if not a.startswith("-") and Path(a).suffix.lower() in (".json", ".csv", ".html", ".htm"):
                stem = slugify(Path(a).stem)
                break

    if "--out" in filtered:
        out = Path(filtered[filtered.index("--out") + 1])
    else:
        out = Path.cwd() / "fluid-glass" / f"{stem}.html"
        filtered += ["--out", str(out)]

    if "--embed" in filtered:
        embed = Path(filtered[filtered.index("--embed") + 1])
    else:
        embed = out.with_name(out.stem + "_embed")
        filtered += ["--embed", str(embed)]

    done = subprocess.run([sys.executable, str(HERE / "build.py"), *filtered])
    if done.returncode != 0:
        sys.exit(done.returncode)

    print(f"\nPage:     {out.resolve()}   (open this and move cursor across the glass to stir the fluid)")
    print(f"Embed:    {embed.resolve()}   (drop-in <fluid-glass> web component + data)")

    if not no_shots:
        shots_dir = out.with_name(out.stem + "_shots")
        shot_run = subprocess.run(
            [sys.executable, str(HERE / "shots.py"), str(out), str(shots_dir)],
            capture_output=True,
            text=True,
        )
        if shot_run.returncode == 0 and "ok" in shot_run.stdout:
            print(f"Pictures: {shots_dir.resolve()}  (Silk, Ink, Wave, Ferro, Caustic & hover-stir stills)")
        else:
            print("Pictures: skipped (no Chrome or Edge found); open the page to check it")

    print(f"""
To put <fluid-glass> inside an existing web page, copy fluid-glass.js from the embed folder and write:

    <script src="fluid-glass.js"></script>
    <fluid-glass
      label="Scheduled Payments"
      action
      value="$12,480"
      sublabel="Creative Cloud"
      right-value="08"
      right-sublabel="Aug"
      orbital
      bottom-label="Cloud Storage"
      bottom-value="$8,940"
      bottom-right-label="Sep"
      bottom-right-value="21"
      fluid="silk"
      palette="fintech">
    </fluid-glass>

Or wrap any custom HTML, chart, or React markup directly inside <fluid-glass>...</fluid-glass>.
""")

    if open_browser:
        webbrowser.open(out.resolve().as_uri())


if __name__ == "__main__":
    main()
