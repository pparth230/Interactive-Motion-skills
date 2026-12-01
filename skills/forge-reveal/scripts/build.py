"""forge-reveal build: 3D meshes -> one self-contained interactive reveal HTML page
(plus an embeddable <forge-reveal> web component bundle).

Each mesh is grounded on the studio floor (y = 0), simplified to a clean triangle
budget with crease-preserving normals, baked with multi-scale voxel-cone ambient
occlusion, and paired with:
  1. structural feature & contour wireframe edges,
  2. clustered surface sintering sparks, and
  3. 3D axis-aligned Manhattan CAD trace hairlines with glowing terminal tips.

    python build.py Forklift=forklift.glb --out page.html

Needs numpy, scipy, trimesh and pillow; forge_reveal.py sets those up automatically.
"""
import argparse
import base64
import json
import struct
import sys
from pathlib import Path

import numpy as np
import trimesh
from scipy import ndimage as ndi
from scipy.spatial import cKDTree

HERE = Path(__file__).resolve().parent
TEMPLATE = HERE.parent / "assets" / "viewer_template.html"
VIEWER_JS = HERE.parent / "assets" / "forge-reveal.js"

PALETTES = {
    # background (studio sky/vignette), floor, clay (lit solid colour), ember (frontier core/glow), trace (cooled CAD lines)
    "ember":   {"background": "#040507", "floor": "#364049", "clay": "#eef2f6", "ember": "#ff5508", "trace": "#dde6f0"},
    "plasma":  {"background": "#04060b", "floor": "#253244", "clay": "#eef2f7", "ember": "#2484ff", "trace": "#cce4ff"},
    "gold":    {"background": "#060504", "floor": "#352f28", "clay": "#f2efe8", "ember": "#ff9d14", "trace": "#efe4cf"},
    "crimson": {"background": "#060406", "floor": "#362830", "clay": "#f0edf2", "ember": "#ff2442", "trace": "#f2d8de"},
    "emerald": {"background": "#040706", "floor": "#233630", "clay": "#eaf2ee", "ember": "#12d67e", "trace": "#ccf5e2"},
    "studio":  {"background": "#f2f4f7", "floor": "#d9dfe7", "clay": "#2a2f36", "ember": "#ff5000", "trace": "#4a5565"},
}


# ---------------------------------------------------------------- loading & mesh prep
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


def extract_vertex_rgb(mesh):
    """Return per-vertex RGB float32 in 0..1 from texture, vertex colour, or material."""
    n = len(mesh.vertices)
    vis = mesh.visual
    try:
        if vis.kind == "texture":
            mat = vis.material
            factor = np.ones(3, dtype=np.float32)
            img = None
            if hasattr(mat, "baseColorFactor") and mat.baseColorFactor is not None:
                f = np.asarray(mat.baseColorFactor, dtype=np.float32)
                factor = (f / 255.0 if f.max() > 1.0 else f)[:3]
            if getattr(mat, "baseColorTexture", None) is not None:
                img = mat.baseColorTexture
            elif getattr(mat, "image", None) is not None:
                img = mat.image
            if img is not None and vis.uv is not None and len(vis.uv) == n:
                tex = np.asarray(img.convert("RGB"), dtype=np.float32) / 255.0
                u = np.mod(vis.uv[:, 0], 1.0)
                v = np.mod(1.0 - vis.uv[:, 1], 1.0)
                h, w = tex.shape[:2]
                px = tex[np.minimum((v * h).astype(int), h - 1), np.minimum((u * w).astype(int), w - 1)]
                return np.clip(px * factor, 0.0, 1.0)
            if hasattr(mat, "main_color"):
                c = np.asarray(mat.main_color, dtype=np.float32)[:3]
                if c.max() > 1.0:
                    c /= 255.0
                return np.tile(np.clip(c, 0.0, 1.0), (n, 1))
            return np.tile(np.clip(factor, 0.0, 1.0), (n, 1))
        if vis.kind == "vertex":
            vc = np.asarray(vis.vertex_colors, dtype=np.float32)[:, :3]
            if vc.max() > 1.0:
                vc /= 255.0
            return np.clip(vc, 0.0, 1.0)
        if vis.kind == "face":
            fc = np.asarray(vis.face_colors, dtype=np.float32)[:, :3]
            if fc.max() > 1.0:
                fc /= 255.0
            out = np.full((n, 3), 0.88, dtype=np.float32)
            out[mesh.faces.ravel()] = np.repeat(fc, 3, axis=0)
            return np.clip(out, 0.0, 1.0)
    except Exception as exc:
        print(f"   (colour ignored: {exc})")
    return np.full((n, 3), 0.90, dtype=np.float32)


def combine_parts(parts, zup=False, turn_deg=0.0):
    V, F, C = [], [], []
    offset = 0
    for p in parts:
        v = np.asarray(p.vertices, dtype=np.float64)
        f = np.asarray(p.faces, dtype=np.int64)
        c = extract_vertex_rgb(p)
        V.append(v)
        F.append(f + offset)
        C.append(c)
        offset += len(v)
    V = np.concatenate(V, axis=0)
    F = np.concatenate(F, axis=0)
    C = np.concatenate(C, axis=0)

    if zup:
        V = V[:, [0, 2, 1]] * np.array([1.0, 1.0, -1.0])
    if turn_deg:
        a = np.radians(turn_deg)
        co, si = np.cos(a), np.sin(a)
        R = np.array([[co, 0.0, si], [0.0, 1.0, 0.0], [-si, 0.0, co]])
        V = V @ R.T

    # Ground on y = 0, centre horizontally in X and Z, fit longest span to 1.60 units
    pmin = V.min(axis=0)
    pmax = V.max(axis=0)
    span = max(float((pmax - pmin).max()), 1e-9)
    scale = 1.60 / span
    cx = 0.5 * (pmin[0] + pmax[0])
    cz = 0.5 * (pmin[2] + pmax[2])
    V[:, 0] = (V[:, 0] - cx) * scale
    V[:, 1] = (V[:, 1] - pmin[1]) * scale
    V[:, 2] = (V[:, 2] - cz) * scale
    return V, F, C


