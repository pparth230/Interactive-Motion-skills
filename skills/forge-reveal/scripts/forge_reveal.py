"""forge-reveal: 3D models in, one interactive scroll-driven reveal page out.

    python forge_reveal.py forklift.glb --open
    python forge_reveal.py --demo --open

This is the only command you need. It uses nothing but Python itself to start:
on first run it makes a private environment in your home folder
(~/.forge-reveal/venv) and installs numpy, scipy, trimesh and pillow there,
then builds the standalone page and an embed folder for putting it inside an
existing site, takes check pictures if Chrome or Edge is installed, and prints
where everything is.

Every option of build.py passes straight through (--faces, --palette,
--zup, --turn, --config, ...). Run with --help to see them.
"""
import os
import subprocess
import sys
import tempfile
import venv
import webbrowser
from pathlib import Path

HERE = Path(__file__).resolve().parent
NEEDS = ["numpy", "scipy", "trimesh", "pillow", "fast-simplification"]
HOME_ENV = Path(os.environ.get("FORGE_REVEAL_HOME", Path.home() / ".forge-reveal")) / "venv"


def has_packages(python):
    probe = "import numpy, scipy, trimesh, PIL, fast_simplification"
    return subprocess.run([str(python), "-c", probe], capture_output=True).returncode == 0


def env_python():
    return HOME_ENV / ("Scripts/python.exe" if os.name == "nt" else "bin/python")


def ready_python():
    """A Python that has the packages: this one if it does, else the private environment."""
    if has_packages(sys.executable):
        return sys.executable
    # Reuse dither-morph's venv if already present on this machine to save disk and time
    dm_py = Path.home() / ".dither-morph" / "venv" / ("Scripts/python.exe" if os.name == "nt" else "bin/python")
    if dm_py.exists() and has_packages(dm_py):
        return str(dm_py)
    py = env_python()
    if py.exists() and has_packages(py):
        return str(py)
    print("First run: setting up forge-reveal's own Python environment (about a minute) ...", flush=True)
    HOME_ENV.parent.mkdir(parents=True, exist_ok=True)
    venv.EnvBuilder(with_pip=True, clear=True).create(HOME_ENV)
    done = subprocess.run([str(py), "-m", "pip", "install", "--quiet", "--disable-pip-version-check", *NEEDS])
    if done.returncode != 0 or not has_packages(py):
        sys.exit("Could not install the packages (numpy, scipy, trimesh, pillow). Check the internet connection and try again.")
    return str(py)


def pretty(stem):
    return stem.replace("_", " ").replace("-", " ").strip().title() or "Model"


def main():
    args = sys.argv[1:]
    if not args or args[0] in ("-h", "--help"):
        print(__doc__)
        if args:
            subprocess.run([ready_python(), str(HERE / "build.py"), "--help"])
        return

    flags = {"--open": False, "--demo": False, "--no-shots": False}
    args = [a for a in args if not (a in flags and not flags.__setitem__(a, True))]

    python = ready_python()

    cut = next((i for i, a in enumerate(args) if a.startswith("--")), len(args))
    models, rest = args[:cut], args[cut:]

    if flags["--demo"]:
        folder = Path(tempfile.mkdtemp(prefix="forge_reveal_demo_"))
        subprocess.run([python, str(HERE / "demo_meshes.py"), str(folder)], check=True, stdout=subprocess.DEVNULL)
        models = [f"Forklift={folder / 'forklift.glb'}"] + models
    if not models:
        sys.exit("Give at least one model file, for example:  forge_reveal.py forklift.glb --open")

    specs, stems = [], []
    for m in models:
        label, path = m.split("=", 1) if "=" in m and not Path(m).exists() else (None, m)
        path = Path(path).expanduser()
        if not path.exists():
            sys.exit(f"Not found: {path}")
        if path.suffix.lower() in (".fbx", ".blend"):
            sys.exit(f"{path.name}: FBX and .blend are not read directly. Export it as GLB (Blender: File > Export > glTF 2.0) and run again.")
        specs.append(f"{label or pretty(path.stem)}={path}")
        stems.append((label or path.stem).lower().replace(" ", "_"))

    if "--out" in rest:
        out = Path(rest[rest.index("--out") + 1])
    else:
        out = Path.cwd() / "forge-reveal" / ("_".join(stems[:3]) + ".html")
        rest += ["--out", str(out)]
    embed = out.with_name(out.stem + "_embed")
    if "--embed" in rest:
        embed = Path(rest[rest.index("--embed") + 1])
    else:
        rest += ["--embed", str(embed)]
    if "--title" not in rest:
        rest += ["--title", " / ".join(s.split("=", 1)[0] for s in specs)]

    if subprocess.run([python, str(HERE / "build.py"), *specs, *rest]).returncode != 0:
        sys.exit(1)

    print(f"\nPage:     {out.resolve()}   (open this and scroll to reveal)")
    print(f"Embed:    {embed.resolve()}   (copy into a site: see below)")
    if not flags["--no-shots"]:
        shots = out.with_name(out.stem + "_shots")
        done = subprocess.run([python, str(HERE / "shots.py"), str(out), str(shots)], capture_output=True, text=True)
        if done.returncode == 0 and "ok" in done.stdout:
            print(f"Pictures: {shots.resolve()}  (22%, 48%, 76%, 100% reveal & hover-probe stills, for checking)")
        else:
            print("Pictures: skipped (no Chrome or Edge found); open the page to check it")
    print(f"""
To put it inside an existing web page, copy the two files from the embed folder into the site and add:

    <script src="forge-reveal.js"></script>
    <div style="height: 300vh; position: relative">
      <forge-reveal src="{out.stem}.fr" drive="scroll" style="position: sticky; top: 0; height: 100vh"></forge-reveal>
    </div>
""")
    if flags["--open"]:
        webbrowser.open(out.resolve().as_uri())


if __name__ == "__main__":
    main()
