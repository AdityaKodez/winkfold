"""Path-trace the Petals flowers. Run with Blender 4.5:

  blender -b -P render.py -- OUT_DIR [--size 1024] [--samples 256] [--only slug,slug]

Each flower renders twice with transparency: `<slug>-bloom.png` holds the petals,
with the shadows the stamens cast on them, and `<slug>-heart.png` holds the
stamens alone, so the two can move apart in the SVG. `<slug>-frill.png` is one
loose petal that fills out the shapes. The `-map.npy` files next to them record
which petal each pixel belongs to and where on it, which places the drawn lines.
Pass --maps to redo only those and the frill.
"""
import math
import os
import sys

import bpy
import numpy as np
from mathutils import Euler, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from species import SPECIES  # noqa: E402

args = sys.argv[sys.argv.index("--") + 1:]
OUT = args[0]


def option(name, default):
    return args[args.index(name) + 1] if name in args else default


SIZE = int(option("--size", 1024))
SAMPLES = int(option("--samples", 256))
MAPS = "--maps" in args
ONLY = set(filter(None, option("--only", "").split(",")))
NU, NV = 320, 260


def lin(value):
    """sRGB hex to linear RGB."""
    c = np.array([int(value[i:i + 2], 16) for i in (1, 3, 5)]) / 255
    return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def mix(a, b, t):
    return a + (b - a) * np.asarray(t)[..., None]


def noise(rng, x, y):
    """Smooth gradient noise, about [-1, 1], at any coordinates."""
    turns = rng.uniform(0, 2 * math.pi, (64, 64))
    gx, gy = np.cos(turns), np.sin(turns)
    xi, yi = np.floor(x).astype(int), np.floor(y).astype(int)
    fx, fy = x - xi, y - yi
    wx, wy = fx * fx * fx * (fx * (fx * 6 - 15) + 10), fy * fy * fy * (fy * (fy * 6 - 15) + 10)

    def corner(i, j):
        at = (xi + i) % 64, (yi + j) % 64
        return gx[at] * (fx - i) + gy[at] * (fy - j)

    top = corner(0, 0) * (1 - wx) + corner(1, 0) * wx
    return 1.55 * (top * (1 - wy) + (corner(0, 1) * (1 - wx) + corner(1, 1) * wx) * wy)


def fbm(rng, x, y, octaves=4):
    # Turn each octave so the lattice never lines up into a visible grid.
    total = 0
    for o in range(octaves):
        c, k = math.cos(.65 * o), math.sin(.65 * o)
        total = total + noise(rng, (x * c - y * k) * 2 ** o + 7.3 * o, (x * k + y * c) * 2 ** o + 3.1 * o) * .5 ** o
    return total / 1.45


def vein_field(rng, u, v, p):
    """Veins that leave the claw, fan out and fork toward the rim, 0 (blade) to 1 (vein)."""
    n, thin, fan = p.get("veins", 7), p.get("vein_width", .013), p.get("fan", .6)
    drift = .022 * noise(rng, u * 3, v * 2 + 9)
    out = np.zeros_like(u)

    def draw(path, start, end, width, strength):
        fade = smooth(start - .02, start + .05, u) * (1 - .55 * smooth(end - .35, end, u))
        core = np.exp(-((v + drift - path) / (width * (1.25 - .6 * u))) ** 2)
        np.maximum(out, core * fade * strength, out=out)

    for i in range(n):
        home = (i + .5) / n * 2 - 1
        at = home * .9 + rng.uniform(-.25, .25) / n
        main = at * (fan + (1 - fan) * np.clip(u / .8, 0, 1) ** .8)
        draw(main, .04, 1.05, thin, rng.uniform(.6, .95))
        for side in (-1, 1):
            start = rng.uniform(.28, .55)
            fork = main + side * rng.uniform(.6, .95) / n * np.clip((u - start) / (1 - start), 0, 1) ** .8
            draw(fork, start, 1.05, thin * .7, rng.uniform(.25, .45))
            again = min(.9, start + rng.uniform(.12, .3))
            twig = fork - side * rng.uniform(.3, .55) / n * np.clip((u - again) / (1 - again), 0, 1) ** .8
            draw(twig, again, 1.05, thin * .55, rng.uniform(.12, .28))
    return out


