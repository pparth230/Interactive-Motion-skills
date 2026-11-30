"""dither-morph build: 3D meshes -> one self-contained HTML page.

Each mesh becomes N evenly spread surface points (position, normal, brightness).
Every model gets the SAME number of points, stored in the SAME spatial order, so
point i of one model has a natural partner in every other model: that is what
lets the page rearrange a keyboard into a mouse.

    python build.py Keyboard=keyboard.glb Mouse=mouse.stl --out page.html

Needs numpy, scipy, trimesh and pillow; dither_morph.py sets those up and calls this for you.
"""
import argparse
import base64
import json
import struct
import sys
from pathlib import Path

import numpy as np
import trimesh
from scipy.spatial import cKDTree

HERE = Path(__file__).resolve().parent
TEMPLATE = HERE.parent / "assets" / "viewer_template.html"
VIEWER_JS = HERE.parent / "assets" / "dither-morph.js"

PALETTES = {
    # background, ramp (dark -> light), accent (tint of disturbed / flying points)
    "pink":  {"background": "#f3f3f6", "ramp": ["#612835", "#864274", "#cd4e7c", "#f1b9d7"], "accent": "#61a8b1"},
    "teal":  {"background": "#f3f3f6", "ramp": ["#22323d", "#3a6277", "#61a8b1", "#a4d8dd"], "accent": "#cd4e7c"},
    "night": {"background": "#17121a", "ramp": ["#612835", "#ac629c", "#f1b9d7", "#fff4fa"], "accent": "#a4d8dd"},
    "ink":   {"background": "#ffffff", "ramp": ["#141414"], "accent": "#141414"},
    "sepia": {"background": "#f2efe6", "ramp": ["#15141a"], "accent": "#15141a"},
    "paper": {"background": "#15141a", "ramp": ["#f2efe6"], "accent": "#f2efe6"},
    "amber": {"background": "#120c08", "ramp": ["#5a2c12", "#c7895f", "#ffd9a8"], "accent": "#a4d8dd"},
}


# ---------------------------------------------------------------- loading
def load_parts(path):
    """Return a list of trimesh.Trimesh with scene transforms applied."""
    loaded = trimesh.load(str(path), process=False)
    if isinstance(loaded, trimesh.Scene):
        parts = loaded.dump(concatenate=False)
    else:
        parts = [loaded]
    parts = [p for p in parts if isinstance(p, trimesh.Trimesh) and len(p.faces) > 0]
    if not parts:
        sys.exit(f"{path}: no triangles found (point clouds and curves are not supported)")
    return parts


def luminance(rgb):
    rgb = np.asarray(rgb, dtype=np.float64)[..., :3]
    if rgb.max() > 1.0:
        rgb = rgb / 255.0
    return rgb @ np.array([0.2126, 0.7152, 0.0722])


def part_brightness(mesh, face_idx, bary):
    """Surface brightness 0..1 at each sample: texture, vertex colours or material colour."""
    n = len(face_idx)
    vis = mesh.visual
    try:
        if vis.kind == "texture":
            mat = vis.material
            factor = np.ones(3)
            img = None
            if hasattr(mat, "baseColorFactor") and mat.baseColorFactor is not None:
                f = np.asarray(mat.baseColorFactor, dtype=np.float64)
                factor = (f / 255.0 if f.max() > 1.0 else f)[:3]
            if getattr(mat, "baseColorTexture", None) is not None:
                img = mat.baseColorTexture
            elif getattr(mat, "image", None) is not None:
                img = mat.image
            if img is not None and vis.uv is not None:
                tex = np.asarray(img.convert("RGB"), dtype=np.float64) / 255.0
                uv = (vis.uv[mesh.faces[face_idx]] * bary[:, :, None]).sum(axis=1)
                u = np.mod(uv[:, 0], 1.0)
                v = np.mod(1.0 - uv[:, 1], 1.0)
                h, w = tex.shape[:2]
                px = tex[np.minimum((v * h).astype(int), h - 1), np.minimum((u * w).astype(int), w - 1)]
                return luminance(px * factor)
            if hasattr(mat, "main_color"):
                return np.full(n, float(luminance(np.asarray(mat.main_color)[:3])))
            return np.full(n, float(luminance(factor)))
        if vis.kind == "vertex":
            vc = np.asarray(vis.vertex_colors, dtype=np.float64)[:, :3]
            return luminance((vc[mesh.faces[face_idx]] * bary[:, :, None]).sum(axis=1))
        if vis.kind == "face":
            return luminance(np.asarray(vis.face_colors)[face_idx, :3])
    except Exception as exc:  # colour is a nicety; never fail the build over it
        print(f"   (colour ignored: {exc})")
    return np.full(n, 0.8)


