"""The Petals garden. Angles are degrees, lengths are relative to one petal.

`rise` and `fall` set the angle of a petal at its base and at its tip, so a
large rise with a negative fall opens out of a deep throat and curls back.
"""
import math

import numpy as np

TAU = 2 * math.pi


# Paint ------------------------------------------------------------------

def alstro_flood(c, bare):
    """Red floods one shoulder and the tip, and leaves part of the rim peach."""
    patch = c.noise(1.5, 1.3, 2) + .55 * c.side * c.v + .35 * c.smooth(.7, 1, c.u)
    depth = c.smooth(-.55, .75, patch - bare)
    # The color runs further inward along some fibers than others.
    reach = c.edge + .3 * c.smooth(.55, 1, c.u) * depth + .3 * (c.streaks(9, .9) - .5) * c.smooth(.2, .8, c.edge)
    return c.smooth(.62 - .9 * depth, 1.55 - .4 * depth, reach)


def alstro_red(c, out, flood):
    """Coral at the fading edge, deeper red at the rim, with the fibers showing through."""
    out = c.mix(out, c.lin("#FF8A66"), .85 * c.smooth(0, .5, flood))
    fiber = .8 + .4 * (c.streaks(14, 1.2) - .5)
    out = c.mix(out, c.lin("#F0432C"), .95 * c.flecks(flood) * fiber)
    return c.mix(out, c.lin("#D0200F"), .75 * c.smooth(.6, 1, flood) * fiber)


def alstro_outer(c):
    out = c.ramp((0, "#FFC35E"), (.24, "#FFDDA0"), (.6, "#FFDABA"), (1, "#FFB48E"))
    ridge = c.v + .12 * c.side + .06 * np.sin(c.u * 7)
    sheen = np.exp(-((c.u - .68) / .27) ** 2 - (ridge / .5) ** 2) * (.15 + .85 * c.streaks(16, .9))
    out = c.mix(out, c.lin("#FFF3EC"), .75 * c.smooth(0, .4, sheen))
    out = c.mix(out, c.lin("#ABC6FF"), .72 * c.smooth(.08, .7, sheen))
    out = alstro_red(c, out, alstro_flood(c, .0) * (1 - .3 * c.smooth(.4, .9, sheen)))
    blush = np.exp(-((c.u - .47) / .2) ** 2 - ((c.v - .16 * c.side) / .22) ** 2) * (.8 + .8 * c.noise(7, 9, 3))
    out = c.mix(out, c.lin("#DF2A18"), .85 * c.flecks(blush, 300))
    return out * (1 - .05 * c.veins[..., None])


def alstro_inner(c):
    out = c.ramp((0, "#FFB84A"), (.36, "#FFD07C"), (.74, "#FFCB92"), (1, "#FF9C7E"))
    rim = c.edge * (.7 + .5 * c.noise(2, 2, 2))
    out = c.mix(out, c.lin("#FF6A48"), .8 * c.spray(c.smooth(.45, 1, rim) * .9))
    out = c.mix(out, c.lin("#E8A0C4"), .5 * np.exp(-((c.u - .93) / .09) ** 2 - (c.v / .3) ** 2))
    out = c.mix(out, c.lin("#A3140D"), .95 * c.dashes(9, 7, .2, .92, .62, .84, taper=.27))
    return out * (1 - .05 * c.veins[..., None])


def alstro_lip(c):
    out = c.ramp((0, "#FFC96C"), (.35, "#FFDFAE"), (.7, "#FFD6BC"), (1, "#FF9A7E"))
    blush = np.exp(-((c.u - .5) / .22) ** 2 - (c.v / .6) ** 2) * (.65 + .8 * c.noise(7, 9, 3))
    out = c.mix(out, c.lin("#E5331F"), .8 * c.flecks(blush, 300))
    sheen = np.exp(-((c.u - .76) / .2) ** 2 - ((c.v - .08) / .36) ** 2) * (.15 + .85 * c.streaks(16, .9))
    out = c.mix(out, c.lin("#B2CAFF"), .72 * c.smooth(.12, .8, sheen))
    return alstro_red(c, out, alstro_flood(c, .1))


