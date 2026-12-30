# -*- coding: utf-8 -*-
"""
build_3d_assets.py (v2) — prozedurale 3D-Asset-Pipeline für "Die Verschwörung"
Läuft headless:  blender --background --python build/build_3d_assets.py

v2-Upgrade (Detail-Tiefe):
  - Charaktere: mehr Segmente, Bevels, Gelenk-Kugeln, Augen, Kragen/Knöpfe,
    Brillen als Ringe, detailliertere Hüte/Bärte
  - Props: alle Zylinder/Kugeln mit höheren Segmentzahlen, mehr Bevels,
    zusätzliche Details (Buchbänder, Uhrzeiger-Marker, Fransen, Säulenfluten …)
  - 14 NEUE Props: display_case, wall_painting, floor_lamp, stack_of_books,
    typewriter, paper_drier, barrel, coat_stand, bust, grandfather_clock,
    fireplace, column, wall_sconce, rug_round

Erzeugt nach detective-akte/assets/models/:
  characters/  detective.glb, archivar.glb, historiker.glb, typograf.glb, zeuge.glb
               (Origin am Boden, 1E=1m, Pivot-Knoten: legL/legR/armL/armR/head/body)
  props/       (Origin: Bodenmittelpunkt; Rückseite/-Y = Wandseite)
"""
import bpy, math, random, os

random.seed(1848)  # Jahr aus dem Referenz-Dialog

OUT_ROOT = "/Users/qwen/games/detective-akte/assets/models"
CHAR_DIR = os.path.join(OUT_ROOT, "characters")
PROP_DIR = os.path.join(OUT_ROOT, "props")
os.makedirs(CHAR_DIR, exist_ok=True)
os.makedirs(PROP_DIR, exist_ok=True)

_MAT_CACHE = {}

# ---------------------------------------------------------------- helpers
def reset_scene():
    for ob in list(bpy.data.objects):
        bpy.data.objects.remove(ob, do_unlink=True)
    for blk in (bpy.data.meshes, bpy.data.images,
                bpy.data.curves, bpy.data.armatures):
        for item in list(blk):
            try:
                blk.remove(item, do_unlink=True)
            except Exception:
                pass
    # Materialien bleiben bestehen (Modul-Palette wird wiederverwendet)

def _set_input(node, names, value):
    for n in names:
        if n in node.inputs:
            node.inputs[n].default_value = value
            return True
    return False

def mat(name, hexcolor, rough=0.75, metal=0.0, emit=0.0, alpha=1.0):
    key = (hexcolor, rough, metal, emit, alpha)
    if key in _MAT_CACHE:
        return _MAT_CACHE[key]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    def lin(c):
        return c/12.92 if c <= 0.04045 else ((c+0.055)/1.055)**2.4
    r, g, b = (lin(int(hexcolor[i:i+2], 16)/255.0) for i in (1, 3, 5))
    _set_input(bsdf, ["Base Color"], (r, g, b, 1.0))
    _set_input(bsdf, ["Roughness"], rough)
    _set_input(bsdf, ["Metallic"], metal)
    if emit > 0:
        _set_input(bsdf, ["Emission Color", "Emission"], (r, g, b, 1.0))
        _set_input(bsdf, ["Emission Strength"], emit)
    if alpha < 1.0:
        _set_input(bsdf, ["Alpha"], alpha)
        try:
            m.surface_render_method = 'BLENDED'   # Blender 4.2+
        except Exception:
            pass
        try:
            m.blend_method = 'BLEND'               # ältere Blender
        except Exception:
            pass
    _MAT_CACHE[key] = m
    return m

def box(name, sx, sy, sz, loc, m, rot=(0, 0, 0), bevel=0.0, parent=None):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
    ob = bpy.context.active_object
    ob.name = name
    ob.scale = (sx, sy, sz)
    ob.data.materials.append(m)
    if bevel > 0:
        bpy.ops.object.transform_apply(scale=True)
        bv = ob.modifiers.new("Bevel", 'BEVEL')
        bv.width = bevel
        bv.segments = 2
        bv.limit_method = 'ANGLE'
        bv.angle_limit = math.radians(40)
    if parent:
        # Rig-Konvention: loc ist RELATIV zum Parent. Kein matrix_parent_inverse,
        # damit das Teil dem Parent folgt (Wandel-Animation der Pivots).
        ob.parent = parent
    return ob

def cyl(name, radius, depth, loc, m, rot=(0, 0, 0), verts=20, parent=None, smooth=True):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=radius,
                                        depth=depth, location=loc, rotation=rot)
    ob = bpy.context.active_object
    ob.name = name
    ob.data.materials.append(m)
    if smooth:
        bpy.ops.object.shade_smooth()
    if parent:
        # Rig-Konvention: loc ist RELATIV zum Parent. Kein matrix_parent_inverse,
        # damit das Teil dem Parent folgt (Wandel-Animation der Pivots).
        ob.parent = parent
    return ob

def sphere(name, radius, loc, m, seg=20, rings=14, parent=None, smooth=True):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=radius, segments=seg,
                                         ring_count=rings, location=loc)
    ob = bpy.context.active_object
    ob.name = name
    ob.data.materials.append(m)
    if smooth:
        bpy.ops.object.shade_smooth()
    if parent:
        # Rig-Konvention: loc ist RELATIV zum Parent. Kein matrix_parent_inverse,
        # damit das Teil dem Parent folgt (Wandel-Animation der Pivots).
        ob.parent = parent
    return ob

def cone(name, radius, depth, loc, m, rot=(0, 0, 0), verts=16, parent=None, smooth=True):
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=radius,
                                    radius2=0.0, depth=depth, location=loc, rotation=rot)
    ob = bpy.context.active_object
    ob.name = name
    ob.data.materials.append(m)
    if smooth:
        bpy.ops.object.shade_smooth()
    if parent:
        # Rig-Konvention: loc ist RELATIV zum Parent. Kein matrix_parent_inverse,
        # damit das Teil dem Parent folgt (Wandel-Animation der Pivots).
        ob.parent = parent
    return ob

def torus(name, major, minor, loc, m, rot=(0, 0, 0), parent=None):
    bpy.ops.mesh.primitive_torus_add(major_radius=major, minor_radius=minor,
                                     major_segments=28, minor_segments=12,
                                     location=loc, rotation=rot)
    ob = bpy.context.active_object
    ob.name = name
    ob.data.materials.append(m)
    bpy.ops.object.shade_smooth()
    if parent:
        # Rig-Konvention: loc ist RELATIV zum Parent. Kein matrix_parent_inverse,
        # damit das Teil dem Parent folgt (Wandel-Animation der Pivots).
        ob.parent = parent
    return ob

def empty(name, loc):
    ob = bpy.data.objects.new(name, None)
    ob.location = loc
    bpy.context.collection.objects.link(ob)
    return ob

def join(objs, name):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    ob = bpy.context.active_object
    ob.name = name
    return ob

def select_only(objs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]

def export_glb(path, objs=None):
    # Szene wird pro Asset zurückgesetzt -> komplette Szene exportieren
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB',
                              use_selection=False, export_apply=True,
                              export_animations=False, export_yup=True)