def petal(p, rng, nu, nv, texture):
    """Return (vertices, pigment texture) for a petal growing along +x."""
    s1, v1 = np.linspace(0, 1, nu), np.sin(np.linspace(-1, 1, nv) * math.pi / 2)
    s, v = np.meshgrid(s1, v1, indexing="ij")
    L, W = p["length"] * rng.uniform(.96, 1.04), p["width"] * rng.uniform(.95, 1.05)

    # Each lengthwise fiber stops at the outline, so veins reach the rim
    # instead of crowding into a point at the tip.
    crown = p.get("crown", .5)
    power = p.get("power", 2.2)
    lean = rng.uniform(-.06, .06)
    end = 1 - crown + crown * np.clip(1 - np.abs(v) ** power, 0, 1) ** (1 / power) + lean * v * (1 - v ** 2)
    end = end + p.get("wobble", .014) * noise(rng, v * 3, v * 0 + 5.5) + p.get("wobble", .014) * .3 * noise(rng, v * 9, v * 0 + 15.5)
    if "tip" in p:
        end = end + p["tip"] * np.exp(-(v / .13) ** 2)
    if "notch" in p:
        teeth = p.get("teeth", 3)
        phase = rng.uniform(-.12, .12)
        cut = np.abs(np.sin(math.pi * teeth / 2 * (v + 1 + phase))) ** .55
        end = end - p["notch"] * (1 - cut) * (1 - .4 * np.abs(v)) * rng.uniform(.7, 1.2)
    if "heart" in p:
        end = end - p["heart"] * np.exp(-(np.abs(v) / .15) ** 1.3)
    u = s * end

    claw, belly = p.get("claw", .22), p.get("belly", 1.0)
    w = claw + (1 - claw) * np.sin(np.clip(u ** belly, 0, 1) * math.pi / 2) ** 1.25
    w = W * w * (1 - p.get("taper", 0) * smooth(.35, 1.05, u))
    w = w * (1 + p.get("wobble", .014) * 1.6 * noise(rng, u * 5, np.sign(v) * 3 + 20))

    # Follow the center line from the throat angle to the tip angle.
    t = np.linspace(0, 1.2, 400)
    a0, a1 = math.radians(p["rise"]), math.radians(p["fall"])
    bend = a0 + (a1 - a0) * t ** p.get("bend", 1.0) + math.radians(3) * noise(rng, t * 3, t * 0 + 4)
    cx = np.cumsum(np.cos(bend)) * (t[1] * L) + p.get("inner", .04)
    cz = np.cumsum(np.sin(bend)) * (t[1] * L) + p.get("height", 0)
    x0, z0, angle = (np.interp(u, t, c) for c in (cx, cz, bend))

    normal = np.stack([-np.sin(angle), np.zeros_like(u), np.cos(angle)], -1)
    vein_seed = int(rng.integers(1 << 30))
    veins = vein_field(np.random.default_rng(vein_seed), u, v, p)
    side = np.abs(v)
    lift = p.get("cup", .3) * w * v ** 2 * (1 - .4 * u) * smooth(-.05, .35, u)
    wave = np.sin(u * p.get("waves", 9) + np.sign(v) * 1.7 + rng.uniform(0, 6)) + .7 * noise(rng, u * 7, v * 2 + 30)
    detail = p.get("ruffle", .05) * smooth(.25, 1, u) * side ** 1.8 * wave
    # The free end rolls gently, so no two rims catch the light alike.
    detail += p.get("roll", .035) * smooth(.55, 1, u) * noise(rng, v * 2.4 + 8, u * 1.5)
    detail -= p.get("rib", .02) * np.exp(-(v / .08) ** 2) * (1 - .6 * u) * smooth(0, .1, u)
    folds = np.cos(v * math.pi * p.get("folds", 3.5) + .9 * noise(rng, u * 2, v * 2))
    detail += p.get("pleat", .008) * folds * smooth(.08, .4, u) * (1 - .3 * u)
    detail -= p.get("relief", .0022) * veins
    detail += p.get("crinkle", .012) * fbm(rng, u * 2.6, v * 3.2, 2) * smooth(.15, .55, u)
    # Tissue creases gather along the rim and leave the blade smooth.
    detail += p.get("crease", .0035) * fbm(rng, u * 9, v * 11, 2) * smooth(.62, 1, np.maximum(s, side ** 2 * smooth(.2, .6, u)))
    # Small petals get proportionally small folds.
    lift += detail * min(1, p["length"]) ** 1.5
    # One edge rides over the next petal and the other tucks under, so they never cut through each other.
    lift += p.get("twist", 0) * u ** .7 * w * v
    lift -= p.get("curl", 0) * side ** 5 * w * smooth(.3, .9, u)

    # Bend the blade around its length so the rims stand up and catch light, one side more than the other.
    turn_in = p.get("scroll", 0) * np.where(v > 0, 1 + p.get("skew", .3) * lean / .06, 1 - p.get("skew", .3) * lean / .06) * smooth(.05, .6, u) + 1e-4
    lift += w * (1 - np.cos(turn_in * v)) / turn_in
    pos = np.stack([x0, w * np.sin(turn_in * v) / turn_in, z0], -1) + normal * lift[..., None]
    tu, tv = texture
    fs, fv = np.meshgrid(np.linspace(0, 1, tu), np.linspace(-1, 1, tv), indexing="ij")
    fu = fs * np.interp(fv[0], v1, end[0])
    fine = vein_field(np.random.default_rng(vein_seed), fu, fv, p)
    pigment = np.clip(p["paint"](Paint(rng, fu, fv, fine, fs)), 0, 1)
    uv = np.stack([(v + 1) / 2, s], -1)
    return pos, uv, pigment