def sample_part(mesh, count, rng):
    """Uniform random surface samples: points, normals, brightness."""
    areas = mesh.area_faces
    total = areas.sum()
    if total <= 0 or count <= 0:
        return np.zeros((0, 3)), np.zeros((0, 3)), np.zeros(0)
    face_idx = rng.choice(len(areas), size=count, p=areas / total)
    r1 = np.sqrt(rng.random(count))
    r2 = rng.random(count)
    bary = np.stack([1 - r1, r1 * (1 - r2), r1 * r2], axis=1)
    tri = mesh.vertices[mesh.faces[face_idx]]
    pts = (tri * bary[:, :, None]).sum(axis=1)

    # Smooth normals where the surface is smooth, face normals at hard edges.
    # A triangle counts as smooth only if all three of its corner normals stay close to
    # its own normal; on a box the corners point diagonally, so its faces stay flat.
    fn = mesh.face_normals[face_idx]
    corner = mesh.vertex_normals[mesh.faces[face_idx]]
    smooth = ((corner * fn[:, None, :]).sum(axis=2) > np.cos(np.radians(35))).all(axis=1)
    vn = (corner * bary[:, :, None]).sum(axis=1)
    vn /= np.maximum(np.linalg.norm(vn, axis=1, keepdims=True), 1e-9)
    normals = np.where(smooth[:, None], vn, fn)
    return pts, normals, part_brightness(mesh, face_idx, bary)


# ---------------------------------------------------------------- point set
def thin_to_even(pts, target, area, rng):
    """Pick `target` indices that are evenly spread (blue-noise like).

    Greedy removal: visit points in random order, keep a point only if no kept
    point lies within radius r. r is found by bisection so that about `target`
    survive. Even spacing matters: random samples clump, which shows as holes
    and blotches once the points are snapped to pixels.
    """
    n = len(pts)
    tree = cKDTree(pts)
    order = rng.permutation(n)
    rank = np.empty(n, dtype=np.int64)
    rank[order] = np.arange(n)

    def survivors(r):
        pairs = tree.query_pairs(r, output_type="ndarray")
        alive = np.ones(n, dtype=bool)
        if len(pairs) == 0:
            return alive
        # process pairs so the earlier-ranked point wins; iterate until stable
        a, b = pairs[:, 0], pairs[:, 1]
        first = rank[a] < rank[b]
        lo = np.where(first, a, b)   # visited earlier
        hi = np.where(first, b, a)   # visited later
        # Rounds: a point with no earlier living neighbour is certain to be kept,
        # so everything close to it goes. Repeat until no close pair is left.
        for _ in range(200):
            live = alive[lo] & alive[hi]
            if not live.any():
                break
            lo, hi = lo[live], hi[live]
            contested = np.zeros(n, dtype=bool)
            contested[hi] = True
            alive[hi[~contested[lo]]] = False
        return alive

    # densest even spacing that could hold `target` points on this much surface
    r_hi = 1.3 * np.sqrt(area / target)
    r_lo = 0.0
    best = None
    for _ in range(9):
        r = 0.5 * (r_lo + r_hi)
        alive = survivors(r)
        k = int(alive.sum())
        if k >= target:
            best = alive
            r_lo = r
            if k <= target * 1.03:
                break
        else:
            r_hi = r
    if best is None:
        best = np.ones(n, dtype=bool)
    idx = np.flatnonzero(best)
    if len(idx) > target:
        idx = rng.choice(idx, size=target, replace=False)
    return idx