# ---------------------------------------------------------------- palette
WOOD_DARK   = mat("wood_dark",  "#4a3222", rough=0.8)
WOOD_MID    = mat("wood_mid",   "#6b4a2f", rough=0.8)
WOOD_LIGHT  = mat("wood_light", "#8a6a45", rough=0.8)
WOOD_RED    = mat("wood_red",   "#5d3a2a", rough=0.8)
PARCHMENT   = mat("parchment",  "#e8dcc0", rough=0.9)
PAPER_W     = mat("paper_white","#f2ead8", rough=0.9)
IRON        = mat("iron",       "#3a3a3e", rough=0.45, metal=0.8)
IRON_DARK   = mat("iron_dark",  "#26262a", rough=0.5, metal=0.7)
BRASS       = mat("brass",      "#b08d3e", rough=0.35, metal=0.9)
BRASS_DARK  = mat("brass_dark", "#8a6d2f", rough=0.45, metal=0.85)
GREEN_GLASS = mat("green_glass","#1d5c34", rough=0.3, emit=0.55)
GOLD        = mat("gold",       "#e8b923", rough=0.3, metal=0.7, emit=0.35)
RED_CLOTH   = mat("red_cloth",  "#8c2f2f", rough=0.9)
CREAM       = mat("cream",      "#d8cbb0", rough=0.9)
CHARCOAL    = mat("charcoal",   "#2e2c2a", rough=0.9)
SKIN        = mat("skin",       "#e8b89a", rough=0.85)
SKIN_OLD    = mat("skin_old",   "#dcae90", rough=0.85)
WHITE_HAIR  = mat("white_hair", "#e8e4dc", rough=0.9)
BROWN_HAIR  = mat("brown_hair", "#5a4632", rough=0.9)
INK         = mat("ink",        "#1c1c24", rough=0.6)
LEATHER     = mat("leather",    "#6e4a2f", rough=0.7)
LEATHER_D   = mat("leather_d",  "#4a3222", rough=0.7)
COAT_BROWN  = mat("coat_brown", "#8b6b43", rough=0.85)
TROUSERS    = mat("trousers",   "#3c3a38", rough=0.9)
SHOE        = mat("shoe",       "#241f1c", rough=0.7)
ROBE_PURPLE = mat("robe_purple","#8a5fb8", rough=0.9)
ROBE_BLUE   = mat("robe_blue",  "#4a7fc0", rough=0.9)
ROBE_RED    = mat("robe_red",   "#b05a4a", rough=0.9)
# neu in v2:
MARBLE      = mat("marble",     "#d8d2c4", rough=0.35)
STONE       = mat("stone",      "#6e675c", rough=0.95)
STONE_DARK  = mat("stone_dark", "#4a453c", rough=0.95)
GLASS       = mat("glass",      "#cfe4e4", rough=0.08, alpha=0.18)
FIRE_GLOW   = mat("fire_glow",  "#ff8c2e", rough=0.6, emit=2.6)
EMBER       = mat("ember",      "#c8451e", rough=0.7, emit=1.2)
CANVAS_ART  = mat("canvas_art", "#3a4a5c", rough=0.9)
BRICK       = mat("brick",      "#7a4a3a", rough=0.95)
BRASS_SHADE = mat("lamp_shade", "#d8c090", rough=0.85)
BOOK_COLS   = [mat(f"book_{i}", c, rough=0.85) for i, c in enumerate(
    ["#7a3b2e", "#3e5c76", "#5e4a2f", "#6b2737", "#2f4a3a", "#8a6a45",
     "#4a3a5c", "#a0522d", "#37474f", "#7d5a3c", "#543a2a", "#46604a"])]
BOOK_COLS_GOLD = BOOK_COLS + [mat("book_gold_band", "#c8a050", rough=0.4, metal=0.6)]

# ---------------------------------------------------------------- character
def build_character(coat, accent, opts):
    """Figur v2 (mehr Detail), Origin am Boden (z=0), Blickrichtung Blender -Y
    (im Client nach GLTF-Export: +Z). Pivot-Knoten: legL, legR, armL, armR, head, body."""
    objs = []
    skin = SKIN_OLD if opts.get("old") else SKIN
    hair_m = WHITE_HAIR if opts.get("white_hair") else BROWN_HAIR
    eye_m = mat("eye", "#26221e", rough=0.4)

    hip_z = 0.56
    for side, sx in (("L", -1), ("R", 1)):
        pivot = empty(f"leg{side}", (sx*0.09, 0, hip_z))
        sphere(f"leg{side}_hip", 0.075, (0, 0, -0.04), TROUSERS, parent=pivot)
        box(f"leg{side}_mesh", 0.135, 0.155, 0.50, (0, 0, -0.23), TROUSERS,
            bevel=0.02, parent=pivot)
        sphere(f"leg{side}_knee", 0.062, (0, 0, -0.46), TROUSERS, parent=pivot)
        box(f"leg{side}_shoe", 0.145, 0.24, 0.085, (0, -0.03, -0.5175), SHOE,
            bevel=0.025, parent=pivot)
        objs += [pivot]

    body = box("body", 0.37, 0.25, 0.55, (0, 0, hip_z + 0.275), coat, bevel=0.03)
    objs.append(body)
    # Nacken (brückt Lücke Körper→Kopf)
    cyl("neck", 0.05, 0.12, (0, 0, hip_z + 0.56), skin, verts=14, parent=body)
    # Kragen + Knöpfe + Gürtel
    for sx in (-1, 1):
        box(f"collar_{'L' if sx<0 else 'R'}", 0.10, 0.05, 0.10,
            (sx*0.10, -0.10, hip_z + 0.52), coat,
            rot=(math.radians(-20), 0, sx*math.radians(15)), bevel=0.01)
    for i in range(3):
        sphere(f"button_{i}", 0.016, (0, -0.135, hip_z + 0.18 + i*0.14),
               BRASS if opts.get("badge") else LEATHER_D)
    box("belt", 0.38, 0.26, 0.05, (0, 0, hip_z + 0.02), LEATHER_D, bevel=0.008)
    if opts.get("coat_skirt"):
        box("body_skirt", 0.40, 0.27, 0.30, (0, 0, hip_z - 0.10), coat, bevel=0.02)

    for side, sx in (("L", -1), ("R", 1)):
        pivot = empty(f"arm{side}", (sx*0.235, 0, hip_z + 0.50))
        sphere(f"shoulder_{'L' if sx<0 else 'R'}", 0.075, (0, 0, 0.02),
               accent or coat, parent=pivot)
        box(f"arm{side}_mesh", 0.105, 0.125, 0.40, (0, 0, -0.20), accent or coat,
            bevel=0.02, parent=pivot)
        sphere(f"elbow_{'L' if sx<0 else 'R'}", 0.055, (0, 0, -0.40),
               accent or coat, parent=pivot)
        sphere(f"hand{side}", 0.06, (0, 0, -0.46), skin, parent=pivot)
        objs += [pivot]

    head_pivot = empty("head", (0, 0, hip_z + 0.62))
    sphere("head_mesh", 0.155, (0, 0, 0.10), skin, seg=24, rings=16, parent=head_pivot)
    # Gesicht: Augen, Nase, Ohren
    for sx in (-1, 1):
        sphere(f"eye_{'L' if sx<0 else 'R'}", 0.020,
               (sx*0.058, -0.135, 0.125), eye_m, seg=10, rings=8, parent=head_pivot)
        sphere(f"ear_{'L' if sx<0 else 'R'}", 0.032,
               (sx*0.15, 0.01, 0.10), skin, seg=10, rings=8, parent=head_pivot)
    box("nose", 0.042, 0.055, 0.055, (0, -0.155, 0.085), skin, bevel=0.012, parent=head_pivot)
    objs.append(head_pivot)

    if opts.get("hat"):
        cyl("hat_brim", 0.24, 0.028, (0, 0, 0.205), opts["hat_m"], verts=28, parent=head_pivot)
        cyl("hat_crown", 0.155, 0.17, (0, 0, 0.30), opts["hat_m"], verts=28, parent=head_pivot)
        cyl("hat_band", 0.16, 0.035, (0, 0, 0.245), LEATHER_D, verts=28, parent=head_pivot)
    elif opts.get("cap"):
        cyl("cap", 0.165, 0.09, (0, 0, 0.225), opts["hat_m"], verts=24, parent=head_pivot)
        box("cap_brim", 0.16, 0.09, 0.02, (0, -0.14, 0.19), opts["hat_m"],
            rot=(math.radians(12), 0, 0), bevel=0.006, parent=head_pivot)
    else:
        hair = sphere("hair", 0.165, (0, 0.015, 0.135), hair_m, parent=head_pivot)
        hair.scale = (1, 1, 0.72)
        sphere("hair_back", 0.10, (0, 0.09, 0.06), hair_m, parent=head_pivot)

    if opts.get("beard"):
        box("beard", 0.20, 0.10, 0.17, (0, -0.10, -0.05), WHITE_HAIR,
            bevel=0.03, parent=head_pivot)
        box("mustache", 0.09, 0.04, 0.03, (0, -0.15, 0.045), WHITE_HAIR,
            bevel=0.008, parent=head_pivot)
    if opts.get("glasses"):
        for sx in (-1, 1):
            torus(f"glass_ring_{'L' if sx<0 else 'R'}", 0.036, 0.006,
                  (sx*0.058, -0.145, 0.125), CHARCOAL,
                  rot=(math.radians(90), 0, 0), parent=head_pivot)
        box("glass_bridge", 0.05, 0.012, 0.012, (0, -0.15, 0.125), CHARCOAL, parent=head_pivot)

    if opts.get("badge"):
        box("badge", 0.055, 0.02, 0.055, (-0.10, -0.135, hip_z + 0.42), GOLD,
            bevel=0.006, parent=body)
    if opts.get("magnifier"):
        torus("mag_ring", 0.055, 0.012, (0.23, -0.18, hip_z + 0.05), BRASS, parent=body)
        cyl("mag_lens", 0.05, 0.01, (0.23, -0.18, hip_z + 0.05), GREEN_GLASS,
            rot=(math.radians(90), 0, 0), parent=body)
        cyl("mag_handle", 0.014, 0.12, (0.23, -0.12, hip_z - 0.02), LEATHER_D,
            rot=(math.radians(30), 0, 0), parent=body)
    if opts.get("held_book"):
        box("held_book", 0.16, 0.05, 0.22, (0.23, -0.16, hip_z + 0.06), opts["held_book"],
            bevel=0.008, parent=body)
        box("held_book_pages", 0.15, 0.042, 0.21, (0.235, -0.16, hip_z + 0.06),
            PAPER_W, parent=body)
    if opts.get("held_scroll"):
        cyl("held_scroll", 0.035, 0.26, (0.23, -0.16, hip_z + 0.02), PARCHMENT,
            rot=(math.radians(90), 0, 0), verts=16, parent=body)
        for sz in (-1, 1):
            cyl(f"scroll_rod_{sz}", 0.042, 0.02, (0.23, -0.16 + sz*0.14, hip_z + 0.02),
                WOOD_DARK, rot=(math.radians(90), 0, 0), verts=12, parent=body)
    if opts.get("cane"):
        cyl("cane", 0.016, 0.62, (-0.26, -0.10, hip_z - 0.25), LEATHER_D, verts=12, parent=body)
        sphere("cane_knob", 0.032, (-0.26, -0.10, hip_z + 0.07), BRASS, parent=body)
    if opts.get("apron"):
        box("apron", 0.30, 0.02, 0.42, (0, -0.135, hip_z + 0.10), opts["apron"],
            bevel=0.008, parent=body)
        box("apron_strap", 0.03, 0.02, 0.30, (0, -0.10, hip_z + 0.42), opts["apron"], parent=body)
    return objs