def taubin_fair(V, F, iters=5, lam=0.46, mu=-0.49):
    """Volume-preserving Taubin smoothing on dense marching-cubes regions (preserves sharp CAD primitives)."""
    n = len(V)
    u = np.concatenate([F[:, 0], F[:, 1], F[:, 2], F[:, 1], F[:, 2], F[:, 0]])
    v = np.concatenate([F[:, 1], F[:, 2], F[:, 0], F[:, 0], F[:, 1], F[:, 2]])
    elen = np.linalg.norm(V[u] - V[v], axis=1)
    max_elen = np.zeros(n, dtype=np.float64)
    np.maximum.at(max_elen, u, elen)
    # Only fair dense uniform marching-cubes vertices; freeze long-edged CAD / hard-surface primitives
    mask = (max_elen < 0.035)[:, None]
    deg = np.maximum(np.bincount(u, minlength=n).astype(np.float64), 1.0)[:, None]
    P = V.copy()
    buf = np.zeros_like(P)
    for _ in range(iters):
        for step in (lam, mu):
            buf.fill(0.0)
            np.add.at(buf, u, P[v])
            P = np.where(mask, P + step * (buf / deg - P), P)
    return P


def simplify_clustered(V, F, C, target_faces):
    """Clean Quadric Error Metric (QEM) mesh decimation via fast_simplification (with grid fallback)."""
    # Weld identical vertices first so marching-cubes / STL soup forms a watertight manifold
    quant = np.round(V * 65536.0).astype(np.int64)
    _, inv, counts = np.unique(quant, axis=0, return_inverse=True, return_counts=True)
    if len(counts) < len(V):
        Vw = np.zeros((len(counts), 3), dtype=np.float64)
        Cw = np.zeros((len(counts), 3), dtype=np.float32)
        np.add.at(Vw, inv, V)
        np.add.at(Cw, inv, C)
        Vw /= counts[:, None]
        Cw /= counts[:, None]
        Fw = inv[F]
        nondeg = (Fw[:, 0] != Fw[:, 1]) & (Fw[:, 1] != Fw[:, 2]) & (Fw[:, 2] != Fw[:, 0])
        V, F, C = Vw, Fw[nondeg], Cw

    # Smooth out marching-cubes staircase artifacts on dense AI-reconstructed meshes (>150k tris)
    if len(F) > 150000:
        V = taubin_fair(V, F, iters=6)

    if len(F) <= target_faces * 1.08:
        return V, F, C

    # Primary: Garland-Heckbert Quadric Error Metric decimation via fast_simplification
    try:
        import fast_simplification
        v_dec, f_dec = fast_simplification.simplify(
            np.ascontiguousarray(V, dtype=np.float32),
            np.ascontiguousarray(F, dtype=np.int32),
            target_count=int(target_faces),
        )
        if len(f_dec) >= min(len(F), target_faces) * 0.25:
            tree = cKDTree(V)
            _, idx = tree.query(v_dec, k=1)
            return np.asarray(v_dec, dtype=np.float64), np.asarray(f_dec, dtype=np.int64), C[idx]
    except Exception as exc:
        print(f"   (quadric decimation unavailable, falling back to clustering: {exc})")

    # Pure-NumPy adaptive grid vertex clustering with feature-normal weighting
    pmin = V.min(axis=0)
    span = float((V.max(axis=0) - pmin).max())
    lo, hi = span / 900.0, span / 28.0
    best = None

    for _ in range(11):
        cell = 0.5 * (lo + hi)
        ijk = np.floor((V - pmin) / cell).astype(np.int64)
        key = ijk[:, 0] * 73856093 ^ ijk[:, 1] * 19349663 ^ ijk[:, 2] * 83492791
        # Exact grouping via lexsort on ijk
        _, inv = np.unique(ijk, axis=0, return_inverse=True)
        f_new = inv[F]
        keep = (f_new[:, 0] != f_new[:, 1]) & (f_new[:, 1] != f_new[:, 2]) & (f_new[:, 2] != f_new[:, 0])
        nf = int(keep.sum())
        best = (inv, f_new[keep], cell)
        if nf > target_faces:
            lo = cell
        else:
            hi = cell
        if abs(nf - target_faces) <= target_faces * 0.06:
            break

    inv, f_keep, _ = best
    n_verts = int(inv.max()) + 1
    cnt = np.bincount(inv, minlength=n_verts).astype(np.float64)
    cnt = np.maximum(cnt, 1.0)
    Vn = np.zeros((n_verts, 3), dtype=np.float64)
    Cn = np.zeros((n_verts, 3), dtype=np.float32)
    for d in range(3):
        Vn[:, d] = np.bincount(inv, weights=V[:, d], minlength=n_verts) / cnt
        Cn[:, d] = np.bincount(inv, weights=C[:, d], minlength=n_verts) / cnt

    # Deduplicate folded triangles
    fsort = np.sort(f_keep, axis=1)
    _, uniq_idx = np.unique(fsort, axis=0, return_index=True)
    f_keep = f_keep[np.sort(uniq_idx)]
    return Vn, f_keep, Cn