class Paint:
    """Coordinates and brushes handed to each species' paint function."""

    def __init__(self, rng, u, v, veins, along):
        self.rng, self.u, self.v, self.veins = rng, u, v, veins
        self.side = rng.choice((-1, 1))
        # Closeness to the rim: 0 inside the blade, 1 on the outline.
        self.edge = 1 - (1 - np.clip(along, 0, 1) ** 3) * (1 - np.abs(v) ** 3 * smooth(.08, .4, u))

    lin, mix, smooth = staticmethod(lin), staticmethod(mix), staticmethod(smooth)

    def flat(self, value):
        return np.broadcast_to(lin(value), self.u.shape + (3,)).copy()

    def noise(self, a, b, octaves=4):
        return fbm(self.rng, self.u * a, self.v * b, octaves)

    def ramp(self, *stops):
        """Blend hex colors along the petal: ramp((0, a), (.5, b), (1, c))."""
        out = self.flat(stops[0][1])
        for (a, _), (b, color) in zip(stops, stops[1:]):
            out = mix(out, lin(color), smooth(a, b, self.u + .05 * self.noise(5, 4, 3)))
        return out

    def streaks(self, density=26, stretch=2.4):
        """Fine lengthwise fibers in [0, 1]."""
        grain = sum(noise(self.rng, self.u * stretch + 5 * o, self.v * density * 2 ** o + 11 * o) * .6 ** o for o in range(3))
        return np.clip(.5 + .42 * grain, 0, 1)

    def spray(self, mask, density=70):
        """Airbrushed pigment: solid where the mask is strong, dust where it fades."""
        mask = np.clip(mask, 0, 1)
        # Flecks stretch along the veins.
        grain = .6 * noise(self.rng, self.u * density * .45, self.v * density * .6) + .5 * noise(self.rng, self.u * density * 1.1 + 9, self.v * density * 1.3 + 9)
        dust = smooth(.0, .3, mask * 1.15 - .5 - .5 * np.clip(grain * 1.2, -1, 1))
        return np.clip(.55 * mask ** 1.3 + .6 * dust * smooth(.02, .5, mask), 0, 1)

    def flecks(self, mask, density=120):
        """Pigment that breaks into ever sparser dots as the mask fades."""
        fine = noise(self.rng, self.u * density * .5, self.v * density * .7)
        broad = noise(self.rng, self.u * density * .1 + 9, self.v * density * .22 + 9)
        mask = np.clip(mask, 0, 1)
        dots = smooth(-.15, .45, mask * 2 - 1.2 - .7 * fine - .6 * broad)
        return np.clip(.62 * mask ** 1.1 + .55 * dots, 0, 1) * smooth(0, .15, mask)

    def dashes(self, rows, columns, lo=.2, hi=.85, size=.5, keep=.8, limit=.8, taper=.55):
        """Tapered nectar guides laid along the petal."""
        out = np.zeros_like(self.u)
        for j in range(columns):
            for i in range(rows):
                if self.rng.random() > keep:
                    continue
                vc = ((j + .5) / columns * 2 - 1) * limit + self.rng.uniform(-.05, .05)
                uc = lo + (hi - lo) * (i + .5 * (j % 2) + self.rng.uniform(.1, .7)) / rows
                if uc > hi - .28 * abs(vc):
                    continue
                length = size * (hi - lo) / rows * self.rng.uniform(.55, 1.1)
                thick = taper / columns * self.rng.uniform(.5, .95)
                d = ((self.u - uc) / length) ** 2 + ((self.v - vc * (1 + .12 * (self.u - uc))) / thick) ** 2
                out = np.maximum(out, 1 - smooth(.55, 1.15, d))
        return out