CHARACTERS = [
    ("detective", dict(coat=COAT_BROWN, accent=None, opts=dict(
        hat=True, hat_m=mat("hat_felt", "#4a3a2c", rough=0.9),
        badge=True, magnifier=True, coat_skirt=True))),
    ("archivar", dict(coat=ROBE_PURPLE, accent=ROBE_PURPLE, opts=dict(
        old=True, white_hair=True, glasses=True, held_book=ROBE_BLUE))),
    ("historiker", dict(coat=ROBE_BLUE, accent=ROBE_BLUE, opts=dict(
        held_scroll=True))),
    ("typograf", dict(coat=mat("shirt_white", "#ddd8cc", rough=0.9),
                      accent=mat("vest_orange", "#c07030", rough=0.9), opts=dict(
        cap=True, hat_m=mat("cap_dark", "#3a3a3e", rough=0.9),
        apron=INK, held_book=RED_CLOTH))),
    ("zeuge", dict(coat=ROBE_RED, accent=ROBE_RED, opts=dict(
        old=True, white_hair=True, beard=True, cane=True))),
]

def export_characters():
    for name, spec in CHARACTERS:
        reset_scene()
        objs = build_character(spec["coat"], spec["accent"], spec["opts"])
        export_glb(os.path.join(CHAR_DIR, f"{name}.glb"), objs)
        print(f"[OK] character {name}", flush=True)

# ---------------------------------------------------------------- props (v2: mehr Detail)
def prop_bookshelf():
    """1.8m breit, 2.2m hoch. Öffnung nach -Y (Client: Rückseite an Wand)."""
    W, H, D = 1.8, 2.2, 0.35
    frame = []
    frame.append(box("shelf_back", W, 0.04, H, (0, D/2 - 0.02, H/2), WOOD_DARK))
    for sx in (-1, 1):
        frame.append(box(f"shelf_side_{'L' if sx<0 else 'R'}", 0.055, D, H,
                         (sx*(W/2 - 0.0275), 0, H/2), WOOD_MID, bevel=0.012))
    frame.append(box("shelf_top", W, D, 0.06, (0, 0, H - 0.03), WOOD_MID, bevel=0.012))
    frame.append(box("shelf_crown", W + 0.10, D + 0.05, 0.06, (0, 0, H + 0.03), WOOD_DARK, bevel=0.015))
    frame.append(box("shelf_crown2", W + 0.04, D + 0.02, 0.04, (0, 0, H - 0.02), WOOD_DARK, bevel=0.01))
    frame.append(box("shelf_base", W, D, 0.10, (0, 0, 0.05), WOOD_DARK, bevel=0.012))
    books = []
    bands = []
    for i, sy in enumerate([0.16, 0.62, 1.08, 1.54]):
        frame.append(box(f"shelf_board_{i}", W - 0.1, D - 0.06, 0.04, (0, -0.02, sy), WOOD_MID))
        x = -W/2 + 0.08
        n = 0
        while x < W/2 - 0.12:
            bw = random.uniform(0.028, 0.052)
            bh = random.uniform(0.20, 0.30)
            bd = random.uniform(0.14, 0.20)
            lean = random.choice([0, 0, 0, 0.06, -0.06])
            col = random.choice(BOOK_COLS)
            bk = box(f"book_{i}_{n}", bw, bd, bh, (x + bw/2, -0.02, sy + 0.02 + bh/2),
                     col, rot=(0, lean, 0))
            books.append(bk)
            # goldenes Banner auf manchen Buchrücken
            if random.random() < 0.3:
                bands.append(box(f"band_{i}_{n}", bw + 0.002, 0.004, 0.02,
                                 (x + bw/2, -0.02 - bd/2, sy + 0.02 + bh*0.75),
                                 mat("book_gold_band", "#c8a050", rough=0.4, metal=0.6)))
            x += bw + random.uniform(0.002, 0.012)
            if random.random() < 0.07:
                x += random.uniform(0.05, 0.15)
            n += 1
        # liegender Stapel auf einem Brett
        if i in (1, 3):
            for s in range(3):
                books.append(box(f"flat_{i}_{s}", 0.24, 0.16, 0.035,
                                 (W/2 - 0.25, -0.03, sy + 0.04 + s*0.037),
                                 random.choice(BOOK_COLS), rot=(0, 0, random.uniform(-0.05, 0.05))))
    if books:
        frame.append(join(books, "books_joined"))
    if bands:
        frame.append(join(bands, "bands_joined"))
    export_glb(os.path.join(PROP_DIR, "bookshelf.glb"), frame)
    print("[OK] prop bookshelf", flush=True)

def prop_desk():
    H = 0.78
    objs = []
    objs.append(box("desk_top", 1.5, 0.8, 0.05, (0, 0, H - 0.025), WOOD_RED, bevel=0.015))
    objs.append(box("desk_top_edge", 1.54, 0.84, 0.02, (0, 0, H - 0.055), WOOD_DARK, bevel=0.006))
    objs.append(box("desk_mod_L", 0.45, 0.7, 0.62, (-0.5, 0, 0.33), WOOD_MID, bevel=0.01))
    objs.append(box("desk_mod_R", 0.45, 0.7, 0.62, (0.5, 0, 0.33), WOOD_MID, bevel=0.01))
    for i in range(3):
        z = 0.16 + i*0.18
        objs.append(box(f"desk_drawer_{i}", 0.40, 0.02, 0.14, (-0.5, -0.36, z), WOOD_LIGHT, bevel=0.005))
        torus(f"desk_pull_{i}", 0.022, 0.005, (-0.5, -0.375, z), BRASS,
              rot=(math.radians(90), 0, 0))
    objs.append(box("desk_mod_R_front", 0.45, 0.02, 0.62, (0.5, -0.35, 0.33), WOOD_LIGHT, bevel=0.005))
    objs.append(box("desk_kick", 1.4, 0.04, 0.10, (0, -0.30, 0.05), WOOD_DARK))
    export_glb(os.path.join(PROP_DIR, "desk.glb"), objs)
    print("[OK] prop desk", flush=True)

def prop_chair():
    objs = []
    objs.append(box("chair_seat", 0.44, 0.44, 0.05, (0, 0, 0.46), WOOD_MID, bevel=0.008))
    objs.append(box("chair_cushion", 0.40, 0.40, 0.035, (0, 0, 0.50), RED_CLOTH, bevel=0.012))
    for sx in (-1, 1):
        for sy in (-1, 1):
            # gedrechselte Beine
            objs.append(cyl(f"chair_leg_{sx}_{sy}", 0.028, 0.44, (sx*0.18, sy*0.18, 0.22),
                            WOOD_DARK, verts=12))
            objs.append(sphere(f"chair_legball_{sx}_{sy}", 0.036, (sx*0.18, sy*0.18, 0.30),
                               WOOD_DARK, seg=10, rings=7))
    objs.append(box("chair_back", 0.44, 0.05, 0.16, (0, 0.20, 0.62), WOOD_MID, bevel=0.008))
    objs.append(box("chair_back_top", 0.44, 0.05, 0.10, (0, 0.20, 0.95), WOOD_MID, bevel=0.008))
    for i in range(2):
        objs.append(box(f"chair_slat_{i}", 0.36, 0.03, 0.06, (0, 0.20, 0.74 + i*0.09), WOOD_DARK))
    for sx in (-1, 1):
        objs.append(box(f"chair_post_{'L' if sx<0 else 'R'}", 0.05, 0.05, 0.52,
                        (sx*0.195, 0.20, 0.72), WOOD_DARK, bevel=0.006))
    export_glb(os.path.join(PROP_DIR, "chair.glb"), objs)
    print("[OK] prop chair", flush=True)