def split_crease_normals(V, F, C, crease_deg=38.0):
    """Compute smooth vertex normals on curved surfaces while keeping crisp hard edges > crease_deg."""
    e1 = V[F[:, 1]] - V[F[:, 0]]
    e2 = V[F[:, 2]] - V[F[:, 0]]
    fn = np.cross(e1, e2)
    area2 = np.linalg.norm(fn, axis=1, keepdims=True)
    valid = (area2[:, 0] > 1e-12)
    F = F[valid]
    fn = fn[valid] / np.maximum(area2[valid], 1e-12)

    # Area-weighted smooth vertex normals
    vn = np.zeros_like(V)
    w_fn = fn * area2[valid]
    np.add.at(vn, F[:, 0], w_fn)
    np.add.at(vn, F[:, 1], w_fn)
    np.add.at(vn, F[:, 2], w_fn)
    vn_len = np.linalg.norm(vn, axis=1, keepdims=True)
    vn = np.where(vn_len > 1e-12, vn / np.maximum(vn_len, 1e-12), np.array([0.0, 1.0, 0.0]))

    cos_thr = np.cos(np.radians(crease_deg))
    corner_vn = vn[F]  # (M, 3, 3)
    dots = (corner_vn * fn[:, None, :]).sum(axis=2)  # (M, 3)
    sharp = dots < cos_thr  # corners needing hard face normal

    # Also measure per-vertex curvature/edge prominence (how much face normals diverge)
    diverge = np.clip(1.0 - dots, 0.0, 1.0)
    vert_curv = np.zeros(len(V), dtype=np.float32)
    np.maximum.at(vert_curv, F, diverge)

    if not sharp.any():
        return V, F, vn, C, np.clip(vert_curv * 1.8, 0.0, 1.0)

    # Split only sharp corners so smooth regions stay indexed & compact
    F_out = F.copy()
    n_sharp = int(sharp.sum())
    si_f, si_c = np.nonzero(sharp)
    orig_v = F[si_f, si_c]
    V_ext = np.concatenate([V, V[orig_v]], axis=0)
    N_ext = np.concatenate([vn, fn[si_f]], axis=0)
    C_ext = np.concatenate([C, C[orig_v]], axis=0)
    curv_ext = np.concatenate([
        np.clip(vert_curv * 1.6, 0.0, 1.0),
        np.full(n_sharp, 0.85, dtype=np.float32)
    ])
    F_out[si_f, si_c] = np.arange(len(V), len(V) + n_sharp, dtype=np.int64)
    return V_ext, F_out, N_ext, C_ext, curv_ext


# ---------------------------------------------------------------- voxel-cone studio AO
def bake_voxel_ao(V, N, F, grid_res=88):
    """Multi-scale 3D voxel-cone ambient occlusion + studio floor contact shadow.

    Runs in ~0.12 s in pure NumPy/SciPy and gives smooth, noise-free architectural
    cavity & undercarriage shading on untextured 3D reconstructions.
    """
    pmin = V.min(axis=0) - 0.12
    pmax = V.max(axis=0) + 0.12
    span = float((pmax - pmin).max())
    voxel = span / (grid_res - 3)

    # Rasterize triangle centroids + edge midpoints weighted by triangle area into 3D density volume
    v0, v1, v2 = V[F[:, 0]], V[F[:, 1]], V[F[:, 2]]
    areas = 0.5 * np.linalg.norm(np.cross(v1 - v0, v2 - v0), axis=1)
    samples = np.concatenate([
        (v0 + v1 + v2) / 3.0,
        0.5 * (v0 + v1),
        0.5 * (v1 + v2),
        0.5 * (v2 + v0),
    ], axis=0)
    weights = np.tile(areas * 0.25, 4) / max(voxel * voxel, 1e-9)

    ijk = np.clip(np.floor((samples - pmin) / voxel).astype(np.int32), 0, grid_res - 1)
    vol = np.zeros((grid_res, grid_res, grid_res), dtype=np.float32)
    np.add.at(vol, (ijk[:, 0], ijk[:, 1], ijk[:, 2]), weights.astype(np.float32))
    vol = np.minimum(vol, 3.5)

    # 3 filtered mip scales (near crevice, mid body, broad studio)
    b1 = ndi.gaussian_filter(vol, sigma=0.85)
    b2 = ndi.gaussian_filter(vol, sigma=2.1)
    b3 = ndi.gaussian_filter(vol, sigma=4.8)

    def trilinear(grid, pts):
        g = (pts - pmin) / voxel
        g0 = np.clip(np.floor(g).astype(np.int32), 0, grid_res - 2)
        f = np.clip(g - g0, 0.0, 1.0).astype(np.float32)
        x0, y0, z0 = g0[:, 0], g0[:, 1], g0[:, 2]
        fx, fy, fz = f[:, 0], f[:, 1], f[:, 2]
        c000 = grid[x0, y0, z0];       c100 = grid[x0 + 1, y0, z0]
        c010 = grid[x0, y0 + 1, z0];   c110 = grid[x0 + 1, y0 + 1, z0]
        c001 = grid[x0, y0, z0 + 1];   c101 = grid[x0 + 1, y0, z0 + 1]
        c011 = grid[x0, y0 + 1, z0 + 1]; c111 = grid[x0 + 1, y0 + 1, z0 + 1]
        c00 = c000 * (1 - fx) + c100 * fx
        c10 = c010 * (1 - fx) + c110 * fx
        c01 = c001 * (1 - fx) + c101 * fx
        c11 = c011 * (1 - fx) + c111 * fx
        c0 = c00 * (1 - fy) + c10 * fy
        c1 = c01 * (1 - fy) + c11 * fy
        return c0 * (1 - fz) + c1 * fz

    # Build orthonormal tangent frame around N for 7-cone hemisphere march
    up = np.where(np.abs(N[:, 1:2]) < 0.9, np.array([[0.0, 1.0, 0.0]]), np.array([[1.0, 0.0, 0.0]]))
    T = np.cross(up, N)
    T /= np.maximum(np.linalg.norm(T, axis=1, keepdims=True), 1e-9)
    B = np.cross(N, T)

    occ = np.zeros(len(V), dtype=np.float32)
    cones = [(0.0, 0.0, 1.0, 0.22)]
    for k in range(6):
        ang = k * np.pi / 3.0
        cones.append((np.cos(ang) * 0.72, np.sin(ang) * 0.72, 0.69, 0.13))

    for cx, cy, cz, w in cones:
        d = cx * T + cy * B + cz * N
        d1 = trilinear(b1, V + d * (voxel * 1.9))
        d2 = trilinear(b2, V + d * (voxel * 4.6))
        d3 = trilinear(b3, V + d * (voxel * 10.5))
        occ += w * (1.0 - np.exp(-(0.55 * d1 + 0.85 * d2 + 1.15 * d3)))

    # Floor plane y = 0 hemisphere bounce occlusion (darkens underside near floor contact)
    down = np.clip(-N[:, 1], 0.0, 1.0)
    near_floor = np.exp(-np.maximum(V[:, 1], 0.0) / 0.16)
    floor_occ = near_floor * (0.28 + 0.52 * down)

    ao = np.clip((1.0 - 0.82 * occ) * (1.0 - 0.55 * floor_occ), 0.06, 1.0)
    return ao