def ivory(c):
    out = c.ramp((0, "#EE9A2E"), (.11, "#F9D084"), (.3, "#FCEBC6"), (.56, "#FCF6E6"), (.8, "#FDFBF4"), (1, "#FCFBF6"))
    out = c.mix(out, c.lin("#F7EBCB"), .35 * c.smooth(-.2, .7, c.noise(2, 2, 2)))
    out = c.mix(out, c.lin("#B8A763"), .72 * c.veins * (1 - .5 * c.smooth(.6, .98, c.u)))
    rib = np.exp(-((c.v + .02 * np.sin(c.u * 5)) / (.017 * (1.4 - .8 * c.u))) ** 2)
    return c.mix(out, c.lin("#A39A4A"), .75 * rib)


def magenta(c):
    out = c.ramp((0, "#3E0226"), (.22, "#96044C"), (.55, "#DB0F74"), (1, "#FF4FA6"))
    out = c.mix(out, c.lin("#9A0350"), .3 * c.streaks(12, 1.0) * (1 - .6 * c.u))
    out = c.mix(out, c.lin("#FF7CC0"), .45 * c.smooth(.55, 1, c.edge) * c.smooth(-.4, .5, c.noise(2, 2, 2)))
    return c.mix(out, c.lin("#86033F"), .55 * c.veins)


def snow(c):
    out = c.ramp((0, "#E3C45C"), (.18, "#F8EBBC"), (.5, "#FFF9E8"), (1, "#FFFBEE"))
    return c.mix(out, c.lin("#D8CFAE"), .5 * c.veins)


def stargazer(c):
    out = c.ramp((0, "#D9E39A"), (.14, "#F9A9C4"), (.4, "#EC2F7C"), (.8, "#F0578F"), (1, "#F9A9C0"))
    out = c.mix(out, c.lin("#FFF4F2"), .97 * c.smooth(.52, .98, abs(c.v) + .16 * c.noise(6, 4) + .22 * c.smooth(.75, 1, c.u)))
    rib = np.exp(-(c.v / .07) ** 2) * (1 - c.smooth(.75, 1, c.u))
    out = c.mix(out, c.lin("#C4105A"), .75 * rib)
    out = c.mix(out, c.lin("#8C0A3C"), .95 * c.dashes(11, 7, .14, .74, .3, .85, .62, taper=.3))
    return c.mix(out, c.lin("#C22563"), .25 * c.veins)


def hibiscus(c):
    out = c.ramp((0, "#4A0218"), (.15, "#9A0632"), (.32, "#F5404A"), (.62, "#FF7E48"), (1, "#FFB65E"))
    out = c.mix(out, c.lin("#FF4A58"), .35 * c.streaks(9, 1.2) * (1 - .6 * c.u))
    out = c.mix(out, c.lin("#FFE2A2"), .35 * c.smooth(.6, 1.1, c.edge + .3 * c.noise(2, 3, 2)))
    return c.mix(out, c.lin("#DE2A3C"), .6 * c.veins)


def violet(c):
    out = c.ramp((0, "#F6F2FF"), (.22, "#EFE7FF"), (.38, "#5A33BE"), (.7, "#7658DC"), (1, "#AE9FF4"))
    deep = c.smooth(.28, .44, c.u)
    out = c.mix(out, c.lin("#26107E"), .65 * c.smooth(-.3, .7, c.noise(2, 2.4, 2)) * deep)
    out = c.mix(out, c.lin("#A996F8"), .65 * c.smooth(0, .8, c.noise(1.7, 2, 2)) * deep)
    return c.mix(out, c.lin("#2A1290"), .55 * c.veins * deep)