def prop_reading_stand():
    objs = []
    objs.append(cyl("rs_base", 0.30, 0.06, (0, 0, 0.03), WOOD_DARK, verts=20))
    objs.append(cyl("rs_base_trim", 0.26, 0.02, (0, 0, 0.065), BRASS_DARK, verts=20))
    objs.append(cyl("rs_column", 0.055, 0.85, (0, 0, 0.455), WOOD_MID, verts=16))
    objs.append(sphere("rs_knob", 0.07, (0, 0, 0.55), WOOD_DARK, seg=12, rings=8))
    objs.append(box("rs_top", 0.55, 0.42, 0.04, (0, -0.05, 0.95), WOOD_MID,
                    rot=(math.radians(-25), 0, 0), bevel=0.008))
    objs.append(box("rs_lip", 0.55, 0.03, 0.05, (0, -0.24, 0.87), WOOD_DARK,
                    rot=(math.radians(-25), 0, 0)))
    objs.append(box("rs_book", 0.40, 0.30, 0.05, (0, -0.06, 0.99), RED_CLOTH,
                    rot=(math.radians(-25), 0, 0), bevel=0.006))
    objs.append(box("rs_book_pages", 0.38, 0.28, 0.04, (0, -0.062, 0.995), PAPER_W,
                    rot=(math.radians(-25), 0, 0)))
    export_glb(os.path.join(PROP_DIR, "reading_stand.glb"), objs)
    print("[OK] prop reading_stand", flush=True)

def prop_cabinet():
    objs = []
    objs.append(box("cab_body", 0.9, 0.5, 1.9, (0, 0, 0.95), WOOD_DARK, bevel=0.012))
    for i in range(4):
        z = 0.30 + i*0.45
        objs.append(box(f"cab_drawer_{i}", 0.80, 0.03, 0.38, (0, -0.27, z), WOOD_MID, bevel=0.008))
        for sx in (-1, 1):
            torus(f"cab_pull_{i}_{sx}", 0.02, 0.005, (sx*0.18, -0.295, z), BRASS,
                  rot=(math.radians(90), 0, 0))
    objs.append(box("cab_top", 0.96, 0.56, 0.05, (0, 0, 1.925), WOOD_DARK, bevel=0.01))
    objs.append(box("cab_top_trim", 1.0, 0.6, 0.02, (0, 0, 1.955), WOOD_MID, bevel=0.006))
    export_glb(os.path.join(PROP_DIR, "cabinet.glb"), objs)
    print("[OK] prop cabinet", flush=True)

def prop_printing_press():
    objs = []
    objs.append(box("press_base", 1.6, 1.0, 0.25, (0, 0, 0.125), WOOD_DARK, bevel=0.018))
    for sx in (-1, 1):
        objs.append(box(f"press_frame_{'L' if sx<0 else 'R'}", 0.16, 0.9, 1.7,
                        (sx*0.68, 0, 1.10), WOOD_MID, bevel=0.012))
        objs.append(box(f"press_frame_foot_{'L' if sx<0 else 'R'}", 0.24, 1.0, 0.12,
                        (sx*0.68, 0, 0.31), WOOD_DARK, bevel=0.01))
    objs.append(box("press_top_beam", 1.52, 0.30, 0.16, (0, 0, 1.95), WOOD_MID, bevel=0.012))
    objs.append(cyl("press_screw", 0.07, 1.3, (0, 0, 1.3), IRON, verts=20))
    # Gewindegänge als kleine Ringe
    for i in range(6):
        objs.append(torus(f"press_thread_{i}", 0.075, 0.012, (0, 0, 0.75 + i*0.18), IRON_DARK))
    objs.append(box("press_platen", 0.9, 0.55, 0.10, (0, 0, 0.95), IRON_DARK, bevel=0.008))
    objs.append(cyl("press_handle_bar", 0.035, 1.9, (0, -0.55, 1.62), IRON,
                    rot=(0, math.radians(90), 0), verts=12))
    for sx in (-1, 1):
        objs.append(cyl(f"press_grip_{'L' if sx<0 else 'R'}", 0.045, 0.22,
                        (sx*0.95, -0.55, 1.62), LEATHER_D,
                        rot=(0, math.radians(90), 0), verts=12))
    objs.append(box("press_bed", 1.1, 0.7, 0.08, (0, -0.15, 0.30), WOOD_LIGHT, bevel=0.008))
    objs.append(box("press_paper", 0.75, 0.55, 0.015, (0, -0.18, 0.35), PAPER_W))
    objs.append(cyl("press_ink_roller", 0.06, 0.8, (0, 0.12, 0.75), IRON_DARK,
                    rot=(0, math.radians(90), 0), verts=16))
    objs.append(box("press_ink_tray", 0.5, 0.3, 0.04, (0, 0.30, 0.55), IRON_DARK, bevel=0.006))
    objs.append(cyl("press_ink_bucket", 0.14, 0.22, (0.95, 0.30, 0.36), IRON, verts=20))
    objs.append(torus("press_flywheel", 0.30, 0.04, (-0.85, 0.15, 1.10), IRON,
                      rot=(0, math.radians(90), 0)))
    # Speichen im Schwungrad
    for i in range(4):
        a = i * math.pi / 4
        objs.append(box(f"press_spoke_{i}", 0.03, 0.55, 0.03,
                        (-0.85, 0.15, 1.10), IRON_DARK,
                        rot=(a, 0, 0)))
    export_glb(os.path.join(PROP_DIR, "printing_press.glb"), objs)
    print("[OK] prop printing_press", flush=True)

def prop_type_case():
    objs = []
    objs.append(box("tc_box", 0.70, 0.50, 0.08, (0, 0, 0.04), WOOD_LIGHT, bevel=0.008))
    for i in range(1, 4):
        objs.append(box(f"tc_div_x_{i}", 0.015, 0.44, 0.05, (-0.35 + i*0.175, 0, 0.065), WOOD_DARK))
    for i in range(1, 3):
        objs.append(box(f"tc_div_y_{i}", 0.66, 0.015, 0.05, (0, -0.25 + i*0.167, 0.065), WOOD_DARK))
    for ix in range(4):
        for iy in range(3):
            x = -0.35 + ix*0.175 + 0.09
            y = -0.25 + iy*0.167 + 0.08
            for j in range(random.randint(3, 6)):
                objs.append(cyl(f"tc_type_{ix}{iy}_{j}", 0.010, 0.05,
                                (x + random.uniform(-0.06, 0.06),
                                 y + random.uniform(-0.05, 0.05), 0.095), IRON, verts=8))
    export_glb(os.path.join(PROP_DIR, "type_case.glb"), objs)
    print("[OK] prop type_case", flush=True)

def prop_banker_lamp():
    objs = []
    objs.append(cyl("lamp_base", 0.09, 0.03, (0, 0, 0.015), BRASS, verts=20))
    objs.append(cyl("lamp_base_trim", 0.07, 0.012, (0, 0, 0.033), BRASS_DARK, verts=20))
    objs.append(cyl("lamp_stem", 0.018, 0.30, (0, 0, 0.18), BRASS, verts=12))
    objs.append(sphere("lamp_joint", 0.026, (0, 0, 0.33), BRASS, seg=10, rings=7))
    objs.append(cyl("lamp_shade", 0.11, 0.26, (0, -0.02, 0.36), GREEN_GLASS,
                    rot=(math.radians(90), 0, 0), verts=20))
    objs.append(sphere("lamp_bulb", 0.035, (0, -0.02, 0.33),
                       mat("bulb", "#fff2cc", emit=1.6), seg=12, rings=8))
    export_glb(os.path.join(PROP_DIR, "banker_lamp.glb"), objs)
    print("[OK] prop banker_lamp", flush=True)

def prop_paper_stack():
    objs = []
    z = 0.008
    for i in range(7):
        objs.append(box(f"paper_{i}", 0.30, 0.42, 0.012,
                        (random.uniform(-0.01, 0.01), random.uniform(-0.01, 0.01), z),
                        PAPER_W, rot=(0, 0, random.uniform(-0.06, 0.06))))
        z += 0.013
    export_glb(os.path.join(PROP_DIR, "paper_stack.glb"), objs)
    print("[OK] prop paper_stack", flush=True)