# ---------------------------------------------------------------- structural lag, wires, sparks & CAD traces
def compute_structural_lag(V, rng):
    """Quantized 3D micro-brick hash so mechanical panels/ribs crystallize with subtle technical stagger."""
    # Multi-scale spatial block hash
    c1 = np.floor((V + 2.0) / 0.085).astype(np.int64)
    c2 = np.floor((V + 2.0) / 0.24).astype(np.int64)
    h1 = ((c1[:, 0] * 73856093) ^ (c1[:, 1] * 19349663) ^ (c1[:, 2] * 83492791)) & 0xFFFF
    h2 = ((c2[:, 0] * 49979693) ^ (c2[:, 1] * 86028121) ^ (c2[:, 2] * 32452843)) & 0xFFFF
    return (0.55 * (h1 / 65535.0) + 0.45 * (h2 / 65535.0)).astype(np.float32)


def build_wireframe(V, F, N, lag, max_edges, rng):
    """Extract sharp feature edges + structural contour wireframe edges for the molten skeleton pass."""
    # Weld positions to find true topological adjacency across split crease vertices
    quant = np.round(V * 16384.0).astype(np.int64)
    Vq, inv = np.unique(quant, axis=0, return_inverse=True)
    Vn = V[np.unique(quant, axis=0, return_index=True)[1]] if False else None
    # Map unique welded vertex -> representative original vertex
    _, rep_idx = np.unique(quant, axis=0, return_index=True)
    Fw = inv[F]

    e1 = V[F[:, 1]] - V[F[:, 0]]
    e2 = V[F[:, 2]] - V[F[:, 0]]
    fn = np.cross(e1, e2)
    fn /= np.maximum(np.linalg.norm(fn, axis=1, keepdims=True), 1e-12)

    # All 3 directed half-edges per triangle
    he_a = np.concatenate([Fw[:, 0], Fw[:, 1], Fw[:, 2]])
    he_b = np.concatenate([Fw[:, 1], Fw[:, 2], Fw[:, 0]])
    he_f = np.tile(np.arange(len(F)), 3)

    u = np.minimum(he_a, he_b)
    v = np.maximum(he_a, he_b)
    keep = u != v
    u, v, he_f = u[keep], v[keep], he_f[keep]

    order = np.lexsort((v, u))
    u, v, he_f = u[order], v[order], he_f[order]

    same = (u[1:] == u[:-1]) & (v[1:] == v[:-1])
    pair_idx = np.flatnonzero(same)

    # Dihedral angle between paired faces
    dots = (fn[he_f[pair_idx]] * fn[he_f[pair_idx + 1]]).sum(axis=1)
    crease_strength = np.clip((0.965 - dots) / 0.65, 0.0, 1.0)  # > ~15 deg starts glowing strongly

    # Boundary edges (unpaired)
    paired_mask = np.zeros(len(u), dtype=bool)
    paired_mask[pair_idx] = True
    paired_mask[pair_idx + 1] = True
    bnd_idx = np.flatnonzero(~paired_mask)

    cand_u = np.concatenate([u[pair_idx], u[bnd_idx]])
    cand_v = np.concatenate([v[pair_idx], v[bnd_idx]])
    cand_f = np.concatenate([he_f[pair_idx], he_f[bnd_idx]])
    cand_w = np.concatenate([crease_strength, np.ones(len(bnd_idx), dtype=np.float32)])

    pa = V[rep_idx[cand_u]]
    pb = V[rep_idx[cand_v]]
    lengths = np.linalg.norm(pb - pa, axis=1)

    # Score edges: sharp mechanical creases first, plus clean structural lattice edges aligned with contour slices
    mid = 0.5 * (pa + pb)
    contour = (
        (np.abs(np.mod(mid[:, 0] * 14.0, 1.0) - 0.5) > 0.40) |
        (np.abs(np.mod(mid[:, 1] * 14.0, 1.0) - 0.5) > 0.40) |
        (np.abs(np.mod(mid[:, 2] * 14.0, 1.0) - 0.5) > 0.40)
    ).astype(np.float32)

    score = cand_w * 2.5 + contour * 0.55 + rng.random(len(cand_u)) * 0.28
    # Skip tiny sliver edges unless they are strong creases
    score *= np.where(lengths > 0.003, 1.0, 0.25)

    if len(score) > max_edges:
        pick = np.argpartition(score, -max_edges)[-max_edges:]
    else:
        pick = np.arange(len(score))

    ia = rep_idx[cand_u[pick]]
    ib = rep_idx[cand_v[pick]]
    ef = cand_f[pick]
    ew = np.clip(0.32 + 0.68 * cand_w[pick], 0.25, 1.0)
    elag_f = 0.5 * (lag[ia] + lag[ib])

    # Subdivide long CAD edges (> 0.085 units) so vertex-shader frontier falloff stays tightly localized
    p0_raw, p1_raw = V[ia], V[ib]
    seg_lens = np.linalg.norm(p1_raw - p0_raw, axis=1)
    n_sub = np.clip(np.ceil(seg_lens / 0.085).astype(np.int32), 1, 24)

    rep_p0 = np.repeat(p0_raw, n_sub, axis=0)
    rep_d = np.repeat(p1_raw - p0_raw, n_sub, axis=0)
    rep_n = np.repeat(n_sub, n_sub)
    # Local step index 0 .. n_sub-1 within each subdivided edge
    starts = np.repeat(np.cumsum(n_sub) - n_sub, n_sub)
    k_step = np.arange(len(rep_n)) - starts
    t0 = (k_step / rep_n)[:, None]
    t1 = ((k_step + 1) / rep_n)[:, None]

    sub_a = rep_p0 + rep_d * t0
    sub_b = rep_p0 + rep_d * t1
    sub_nrm = np.repeat(fn[ef], n_sub, axis=0)
    sub_w = np.clip(np.round(np.repeat(ew, n_sub) * 255), 1, 255).astype(np.uint8)
    sub_lag = np.clip(np.round(np.repeat(elag_f, n_sub) * 255), 0, 255).astype(np.uint8)
    sub_rnd = rng.integers(0, 256, size=len(rep_n), dtype=np.uint8)

    n_seg = len(rep_n)
    out = np.zeros(n_seg * 2, dtype=[("p", "<i2", 3), ("n", "i1", 3), ("w", "u1"), ("lag", "u1"), ("rnd", "u1")])
    out["p"][0::2] = np.clip(np.round((sub_a / 2.0) * 32767), -32767, 32767)
    out["p"][1::2] = np.clip(np.round((sub_b / 2.0) * 32767), -32767, 32767)
    out["n"][0::2] = np.clip(np.round(sub_nrm * 127), -127, 127)
    out["n"][1::2] = np.clip(np.round(sub_nrm * 127), -127, 127)
    out["w"][0::2] = sub_w
    out["w"][1::2] = sub_w
    out["lag"][0::2] = sub_lag
    out["lag"][1::2] = sub_lag
    out["rnd"][0::2] = sub_rnd
    out["rnd"][1::2] = sub_rnd
    return out.tobytes(), n_seg


