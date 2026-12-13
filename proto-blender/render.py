"""PROTOTYPE (proto/blender): the opening beats of a blocktown episode built
entirely in Blender Python and rendered headless (Eevee, PNG sequence).
Same three hard-cut shots as the other engine prototypes."""
import bpy
import math
import os
import sys
from mathutils import Vector

OUT = os.path.abspath(sys.argv[sys.argv.index("--") + 1]) if "--" in sys.argv else os.path.abspath("proto-blender/out")
os.makedirs(OUT, exist_ok=True)

# --- clean scene ---
bpy.ops.object.select_all(action="SELECT")
bpy.ops.object.delete(use_global=False)
for coll in (bpy.data.meshes, bpy.data.curves, bpy.data.cameras, bpy.data.lights):
    pass

scene = bpy.context.scene
try:
    scene.render.engine = "BLENDER_EEVEE_NEXT"
except Exception:
    scene.render.engine = "BLENDER_EEVEE"
scene.render.resolution_x = 540
scene.render.resolution_y = 960
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = "PNG"
scene.render.fps = 12
scene.frame_start = 1
scene.frame_end = 72
for _attr, _val in (("taa_render_samples", 16), ("use_shadows", True), ("use_shadow", True),
                    ("shadow_cube_size", "1024"), ("shadow_cascade_size", "1024")):
    if hasattr(scene.eevee, _attr):
        try:
            setattr(scene.eevee, _attr, _val)
        except Exception:
            pass

world = bpy.data.worlds.new("World")
scene.world = world
world.use_nodes = True
bg = world.node_tree.nodes.get("Background")
bg.inputs[0].default_value = (0.35, 0.65, 0.92, 1.0)
bg.inputs[1].default_value = 1.0

sun_data = bpy.data.lights.new("Sun", "SUN")
sun_data.energy = 3.0
sun_data.angle = 0.3
sun = bpy.data.objects.new("Sun", sun_data)
sun.location = (14, -10, 22)
sun.rotation_euler = (math.radians(52), 0, math.radians(38))
scene.collection.objects.link(sun)


def mat(name, hexrgb, rough=0.85, emission=None, estr=1.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes["Principled BSDF"]
    c = tuple(int(hexrgb[i:i + 2], 16) / 255.0 for i in (0, 2, 4))
    bsdf.inputs["Base Color"].default_value = (*c, 1.0)
    if "Roughness" in bsdf.inputs:
        bsdf.inputs["Roughness"].default_value = rough
    if emission:
        ec = tuple(int(emission[i:i + 2], 16) / 255.0 for i in (0, 2, 4))
        for key in ("Emission Color", "Emission"):
            if key in bsdf.inputs:
                bsdf.inputs[key].default_value = (*ec, 1.0)
                break
        if "Emission Strength" in bsdf.inputs:
            bsdf.inputs["Emission Strength"].default_value = estr
    return m


def box(name, loc, size, material, rot=(0, 0, 0), parent=None):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc)
    o = bpy.context.active_object
    o.name = name
    o.scale = size
    o.rotation_euler = rot
    if material:
        o.data.materials.append(material)
    if parent:
        bpy.context.view_layer.update()
        o.parent = parent
        o.matrix_parent_inverse = parent.matrix_world.inverted()
    return o


def cyl(name, loc, radius, depth, material, rot=(0, 0, 0), parent=None, verts=14, r2=None):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=radius, depth=depth, location=loc)
    o = bpy.context.active_object
    o.name = name
    o.rotation_euler = rot
    if material:
        o.data.materials.append(material)
    if parent:
        bpy.context.view_layer.update()
        o.parent = parent
        o.matrix_parent_inverse = parent.matrix_world.inverted()
    return o


def ball(name, loc, radius, material, parent=None, scale=(1, 1, 1)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=8, radius=radius, location=loc)
    o = bpy.context.active_object
    o.name = name
    o.scale = scale
    if material:
        o.data.materials.append(material)
    if parent:
        bpy.context.view_layer.update()
        o.parent = parent
        o.matrix_parent_inverse = parent.matrix_world.inverted()
    return o