def mesh_object(name, verts, faces, colors, material, parent, uv=None):
    mesh = bpy.data.meshes.new(name)
    mesh.vertices.add(len(verts))
    mesh.vertices.foreach_set("co", np.asarray(verts, np.float32).ravel())
    faces = np.asarray(faces, np.int32)
    mesh.loops.add(faces.size)
    mesh.loops.foreach_set("vertex_index", faces.ravel())
    mesh.polygons.add(len(faces))
    mesh.polygons.foreach_set("loop_start", np.arange(0, faces.size, faces.shape[1], dtype=np.int32))
    mesh.update(calc_edges=True)
    mesh.polygons.foreach_set("use_smooth", np.ones(len(faces), bool))
    if uv is None:
        layer = mesh.color_attributes.new("Col", "FLOAT_COLOR", "POINT")
        layer.data.foreach_set("color", np.concatenate([colors, np.ones((len(colors), 1))], 1).astype(np.float32).ravel())
    else:
        mesh.uv_layers.new(name="UV").data.foreach_set("uv", uv[faces.ravel()].astype(np.float32).ravel())
    obj = bpy.data.objects.new(name, mesh)
    obj.data.materials.append(material)
    obj.parent = parent
    bpy.context.collection.objects.link(obj)
    return obj


def grid_faces(nu, nv, wrap=False):
    i, j = np.meshgrid(np.arange(nu - 1), np.arange(nv if wrap else nv - 1), indexing="ij")
    a, b = i * nv + j, i * nv + (j + 1) % nv
    return np.stack([a, b, b + nv, a + nv], -1).reshape(-1, 4)


def turn(points, spin):
    c, s = math.cos(spin), math.sin(spin)
    return points @ np.array([[c, s, 0], [-s, c, 0], [0, 0, 1]])


def tube(path, radii, sides=14):
    """Sweep a circle along a 3D path."""
    path = np.asarray(path, float)
    tangent = np.gradient(path, axis=0)
    tangent /= np.linalg.norm(tangent, axis=1, keepdims=True) + 1e-9
    ref = np.array([.31, .87, .12])
    side = np.cross(tangent, ref)
    side /= np.linalg.norm(side, axis=1, keepdims=True) + 1e-9
    up = np.cross(tangent, side)
    t = np.linspace(0, 2 * math.pi, sides, endpoint=False)
    ring = side[:, None] * np.cos(t)[None, :, None] + up[:, None] * np.sin(t)[None, :, None]
    return (path[:, None] + ring * np.asarray(radii)[:, None, None]).reshape(-1, 3), grid_faces(len(path), sides, True)


def blob(center, axes, rng, bumps=.1, frame=None, rings=22, sides=30):
    """A lumpy ellipsoid for anthers, florets and pollen."""
    t = np.linspace(0, math.pi, rings)
    s = np.linspace(0, 2 * math.pi, sides, endpoint=False)
    t, s = np.meshgrid(t, s, indexing="ij")
    p = np.stack([np.cos(t), np.sin(t) * np.cos(s), np.sin(t) * np.sin(s)], -1)
    r = 1 + bumps * noise(rng, p[..., 0] * 4 + 9, p[..., 1] * 4 + p[..., 2] * 7 + 9)
    p = p * r[..., None] * np.asarray(axes)
    if frame is not None:
        p = p @ np.asarray(frame)
    return (p + np.asarray(center)).reshape(-1, 3), grid_faces(rings, sides, True)


def frame_from(direction):
    d = np.asarray(direction, float)
    d /= np.linalg.norm(d)
    a = np.cross(d, [.2, .1, .97])
    a /= np.linalg.norm(a) + 1e-9
    return np.stack([d, a, np.cross(d, a)])