def prop_open_book():
    objs = []
    objs.append(box("ob_cover", 0.34, 0.26, 0.02, (0, 0, 0.01), LEATHER_D, bevel=0.006))
    objs.append(box("ob_page_L", 0.16, 0.24, 0.015, (-0.085, 0, 0.03), PARCHMENT,
                    rot=(0, math.radians(6), 0)))
    objs.append(box("ob_page_R", 0.16, 0.24, 0.015, (0.085, 0, 0.03), PARCHMENT,
                    rot=(0, math.radians(-6), 0)))
    objs.append(box("ob_spine", 0.03, 0.26, 0.022, (0, 0, 0.012), LEATHER))
    objs.append(box("ob_ribbon", 0.02, 0.10, 0.004, (0.02, -0.10, 0.045), RED_CLOTH))
    export_glb(os.path.join(PROP_DIR, "open_book.glb"), objs)
    print("[OK] prop open_book", flush=True)

def prop_scroll():
    objs = []
    objs.append(cyl("scroll_roll", 0.035, 0.30, (0, 0, 0.035), PARCHMENT,
                    rot=(0, math.radians(90), 0), verts=16))
    for sx in (-1, 1):
        objs.append(cyl(f"scroll_rod_{sx}", 0.045, 0.025, (sx*0.16, 0, 0.035), WOOD_DARK,
                        rot=(0, math.radians(90), 0), verts=12))
        objs.append(sphere(f"scroll_knob_{sx}", 0.018, (sx*0.175, 0, 0.035), BRASS,
                           seg=8, rings=6))
    objs.append(box("scroll_sheet", 0.26, 0.20, 0.008, (0.02, 0.02, 0.012), PARCHMENT))
    objs.append(cyl("scroll_seal", 0.028, 0.012, (0.02, -0.06, 0.022), RED_CLOTH, verts=12))
    export_glb(os.path.join(PROP_DIR, "scroll.glb"), objs)
    print("[OK] prop scroll", flush=True)

def prop_blackboard():
    objs = []
    objs.append(box("bb_board", 1.6, 0.05, 1.0, (0, 0, 1.35),
                    mat("bb_green", "#2a4a38", rough=0.95)))
    objs.append(box("bb_frame_t", 1.7, 0.07, 0.06, (0, 0, 1.88), WOOD_DARK, bevel=0.008))
    objs.append(box("bb_frame_b", 1.7, 0.07, 0.06, (0, 0, 0.82), WOOD_DARK, bevel=0.008))
    for sx in (-1, 1):
        objs.append(box(f"bb_frame_s_{'L' if sx<0 else 'R'}", 0.06, 0.07, 1.12,
                        (sx*0.83, 0, 1.35), WOOD_DARK, bevel=0.008))
    objs.append(box("bb_ledge", 1.6, 0.10, 0.03, (0, -0.06, 0.85), WOOD_MID))
    for i in range(4):
        objs.append(box(f"bb_chalk_{i}", random.uniform(0.5, 1.2), 0.012, 0.02,
                        (random.uniform(-0.2, 0.2), -0.03, 1.1 + i*0.18), PAPER_W))
    export_glb(os.path.join(PROP_DIR, "blackboard.glb"), objs)
    print("[OK] prop blackboard", flush=True)

def prop_small_table():
    objs = []
    objs.append(box("st_top", 0.8, 0.8, 0.05, (0, 0, 0.72), WOOD_MID, bevel=0.01))
    objs.append(box("st_top_trim", 0.84, 0.84, 0.02, (0, 0, 0.695), WOOD_DARK, bevel=0.005))
    for sx in (-1, 1):
        for sy in (-1, 1):
            objs.append(cyl(f"st_leg_{sx}_{sy}", 0.032, 0.70,
                            (sx*0.34, sy*0.34, 0.35), WOOD_DARK, verts=12))
            objs.append(sphere(f"st_foot_{sx}_{sy}", 0.045, (sx*0.34, sy*0.34, 0.045),
                               WOOD_DARK, seg=10, rings=7))
    export_glb(os.path.join(PROP_DIR, "small_table.glb"), objs)
    print("[OK] prop small_table", flush=True)

def prop_globe():
    objs = []
    objs.append(cyl("gl_base", 0.16, 0.04, (0, 0, 0.02), WOOD_DARK, verts=20))
    objs.append(cyl("gl_base_trim", 0.13, 0.015, (0, 0, 0.045), BRASS_DARK, verts=20))
    objs.append(cyl("gl_post", 0.02, 0.55, (0, 0, 0.30), BRASS, verts=10))
    objs.append(sphere("gl_globe", 0.20, (0, 0, 0.78),
                       mat("globe_blue", "#3e6b8c", rough=0.6), seg=24, rings=16))
    objs.append(torus("gl_ring", 0.215, 0.012, (0, 0, 0.78), BRASS,
                      rot=(0, math.radians(23.5), 0)))
    # Meridian-Bogen
    objs.append(torus("gl_meridian", 0.21, 0.008, (0, 0, 0.78), BRASS_DARK,
                      rot=(math.radians(90), 0, math.radians(23.5))))
    export_glb(os.path.join(PROP_DIR, "globe.glb"), objs)
    print("[OK] prop globe", flush=True)

def prop_wall_clock():
    objs = []
    objs.append(cyl("wc_body", 0.28, 0.06, (0, 0, 0), IRON_DARK,
                    rot=(math.radians(90), 0, 0), verts=28))
    objs.append(torus("wc_bezel", 0.27, 0.015, (0, -0.03, 0), BRASS,
                      rot=(math.radians(90), 0, 0)))
    objs.append(cyl("wc_face", 0.24, 0.02, (0, -0.04, 0), PAPER_W,
                    rot=(math.radians(90), 0, 0), verts=28))
    # Stunden-Marker
    for i in range(12):
        a = i * math.pi / 6
        objs.append(box(f"wc_mark_{i}", 0.015, 0.008, 0.035,
                        (math.sin(a)*0.20, -0.052, math.cos(a)*0.20), CHARCOAL,
                        rot=(0, 0, -a)))
    objs.append(box("wc_hand_h", 0.02, 0.01, 0.12, (0, -0.06, 0.05), CHARCOAL))
    objs.append(box("wc_hand_m", 0.015, 0.01, 0.18, (0.04, -0.06, -0.03), CHARCOAL,
                    rot=(0, 0, math.radians(120))))
    objs.append(sphere("wc_hub", 0.018, (0, -0.062, 0), BRASS, seg=10, rings=7))
    export_glb(os.path.join(PROP_DIR, "wall_clock.glb"), objs)
    print("[OK] prop wall_clock", flush=True)

def prop_candle():
    objs = []
    objs.append(cyl("cnd_dish", 0.07, 0.015, (0, 0, 0.008), BRASS, verts=16))
    objs.append(cyl("cnd_base", 0.05, 0.02, (0, 0, 0.02), BRASS, verts=16))
    objs.append(cyl("cnd_body", 0.026, 0.16, (0, 0, 0.11), CREAM, verts=14))
    objs.append(sphere("cnd_drip", 0.012, (0.02, 0.01, 0.14), CREAM, seg=8, rings=6))
    objs.append(cyl("cnd_wick", 0.004, 0.02, (0, 0, 0.20), CHARCOAL, verts=6))
    objs.append(cone("cnd_flame", 0.02, 0.06, (0, 0, 0.235),
                     mat("flame", "#ffcf6e", emit=2.2), verts=12))
    export_glb(os.path.join(PROP_DIR, "candle.glb"), objs)
    print("[OK] prop candle", flush=True)

def prop_bench():
    objs = []
    # Sitz aus Latten
    for i in range(3):
        objs.append(box(f"bench_slat_{i}", 1.4, 0.12, 0.05, (0, -0.13 + i*0.13, 0.45),
                        WOOD_MID, bevel=0.008))
    for sx in (-1, 1):
        objs.append(box(f"bench_leg_{'L' if sx<0 else 'R'}", 0.08, 0.36, 0.42,
                        (sx*0.6, 0, 0.21), WOOD_DARK, bevel=0.008))
        objs.append(box(f"bench_foot_{'L' if sx<0 else 'R'}", 0.14, 0.44, 0.05,
                        (sx*0.6, 0, 0.025), WOOD_DARK, bevel=0.006))
    export_glb(os.path.join(PROP_DIR, "bench.glb"), objs)
    print("[OK] prop bench", flush=True)