def plumeria(c):
    out = c.ramp((0, "#B83A08"), (.1, "#EE6E10"), (.2, "#FFAA24"), (.31, "#FFD04E"), (.54, "#FFF1C0"), (.78, "#FFFCF4"), (1, "#FFFDF6"))
    out = c.mix(out, c.lin("#FFFBF2"), .8 * c.smooth(.45, 1, c.edge) * c.smooth(.3, .7, c.u))
    out = c.mix(out, c.lin("#FFA9BC"), .7 * c.smooth(.45, 1, c.v) * c.smooth(.35, .8, c.u))
    return c.mix(out, c.lin("#EFC98A"), .4 * c.veins)


def lotus(c):
    out = c.ramp((0, "#FFF1C2"), (.28, "#FFEFE8"), (.62, "#FFBDD2"), (1, "#F0468A"))
    out = c.mix(out, c.lin("#EE3F86"), .55 * c.smooth(.62, 1.05, c.edge + .1 * c.noise(3, 3, 2)))
    return c.mix(out, c.lin("#E2508C"), .5 * c.veins)


def azure(c):
    out = c.ramp((0, "#E2EFC4"), (.13, "#A9D3F6"), (.4, "#55A8F2"), (.75, "#58A8F2"), (1, "#8CCBFA"))
    out = c.mix(out, c.lin("#8F96F2"), .28 * np.exp(-((np.abs(c.v) - .5) / .16) ** 2) * c.smooth(.15, .5, c.u))
    out = c.mix(out, c.lin("#B4DEFF"), .3 * c.smooth(0, .7, c.noise(2, 2.5, 2)) * c.smooth(.4, 1, c.u))
    return c.mix(out, c.lin("#2468CC"), .5 * c.veins)


def blossom(c):
    out = c.ramp((0, "#D81F5E"), (.1, "#F5749C"), (.27, "#FFC9D8"), (.5, "#FFEDF1"), (1, "#FFF8F9"))
    out = c.mix(out, c.lin("#FFB3C9"), .55 * c.smooth(.6, 1.05, c.edge + .35 * c.noise(2, 2, 2)))
    return c.mix(out, c.lin("#F4A3BA"), .4 * c.veins)


def ember(c):
    out = c.ramp((0, "#5E0618"), (.36, "#B4142C"), (.7, "#F2452E"), (1, "#FFA765"))
    out = c.mix(out, c.lin("#B0142F"), .35 * c.streaks(6, 1.0) * (1 - .5 * c.u))
    return c.mix(out, c.lin("#C01E34"), .4 * c.veins)


# Hearts -----------------------------------------------------------------

def alstro_heart(b):
    for spin, reach, height, lean in ((100, .3, .5, -.26), (66, .32, .6, -.24), (22, .44, .52, .22), (-8, .48, .36, .3), (-44, .34, .3, .3)):
        b.filament(math.radians(spin), reach, height, .7, .0155, "#FFA684", "#EE4C3A", (.052, .03, .031), "#B82A1C",
                   lean=lean, pollen="#E8553A", tilt=.6)


def ivory_heart(b):
    for i, spin in enumerate((95, 150, 188, 236, 300, 348, 30)):
        b.filament(math.radians(spin), (.2, .15, .23, .17, .21, .16, .2)[i], (.5, .56, .48, .54, .48, .56, .52)[i], .25, .021, "#F6CF78", "#FFF0C4",
                   (.05, .025, .024), "#FBD884", lean=.03, pollen="#FFEBAE", tilt=.8, base=.14)
    for i in range(5):
        b.filament(TAU * i / 5 + .3, .07, .2, .3, .02, "#F7C860", "#FFE9B4", None, start=.0, base=.06)


def golden_disc(inner, outer, radius=.2, count=170, pollen=True):
    def heart(b):
        b.add(dome(b, (0, 0, .16), radius * .96, .12), inner[0])
        b.disc(radius, count, .1, inner, .0155, 2.1, .19, .9)
        for i in range(34):
            a = TAU * i / 34 + b.rng.uniform(-.06, .06)
            b.filament(a, radius * b.rng.uniform(.86, 1.06), b.rng.uniform(.27, .34), .2, .0075, outer, None, (.024, .012, .012), outer,
                       start=.05, pollen=None, tilt=.8)
    return heart