def empty(name, loc, parent=None):
    e = bpy.data.objects.new(name, None)
    scene.collection.objects.link(e)
    e.location = loc
    if parent:
        bpy.context.view_layer.update()
        e.parent = parent
        e.matrix_parent_inverse = parent.matrix_world.inverted()
    return e


M = {
    "grass": mat("grass", "79b457"), "plaza": mat("plaza", "d9d2c3"), "road": mat("road", "4f525b"),
    "white": mat("white", "f7efdc"), "dark": mat("dark", "241a12"), "trunk": mat("trunk", "8b6142"),
    "leaf": mat("leaf", "4f9c48"), "leaf2": mat("leaf2", "62b356"), "metal": mat("metal", "3d4450"),
    "wood": mat("wood", "b1764c"), "cloud": mat("cloud", "ffffff", emission="eaf4ff", estr=0.5),
    "gold": mat("gold", "f2b632", emission="7a5200", estr=0.4), "gold2": mat("gold2", "ffd25e"),
    "bulb": mat("bulb", "fff6cf", emission="ffe9a8", estr=2.0),
}

# --- ground / plaza / road ---
box("grass", (0, 0, -0.06), (300, 300, 0.12), M["grass"])
box("plaza", (0, -2, 0.0), (26, 20, 0.08), M["plaza"])
for gx in range(-12, 13, 2):
    box("gridx", (gx, -2, 0.05), (0.12, 20, 0.02), mat("grout", "c3bba9"))
for gz in range(-12, 9, 2):
    box("gridz", (0, gz, 0.05), (26, 0.12, 0.02), mat("grout2", "c3bba9"))
box("road", (0, -13.5, 0.01), (110, 9, 0.08), M["road"])
for dx in range(-52, 52, 7):
    box("dash", (dx, -13.5, 0.06), (4, 0.34, 0.03), M["white"])

PASTEL = ["ffe0a8", "bfe4bb", "ffccb3", "d6c9f0", "f5f1e2", "b9e0f0", "ffd2dd"]
ROOFS = ["b9503a", "7f4530", "3a6280", "6d5280", "a84a35"]
HOUSES = [
    (-14.5, -2.5, 9, 7.2, 9, 0), (16, -1.5, 8.5, 6.4, 9, 3),
    (-19, -21, 9, 6.4, 8, 0), (-9, -22, 8, 5.6, 7, 1), (0.5, -23, 8.5, 7, 7.5, 2),
    (10, -21.5, 9, 5.8, 8, 3), (20, -20, 8, 5.2, 7, 4),
]
for i, (hx, hz, hw, hh, hd, rc) in enumerate(HOUSES):
    g = empty(f"house{i}", (hx, hz, 0))
    box(f"hb{i}", (hx, hz, hh / 2), (hw, hd, hh), mat(f"hb{i}", PASTEL[(i + 2) % 7]))
    # pitched roof from two slanted slabs meeting at a ridge
    slab_len = math.hypot(hw * 0.57, hh * 0.5)
    ang = math.atan2(hh * 0.5, hw * 0.57)
    rm = mat(f"rf{i}", ROOFS[rc])
    box(f"rfL{i}", (hx - hw * 0.285, hz, hh + hh * 0.25), (slab_len, hd * 1.14, 0.18), rm, rot=(0, ang, 0))
    box(f"rfR{i}", (hx + hw * 0.285, hz, hh + hh * 0.25), (slab_len, hd * 1.14, 0.18), rm, rot=(0, -ang, 0))
    box(f"door{i}", (hx, hz + hd / 2 + 0.04, hh * 0.22), (hw * 0.19, 0.12, hh * 0.44), M["trunk"])
# roof house
box("rhBody", (7.8, -1, 1.775), (6, 6, 3.55), mat("rhb", "f3dcbc"))
box("rhTop", (7.8, -1, 3.65), (6.35, 6.35, 0.3), mat("rht", "c9705a"))
box("rhDoor", (7.8 - 1.3, -1 + 3.04, 1.05), (1.2, 0.12, 2.1), M["trunk"])