def build_sparks(V, F, count, rng):
    """Sample surface spark points clustered into natural glowing pockets & ridges."""
    v0, v1, v2 = V[F[:, 0]], V[F[:, 1]], V[F[:, 2]]
    cross = np.cross(v1 - v0, v2 - v0)
    areas = 0.5 * np.linalg.norm(cross, axis=1)
    total = areas.sum()
    if total <= 0 or count <= 0:
        return b"", 0
    fn = cross / np.maximum(2.0 * areas[:, None], 1e-12)

    fidx = rng.choice(len(areas), size=count, p=areas / total)
    r1 = np.sqrt(rng.random(count))
    r2 = rng.random(count)
    bary = np.stack([1.0 - r1, r1 * (1.0 - r2), r1 * r2], axis=1)
    pts = v0[fidx] * bary[:, 0:1] + v1[fidx] * bary[:, 1:2] + v2[fidx] * bary[:, 2:3]
    nrms = fn[fidx]

    # Spatial 3D wave cluster value so pockets of sparks flare into flower-like ember bursts (like Frame 1 & 2)
    cl = (
        np.sin(pts[:, 0] * 13.7 + 0.8) * np.cos(pts[:, 1] * 15.1 - 0.4) +
        np.sin(pts[:, 2] * 14.3 + 1.9) * 0.65
    )
    cl = np.clip(0.5 + 0.35 * cl, 0.0, 1.0)
    bright = np.power(rng.random(count), 1.8)  # mix of fine dust and bright hero sparks

    rec = np.zeros(count, dtype=[("p", "<i2", 3), ("n", "i1", 3), ("cl", "u1"), ("br", "u1"), ("sd", "u1")])
    rec["p"] = np.clip(np.round((pts / 2.0) * 32767), -32767, 32767)
    rec["n"] = np.clip(np.round(nrms * 127), -127, 127)
    rec["cl"] = np.clip(np.round(cl * 255), 0, 255)
    rec["br"] = np.clip(np.round((0.18 + 0.82 * bright) * 255), 1, 255)
    rec["sd"] = rng.integers(0, 256, size=count, dtype=np.uint8)
    return rec.tobytes(), count