def lily_heart(b):
    for i in range(6):
        b.filament(TAU * i / 6 + .35 + b.rng.uniform(-.12, .12), b.rng.uniform(.42, .54), b.rng.uniform(.56, .7), .25, .0165, "#E4F0B0", "#FBE4D8",
                   (b.rng.uniform(.08, .1), .027, .024), "#A8401A", lean=b.rng.uniform(-.06, .1), pollen="#DE7030", tilt=b.rng.uniform(.05, .5))
    path = b.filament(-1.05, .44, .8, .3, .021, "#DDEBA6", "#E6EDB4", None)
    for i in range(3):
        a = TAU * i / 3
        b.add(blob3(b, path[-1] + np.array([math.cos(a), math.sin(a), 0]) * .026, .03), "#CFE08A")


def blob3(b, at, size):
    from __main__ import blob
    return blob(at, [size * .7, size, size], b.rng, .3)


def dome(b, at, radius, height):
    """A bed under packed florets, so no gap looks through to the throat."""
    from __main__ import blob, frame_from
    return blob(at, [height, radius, radius], b.rng, .02, frame_from((0, 0, 1)))


def hibiscus_heart(b):
    t = np.linspace(0, 1, 60)
    from __main__ import tube
    path = np.stack([.3 * t ** 1.4, .1 * t ** 2, .05 + .98 * t], -1)
    b.add(tube(path, .034 * (1.1 - .45 * t)), "#A80E38", "#FFB27C")
    b.add(dome(b, (.0, .0, .03), .06, .06), "#7E0828")
    for i in range(58):
        s = b.rng.uniform(.38, .95)
        at = path[int(s * 59)]
        a = i * 2.399963
        out = np.array([math.cos(a), math.sin(a), .25])
        k = np.linspace(0, 1, 10)[:, None]
        reach = b.rng.uniform(.07, .115)
        twig = at + out * k * reach
        b.add(tube(twig, np.full(10, .0055), 8), "#FFC29A")
        b.add(blob3(b, twig[-1], .021), "#FFC83A" if i % 4 else "#FFE07A")
    for i in range(5):
        a = TAU * i / 5
        k = np.linspace(0, 1, 10)[:, None]
        twig = path[-1] + np.array([math.cos(a) * .1, math.sin(a) * .1, .1]) * k
        b.add(tube(twig, np.full(10, .008), 8), "#F2355C")
        b.add(blob3(b, twig[-1], .026), "#E01742")


def anemone_heart(b):
    b.add(dome(b, (0, 0, .2), .13, .11), "#1C1238")
    b.disc(.125, 120, .13, ["#2A1C50", "#30205C", "#1C1238"], .0135, 1.8, .2, .8)
    for i in range(72):
        b.filament(i * 2.399963, .15 + .12 * ((i * 7) % 10) / 10, .24 + .08 * b.rng.random(), .4, .0062, "#4A3890", "#33226E", (.024, .017, .016),
                   "#21184A", start=.09, tilt=.6, base=.25)


def lotus_heart(b):
    b.add(dome(b, (0, 0, .25), .15, .02), "#C3CC58")
    b.disc(.14, 22, .02, ["#D3DA6A", "#E4E684"], .022, .7, .265, .6)
    t = np.linspace(0, 1, 20)
    from __main__ import tube
    b.add(tube(np.stack([0 * t, 0 * t, .02 + .235 * t], -1), .07 + .085 * t ** .7, 40), "#B9C24C", "#E3DF7E")
    for i in range(72):
        ring = i % 3
        b.filament(TAU * i / 72 + b.rng.uniform(-.02, .02), .13 + .05 * ring, .36 - .04 * ring, .15, .0085, "#FFE9A0", "#FFD25E", (.036, .013, .013),
                   "#FFBE3C", start=.12, tilt=.95, base=.12)