# arch + text sign
for sx in (-4.1, 4.1):
    box("pillar", (sx, -10.2, 2.7), (0.8, 0.8, 5.4), mat(f"pil{sx}", "f2e8d2"))
    box("pillarTop", (sx, -10.2, 5.25), (1.05, 1.05, 0.32), mat(f"pilt{sx}", "d8c8a8"))
box("board", (0, -10.2, 4.1), (7.6, 0.36, 1.9), M["white"])
bpy.ops.object.text_add(location=(0, -10.2 + 0.22, 4.1))
sign = bpy.context.active_object
sign.name = "signText"
sign.data.body = "IN THIS TOWN"
sign.data.align_x = "CENTER"
sign.data.align_y = "CENTER"
sign.data.size = 0.95
sign.data.extrude = 0.02
sign.data.materials.append(M["dark"])
sign.rotation_euler = (math.radians(90), 0, math.radians(180))

# trees / lamps / benches
for i, (tx, tz, ts) in enumerate([(-8.5, -6.5, 1.05), (8.5, -6.8, 1.0), (-4.5, 6.8, 0.9)]):
    g = empty(f"tree{i}", (tx, tz, 0))
    cyl(f"trunk{i}", (tx, tz, 1.2 * ts), 0.34 * ts, 2.4 * ts, M["trunk"])
    ball(f"leaf{i}a", (tx, tz, 3.1 * ts), 1.6 * ts, M["leaf"])
    ball(f"leaf{i}b", (tx + 0.4 * ts, tz + 0.2 * ts, 4.2 * ts), 1.2 * ts, M["leaf2"])
for lx, lz in [(-5.2, 2.6), (5.2, 3.4)]:
    cyl("lampPole", (lx, lz, 2.1), 0.11, 4.2, M["metal"], verts=8)
    ball("lampBulb", (lx + 0.8, lz, 4.0), 0.22, M["bulb"])
for bx, bz in [(-3.4, 1.4), (2.6, 1.2)]:
    box("benchSeat", (bx, bz, 0.55), (2, 0.7, 0.12), M["wood"])
    box("benchBack", (bx, bz - 0.3, 0.85), (2, 0.12, 0.5), M["wood"])

clouds = []
for i in range(6):
    g = empty(f"cloud{i}", (-45 + i * 16, -40 + (i % 4) * 6, 17 + (i % 3) * 3))
    for j in range(3):
        ball(f"cloudBall{i}_{j}", (g.location.x + (j - 1) * 2.2, g.location.y, g.location.z), 1.8, M["cloud"], scale=(1, 1, 0.6))
    clouds.append(g)
    g.keyframe_insert("location", frame=1)
    g.location.x += 3.0
    g.keyframe_insert("location", frame=72)

# gold chest prop
box("chestBody", (1.3, 3.4, 0.38), (1.2, 0.9, 0.75), M["gold"])
box("chestLid", (1.3, 3.4, 0.82), (1.26, 0.96, 0.18), M["gold2"])