def prop_reception_desk():
    objs = []
    objs.append(box("rd_top", 2.2, 0.7, 0.06, (0, 0, 1.02), WOOD_RED, bevel=0.015))
    objs.append(box("rd_top_trim", 2.24, 0.74, 0.02, (0, 0, 0.99), WOOD_DARK, bevel=0.006))
    objs.append(box("rd_front", 2.2, 0.04, 0.95, (0, -0.33, 0.51), WOOD_MID, bevel=0.01))
    objs.append(box("rd_front_panel", 1.9, 0.02, 0.65, (0, -0.355, 0.50), WOOD_DARK, bevel=0.006))
    objs.append(box("rd_side_L", 0.04, 0.66, 0.95, (-1.08, 0, 0.51), WOOD_MID))
    objs.append(box("rd_side_R", 0.04, 0.66, 0.95, (1.08, 0, 0.51), WOOD_MID))
    # Service-Glocke (Kuppel + Knopf)
    objs.append(sphere("rd_bell", 0.055, (0.7, -0.15, 1.075), BRASS, seg=16, rings=10))
    objs[-1].scale = (1, 1, 0.7)
    objs.append(cyl("rd_bell_base", 0.06, 0.012, (0.7, -0.15, 1.055), BRASS_DARK, verts=16))
    objs.append(sphere("rd_bell_knob", 0.014, (0.7, -0.15, 1.125), BRASS, seg=8, rings=6))
    export_glb(os.path.join(PROP_DIR, "reception_desk.glb"), objs)
    print("[OK] prop reception_desk", flush=True)

def prop_plant():
    objs = []
    objs.append(cyl("pl_pot", 0.16, 0.28, (0, 0, 0.14),
                    mat("pot_terracotta", "#a0522d", rough=0.9), verts=20))
    objs.append(cyl("pl_pot_rim", 0.175, 0.03, (0, 0, 0.275),
                    mat("pot_terracotta", "#a0522d", rough=0.9), verts=20))
    objs.append(cyl("pl_soil", 0.14, 0.02, (0, 0, 0.285),
                    mat("soil", "#3a2c1e", rough=1.0), verts=16))
    leaf = mat("leaf_green", "#3a6b3a", rough=0.95)
    objs.append(cyl("pl_trunk", 0.03, 0.30, (0, 0, 0.42),
                    mat("bark", "#5a4632", rough=0.95), verts=10))
    objs.append(sphere("pl_leaves", 0.26, (0, 0, 0.62), leaf, seg=14, rings=10))
    objs.append(sphere("pl_leaves2", 0.17, (0.12, 0.08, 0.76), leaf, seg=12, rings=9))
    objs.append(sphere("pl_leaves3", 0.14, (-0.13, -0.06, 0.72), leaf, seg=12, rings=9))
    export_glb(os.path.join(PROP_DIR, "plant.glb"), objs)
    print("[OK] prop plant", flush=True)

def prop_rug():
    objs = []
    objs.append(box("rug_base", 3.2, 2.2, 0.012, (0, 0, 0.006),
                    mat("rug_base", "#7a2e2e", rough=0.95)))
    objs.append(box("rug_border", 3.0, 2.0, 0.013, (0, 0, 0.0065),
                    mat("rug_border", "#c8a050", rough=0.95)))
    objs.append(box("rug_field", 2.7, 1.7, 0.014, (0, 0, 0.007),
                    mat("rug_field", "#8c3a3a", rough=0.95)))
    # Fransen an den Kurzseiten
    for sx in (-1, 1):
        for i in range(11):
            objs.append(box(f"rug_fringe_{sx}_{i}", 0.06, 0.012, 0.006,
                            (sx*1.63, -0.95 + i*0.19, 0.006), CREAM))
    export_glb(os.path.join(PROP_DIR, "rug.glb"), objs)
    print("[OK] prop rug", flush=True)

def prop_magnifier():
    """Goldene Boden-Lupe (emissive) als Hinweis-Marker, Origin am Boden."""
    objs = []
    objs.append(torus("magbig_ring", 0.14, 0.028, (0, 0, 0.28), GOLD,
                      rot=(math.radians(90), 0, 0)))
    objs.append(cyl("magbig_lens", 0.125, 0.015, (0, 0, 0.28),
                    mat("lens_gold", "#ffe9a8", emit=0.9),
                    rot=(math.radians(90), 0, 0), verts=24))
    objs.append(cyl("magbig_handle", 0.025, 0.22, (0, 0.16, 0.12), GOLD,
                    rot=(math.radians(-35), 0, 0), verts=12))
    objs.append(sphere("magbig_pommel", 0.032, (0, 0.24, 0.03), GOLD, seg=10, rings=7))
    export_glb(os.path.join(PROP_DIR, "magnifier.glb"), objs)
    print("[OK] prop magnifier", flush=True)

def prop_clue_pedestal():
    """Kleines Pult mit goldener Umrandung für Beweisstücke."""
    objs = []
    objs.append(box("cp_base", 0.5, 0.5, 0.06, (0, 0, 0.03), WOOD_DARK, bevel=0.008))
    objs.append(box("cp_column", 0.16, 0.16, 0.85, (0, 0, 0.48), WOOD_MID, bevel=0.008))
    for sx in (-1, 1):
        for sy in (-1, 1):
            objs.append(box(f"cp_corner_{sx}{sy}", 0.03, 0.03, 0.85,
                            (sx*0.095, sy*0.095, 0.48), BRASS_DARK))
    objs.append(box("cp_top", 0.44, 0.44, 0.05, (0, 0, 0.93), WOOD_RED, bevel=0.01))
    objs.append(box("cp_trim", 0.48, 0.48, 0.02, (0, 0, 0.965), GOLD))
    objs.append(box("cp_doc", 0.30, 0.38, 0.02, (0, 0, 0.985), PARCHMENT))
    export_glb(os.path.join(PROP_DIR, "clue_pedestal.glb"), objs)
    print("[OK] prop clue_pedestal", flush=True)

# ---------------------------------------------------------------- NEUE Props (v2)
def prop_display_case():
    """Museums-Vitrine: Sockel + Glasbox + goldene Vase darin."""
    objs = []
    objs.append(box("dc_base", 0.8, 0.8, 0.10, (0, 0, 0.05), WOOD_DARK, bevel=0.012))
    objs.append(box("dc_column", 0.6, 0.6, 0.75, (0, 0, 0.475), WOOD_MID, bevel=0.01))
    objs.append(box("dc_top", 0.75, 0.75, 0.06, (0, 0, 0.88), WOOD_DARK, bevel=0.01))
    objs.append(box("dc_trim", 0.78, 0.78, 0.02, (0, 0, 0.915), BRASS_DARK))
    # Glaswürfel
    objs.append(box("dc_glass", 0.66, 0.66, 0.75, (0, 0, 1.30), GLASS))
    for sx in (-1, 1):
        for sy in (-1, 1):
            objs.append(box(f"dc_edge_{sx}{sy}", 0.03, 0.03, 0.75,
                            (sx*0.33, sy*0.33, 1.30), BRASS_DARK))
    objs.append(box("dc_glass_top", 0.70, 0.70, 0.03, (0, 0, 1.685), BRASS_DARK, bevel=0.006))
    # Artefakt: golden Amphore
    objs.append(cyl("dc_vase_body", 0.09, 0.22, (0, 0, 1.06), GOLD, verts=20))
    objs.append(cone("dc_vase_neck", 0.05, 0.14, (0, 0, 1.24), GOLD, verts=16))
    objs.append(torus("dc_vase_ring", 0.055, 0.012, (0, 0, 1.18), BRASS_DARK))
    export_glb(os.path.join(PROP_DIR, "display_case.glb"), objs)
    print("[OK] prop display_case", flush=True)

def prop_wall_painting():
    """Ölgemälde im goldenen Rahmen (Rückseite an Wand, -Y)."""
    objs = []
    objs.append(box("wp_canvas", 1.0, 0.04, 0.75, (0, 0, 1.55), CANVAS_ART))
    # Rahmen (4 Leisten)
    objs.append(box("wp_frame_t", 1.14, 0.07, 0.09, (0, -0.01, 1.965), GOLD, bevel=0.008))
    objs.append(box("wp_frame_b", 1.14, 0.07, 0.09, (0, -0.01, 1.135), GOLD, bevel=0.008))
    for sx in (-1, 1):
        objs.append(box(f"wp_frame_s_{'L' if sx<0 else 'R'}", 0.09, 0.07, 0.92,
                        (sx*0.525, -0.01, 1.55), GOLD, bevel=0.008))
    # innerer Lippen-Rahmen
    objs.append(box("wp_lip", 1.02, 0.02, 0.77, (0, -0.035, 1.55), BRASS_DARK))
    export_glb(os.path.join(PROP_DIR, "wall_painting.glb"), objs)
    print("[OK] prop wall_painting", flush=True)