class Builder:
    """Collects the flower's heart: stamens, pistils and disc florets."""

    def __init__(self, rng, parent, material):
        self.rng, self.parent, self.material = rng, parent, material
        self.verts, self.faces, self.colors, self.count = [], [], [], 0
        self.lin, self.np, self.math = lin, np, math

    def add(self, shape, color, tip=None):
        verts, faces = shape
        base = lin(color)
        colors = np.repeat(base[None], len(verts), 0)
        if tip:
            colors = mix(colors, lin(tip), np.linspace(0, 1, len(verts)))
        colors = colors * (1 + .1 * self.rng.uniform(-1, 1, (len(verts), 1)))
        self.verts.append(verts)
        self.faces.append(faces + self.count)
        self.colors.append(np.clip(colors, 0, 1))
        self.count += len(verts)

    def filament(self, spin, reach, height, arch=.3, radius=.012, color="#F4C7A1", tip=None,
                 anther=(.055, .024, .024), anther_color="#9C2A1E", lean=0, start=.03, pollen=None, tilt=.4, base=.02):
        t = np.linspace(0, 1, 34)
        x = start + reach * t ** 1.15
        z = base + height * (t + arch * np.sin(math.pi * t))
        y = lean * t ** 2
        path = turn(np.stack([x, y, z], -1), spin)
        self.add(tube(path, radius * (1.2 - .5 * t)), color, tip)
        if anther:
            end, direction = path[-1], path[-1] - path[-4]
            across = np.cross(direction, [0, 0, 1])
            across /= np.linalg.norm(across) + 1e-9
            direction = direction / np.linalg.norm(direction) * tilt + across * (1 - tilt)
            frame = frame_from(direction)
            for s in (-1, 1):
                self.add(blob(end + frame[1] * s * anther[1] * .42, anther, self.rng, .06, frame), anther_color)
            if pollen:
                for _ in range(230):
                    q = self.rng.normal(size=3)
                    q /= np.linalg.norm(q)
                    s = 1 if q[1] > 0 else -1
                    at = end + (q * np.asarray(anther) * 1.01 + [0, s * anther[1] * .42, 0]) @ frame
                    grain = anther[1] * self.rng.uniform(.07, .13)
                    self.add(blob(at, [grain] * 3, self.rng, .1, rings=5, sides=7), pollen if self.rng.random() < .6 else anther_color)
        return path

    def disc(self, radius, count, height, colors, size=.03, tall=1.6, base=0.0, dome=1.0):
        """Phyllotaxis: florets packed on the golden angle."""
        for i in range(count):
            r = radius * math.sqrt((i + .5) / count)
            a = i * 2.399963
            q = r / radius
            z = base + height * (1 - q ** 2 * dome)
            shade = colors[min(len(colors) - 1, int(q ** 1.3 * len(colors) + self.rng.uniform(-.3, .3)))] if q > 0 else colors[0]
            grow = size * self.rng.uniform(.8, 1.2) * (.72 + .5 * q)
            direction = np.array([math.cos(a) * q * .9, math.sin(a) * q * .9, 1])
            self.add(blob([r * math.cos(a), r * math.sin(a), z], [grow * tall, grow, grow], self.rng, .2,
                          frame_from(direction), 12, 14), shade)

    def build(self):
        if self.verts:
            return mesh_object("heart", np.concatenate(self.verts), np.concatenate(self.faces),
                               np.concatenate(self.colors), self.material, self.parent)