def build_cad_traces(V, N, curv, n_traces, rng):
    """Generate 3D orthogonal Manhattan CAD trace hairlines, L-corners, '+' fiducials & vertical spark streaks.

    Matches the signature architectural/circuit linework extending around the frontier AND faintly
    lingering with glowing pinprick ember tips on the revealed model.
    """
    # Prefer ridge/silhouette/feature vertices as trace anchors
    weights = 0.15 + curv * 1.85
    weights /= weights.sum()
    center = np.array([0.0, 0.5 * V[:, 1].max(), 0.0])

    seg_p0, seg_p1 = [], []
    seg_anc, seg_a0, seg_a1 = [], [], []
    seg_kind, seg_seed, seg_tip0, seg_tip1 = [], [], [], []

    def add_seg(p0, p1, anc, a0, a1, kind, seed, tip0=0, tip1=0):
        seg_p0.append(p0)
        seg_p1.append(p1)
        seg_anc.append(anc)
        seg_a0.append(a0)
        seg_a1.append(a1)
        seg_kind.append(kind)
        seg_seed.append(seed)
        seg_tip0.append(tip0)
        seg_tip1.append(tip1)

    anchors_idx = rng.choice(len(V), size=n_traces, p=weights)
    for idx in anchors_idx:
        anc = V[idx].copy()
        nrm = N[idx].copy()
        out_dir = anc - center
        out_dir[1] = max(out_dir[1], 0.05)
        seed = int(rng.integers(0, 256))

        # 18% of traces are persistent cool-white CAD hairlines (kind=1) that linger softly after reveal
        kind = 1 if rng.random() < 0.18 else 0
        n_steps = int(rng.choice([2, 3, 4], p=[0.35, 0.45, 0.20]))

        # Choose initial Manhattan axis outward from surface
        abs_d = np.abs(nrm) + 0.35 * np.abs(out_dir) + rng.random(3) * 0.25
        # Strong bias toward crisp horizontal (Z/X) and vertical (+Y) architectural runs
        abs_d[1] *= 1.25
        abs_d[2] *= 1.35
        axis = int(np.argmax(abs_d))

        cur = anc.copy()
        pts = [cur.copy()]
        prev_axis = -1
        scale_len = 0.85 if kind == 1 else 1.0

        for s in range(n_steps):
            if s > 0:
                choices = [a for a in (0, 1, 2) if a != prev_axis]
                # Favour horizontal-vertical L-steps
                probs = [0.45 if a != 0 else 0.30 for a in choices]
                probs = np.array(probs) / sum(probs)
                axis = int(rng.choice(choices, p=probs))
            prev_axis = axis

            # Outward sign along chosen axis
            if axis == 1:
                sgn = 1.0 if (anc[1] > 0.22 or rng.random() < 0.82) else -1.0
            else:
                ref = out_dir[axis] if abs(out_dir[axis]) > 0.06 else nrm[axis]
                sgn = 1.0 if ref >= 0 else -1.0
                if rng.random() < 0.18:
                    sgn = -sgn

            # Long sleek architectural horizontal runs on first/last segment, crisp short jogs between
            if s == n_steps - 1 and axis != 1:
                step_len = rng.uniform(0.10, 0.38) * scale_len
            elif s == 0:
                step_len = rng.uniform(0.05, 0.22) * scale_len
            else:
                step_len = rng.uniform(0.03, 0.14) * scale_len

            nxt = cur.copy()
            nxt[axis] += sgn * step_len
            nxt[1] = max(nxt[1], 0.018)  # keep traces cleanly above studio floor
            nxt = np.clip(nxt, -1.92, 1.92)
            pts.append(nxt)
            cur = nxt

        # Compute cumulative arc fractions 0..1
        dists = [0.0]
        for k in range(1, len(pts)):
            dists.append(dists[-1] + float(np.linalg.norm(pts[k] - pts[k - 1])))
        tot = max(dists[-1], 1e-6)

        for k in range(len(pts) - 1):
            a0 = int(round(255 * dists[k] / tot))
            a1 = int(round(255 * dists[k + 1] / tot))
            is_end = (k == len(pts) - 2)
            is_corner = (k > 0 and rng.random() < 0.30)
            add_seg(pts[k], pts[k + 1], anc, a0, a1, kind, seed,
                    tip0=(140 if is_corner else 0),
                    tip1=(255 if is_end else 0))

        # Occasionally add a tiny T-branch or '+' crosshair fiducial near the trace
        if rng.random() < 0.16:
            cpos = pts[-1] + np.array([rng.uniform(-0.05, 0.05), rng.uniform(-0.04, 0.06), rng.uniform(-0.05, 0.05)])
            cpos[1] = max(cpos[1], 0.04)
            arm = rng.uniform(0.016, 0.030)
            # Crisp 2D-looking '+' in Y and Z (or X and Y)
            ax_h = 2 if rng.random() < 0.65 else 0
            dh = np.zeros(3); dh[ax_h] = arm
            dv = np.array([0.0, arm, 0.0])
            add_seg(cpos - dh, cpos + dh, anc, 200, 255, 2, seed, 0, 0)
            add_seg(cpos - dv, cpos + dv, anc, 200, 255, 2, seed, 0, 0)

    # Add floating vertical laser/spark streaks rising above active frontier (like Frame 1 & 2)
    streak_idx = rng.choice(len(V), size=max(70, n_traces // 6), p=weights)
    for idx in streak_idx:
        anc = V[idx].copy()
        seed = int(rng.integers(0, 256))
        base = anc + np.array([
            rng.uniform(-0.14, 0.14),
            rng.uniform(0.03, 0.34),
            rng.uniform(-0.18, 0.18),
        ])
        base[1] = max(base[1], 0.03)
        h = rng.uniform(0.035, 0.16)
        top = base + np.array([0.0, h, 0.0])
        base = np.clip(base, -1.92, 1.92)
        top = np.clip(top, -1.92, 1.92)
        add_seg(base, top, anc, 60, 255, 3, seed, 0, 220)

    n_segs = len(seg_p0)
    rec = np.zeros(n_segs * 2, dtype=[
        ("p", "<i2", 3), ("anc", "<i2", 3),
        ("arc", "u1"), ("kind", "u1"), ("seed", "u1"), ("tip", "u1")
    ])
    p0_arr = np.asarray(seg_p0, dtype=np.float64)
    p1_arr = np.asarray(seg_p1, dtype=np.float64)
    anc_arr = np.asarray(seg_anc, dtype=np.float64)

    rec["p"][0::2] = np.clip(np.round((p0_arr / 2.0) * 32767), -32767, 32767)
    rec["p"][1::2] = np.clip(np.round((p1_arr / 2.0) * 32767), -32767, 32767)
    anc_q = np.clip(np.round((anc_arr / 2.0) * 32767), -32767, 32767)
    rec["anc"][0::2] = anc_q
    rec["anc"][1::2] = anc_q
    rec["arc"][0::2] = np.asarray(seg_a0, dtype=np.uint8)
    rec["arc"][1::2] = np.asarray(seg_a1, dtype=np.uint8)
    kinds = np.asarray(seg_kind, dtype=np.uint8)
    seeds = np.asarray(seg_seed, dtype=np.uint8)
    rec["kind"][0::2] = kinds
    rec["kind"][1::2] = kinds
    rec["seed"][0::2] = seeds
    rec["seed"][1::2] = seeds
    rec["tip"][0::2] = np.asarray(seg_tip0, dtype=np.uint8)
    rec["tip"][1::2] = np.asarray(seg_tip1, dtype=np.uint8)
    return rec.tobytes(), n_segs * 2


def pad4(blob):
    rem = (-len(blob)) % 4
    return blob + (b"\x00" * rem if rem else b"")


def build_model(path, target_faces, wire_budget, spark_budget, trace_budget, zup, turn_deg, seed):
    rng = np.random.default_rng(seed)
    parts = load_parts(path)
    raw_tris = sum(len(p.faces) for p in parts)
    V, F, C = combine_parts(parts, zup=zup, turn_deg=turn_deg)
    V, F, C = simplify_clustered(V, F, C, target_faces)
    V, F, N, C, curv = split_crease_normals(V, F, C, crease_deg=38.0)

    ao = bake_voxel_ao(V, N, F)
    lag = compute_structural_lag(V, rng)

    # Pack solid mesh vertices (16 bytes each)
    vrec = np.zeros(len(V), dtype=[
        ("p", "<i2", 3), ("n", "i1", 3), ("npad", "i1"),
        ("c", "u1", 3), ("ao", "u1"), ("lag", "u1"), ("curv", "u1")
    ])
    vrec["p"] = np.clip(np.round((V / 2.0) * 32767), -32767, 32767)
    vrec["n"] = np.clip(np.round(N * 127), -127, 127)
    vrec["c"] = np.clip(np.round(C * 255), 0, 255)
    vrec["ao"] = np.clip(np.round(ao * 255), 0, 255)
    vrec["lag"] = np.clip(np.round(lag * 255), 0, 255)
    vrec["curv"] = np.clip(np.round(curv * 255), 0, 255)
    verts_b = pad4(vrec.tobytes())
    tris_b = pad4(np.asarray(F, dtype="<u4").tobytes())

    wires_b, n_wires = build_wireframe(V, F, N, lag, wire_budget, rng)
    sparks_b, n_sparks = build_sparks(V, F, spark_budget, rng)
    traces_b, n_trace_verts = build_cad_traces(V, N, curv, trace_budget, rng)

    wires_b = pad4(wires_b)
    sparks_b = pad4(sparks_b)
    traces_b = pad4(traces_b)

    pmin = V.min(axis=0).tolist()
    pmax = V.max(axis=0).tolist()
    meta = {
        "vCount": len(V),
        "iCount": len(F) * 3,
        "wCount": n_wires * 2,
        "sCount": n_sparks,
        "tCount": n_trace_verts,
        "bounds": [round(x, 4) for x in (*pmin, *pmax)],
        "sizes": [len(verts_b), len(tris_b), len(wires_b), len(sparks_b), len(traces_b)],
    }
    blob = verts_b + tris_b + wires_b + sparks_b + traces_b
    return meta, blob, raw_tris, len(F)


# ---------------------------------------------------------------- main
def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("models", nargs="+", help="Label=path/to/mesh (or just a path)")
    ap.add_argument("--out", required=True, help="output standalone .html")
    ap.add_argument("--faces", type=int, default=48000, help="triangle budget per model (default 48000; use 22000 for light web embeds)")
    ap.add_argument("--zup", nargs="*", default=[], help="labels of models whose file is Z-up (most STL / CAD); 'all' for every model")
    ap.add_argument("--turn", nargs="*", default=[], help="rotate models around Y in degrees, e.g. Forklift=90 or all=180")
    ap.add_argument("--palette", default="ember", help=f"one of {', '.join(PALETTES)}")
    ap.add_argument("--background", help="override background colour (#hex or 'transparent')")
    ap.add_argument("--floor-color", dest="floor_color", help="override studio floor tint (#hex)")
    ap.add_argument("--clay", help="override revealed model colour (#hex)")
    ap.add_argument("--ember", help="override active frontier glow colour (#hex)")
    ap.add_argument("--trace", help="override cooled CAD trace colour (#hex)")
    ap.add_argument("--title", default="Forge reveal")
    ap.add_argument("--embed", help="also write an embed folder: forge-reveal.js, <name>.fr, and example.html")
    ap.add_argument("--config", help="JSON of extra viewer settings, e.g. '{\"drive\":\"scroll\",\"yaw\":-1.22}'")
    ap.add_argument("--seed", type=int, default=11)
    args = ap.parse_args()

    if args.palette not in PALETTES:
        sys.exit(f"unknown palette '{args.palette}'; choose from {', '.join(PALETTES)}")
    cfg = dict(PALETTES[args.palette])
    if args.background:
        cfg["background"] = args.background
    if args.floor_color:
        cfg["floor"] = args.floor_color
    if args.clay:
        cfg["clay"] = args.clay
    if args.ember:
        cfg["ember"] = args.ember
    if args.trace:
        cfg["trace"] = args.trace
    if args.config:
        cfg.update(json.loads(args.config))

    turns = {}
    for item in args.turn:
        if "=" in item:
            k, v = item.split("=", 1)
            turns[k] = float(v)
        else:
            turns["all"] = float(item)

    scale_q = max(0.35, min(1.5, args.faces / 48000.0))
    wire_budget = int(24000 * scale_q)
    spark_budget = int(32000 * scale_q)
    trace_budget = int(200 * max(0.65, scale_q))

    models = []
    for spec in args.models:
        label, _, path = spec.partition("=") if "=" in spec else (Path(spec).stem, "", spec)
        path = Path(path)
        if not path.exists():
            sys.exit(f"not found: {path}")
        zup = "all" in args.zup or label in args.zup
        turn_deg = turns.get(label, turns.get("all", 0.0))
        print(f"{label}: preparing mesh, studio AO & CAD traces from {path.name} ...", flush=True)
        meta, blob, raw_tris, final_tris = build_model(
            path, args.faces, wire_budget, spark_budget, trace_budget, zup, turn_deg, args.seed
        )
        meta["label"] = label
        print(f"   {raw_tris} triangles -> {final_tris} tris, {meta['wCount']//2} wires, {meta['sCount']} sparks ({len(blob)/1e6:.2f} MB)")
        models.append({"meta": meta, "blob": blob})

    js = VIEWER_JS.read_text(encoding="utf-8")

    # 1. Standalone page: viewer + models inside a single double-clickable HTML file
    payload = {
        "config": cfg,
        "models": [
            {**m["meta"], "data": base64.b64encode(m["blob"]).decode("ascii")}
            for m in models
        ],
    }
    html = TEMPLATE.read_text(encoding="utf-8")
    html = (
        html.replace("__TITLE__", args.title)
            .replace("__PAYLOAD__", json.dumps(payload, separators=(",", ":")).replace("</", "<\\/"))
            .replace("__JS__", js.replace("</script", "<\\/script"))
    )
    out = Path(args.out)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(html, encoding="utf-8", newline="\n")
    print(f"wrote {out}  ({out.stat().st_size / 1e6:.1f} MB, {len(models)} model(s))")

    # 2. Embed folder: forge-reveal.js + compact binary .fr data file + example scrollytelling page
    if args.embed:
        folder = Path(args.embed)
        folder.mkdir(parents=True, exist_ok=True)
        (folder / "forge-reveal.js").write_text(js, encoding="utf-8", newline="\n")
        head_obj = {"config": cfg, "models": [m["meta"] for m in models]}
        head = json.dumps(head_obj, separators=(",", ":")).encode("utf-8")
        head += b" " * (-(8 + len(head)) % 4)
        data = folder / (out.stem + ".fr")
        data.write_bytes(b"FRV1" + struct.pack("<I", len(head)) + head + b"".join(m["blob"] for m in models))
        (folder / "example.html").write_text(
            EXAMPLE.replace("__TITLE__", args.title).replace("__DATA__", data.name),
            encoding="utf-8",
            newline="\n",
        )
        print(f"wrote {folder}  (forge-reveal.js {len(js)/1e3:.0f} KB, {data.name} {data.stat().st_size/1e6:.1f} MB, example.html)")


EXAMPLE = """<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>__TITLE__</title>
<style>
  body { margin: 0; background: #05070a; color: #e8edf2; font: 16px/1.6 system-ui, sans-serif; }
  .copy { max-width: 64ch; margin: 0 auto; padding: 80px 20px; }
  /* A tall scroll track with the <forge-reveal> pinned inside it drives the reveal from page scroll */
  .reveal-track { height: 320vh; position: relative; }
  forge-reveal { position: sticky; top: 0; height: 100vh; }
</style>
</head>
<body>
<section class="copy">
  <h1>__TITLE__</h1>
  <p>Scroll down to forge the 3D model into view. Move the cursor across the surface to probe its internal wireframe, or drag to turn it. Open through a local web server so the browser can load <code>__DATA__</code>.</p>
</section>

<script src="forge-reveal.js"></script>
<section class="reveal-track">
  <forge-reveal src="__DATA__" drive="scroll"></forge-reveal>
</section>

<section class="copy">
  <p>Page content continues naturally after the reveal completes.</p>
</section>
</body>
</html>
"""

if __name__ == "__main__":
    main()