def prop_floor_lamp():
    """Stehlampe: Messingstange + Stoffschirm."""
    objs = []
    objs.append(cyl("fl_base", 0.18, 0.04, (0, 0, 0.02), BRASS_DARK, verts=20))
    objs.append(cyl("fl_base_trim", 0.14, 0.015, (0, 0, 0.045), BRASS, verts=20))
    objs.append(cyl("fl_pole", 0.022, 1.35, (0, 0, 0.70), BRASS, verts=12))
    objs.append(sphere("fl_joint", 0.035, (0, 0, 1.38), BRASS_DARK, seg=12, rings=8))
    objs.append(cyl("fl_shade", 0.20, 0.30, (0, 0, 1.52), BRASS_SHADE, verts=24))
    objs.append(sphere("fl_bulb", 0.05, (0, 0, 1.48),
                       mat("bulb_warm", "#ffe4b0", emit=1.4), seg=12, rings=8))
    export_glb(os.path.join(PROP_DIR, "floor_lamp.glb"), objs)
    print("[OK] prop floor_lamp", flush=True)

def prop_stack_of_books():
    """Bucherstapel (liegend) für Böden/Tische."""
    objs = []
    z = 0.0
    n = random.randint(4, 6)
    for i in range(n):
        h = random.uniform(0.035, 0.055)
        objs.append(box(f"sb_book_{i}", random.uniform(0.24, 0.32),
                        random.uniform(0.16, 0.22), h,
                        (random.uniform(-0.02, 0.02), random.uniform(-0.02, 0.02), z + h/2),
                        random.choice(BOOK_COLS),
                        rot=(0, random.uniform(-0.08, 0.08), random.uniform(-0.05, 0.05)),
                        bevel=0.004))
        z += h
    export_glb(os.path.join(PROP_DIR, "stack_of_books.glb"), objs)
    print("[OK] prop stack_of_books", flush=True)

def prop_typewriter():
    """Schreibmaschine (Druckerei-Detail)."""
    objs = []
    objs.append(box("tw_body", 0.42, 0.32, 0.10, (0, 0, 0.05), IRON_DARK, bevel=0.012))
    objs.append(box("tw_back", 0.42, 0.08, 0.14, (0, 0.12, 0.14), IRON_DARK, bevel=0.01))
    # Tasten (3 Reihen)
    for row in range(3):
        for i in range(9 - row):
            x = -0.16 + i*0.04 + row*0.02
            objs.append(cyl(f"tw_key_{row}_{i}", 0.013, 0.015,
                            (x, -0.10 + row*0.055, 0.115 + row*0.012), CHARCOAL, verts=10))
            objs.append(torus(f"tw_keyring_{row}_{i}", 0.014, 0.003,
                              (x, -0.10 + row*0.055, 0.122 + row*0.012), BRASS))
    # Walze + Papier
    objs.append(cyl("tw_platen", 0.035, 0.44, (0, 0.10, 0.22), CHARCOAL,
                    rot=(0, math.radians(90), 0), verts=16))
    for sx in (-1, 1):
        objs.append(cyl(f"tw_knob_{'L' if sx<0 else 'R'}", 0.028, 0.02,
                        (sx*0.23, 0.10, 0.22), BRASS,
                        rot=(0, math.radians(90), 0), verts=12))
    objs.append(box("tw_paper", 0.30, 0.005, 0.22, (0, 0.115, 0.33), PAPER_W,
                    rot=(math.radians(-15), 0, 0)))
    # Bandspulen
    for sx in (-1, 1):
        objs.append(cyl(f"tw_spool_{'L' if sx<0 else 'R'}", 0.035, 0.02,
                        (sx*0.12, -0.02, 0.13), IRON, verts=14))
    export_glb(os.path.join(PROP_DIR, "typewriter.glb"), objs)
    print("[OK] prop typewriter", flush=True)

def prop_paper_drier():
    """Papiertrockner (A-Rahmen mit hängenden Bögen)."""
    objs = []
    for sx in (-1, 1):
        for sz in (-1, 1):
            objs.append(cyl(f"pd_leg_{sx}{sz}", 0.025, 1.5,
                            (sx*0.35, sz*0.25, 0.75), WOOD_DARK,
                            rot=(sz*math.radians(-12), 0, 0), verts=10))
    for i, y in enumerate([0.45, 0.85, 1.25]):
        objs.append(cyl(f"pd_bar_{i}", 0.015, 0.85, (0, 0, y), WOOD_MID,
                        rot=(0, math.radians(90), 0), verts=8))
        # hängender Bogen
        objs.append(box(f"pd_sheet_{i}", 0.60, 0.008, 0.55, (0, 0.01, y - 0.28), PAPER_W,
                        rot=(0, 0, random.uniform(-0.04, 0.04))))
    export_glb(os.path.join(PROP_DIR, "paper_drier.glb"), objs)
    print("[OK] prop paper_drier", flush=True)

def prop_barrel():
    """Eichenfass mit Eisenreifen."""
    objs = []
    objs.append(cyl("br_body", 0.28, 0.75, (0, 0, 0.375), WOOD_MID, verts=24))
    # Wölbung via zwei Kegeln oben/unten angedeutet — hier: zusätzliche Ringe
    objs.append(torus("br_hoop_1", 0.285, 0.014, (0, 0, 0.10), IRON_DARK))
    objs.append(torus("br_hoop_2", 0.30, 0.014, (0, 0, 0.375), IRON_DARK))
    objs.append(torus("br_hoop_3", 0.285, 0.014, (0, 0, 0.65), IRON_DARK))
    objs.append(cyl("br_lid", 0.26, 0.02, (0, 0, 0.755), WOOD_LIGHT, verts=24))
    objs.append(cyl("br_bung", 0.05, 0.03, (0.08, 0, 0.77), WOOD_DARK, verts=12))
    export_glb(os.path.join(PROP_DIR, "barrel.glb"), objs)
    print("[OK] prop barrel", flush=True)

def prop_coat_stand():
    """Mantelständer mit Hut + Mantel (Halle)."""
    objs = []
    objs.append(cyl("cs_base", 0.20, 0.04, (0, 0, 0.02), WOOD_DARK, verts=20))
    objs.append(cyl("cs_pole", 0.03, 1.70, (0, 0, 0.87), WOOD_MID, verts=12))
    objs.append(sphere("cs_top", 0.045, (0, 0, 1.74), WOOD_DARK, seg=12, rings=8))
    for i in range(4):
        a = i * math.pi / 2 + math.pi / 4
        objs.append(torus(f"cs_hook_{i}", 0.05, 0.009,
                          (math.sin(a)*0.10, math.cos(a)*0.10, 1.55), BRASS,
                          rot=(math.radians(70), 0, -a)))
    # Hut oben auf
    objs.append(cyl("cs_hat_brim", 0.16, 0.02, (0, 0, 1.78), mat("hat_felt2", "#4a3a2c", rough=0.9), verts=20))
    objs.append(cyl("cs_hat_crown", 0.10, 0.12, (0, 0, 1.85), mat("hat_felt2", "#4a3a2c", rough=0.9), verts=20))
    # Mantel an einem Hook
    objs.append(box("cs_coat", 0.26, 0.10, 0.75, (0.14, -0.10, 1.10), COAT_BROWN,
                    rot=(0, 0, math.radians(6)), bevel=0.02))
    export_glb(os.path.join(PROP_DIR, "coat_stand.glb"), objs)
    print("[OK] prop coat_stand", flush=True)

def prop_bust():
    """Marmor-Büste auf Sockel (Museums-Deko)."""
    objs = []
    objs.append(box("bu_plinth", 0.5, 0.5, 0.9, (0, 0, 0.45), STONE, bevel=0.012))
    objs.append(box("bu_plinth_top", 0.56, 0.56, 0.04, (0, 0, 0.92), STONE_DARK, bevel=0.008))
    objs.append(box("bu_plinth_base", 0.56, 0.56, 0.06, (0, 0, 0.03), STONE_DARK, bevel=0.008))
    # Schultern + Brust + Kopf
    objs.append(box("bu_chest", 0.34, 0.20, 0.28, (0, 0, 1.08), MARBLE, bevel=0.03))
    for sx in (-1, 1):
        objs.append(sphere(f"bu_shoulder_{'L' if sx<0 else 'R'}", 0.085,
                           (sx*0.16, 0, 1.14), MARBLE, seg=14, rings=10))
    objs.append(cyl("bu_neck", 0.055, 0.10, (0, 0, 1.26), MARBLE, verts=14))
    objs.append(sphere("bu_head", 0.115, (0, 0, 1.40), MARBLE, seg=20, rings=14))
    objs.append(box("bu_nose", 0.03, 0.04, 0.045, (0, -0.11, 1.39), MARBLE, bevel=0.008))
    # lockiges Haar angedeutet
    for i in range(6):
        a = i * math.pi / 3
        objs.append(sphere(f"bu_hair_{i}", 0.035,
                           (math.sin(a)*0.09, math.cos(a)*0.09 + 0.02, 1.47), MARBLE,
                           seg=10, rings=7))
    export_glb(os.path.join(PROP_DIR, "bust.glb"), objs)
    print("[OK] prop bust", flush=True)