def build_actor(name, pos, shirt, pants, skin, style, hair, keeper=False):
    root = empty(name, pos)
    shirt_m = mat(name + "Shirt", shirt)
    pants_m = mat(name + "Pants", pants)
    skin_m = mat(name + "Skin", skin)
    hair_m = mat(name + "Hair", hair)
    parts = {"root": root}
    legs = []
    for side in (-1, 1):
        piv = empty(f"{name}Leg{side}", (pos[0] + side * 0.19, pos[1], pos[2] + 0.8), parent=root)
        box(f"{name}LegM{side}", (piv.location.x, piv.location.y, piv.location.z - 0.4), (0.32, 0.34, 0.8), pants_m, parent=piv)
        box(f"{name}Shoe{side}", (piv.location.x, piv.location.y + 0.03, piv.location.z - 0.75), (0.34, 0.42, 0.14),
            mat(name + f"Shoe{side}", "22242b"), parent=piv)
        legs.append(piv)
    torso = box(name + "Torso", (pos[0], pos[1], pos[2] + 1.275), (0.92, 0.44, 0.95), shirt_m, parent=root)
    if keeper:
        jm = mat(name + "Jacket", "ffcf3f")
        box(name + "JacketL", (pos[0] - 0.36, pos[1], pos[2] + 1.29), (0.2, 0.47, 0.9), jm, parent=root)
        box(name + "JacketR", (pos[0] + 0.36, pos[1], pos[2] + 1.29), (0.2, 0.47, 0.9), jm, parent=root)
        box(name + "Under", (pos[0], pos[1] + 0.23, pos[2] + 1.3), (0.3, 0.02, 0.6), M["white"], parent=root)
    arms = []
    for side in (-1, 1):
        piv = empty(f"{name}Arm{side}", (pos[0] + side * 0.58, pos[1], pos[2] + 1.66), parent=root)
        box(f"{name}Up{side}", (piv.location.x, piv.location.y, piv.location.z - 0.25), (0.26, 0.3, 0.5), shirt_m, parent=piv)
        box(f"{name}Lo{side}", (piv.location.x, piv.location.y, piv.location.z - 0.68), (0.24, 0.28, 0.42), skin_m, parent=piv)
        arms.append(piv)
    head_piv = empty(name + "HeadPiv", (pos[0], pos[1], pos[2] + 1.72), parent=root)
    box(name + "Head", (pos[0], pos[1], pos[2] + 2.05), (0.66, 0.66, 0.66), skin_m, parent=head_piv)
    eyes = []
    for sx in (-0.13, 0.13):
        e = box(f"{name}Eye{sx}", (pos[0] + sx, pos[1] + 0.34, pos[2] + 2.10), (0.09, 0.02, 0.13), M["dark"], parent=head_piv)
        eyes.append(e)
    mouth = box(name + "Mouth", (pos[0], pos[1] + 0.34, pos[2] + 1.88), (0.22, 0.02, 0.05), M["dark"], parent=head_piv)
    if style == "tophat":
        cyl(name + "HatBrim", (pos[0], pos[1], pos[2] + 2.42), 0.52, 0.06, hair_m, parent=head_piv)
        cyl(name + "HatCrown", (pos[0], pos[1], pos[2] + 2.70), 0.32, 0.5, hair_m, parent=head_piv)
        cyl(name + "HatBand", (pos[0], pos[1], pos[2] + 2.52), 0.33, 0.09, mat(name + "Band", "c9a227"), parent=head_piv)
    elif style == "cap":
        box(name + "Cap", (pos[0], pos[1], pos[2] + 2.42), (0.72, 0.72, 0.18), hair_m, parent=head_piv)
        box(name + "CapBrim", (pos[0], pos[1] + 0.45, pos[2] + 2.34), (0.6, 0.34, 0.06), hair_m, parent=head_piv)
    elif style == "spiky":
        box(name + "HairTop", (pos[0], pos[1], pos[2] + 2.42), (0.7, 0.7, 0.16), hair_m, parent=head_piv)
        for i in range(5):
            box(f"{name}Spike{i}", (pos[0] - 0.24 + i * 0.12, pos[1], pos[2] + 2.62), (0.1, 0.1, 0.24), hair_m, parent=head_piv)
    elif style == "bun":
        box(name + "HairTop", (pos[0], pos[1], pos[2] + 2.42), (0.71, 0.71, 0.16), hair_m, parent=head_piv)
        ball(name + "Bun", (pos[0], pos[1] - 0.28, pos[2] + 2.55), 0.17, hair_m, parent=head_piv)
    else:
        box(name + "HairTop", (pos[0], pos[1], pos[2] + 2.44), (0.72, 0.74, 0.14), hair_m, parent=head_piv)
        box(name + "HairL", (pos[0] - 0.35, pos[1], pos[2] + 2.22), (0.07, 0.7, 0.36), hair_m, parent=head_piv)
        box(name + "HairR", (pos[0] + 0.35, pos[1], pos[2] + 2.22), (0.07, 0.7, 0.36), hair_m, parent=head_piv)
    parts.update({"legs": legs, "arms": arms, "head_piv": head_piv, "eyes": eyes, "mouth": mouth})
    return parts