def petal_material(p, pigment):
    m = bpy.data.materials.new("petal")
    m.use_nodes = True
    n, l = m.node_tree.nodes, m.node_tree.links
    n.clear()
    height, width = pigment.shape[:2]
    image = bpy.data.images.new("pigment", width, height, float_buffer=True)
    image.colorspace_settings.name = "Linear Rec.709"
    image.pixels.foreach_set(np.concatenate([pigment, np.ones((height, width, 1))], 2).astype(np.float32).ravel())
    col = n.new("ShaderNodeTexImage")
    col.image, col.extension, col.interpolation = image, "EXTEND", "Cubic"
    body = n.new("ShaderNodeBsdfPrincipled")
    body.inputs["Roughness"].default_value = p.get("roughness", .46)
    body.inputs["Specular IOR Level"].default_value = p.get("gloss", .38)
    body.inputs["Sheen Weight"].default_value = p.get("sheen", .22)
    body.inputs["Sheen Roughness"].default_value = .38
    body.inputs["Sheen Tint"].default_value = (*lin(p.get("sheen_color", "#CFE2FF")), 1)
    grain = n.new("ShaderNodeTexNoise")
    grain.inputs["Scale"].default_value = 95
    grain.inputs["Detail"].default_value = 3
    bump = n.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = p.get("grain", .035)
    bump.inputs["Distance"].default_value = .01
    l.new(grain.outputs["Fac"], bump.inputs["Height"])
    l.new(bump.outputs["Normal"], body.inputs["Normal"])
    glow = n.new("ShaderNodeBsdfTranslucent")
    deep = n.new("ShaderNodeGamma")
    deep.inputs["Gamma"].default_value = 1.18
    blend = n.new("ShaderNodeMixShader")
    blend.inputs["Fac"].default_value = p.get("translucency", .42)
    # Light scattered inside the tissue fills shadows with the petal's own color.
    inner = n.new("ShaderNodeEmission")
    inner.inputs["Strength"].default_value = p.get("glow", .16)
    whole = n.new("ShaderNodeAddShader")
    out = n.new("ShaderNodeOutputMaterial")
    l.new(col.outputs["Color"], body.inputs["Base Color"])
    l.new(col.outputs["Color"], deep.inputs["Color"])
    l.new(deep.outputs["Color"], glow.inputs["Color"])
    l.new(body.outputs[0], blend.inputs[1])
    l.new(glow.outputs[0], blend.inputs[2])
    l.new(deep.outputs["Color"], inner.inputs["Color"])
    l.new(blend.outputs[0], whole.inputs[0])
    l.new(inner.outputs[0], whole.inputs[1])
    l.new(whole.outputs[0], out.inputs["Surface"])
    return m


def heart_material(hidden=False):
    """`hidden` keeps the shadows but lets the camera look straight through."""
    m = bpy.data.materials.new("heart")
    m.use_nodes = True
    n, l = m.node_tree.nodes, m.node_tree.links
    body = n["Principled BSDF"]
    col = n.new("ShaderNodeVertexColor")
    col.layer_name = "Col"
    l.new(col.outputs["Color"], body.inputs["Base Color"])
    body.inputs["Roughness"].default_value = .5
    body.inputs["Specular IOR Level"].default_value = .4
    body.inputs["Subsurface Weight"].default_value = .3
    body.inputs["Subsurface Radius"].default_value = (.03, .015, .01)
    if hidden:
        path, clear, pick = n.new("ShaderNodeLightPath"), n.new("ShaderNodeBsdfTransparent"), n.new("ShaderNodeMixShader")
        l.new(path.outputs["Is Camera Ray"], pick.inputs["Fac"])
        l.new(body.outputs[0], pick.inputs[1])
        l.new(clear.outputs[0], pick.inputs[2])
        l.new(pick.outputs[0], n["Material Output"].inputs["Surface"])
    return m


def sun(name, color, energy, angle, direction):
    light = bpy.data.lights.new(name, "SUN")
    light.color, light.energy, light.angle = lin(color), energy, math.radians(angle)
    obj = bpy.data.objects.new(name, light)
    obj.rotation_euler = Vector(direction).to_track_quat("-Z", "Y").to_euler()
    bpy.context.collection.objects.link(obj)


def scene_setup(spec):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.samples = SAMPLES
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 10
    scene.cycles.transmission_bounces = 6
    scene.cycles.transparent_max_bounces = 64
    scene.cycles.sample_clamp_indirect = 4
    scene.render.film_transparent = True
    scene.render.resolution_x = scene.render.resolution_y = SIZE
    scene.render.image_settings.color_mode = "RGBA"
    scene.render.image_settings.color_depth = "16"
    scene.view_settings.view_transform = "Standard"
    scene.view_settings.exposure = spec.get("exposure", 0)
    world = scene.world = bpy.data.worlds.new("sky")
    world.use_nodes = True
    sky = world.node_tree.nodes["Background"]
    sky.inputs["Color"].default_value = (*lin(spec.get("sky", "#9CC0FF")), 1)
    sky.inputs["Strength"].default_value = spec.get("ambient", .5)
    sun("key", spec.get("sun", "#FFE9CC"), spec.get("key", 3.1), spec.get("soft", 11), spec.get("from", (.56, -.5, -.7)))
    sun("back", spec.get("back_color", "#FFD9B8"), spec.get("back", 1.7), spec.get("back_soft", 60), (-.45, -.35, .8))
    camera = bpy.data.cameras.new("camera")
    camera.lens, camera.sensor_width = 85, 36
    eye = scene.camera = bpy.data.objects.new("camera", camera)
    distance = 85 / 36 * 2 * 1.2
    eye.location = (0, 0, distance)
    bpy.context.collection.objects.link(eye)
    return scene