def kd_order(pts):
    """Order points by recursive median splits along x, y, z, x, ...

    Two models ordered this way are matched half to half, quarter to quarter and
    so on: the left-bottom-front eighth of one flows to the same eighth of the
    other. Neighbours stay neighbours, so a morph reads as the shape rearranging
    itself rather than as a random swarm.
    """
    n = len(pts)
    order = np.arange(n)
    stack = [(0, n, 0)]
    while stack:
        lo, hi, depth = stack.pop()
        if hi - lo <= 1:
            continue
        mid = (lo + hi) // 2
        seg = order[lo:hi]
        part = np.argpartition(pts[seg, depth % 3], mid - lo)
        order[lo:hi] = seg[part]
        stack.append((lo, mid, depth + 1))
        stack.append((mid, hi, depth + 1))
    return order


def build_points(path, count, zup, oversample, seed):
    rng = np.random.default_rng(seed)
    parts = load_parts(path)
    areas = np.array([p.area for p in parts])
    if areas.sum() <= 0:
        sys.exit(f"{path}: mesh has no surface area")
    raw = int(count * oversample)
    per = np.maximum((raw * areas / areas.sum()).astype(int), 1)
    P, N, L = [], [], []
    for mesh, k in zip(parts, per):
        p, n, l = sample_part(mesh, int(k), rng)
        P.append(p); N.append(n); L.append(l)
    P = np.concatenate(P); N = np.concatenate(N); L = np.concatenate(L)

    if zup:  # Z-up file -> Y-up page
        P = P[:, [0, 2, 1]] * np.array([1, 1, -1.0])
        N = N[:, [0, 2, 1]] * np.array([1, 1, -1.0])

    # fit into the unit sphere, centred on the bounding box
    centre = 0.5 * (P.max(axis=0) + P.min(axis=0))
    P = P - centre
    fit = 1.0 / max(np.linalg.norm(P, axis=1).max(), 1e-9)
    P *= fit

    keep = thin_to_even(P, count, float(areas.sum()) * fit * fit, rng)
    if len(keep) < count:  # very small meshes: top up with leftovers
        rest = np.setdiff1d(np.arange(len(P)), keep)
        keep = np.concatenate([keep, rng.choice(rest, size=count - len(keep), replace=len(rest) < count - len(keep))])
    P, N, L = P[keep], N[keep], L[keep]

    order = kd_order(P)
    P, N, L = P[order], N[order], L[order]

    # 12 bytes per point: int16 xyz, int8 normal xyz, uint8 brightness, 2 spare
    rec = np.zeros(count, dtype=[("p", "<i2", 3), ("n", "i1", 3), ("l", "u1"), ("pad", "u1", 2)])
    rec["p"] = np.clip(np.round(P * 32767), -32767, 32767)
    rec["n"] = np.clip(np.round(N * 127), -127, 127)
    rec["l"] = np.clip(np.round(L * 255), 0, 255)
    tris = sum(len(p.faces) for p in parts)
    return rec.tobytes(), tris