keeper = build_actor("keeper", (-1.5, -1.6, 0), "2a2a33", "2a2a33", "f0b98a", "tophat", "1f1a17", keeper=True)
hero = build_actor("hero", (1.2, 3.0, 0), "2f4a6b", "1e2533", "f1c27d", "cap", "2f4a6b")
build_actor("crowd1", (-2.4, 1.2, 0), "c0392b", "264653", "e0a97c", "bob", "3b2314")
build_actor("crowd2", (0.2, 1.6, 0), "2e8b57", "1e2533", "b98159", "spiky", "1f1a17")
build_actor("crowd3", (2.8, 1.0, 0), "e07a5f", "2b2f3a", "8d5a3b", "bun", "6b4226")

# --- camera: three hard-cut shots with constant interpolation ---
cam_data = bpy.data.cameras.new("Camera")
cam_data.lens = 35
cam_data.clip_end = 400
cam_obj = bpy.data.objects.new("Camera", cam_data)
scene.collection.objects.link(cam_obj)
scene.camera = cam_obj


def look_at(obj, target):
    direction = Vector(target) - obj.location
    obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()


def cam_key(frame, loc, target, lens=None):
    scene.frame_set(frame)
    cam_obj.location = loc
    look_at(cam_obj, target)
    if lens:
        cam_data.lens = lens
    cam_obj.keyframe_insert("location", frame=frame)
    cam_obj.keyframe_insert("rotation_euler", frame=frame)
    if lens:
        cam_data.keyframe_insert("lens", frame=frame)


cam_key(1, (-1.5, 0.45, 2.35), (-1.5, -1.6, 2.15), lens=42)
cam_key(29, (0.8, 9.2, 4.2), (0, -7.5, 2.1), lens=28)
cam_key(53, (1.2, 5.5, 2.1), (1.2, 3.0, 2.05), lens=40)
cam_key(72, (1.2, 5.5, 2.1), (1.2, 3.0, 2.05))
try:
    _act = cam_obj.animation_data.action if cam_obj.animation_data else None
    _fcs = []
    if _act is not None:
        if hasattr(_act, "fcurves"):
            _fcs = list(_act.fcurves)
        else:  # Blender 4.4+/5 layered actions
            for _layer in _act.layers:
                for _strip in _layer.strips:
                    _bag = getattr(_strip, "channelbag", None)
                    if _bag is not None:
                        _fcs.extend(_bag.fcurves)
    for fc in _fcs:
        for kp in fc.keyframe_points:
            kp.interpolation = "CONSTANT"
except Exception as _e:
    print("camera interpolation guard:", _e)

# keeper points during the wide shot (frames 29-45)
arm = keeper["arms"][1]
arm.rotation_euler.x = 0.05
arm.keyframe_insert("rotation_euler", index=0, frame=29)
arm.rotation_euler.x = -1.5
arm.keyframe_insert("rotation_euler", index=0, frame=35)
arm.rotation_euler.x = -1.5
arm.keyframe_insert("rotation_euler", index=0, frame=45)
arm.rotation_euler.x = 0.05
arm.keyframe_insert("rotation_euler", index=0, frame=52)

# talking mouths: scale pulse every 2 frames during each speaker's shots
for actor, f0, f1 in ((keeper, 1, 52), (hero, 53, 72)):
    mouth = actor["mouth"]
    for f in range(f0, f1 + 1, 2):
        mouth.scale = (1.0, 1.0, 3.0) if (f // 2) % 3 else (1.0, 1.0, 1.0)
        mouth.keyframe_insert("scale", frame=f)
# blinks
for actor in (keeper, hero):
    for e in actor["eyes"]:
        for f0 in (20, 55):
            e.scale = (1, 1, 1)
            e.keyframe_insert("scale", frame=f0)
            e.scale = (1, 1, 0.15)
            e.keyframe_insert("scale", frame=f0 + 2)
            e.scale = (1, 1, 1)
            e.keyframe_insert("scale", frame=f0 + 4)

# --- render all 72 frames as PNG sequence ---
scene.render.filepath = os.path.join(OUT, "f_")
for f in range(1, 73):
    scene.frame_set(f)
    scene.render.filepath = os.path.join(OUT, f"f_{f:04d}.png")
    bpy.ops.render.render(write_still=True)
print("WROTE", OUT)