def shade(spot, direction):
    """Hide a disc between the sun and part of the flower to cast one broad, soft shadow."""
    x, y, radius = spot
    d = np.asarray(direction, float) / np.linalg.norm(direction)
    verts, faces = blob(np.array([x, y, .2]) - d * 1.5, (.01, radius, radius), np.random.default_rng(1), 0, frame_from(d))
    obj = mesh_object("shade", verts, faces, np.zeros_like(verts), heart_material(), None)
    obj.visible_camera = obj.visible_diffuse = obj.visible_glossy = obj.visible_transmission = False


def fit(scene, objects):
    """Center the lens on the smallest circle around the flower."""
    bpy.context.view_layer.update()
    eye = scene.camera
    points = []
    for obj in objects:
        co = np.empty(len(obj.data.vertices) * 3, np.float32)
        obj.data.vertices.foreach_get("co", co)
        m = np.array(obj.matrix_world)
        points.append((co.reshape(-1, 3) @ m[:3, :3].T + m[:3, 3])[::3])
    points = np.concatenate(points)
    flat = points[:, :2] * (eye.location.z / (eye.location.z - points[:, 2:]))
    center = flat.mean(0)
    for i in range(4000):
        far = flat[np.argmax(((flat - center) ** 2).sum(1))]
        center = center + (far - center) / (i + 2)
    radius = np.sqrt(((flat - center) ** 2).sum(1).max()) * 1.02
    span = 2 * eye.location.z * 18 / 85
    eye.data.lens = 85 * span / (2 * radius)
    eye.data.shift_x, eye.data.shift_y = center / (2 * radius)


def write_map(scene, petals, path):
    """Save (petal number, across, along) for every pixel."""
    for i, obj in enumerate(petals):
        m = bpy.data.materials.new("map")
        m.use_nodes = True
        n, l = m.node_tree.nodes, m.node_tree.links
        n.clear()
        uv, split, join = n.new("ShaderNodeUVMap"), n.new("ShaderNodeSeparateXYZ"), n.new("ShaderNodeCombineXYZ")
        flat, out = n.new("ShaderNodeEmission"), n.new("ShaderNodeOutputMaterial")
        l.new(uv.outputs[0], split.inputs[0])
        join.inputs["X"].default_value = i + 1
        l.new(split.outputs["X"], join.inputs["Y"])
        l.new(split.outputs["Y"], join.inputs["Z"])
        l.new(join.outputs[0], flat.inputs["Color"])
        l.new(flat.outputs[0], out.inputs["Surface"])
        obj.data.materials[0] = m
        obj.visible_camera, obj.is_holdout = True, False
    scene.cycles.samples, scene.cycles.use_denoising, scene.cycles.max_bounces = 1, False, 0
    # A hair-thin filter reads one petal per pixel instead of blending two.
    scene.cycles.pixel_filter_type, scene.cycles.filter_width = "BOX", .01
    scene.render.image_settings.file_format, scene.render.image_settings.color_depth = "OPEN_EXR", "32"
    scene.render.filepath = path + ".exr"
    bpy.ops.render.render(write_still=True)
    image = bpy.data.images.load(path + ".exr")
    image.colorspace_settings.name = "Non-Color"
    w, h = image.size
    data = np.empty(w * h * 4, np.float32)
    image.pixels.foreach_get(data)
    np.save(path + ".npy", data.reshape(h, w, 4)[::-1, :, :3])
    os.remove(path + ".exr")


