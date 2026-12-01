"""Make stand-in 3D meshes (an industrial forklift and a robotic arm) for trying
forge-reveal when the user has not supplied their own models yet.

    python demo_meshes.py out_folder
"""
import sys
from pathlib import Path

import numpy as np
import trimesh
from trimesh.creation import box, cylinder, icosphere, annulus


def tint(mesh, rgb):
    c = np.array([*rgb, 255], dtype=np.uint8)
    mesh.visual.vertex_colors = np.tile(c, (len(mesh.vertices), 1))
    return mesh


def place(mesh, pos=(0, 0, 0), rot_deg=0, axis=(0, 1, 0)):
    m = mesh.copy()
    if rot_deg:
        m.apply_transform(trimesh.transformations.rotation_matrix(np.radians(rot_deg), axis))
    m.apply_translation(pos)
    return m


def wheel_assembly(radius, width, lug_count=8):
    parts = []
    # outer tire with subtle bevel
    tire = cylinder(radius=radius, height=width, sections=48)
    tire = place(tire, rot_deg=90, axis=(1, 0, 0))
    tint(tire, (58, 62, 68))
    parts.append(tire)

    # tread ribs around circumference
    n_ribs = 24
    for i in range(n_ribs):
        ang = 2 * np.pi * i / n_ribs
        rib = box(extents=[radius * 0.10, radius * 0.055, width * 0.92])
        rib.apply_translation([0, radius * 0.985, 0])
        rib.apply_transform(trimesh.transformations.rotation_matrix(ang, [0, 0, 1]))
        parts.append(tint(rib, (48, 52, 58)))

    # recessed wheel rim + hubcap
    rim = cylinder(radius=radius * 0.64, height=width * 1.03, sections=36)
    parts.append(tint(place(rim, rot_deg=90, axis=(1, 0, 0)), (215, 220, 226)))

    hub = cylinder(radius=radius * 0.26, height=width * 1.10, sections=24)
    parts.append(tint(place(hub, rot_deg=90, axis=(1, 0, 0)), (165, 172, 180)))

    for i in range(lug_count):
        ang = 2 * np.pi * i / lug_count
        lug = cylinder(radius=radius * 0.045, height=width * 1.09, sections=12)
        lug = place(lug, rot_deg=90, axis=(1, 0, 0))
        lug.apply_translation([np.cos(ang) * radius * 0.44, np.sin(ang) * radius * 0.44, 0])
        parts.append(tint(lug, (95, 100, 108)))

    return trimesh.util.concatenate(parts)


