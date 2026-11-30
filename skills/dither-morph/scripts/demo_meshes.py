"""Make two stand-in meshes (a keyboard and a computer mouse) for trying the skill
when the user has not given models yet.

    python demo_meshes.py out_folder
"""
import sys
from pathlib import Path

import numpy as np
import trimesh
from trimesh.creation import box, cylinder, icosphere


def grey(mesh, value):
    mesh.visual.vertex_colors = np.tile(np.array([value, value, value, 255], dtype=np.uint8), (len(mesh.vertices), 1))
    return mesh


def keyboard():
    parts = []
    u, gap = 1.0, 0.14                       # key pitch and gap
    rows = [                                  # widths in key units, back row first
        [1] * 14,
        [1.5] + [1] * 12 + [1.5],
        [1.8] + [1] * 11 + [2.2],
        [2.3] + [1] * 10 + [2.7],
        [1.3, 1.3, 1.3, 6.4, 1.3, 1.3, 1.3, 1.3],
    ]
    width = max(sum(r) for r in rows) * u
    depth = len(rows) * u
    base = box(extents=[width + 0.9, 0.55, depth + 0.9])
    base.apply_translation([0, 0.275, 0])
    parts.append(grey(base, 215))
    for ri, row in enumerate(rows):
        x = -sum(row) * u / 2
        z = -depth / 2 + (ri + 0.5) * u
        for w in row:
            cap = box(extents=[w * u - gap, 0.42, u - gap])
            # taper the top of each cap a little
            top = cap.vertices[:, 1] > 0
            cap.vertices[top, 0] *= 1 - 0.16 / w
            cap.vertices[top, 2] *= 0.84
            cap.apply_translation([x + w * u / 2, 0.55 + 0.21, z])
            parts.append(grey(cap, 70 if w == 1 else 120))
            x += w * u
    m = trimesh.util.concatenate(parts)
    m.apply_transform(trimesh.transformations.rotation_matrix(np.radians(6), [1, 0, 0]))
    return m


def mouse():
    body = icosphere(subdivisions=5, radius=1.0)
    v = body.vertices
    v[:, 0] *= 0.62                          # width
    v[:, 2] *= 1.0                           # length
    hump = 0.62 + 0.16 * np.cos((v[:, 2] - 0.25) * 1.6)
    v[:, 1] = np.where(v[:, 1] > 0, v[:, 1] * hump, v[:, 1] * 0.12)
    v[:, 0] *= 1 - 0.12 * np.clip(-v[:, 2], 0, 1)      # narrower at the front
    grey(body, 205)
    # darker front (the two buttons) with a groove between them
    front = (v[:, 2] < -0.18) & (v[:, 1] > 0.02)
    cols = body.visual.vertex_colors.copy()
    cols[front, :3] = 150
    groove = front & (np.abs(v[:, 0]) < 0.022)
    cols[groove, :3] = 40
    seam = (np.abs(v[:, 2] + 0.18) < 0.02) & (v[:, 1] > 0.02)
    cols[seam, :3] = 40
    body.visual.vertex_colors = cols

    wheel = cylinder(radius=0.17, height=0.11, sections=40)
    wheel.apply_transform(trimesh.transformations.rotation_matrix(np.pi / 2, [0, 1, 0]))
    wheel.apply_translation([0, 0.5, -0.5])
    grey(wheel, 50)

    cable = cylinder(radius=0.035, height=0.9, sections=16)
    cable.apply_translation([0, 0.1, -1.4])      # trimesh cylinders run along Z already
    grey(cable, 60)
    return trimesh.util.concatenate([body, wheel, cable])


if __name__ == "__main__":
    out = Path(sys.argv[1] if len(sys.argv) > 1 else ".")
    out.mkdir(parents=True, exist_ok=True)
    keyboard().export(out / "keyboard.glb")
    mouse().export(out / "mouse.glb")
    print("wrote", out / "keyboard.glb", "and", out / "mouse.glb")