def poppy_heart(b):
    for i in range(90):
        a = i * 2.399963
        size = b.rng.uniform(.8, 1.15)
        b.filament(a, .08 + .25 * ((i * 7) % 11) / 11, b.rng.uniform(.38, .5), .3, .006, "#E4ECFF", "#F6F2E0", (.026 * size, .014 * size, .013),
                   "#FFAE28" if i % 3 else "#FFCF58", start=.05, base=.14, tilt=b.rng.uniform(.2, .8), lean=b.rng.uniform(-.03, .03))
    b.add(blob3(b, (0, 0, .24), .08), "#B8CC6A")
    path = b.filament(.4, .02, .46, .1, .022, "#C5D67E", "#E8EDA8", None)
    b.add(blob3(b, path[-1], .038), "#F1E9A0")


def blossom_heart(b):
    for i in range(28):
        b.filament(i * 2.399963, .14 + .2 * ((i * 5) % 9) / 9, .38 + .1 * b.rng.random(), .3, .0072, "#FFC4D3", "#FFF3F5", (.024, .0135, .013),
                   "#F2B23A" if i % 4 else "#F6C658", start=.03, tilt=b.rng.uniform(.3, .8), lean=b.rng.uniform(-.03, .03))
    path = b.filament(.3, .05, .4, .1, .013, "#D9E6A0", "#F3F0C0", None)
    b.add(blob3(b, path[-1], .022), "#E9EDB0")
    b.add(dome(b, (0, 0, .01), .05, .03), "#C42658")


# Garden -----------------------------------------------------------------

OUTER = dict(length=1.02, width=.62, crown=.56, power=2.1, rise=42, fall=-18, bend=.9, claw=.2, belly=.95, tip=.05, cup=.4, ruffle=.05,
             veins=7, sheen=.1, translucency=.52, glow=.1, roll=.05, scroll=.55, stagger=0, jitter=2, paint=alstro_outer)
IVORY = dict(crown=.44, power=2.4, claw=.2, crease=.009, crinkle=.02, pleat=.001, relief=.0025, vein_width=.01, veins=5, fan=.2, translucency=.4, glow=.06, twist=.16, scroll=.5,
             sheen=.08, roughness=.55, paint=ivory)
LILY = dict(length=1.2, crown=.85, power=1.25, taper=.22, twist=.1, stagger=0, jitter=2, fall=-66, bend=1.2, belly=.8, cup=.3, waves=13, veins=5, rib=.06, translucency=.24,
            glow=.1, sheen=.12, scroll=.5, paint=stargazer)
LOTUS = dict(twist=.3, stagger=0, jitter=3, crown=.85, power=1.5, claw=.34, belly=.7, taper=.15, ruffle=.02, veins=7, translucency=.04, glow=.1, sheen=.1, paint=lotus)
POPPY = dict(twist=.36, stagger=0, jitter=1, crown=.45, power=2.4, claw=.2, ruffle=.05, waves=6, folds=2, pleat=.02, veins=9, crinkle=.026, crease=.005, wobble=.02, translucency=.44, glow=.09, sheen=.1,
             roll=.045, scroll=.45, paint=azure)
VIOLET = dict(roll=.02, crown=.5, power=2.2, claw=.3, ruffle=.035, veins=9, twist=.3, stagger=0, jitter=1.5, translucency=.4, glow=.1, sheen=.1, crinkle=.014, scroll=.4, paint=violet)