def draw_frill(slug, spec):
    """One petal lying flat, root at the left edge, tip pointing right."""
    rng = np.random.default_rng(spec.get("seed", 7) + 500)
    scene = scene_setup({**spec, "ambient": spec.get("ambient", .5) + .1})
    p = {**spec["whorls"][0], "rise": 16, "fall": -4, "bend": 1, "height": 0, "inner": 0, "scroll": .35, "twist": 0, **spec.get("frill", {})}
    pos, uv, pigment = petal(p, rng, NU, NV, (1100, 900))
    root = bpy.data.objects.new("root", None)
    bpy.context.collection.objects.link(root)
    obj = mesh_object("petal", pos.reshape(-1, 3), grid_faces(NU, NV), None, petal_material(p, pigment), root, uv.reshape(-1, 2))
    x = max(pos[..., 0].max(), 2 * np.abs(pos[..., 1]).max())
    eye = scene.camera
    eye.data.type, eye.data.ortho_scale = "ORTHO", x * 1.04
    eye.location.x = x * .5
    scene.render.resolution_x = scene.render.resolution_y = 640
    scene.render.filepath = os.path.join(OUT, f"{slug}-frill.png")
    bpy.ops.render.render(write_still=True)
    write_map(scene, [obj], os.path.join(OUT, f"{slug}-frill-map"))


def draw(slug, spec):
    rng = np.random.default_rng(spec.get("seed", 7))
    scene = scene_setup(spec)
    root = bpy.data.objects.new("root", None)
    root.rotation_euler = Euler([math.radians(a) for a in spec.get("tilt", (-18, 14, 0))])
    bpy.context.collection.objects.link(root)
    if "shade" in spec:
        shade(spec["shade"], spec.get("from", (.56, -.5, -.7)))
    petals = []
    for whorl in spec["whorls"]:
        spins = whorl.get("spins") or [360 * i / whorl["count"] + whorl.get("offset", 0) for i in range(whorl["count"])]
        order = -1 if whorl.get("overlap") == "left" else 1
        for i, spin in enumerate(spins):
            jitter = whorl.get("jitter", 4)
            p = {**whorl, "rise": whorl["rise"] + rng.uniform(-jitter, jitter), "fall": whorl["fall"] + rng.uniform(-jitter, jitter) * 1.5,
                 "height": whorl.get("height", 0) + whorl.get("stagger", .008) * i * order + whorl.get("layer", 0) * (i % 2)}
            p["rise"] += whorl.get("layer", 0) * 160 * (i % 2)
            # Tip one long edge over its neighbour, like shingles.
            p["twist"] = whorl.get("twist", 0) + rng.uniform(-.05, .05)
            dense = whorl.get("count", 1) > 8 or len(spec["whorls"]) > 3
            nu, nv = (150, 90) if dense else (NU, NV)
            pos, uv, pigment = petal(p, rng, nu, nv, (512, 320) if dense else (1100, 900))
            material = petal_material(p, pigment)
            verts = turn(pos.reshape(-1, 3), math.radians(spin + rng.uniform(-jitter, jitter)))
            obj = mesh_object(f"petal-{i}", verts, grid_faces(nu, nv), None, material, root, uv.reshape(-1, 2))
            petals.append(obj)
    # A small cushion closes the throat behind the petals.
    verts, faces = blob((0, 0, spec.get("seat", -.03)), (.05, .1, .1), rng, .05, frame_from((0, 0, 1)))
    petals.append(mesh_object("seat", verts, faces, np.repeat(lin(spec.get("throat", "#C9B45A"))[None], len(verts), 0), heart_material(), root))
    builder = Builder(rng, root, heart_material())
    spec["heart"](builder)
    heart = builder.build()
    fit(scene, petals + ([heart] if heart else []))
    scene.render.filepath = os.path.join(OUT, f"{slug}-bloom.png")
    if heart:
        solid = heart.data.materials[0]
        heart.data.materials[0] = heart_material(hidden=True)
    if not MAPS:
        bpy.ops.render.render(write_still=True)
    if heart and not MAPS:
        heart.data.materials[0] = solid
        for obj in petals:
            # Stamens that stand clear of the petals must never be cut by one.
            if spec.get("clear"):
                obj.visible_camera = False
            else:
                obj.is_holdout = True
        scene.render.filepath = os.path.join(OUT, f"{slug}-heart.png")
        bpy.ops.render.render(write_still=True)
    if heart:
        heart.hide_render = True
    write_map(scene, petals[:-1], os.path.join(OUT, f"{slug}-map"))


for slug, spec in SPECIES.items():
    if not ONLY or slug in ONLY:
        draw(slug, spec)
        draw_frill(slug, spec)
        print("rendered", slug, flush=True)