# ---------------------------------------------------------------- main
def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("models", nargs="+", help="Label=path/to/mesh  (or just a path; the label is the file name)")
    ap.add_argument("--out", required=True, help="output .html")
    ap.add_argument("--points", type=int, default=150000, help="points per model (default 150000)")
    ap.add_argument("--zup", nargs="*", default=[], help="labels of models whose file is Z-up (most STL / CAD); 'all' for every model")
    ap.add_argument("--palette", default="ink", help=f"one of {', '.join(PALETTES)}")
    ap.add_argument("--background", help="override background colour (#hex or 'transparent')")
    ap.add_argument("--ramp", help="override ramp: comma separated #hex, dark to light (1 colour = 1-bit)")
    ap.add_argument("--accent", help="override accent colour (#hex)")
    ap.add_argument("--title", default="Dither morph")
    ap.add_argument("--embed", help="also write a folder for putting it inside an existing site: dither-morph.js, the models as a .dm file, and example.html")
    ap.add_argument("--config", help="JSON of extra viewer settings, e.g. '{\"pixel\":4,\"autoCycle\":6}'")
    ap.add_argument("--oversample", type=float, default=4.0, help="raw samples per kept point (evenness; default 4)")
    ap.add_argument("--seed", type=int, default=7)
    args = ap.parse_args()

    if args.palette not in PALETTES:
        sys.exit(f"unknown palette '{args.palette}'; choose from {', '.join(PALETTES)}")
    cfg = dict(PALETTES[args.palette])
    if args.background: cfg["background"] = args.background
    if args.ramp: cfg["ramp"] = [c.strip() for c in args.ramp.split(",") if c.strip()]
    if args.accent: cfg["accent"] = args.accent
    if args.config: cfg.update(json.loads(args.config))

    models = []
    for spec in args.models:
        label, _, path = spec.partition("=") if "=" in spec else (Path(spec).stem, "", spec)
        path = Path(path)
        if not path.exists():
            sys.exit(f"not found: {path}")
        print(f"{label}: sampling {args.points} points from {path.name} ...", flush=True)
        zup = "all" in args.zup or label in args.zup
        blob, tris = build_points(path, args.points, zup, args.oversample, args.seed)
        print(f"   {tris} triangles -> {len(blob) // 12} points")
        models.append({"label": label, "blob": blob})

    js = VIEWER_JS.read_text(encoding="utf-8")

    # 1. the standalone page: viewer and models inside one file
    payload = {"count": args.points, "config": cfg,
               "models": [{"label": m["label"], "data": base64.b64encode(m["blob"]).decode("ascii")} for m in models]}
    html = TEMPLATE.read_text(encoding="utf-8")
    html = (html.replace("__TITLE__", args.title)
                .replace("__PAYLOAD__", json.dumps(payload, separators=(",", ":")).replace("</", "<\\/"))
                .replace("__JS__", js.replace("</script", "<\\/script")))   # a closing tag inside the script would end it early
    out = Path(args.out)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(html, encoding="utf-8")
    print(f"wrote {out}  ({out.stat().st_size / 1e6:.1f} MB, {len(models)} model(s))")

    # 2. the embed folder: the same viewer as a script, the models as a compact binary file
    if args.embed:
        folder = Path(args.embed)
        folder.mkdir(parents=True, exist_ok=True)
        (folder / "dither-morph.js").write_text(js, encoding="utf-8")
        head = json.dumps({"count": args.points, "config": cfg, "labels": [m["label"] for m in models]},
                          separators=(",", ":")).encode("utf-8")
        head += b" " * (-(8 + len(head)) % 4)          # keep the point data 4-byte aligned
        data = folder / (out.stem + ".dm")
        data.write_bytes(b"DMF1" + struct.pack("<I", len(head)) + head + b"".join(m["blob"] for m in models))
        (folder / "example.html").write_text(EXAMPLE.replace("__TITLE__", args.title).replace("__DATA__", data.name), encoding="utf-8")
        print(f"wrote {folder}  (dither-morph.js {len(js) / 1e3:.0f} KB, {data.name} {data.stat().st_size / 1e6:.1f} MB, example.html)")


EXAMPLE = """<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>__TITLE__</title>
<style>
  body { margin: 0; font: 16px/1.5 system-ui, sans-serif; color: #141414; }
  main { max-width: 66ch; margin: 0 auto; padding: 48px 16px; }
  dither-morph { height: 70vh; }
</style>
</head>
<body>
<main>
  <h1>__TITLE__</h1>
  <p>This is an ordinary page with the object placed in it. Copy the two marked lines into your own page.
     Open this file through a web server (a page opened straight from disk cannot load the data file).</p>
</main>

<!-- 1. once per page, anywhere -->
<script src="dither-morph.js"></script>

<!-- 2. where the object should appear; size it with CSS like an image -->
<dither-morph src="__DATA__" background="transparent"></dither-morph>

<main>
  <p>Text carries on below it.</p>
</main>
</body>
</html>
"""

if __name__ == "__main__":
    main()