SPECIES = {
    "alstro": dict(
        tilt=(-16, 12, 0), sky="#BCCBFF", ambient=.42, key=2.7, back=3.6, back_soft=25, seed=83, throat="#F2C46A",
        whorls=[
            {**OUTER, "spins": [108], "height": -.16},
            {**OUTER, "spins": [-8, 200]},
            dict(length=1.06, width=.36, crown=.6, power=1.9, rise=54, fall=2, bend=.8, claw=.26, belly=.9, tip=.06, cup=.5, ruffle=.03, veins=5,
                 height=.05, spins=[62, 124], translucency=.6, glow=.22, paint=alstro_inner),
            {**OUTER, "length": .98, "width": .43, "height": .13, "spins": [283], "paint": alstro_lip},
        ],
        heart=alstro_heart),
    "magnolia": dict(
        clear=True, tilt=(-8, 6, 0), sky="#F2EEF4", ambient=.44, sun="#FFF2DE", key=2.9, back=1.6, soft=12, seed=67, throat="#E79A2C",
        whorls=[
            {**IVORY, "count": 6, "offset": 8, "length": 1.04, "width": .44, "layer": .06, "rise": 32, "fall": -12, "heart": .05, "cup": .26, "ruffle": .05,
             "waves": 7, "rib": .035},
            {**IVORY, "spins": [84, 200, 292], "length": .74, "width": .3, "rise": 66, "fall": 16, "claw": .24, "cup": .1, "scroll": 1.9, "skew": .9, "ruffle": .13, "waves": 6, "twist": .5,
             "height": .1, "inner": .07, "rib": .03, "veins": 5},
        ],
        heart=ivory_heart),
    "cosmos": dict(
        tilt=(-22, -14, 0), sky="#A9B0FF", ambient=.44, key=3.6, back=2.6, back_soft=25, soft=12, seed=61, shade=(-.75, .6, .72), throat="#7A2A10",
        whorls=[dict(count=8, length=1.04, width=.4, crown=.26, power=3, rise=24, fall=-12, claw=.14, belly=1.1, notch=.09, teeth=3, jitter=3, cup=.16,
                     ruffle=.05, waves=5, veins=7, folds=2.5, pleat=.014, twist=.34, stagger=0, translucency=.5, glow=.07, scroll=.45, sheen=.08, paint=magenta)],
        heart=golden_disc(["#E07C10", "#F6A81C", "#FFC93A"], "#FFD84A")),
    "sonata": dict(
        tilt=(-12, 16, 0), sky="#C4D1F0", ambient=.6, sun="#FFE8BE", key=3.5, back=1.0, soft=9, seed=21, shade=(-.82, .72, .74), throat="#C98A20",
        whorls=[dict(count=8, offset=12, length=1.04, width=.375, crown=.22, power=2.6, rise=24, fall=-10, claw=.13, belly=1.1, notch=.09, teeth=2, jitter=4,
                     cup=.2, ruffle=.05, waves=4, veins=7, folds=2.5, pleat=.011, twist=.34, stagger=0, translucency=.36, glow=.05, scroll=.45, sheen=.05, paint=snow)],
        heart=golden_disc(["#B4540E", "#DE7A10", "#F2A41E"], "#FFC92E", .19, 160)),
    "lily": dict(
        tilt=(-10, 8, 0), sky="#D2DAFF", ambient=.5, key=2.9, back=1.6, seed=9, throat="#B9CC62",
        whorls=[
            {**LILY, "count": 3, "offset": 30, "width": .36, "claw": .3, "ruffle": .05, "rise": 48, "cup": .12},
            {**LILY, "count": 3, "offset": 90, "width": .46, "claw": .26, "ruffle": .08, "rise": 62, "height": .08},
        ],
        heart=lily_heart),
    "hibiscus": dict(
        tilt=(-18, -12, 0), sky="#D8D8FF", ambient=.38, key=2.8, back=3.6, back_soft=22, soft=9, seed=15, throat="#9A0A30",
        whorls=[dict(count=5, offset=20, length=1.08, width=.62, crown=.45, power=2.4, rise=42, fall=-20, claw=.16, belly=1.05, cup=.2, ruffle=.12, waves=9,
                     veins=9, twist=.42, stagger=0, jitter=2.5, translucency=.42, glow=.07, sheen=.1, crinkle=.022, crease=.005, roll=.08, scroll=.45, paint=hibiscus)],
        heart=hibiscus_heart),
    "anemone": dict(
        clear=True, tilt=(-14, 10, 0), sky="#D4D2FF", ambient=.5, key=3.2, back=4.2, back_soft=22, seed=72, throat="#1A1034",
        whorls=[
            {**VIOLET, "count": 5, "offset": 36, "length": 1.02, "width": .55, "rise": 26, "fall": -4, "cup": .28},
            {**VIOLET, "count": 5, "length": .88, "width": .46, "rise": 40, "fall": 6, "cup": .38, "height": .2},
        ],
        heart=anemone_heart),
    "plumeria": dict(
        tilt=(-12, 10, 0), sky="#FFF4EA", ambient=.72, key=2.2, back=1.0, soft=12, seed=23, throat="#C2500C", seat=-.4,
        whorls=[dict(count=5, offset=18, length=1.06, width=.5, crown=.6, power=2.1, rise=48, fall=-28, claw=.24, belly=1.0, cup=.2, ruffle=.02, veins=6,
                     relief=.0014, pleat=.002, rib=.012, crinkle=.007, crease=.001, twist=.85, curl=.45, inner=-.02, stagger=0, jitter=2, translucency=.34, glow=.07,
                     roughness=.45, scroll=.35, sheen=.05, paint=plumeria)],
        heart=lambda b: None),
    "lotus": dict(
        tilt=(-22, 8, 0), sky="#F0D8EC", ambient=.56, key=2.6, back=.3, soft=28, seed=29, throat="#C9CF6A",
        whorls=[
            {**LOTUS, "count": 8, "length": 1.1, "width": .35, "rise": 16, "fall": 6, "cup": .6},
            {**LOTUS, "count": 8, "offset": 22, "length": 1.0, "width": .33, "rise": 34, "fall": 26, "cup": .7, "height": .05},
            {**LOTUS, "count": 6, "offset": 8, "length": .7, "width": .3, "rise": 46, "fall": 58, "cup": .7, "height": .12, "inner": .24},
        ],
        heart=lotus_heart),
    "poppy": dict(
        clear=True, tilt=(-14, -10, 0), sky="#E4E2FF", ambient=.46, key=2.8, back_color="#DDEBFF", back=4.0, back_soft=22, soft=9, seed=84, throat="#A8BC5A",
        whorls=[
            {**POPPY, "count": 4, "offset": 50, "length": 1.0, "width": .66, "rise": 26, "fall": -4, "cup": .26},
            {**POPPY, "count": 3, "offset": 20, "length": .92, "width": .64, "rise": 40, "fall": 6, "cup": .36, "height": .24},
        ],
        heart=poppy_heart),
    "sakura": dict(
        clear=True, tilt=(-14, 14, 0), sky="#FFDCEC", ambient=.56, key=2.6, back=2.6, back_soft=25, soft=24, seed=37, throat="#B31E50",
        whorls=[dict(count=5, offset=18, length=1.04, width=.56, crown=.5, power=2.2, rise=36, fall=-2, claw=.14, belly=1.05, heart=.12, cup=.38, ruffle=.06, veins=5,
                     jitter=5, crinkle=.014, twist=.36, stagger=0, translucency=.44, glow=.08, scroll=.6, sheen=.06, paint=blossom)],
        heart=blossom_heart),
    "dahlia": dict(
        tilt=(-14, 12, 0), sky="#FF9C9C", ambient=.3, key=3.9, back=1.3, soft=8, seed=44, throat="#8A0E28",
        whorls=[
            dict(count=n, offset=o, length=l, width=w, crown=.7, power=1.7, rise=r, fall=f, claw=.4, belly=.7, cup=1.0, ruffle=.02, height=h, veins=4, stagger=0,
                 translucency=.32, glow=.04, sheen=.1, twist=.25, paint=ember)
            for n, o, l, w, r, f, h in (
                (14, 0, 1.08, .2, 6, -10, 0), (14, 13, 1.0, .2, 18, 0, .04), (13, 5, .88, .185, 30, 12, .07), (12, 18, .74, .17, 42, 26, .1),
                (10, 3, .58, .15, 54, 42, .12), (9, 20, .43, .13, 64, 62, .14), (8, 9, .31, .115, 72, 92, .16), (6, 25, .22, .1, 76, 118, .18))
        ],
        heart=lambda b: None),
}