def forklift():
    """Compact counterbalance forklift facing -X (forks on the left, counterweight on the right)."""
    parts = []
    WHITE = (232, 236, 240)
    SILVER = (188, 195, 204)
    DARK = (72, 78, 86)
    CHARCOAL = (46, 50, 56)

    # 1. Dual tapered forks extending toward -X
    for z_off in (-0.28, 0.28):
        blade = box(extents=[1.08, 0.055, 0.13])
        v = blade.vertices
        tip = v[:, 0] < -0.2
        v[tip, 1] = np.where(v[tip, 1] > 0, v[tip, 1] * 0.45, v[tip, 1])
        parts.append(tint(place(blade, (-1.30, 0.08, z_off)), WHITE))
        shank = box(extents=[0.065, 0.72, 0.13])
        parts.append(tint(place(shank, (-0.79, 0.42, z_off)), WHITE))

    # 2. Load backrest & fork carriage
    for y_bar in (0.18, 0.48, 0.76, 0.98):
        bar = box(extents=[0.05, 0.055, 0.92])
        parts.append(tint(place(bar, (-0.74, y_bar, 0.0)), WHITE))
    for z_slat in np.linspace(-0.42, 0.42, 7):
        slat = box(extents=[0.035, 0.56, 0.032])
        parts.append(tint(place(slat, (-0.74, 0.72, z_slat)), SILVER))

    # 3. Twin vertical mast channels + hydraulic lift cylinder + tilt rams
    for z_mast in (-0.34, 0.34):
        outer_rail = box(extents=[0.13, 1.92, 0.09])
        inner_rail = box(extents=[0.09, 1.84, 0.06])
        parts.append(tint(place(outer_rail, (-0.62, 1.06, z_mast)), WHITE))
        parts.append(tint(place(inner_rail, (-0.66, 1.06, z_mast * 0.84)), SILVER))

    for y_tie in (0.30, 1.12, 1.96):
        tie = box(extents=[0.15, 0.09, 0.78])
        parts.append(tint(place(tie, (-0.62, y_tie, 0.0)), WHITE))

    hyd_body = cylinder(radius=0.055, height=1.35, sections=24)
    hyd_rod = cylinder(radius=0.032, height=0.65, sections=20)
    parts.append(tint(place(hyd_body, (-0.62, 0.80, 0.0), rot_deg=90, axis=(1, 0, 0)).apply_transform(
        trimesh.transformations.rotation_matrix(np.pi / 2, [1, 0, 0])
    ) if False else place(cylinder(radius=0.055, height=1.35, sections=24), (-0.62, 0.82, 0.0), rot_deg=90, axis=(1, 0, 0)), DARK))
    # Fix cylinder axis: trimesh cylinder axis is Z; rotate 90 deg around X -> axis becomes Y
    parts.pop()
    parts.append(tint(place(cylinder(radius=0.058, height=1.28, sections=24), (-0.62, 0.78, 0.0), rot_deg=90, axis=(1, 0, 0)), DARK))
    parts.append(tint(place(cylinder(radius=0.034, height=0.72, sections=20), (-0.62, 1.56, 0.0), rot_deg=90, axis=(1, 0, 0)), SILVER))

    # 4. Main lower chassis, side sills & sloped front cowl
    chassis = box(extents=[1.48, 0.42, 0.94])
    parts.append(tint(place(chassis, (0.22, 0.40, 0.0)), WHITE))

    # Sloped side panels rising toward rear counterweight
    for z_side in (-0.45, 0.45):
        skirt = box(extents=[1.12, 0.34, 0.08])
        skirt = place(skirt, (0.34, 0.62, z_side), rot_deg=-14, axis=(0, 0, 1))
        parts.append(tint(skirt, WHITE))

    cowl = box(extents=[0.42, 0.56, 0.84])
    cowl = place(cowl, (-0.32, 0.76, 0.0), rot_deg=-18, axis=(0, 0, 1))
    parts.append(tint(cowl, WHITE))

    # 5. Rounded rear counterweight & engine hood
    cw_box = box(extents=[0.52, 0.78, 0.96])
    parts.append(tint(place(cw_box, (0.86, 0.62, 0.0)), WHITE))
    cw_back = cylinder(radius=0.48, height=0.78, sections=36)
    cw_back = place(cw_back, rot_deg=90, axis=(1, 0, 0))
    cw_back.vertices[:, 0] *= 0.55
    cw_back.apply_translation([1.06, 0.62, 0.0])
    parts.append(tint(cw_back, WHITE))

    hood = box(extents=[0.74, 0.32, 0.76])
    parts.append(tint(place(hood, (0.44, 0.84, 0.0)), SILVER))

    # 6. Operator seat, steering column, steering wheel & control levers
    cushion = box(extents=[0.40, 0.11, 0.42])
    parts.append(tint(place(cushion, (0.36, 1.05, 0.0)), CHARCOAL))
    backrest = box(extents=[0.10, 0.44, 0.40])
    parts.append(tint(place(backrest, (0.56, 1.28, 0.0), rot_deg=12, axis=(0, 0, 1)), CHARCOAL))

    col = cylinder(radius=0.042, height=0.52, sections=16)
    col = place(col, rot_deg=90, axis=(1, 0, 0))
    col = place(col, (-0.18, 1.16, 0.0), rot_deg=-24, axis=(0, 0, 1))
    parts.append(tint(col, DARK))

    ring = annulus(r_min=0.14, r_max=0.175, height=0.032, sections=32)
    ring = place(ring, rot_deg=90, axis=(1, 0, 0))
    ring = place(ring, (-0.07, 1.40, 0.0), rot_deg=-66, axis=(0, 0, 1))
    parts.append(tint(ring, CHARCOAL))

    for z_lev in (-0.22, -0.28):
        lev = place(cylinder(radius=0.014, height=0.22, sections=10), (-0.16, 1.14, z_lev), rot_deg=75, axis=(1, 0, 0))
        parts.append(tint(lev, DARK))

    # 7. Overhead protective guard cage (A-pillars, B-pillars, roof rails & safety slats)
    for z_p in (-0.43, 0.43):
        # Front A-pillar angled back
        ap = box(extents=[0.065, 1.16, 0.065])
        parts.append(tint(place(ap, (-0.24, 1.46, z_p), rot_deg=-16, axis=(0, 0, 1)), WHITE))
        # Rear B-pillar angled slightly forward
        bp = box(extents=[0.075, 1.06, 0.075])
        parts.append(tint(place(bp, (0.86, 1.48, z_p), rot_deg=7, axis=(0, 0, 1)), WHITE))
        # Roof rail
        rail = box(extents=[1.06, 0.065, 0.065])
        parts.append(tint(place(rail, (0.31, 1.98, z_p)), WHITE))

    for x_slat in np.linspace(-0.14, 0.76, 7):
        rslat = box(extents=[0.045, 0.035, 0.88])
        parts.append(tint(place(rslat, (x_slat, 1.99, 0.0)), SILVER))

    # Headlights on A-pillars
    for z_hl in (-0.46, 0.46):
        hl = box(extents=[0.09, 0.11, 0.09])
        parts.append(tint(place(hl, (-0.36, 1.68, z_hl)), SILVER))

    # 8. Front large drive wheels & rear smaller steering wheels
    front_w = wheel_assembly(radius=0.34, width=0.22, lug_count=10)
    rear_w = wheel_assembly(radius=0.25, width=0.18, lug_count=8)
    for z_w in (-0.50, 0.50):
        parts.append(place(front_w, (-0.36, 0.34, z_w)))
    for z_w in (-0.46, 0.46):
        parts.append(place(rear_w, (0.82, 0.25, z_w)))

    m = trimesh.util.concatenate(parts)
    # Orient front (forks, -X) to standard glTF +Z forward (+Y up)
    m.apply_transform(trimesh.transformations.rotation_matrix(np.pi / 2, [0, 1, 0]))
    return m


if __name__ == "__main__":
    out = Path(sys.argv[1] if len(sys.argv) > 1 else ".")
    out.mkdir(parents=True, exist_ok=True)
    m = forklift()
    m.export(out / "forklift.glb")
    print("wrote", out / "forklift.glb", f"({len(m.faces)} faces)")