def prop_grandfather_clock():
    """Standuhr mit Pendel (Halle)."""
    objs = []
    objs.append(box("gc_base", 0.55, 0.35, 0.25, (0, 0, 0.125), WOOD_DARK, bevel=0.012))
    objs.append(box("gc_body", 0.50, 0.30, 1.55, (0, 0, 1.0), WOOD_MID, bevel=0.012))
    objs.append(box("gc_hood", 0.58, 0.38, 0.55, (0, 0, 2.0), WOOD_DARK, bevel=0.012))
    objs.append(box("gc_crown", 0.64, 0.42, 0.06, (0, 0, 2.30), WOOD_DARK, bevel=0.01))
    # Zifferblatt
    objs.append(cyl("gc_face", 0.19, 0.02, (0, -0.16, 2.0), PAPER_W,
                    rot=(math.radians(90), 0, 0), verts=28))
    objs.append(torus("gc_bezel", 0.185, 0.012, (0, -0.17, 2.0), BRASS,
                      rot=(math.radians(90), 0, 0)))
    for i in range(12):
        a = i * math.pi / 6
        objs.append(box(f"gc_mark_{i}", 0.012, 0.006, 0.028,
                        (math.sin(a)*0.155, -0.175, 2.0 + math.cos(a)*0.155), CHARCOAL,
                        rot=(0, 0, -a)))
    objs.append(box("gc_hand_h", 0.015, 0.008, 0.09, (0, -0.18, 2.03), CHARCOAL))
    objs.append(box("gc_hand_m", 0.012, 0.008, 0.14, (0.03, -0.18, 1.97), CHARCOAL,
                    rot=(0, 0, math.radians(140))))
    # Pendel-Fenster + Pendel
    objs.append(box("gc_glass", 0.30, 0.01, 0.85, (0, -0.155, 1.15), GLASS))
    objs.append(cyl("gc_rod", 0.008, 0.65, (0, 0, 1.30), BRASS, verts=8))
    objs.append(cyl("gc_disc", 0.09, 0.02, (0, 0, 0.95), BRASS,
                    rot=(math.radians(90), 0, 0), verts=20))
    export_glb(os.path.join(PROP_DIR, "grandfather_clock.glb"), objs)
    print("[OK] prop grandfather_clock", flush=True)

def prop_fireplace():
    """Kamin mit Steinumrandung + Feuer (Halle). Rückseite (-Y) an Wand."""
    objs = []
    # Steinsockel/Umräumung
    objs.append(box("fp_back", 1.7, 0.30, 1.5, (0, 0.15, 0.75), STONE))
    for sx in (-1, 1):
        objs.append(box(f"fp_side_{'L' if sx<0 else 'R'}", 0.35, 0.55, 1.5,
                        (sx*0.675, -0.05, 0.75), STONE, bevel=0.015))
    # Feuerbox (dunkle Öffnung)
    objs.append(box("fp_firebox", 1.0, 0.45, 0.9, (0, -0.05, 0.50),
                    mat("firebox", "#1a120c", rough=1.0)))
    # Kaminbank (Mantel)
    objs.append(box("fp_mantel", 1.9, 0.65, 0.08, (0, -0.08, 1.54), WOOD_DARK, bevel=0.015))
    objs.append(box("fp_mantel_trim", 1.95, 0.68, 0.03, (0, -0.08, 1.585), STONE_DARK))
    # Steinboden vor dem Kamin
    objs.append(box("fp_hearth", 1.9, 0.7, 0.04, (0, -0.55, 0.02), STONE_DARK, bevel=0.01))
    # Scheite + Feuer
    for i in range(3):
        objs.append(cyl(f"fp_log_{i}", 0.06, 0.5,
                        (random.uniform(-0.15, 0.15), -0.08, 0.12 + i*0.05),
                        mat("log", "#3a2c1e", rough=1.0),
                        rot=(math.radians(90), 0, random.uniform(-0.4, 0.4)), verts=10))
    objs.append(cone("fp_flame_1", 0.16, 0.42, (0, -0.08, 0.38), FIRE_GLOW, verts=12))
    objs.append(cone("fp_flame_2", 0.10, 0.28, (0.10, -0.05, 0.32), EMBER, verts=10))
    objs.append(cone("fp_flame_3", 0.08, 0.22, (-0.11, -0.10, 0.30), EMBER, verts=10))
    export_glb(os.path.join(PROP_DIR, "fireplace.glb"), objs)
    print("[OK] prop fireplace", flush=True)

def prop_column():
    """Flächersäule (Halle/Eingang)."""
    objs = []
    objs.append(box("col_plinth", 0.62, 0.62, 0.12, (0, 0, 0.06), STONE_DARK, bevel=0.012))
    objs.append(cyl("col_base", 0.30, 0.10, (0, 0, 0.17), STONE, verts=24))
    objs.append(torus("col_base_ring", 0.27, 0.03, (0, 0, 0.24), STONE))
    objs.append(cyl("col_shaft", 0.22, 2.10, (0, 0, 1.34), STONE, verts=24))
    # Fluten (Rillen) als schmale Zylinder ringsum
    for i in range(12):
        a = i * math.pi / 6
        objs.append(cyl(f"col_flute_{i}", 0.035, 2.05,
                        (math.sin(a)*0.21, math.cos(a)*0.21, 1.34), STONE_DARK, verts=8))
    objs.append(cyl("col_capital", 0.30, 0.12, (0, 0, 2.45), STONE, verts=24))
    objs.append(box("col_abacus", 0.66, 0.66, 0.10, (0, 0, 2.56), STONE_DARK, bevel=0.01))
    export_glb(os.path.join(PROP_DIR, "column.glb"), objs)
    print("[OK] prop column", flush=True)

def prop_wall_sconce():
    """Wandleuchter: Messinghalter + Kerze (Montage an Wand, Client: y≈1.7)."""
    objs = []
    objs.append(box("ws_plate", 0.16, 0.03, 0.30, (0, 0.015, 0), BRASS_DARK, bevel=0.008))
    objs.append(cyl("ws_arm", 0.015, 0.22, (0, -0.10, -0.06), BRASS,
                    rot=(math.radians(60), 0, 0), verts=10))
    objs.append(cyl("ws_cup", 0.045, 0.03, (0, -0.19, 0.02), BRASS, verts=14))
    objs.append(cyl("ws_candle", 0.022, 0.12, (0, -0.19, 0.09), CREAM, verts=12))
    objs.append(cone("ws_flame", 0.016, 0.05, (0, -0.19, 0.175),
                     mat("flame", "#ffcf6e", emit=2.2), verts=10))
    export_glb(os.path.join(PROP_DIR, "wall_sconce.glb"), objs)
    print("[OK] prop wall_sconce", flush=True)

def prop_rug_round():
    """Runder Orientteppich (Halle/Mitte)."""
    objs = []
    objs.append(cyl("rr_base", 1.5, 0.014, (0, 0, 0.007),
                    mat("rug_red", "#7a2e2e", rough=0.95), verts=32))
    objs.append(cyl("rr_border", 1.30, 0.015, (0, 0, 0.0075),
                    mat("rug_gold", "#c8a050", rough=0.95), verts=32))
    objs.append(cyl("rr_field", 1.10, 0.016, (0, 0, 0.008),
                    mat("rug_field2", "#8c3a3a", rough=0.95), verts=32))
    objs.append(cyl("rr_medallion", 0.45, 0.017, (0, 0, 0.0085),
                    mat("rug_blue", "#3e5c76", rough=0.95), verts=24))
    export_glb(os.path.join(PROP_DIR, "rug_round.glb"), objs)
    print("[OK] prop rug_round", flush=True)

# ---------------------------------------------------------------- main
def main():
    export_characters()
    for fn in (prop_bookshelf, prop_desk, prop_chair, prop_reading_stand,
               prop_cabinet, prop_printing_press, prop_type_case, prop_banker_lamp,
               prop_paper_stack, prop_open_book, prop_scroll, prop_blackboard,
               prop_small_table, prop_globe, prop_wall_clock, prop_candle,
               prop_bench, prop_reception_desk, prop_plant, prop_rug,
               prop_magnifier, prop_clue_pedestal,
               # v2 neu:
               prop_display_case, prop_wall_painting, prop_floor_lamp,
               prop_stack_of_books, prop_typewriter, prop_paper_drier,
               prop_barrel, prop_coat_stand, prop_bust, prop_grandfather_clock,
               prop_fireplace, prop_column, prop_wall_sconce, prop_rug_round):
        reset_scene()
        fn()
    print("[DONE] alle Assets exportiert (v2)", flush=True)

main()