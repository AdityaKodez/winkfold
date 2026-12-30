import { n, palette, hex, mix, ramp, bell, sat, smin, lerp, mark } from './paper.mjs'
import { fruit, washes, seeds, scatter, wedges, flick, glow, wet, turn, tau, g, spoke } from './kit.mjs'
import { polar } from './shape.mjs'
const { hypot, atan2, cos, sin, abs, max, min, PI, sqrt, floor, exp } = Math

const even = (count, value) => Array.from({ length: count }, (_, i) => value(i))

export function mangosteen() {
  const names = even(7, i => `puff-${i}`)
  const it = fruit('mangosteen', 'Mangosteen', 311, ['rind', ...names]), { rand } = it
  const cx = .02, cy = .015, spans = [59, 46, 54, 43, 61, 48, 49]
  const rind = palette('f3b3ae d5697a ab3552 861f43 681537 4a0f2b 2f0a1e')
  const cotton = palette('b87590 dfb3c0 f5e2e0 fdf5ec fffcf5 fffffc')
  const vein = hex('e2a9b8')
  const at = wedges(rand, spans, -.62, () => ({ outer: .705 + rand(-.03, .035), gap: .006, inner: .01, round: .21 }))
  let from = -.62
  spans.forEach((span, i) => {
    const mid = from + span / 360 * PI
    from += span / 360 * tau
    it.pivots[names[i]] = [cx + .3 * cos(mid), cy + .3 * sin(mid)]
    for (let j = 0; j < 4; j++) flick(it, rand(.28, .57), mid + rand(-.22, .22), rand(.05, .15), rand(.012, .026), rand(.75, 1), i, names[i], { cx, cy, lean: rand(-.2, .2), curve: rand(-.012, .012) })
  })
  for (let i = 0; i < 16; i++) flick(it, rand(.8, .94), rand(0, tau), rand(.02, .07), rand(.005, .011), rand(.3, .6), i, 'rind', { ink: '#ffd9d2', lean: rand(1.1, 1.9) })
  it.paint = (x, y, emit, { rim, alpha }) => {
    const [u, v] = wet(x, y, .8), { wash, pool, fleck } = washes(x, y, 3)
    const a = atan2(v - cy, u - cx), b = hypot(u - cx, v - cy), depth = 1 - rim
    const s = at(a, b), d = s.d - .009 * pool
    const ribs = spoke(a, 13, 0, rim * 7)
    let shell = rind(.41 + .1 * wash + .13 * pool + .08 * fleck + .07 * ribs + .42 * bell(depth / .03) + .12 * glow(depth, .12, .06) - .13 * glow(depth, .235, .05))
    shell = mix(shell, rind(.84), .62 * bell(d / .035) * ramp(.8, .6, b))
    shell = mix(shell, rind(.05), .3 * ramp(.25, .8, ribs + .6 * fleck) * ramp(.05, .12, depth))
    emit('rind', shell, alpha)
    if (d > -.006) {
      const puff = ramp(-.005, .085, d), fibre = g(s.t * 15 + s.w.sid, b * 3.4), hair = g(s.t * 60 + s.w.sid, b * 5)
      let white = cotton(.17 + .74 * puff + .06 * wash + .035 * pool + .03 * fleck - .08 * (u * .6 + v * .8) - .1 * bell(b / .13))
      white = mix(white, vein, (.3 * ramp(.25, .8, fibre) + .13 * ramp(.3, .9, hair)) * ramp(.01, .08, d) * (1 - .4 * puff))
      white = mix(white, vein, .36 * bell(s.t / .035) * ramp(.05, .3, b) * ramp(.6, .3, b))
      emit(names[s.w.i], white, ramp(-.006, .006, d) * alpha)
    }
  }
  return it
}

export function blueberry() {
  const it = fruit('blueberry', 'Blueberry', 412, ['skin', 'dish', 'crown']), { rand } = it
  const cx = -.13, cy = -.25, points = 5
  const skin = palette('101a40 1d3266 31549a 4d78ba 789fd3 a5c2e6 d3e2f5')
  const dark = palette('6d86b4 3b5488 21345f 131f42 0a122b 050a1b')
  const dust = hex('d3e0f2'), ring = hex('c49a62')
  const tips = even(points, () => rand(.86, 1.14)), leans = even(points, () => rand(-.08, .08))
  it.pivots.dish = it.pivots.crown = [cx, cy]
  for (let i = 0; i < 26; i++) flick(it, rand(.5, .92), rand(.1, 3.7), rand(.05, .2), rand(.003, .008), rand(.16, .42), i, 'skin', { ink: i % 3 ? '#dbe8f8' : '#101c42', lean: rand(.9, 2.2), curve: rand(-.03, .03) })
  for (let i = 0; i < 7; i++) flick(it, rand(.68, .82), rand(3.5, 4.5), rand(.06, .16), rand(.014, .026), rand(.45, .75), i, 'skin', { lean: 1.57, curve: -.02 })
  for (let i = 0; i < 9; i++) flick(it, rand(.27, .4), i / 9 * tau, rand(.02, .06), .007, rand(.4, .8), i, 'crown', { ink: '#b9cdf0', cx, cy, lean: rand(-.7, .7) })
  it.paint = (x, y, emit, { rim, alpha }) => {
    const [u, v] = wet(x, y, .8), { wash, pool, fleck } = washes(x, y, 8)
    const z = sqrt(max(0, 1 - min(1, rim) ** 2)), light = -.42 * x - .56 * y + .7 * z
    const brush = g(2.6 * x + 5 * y, 9 * x - 4 * y), bloom = g(2.4 * x + 4, 2.4 * y - 3)
    const a = atan2((v - cy) * 1.06, u - cx), q = hypot(u - cx, (v - cy) * 1.06)
    const k = (a + PI) / tau * points, i = floor(k) % points, side = k - floor(k) - .5 + leans[i]
    const tip = max(0, 1 - 2 * abs(side)), star = .335 + .15 * tip ** .9 * tips[i] + .006 * pool
    let berry = skin(.2 + .6 * light + .09 * wash + .1 * bloom + .06 * brush + .045 * pool + .035 * fleck + .16 * glow(rim, .985, .03))
    berry = mix(berry, dust, .5 * ramp(-.3, .7, bloom + .4 * brush) * ramp(-.1, .6, light))
    const sx = u - cx - .035, sy = v - cy - .05, shadow = hypot(sx, sy) - star
    berry = mix(berry, skin(.02), .6 * ramp(.07, -.02, shadow))
    emit('skin', berry, alpha)
    if (q < .32) {
      const well = q / .3, scar = q - .038
      let dish = skin(.55 + .1 * wash + .1 * pool + .05 * fleck - .46 * ramp(.55, 1.02, well) * (.7 - .5 * (u - cx + v - cy) / .4) - .08 * spoke(a, 9, 0, q * 9))
      dish = mix(dish, ring, .5 * glow(well, .84, .035) * ramp(-.5, .4, spoke(a, 4, 0, 3)))
      dish = mix(dish, dark(.8), .8 * ramp(.012, -.004, scar))
      dish = mix(dish, ring, .8 * ramp(.016, .004, q))
      dish = mix(dish, skin(.1), .4 * glow(scar, .02, .014))
      emit('dish', dish, ramp(.32, .3, q) * alpha)
    }
    if (q > .22 && q < star + .02) {
      const out = star - q, t = (q - .262) / (star - .262)
      let leaf = dark(.56 + .1 * wash + .12 * pool + .05 * fleck + (side > 0 ? .16 : -.1) * ramp(0, .4, t) - .42 * bell(out / .02) + .22 * glow(t, .1, .18))
      leaf = mix(leaf, dust, .3 * ramp(.2, .9, spoke(a, 14, 0, q * 16)) * ramp(.1, .6, t))
      leaf = mix(leaf, dark(.05), .5 * glow(q, .268, .009))
      emit('crown', leaf, ramp(-.004, .008, out) * ramp(.25, .266, q + .006 * pool) * alpha)
    }
  }
  return it
}

export function onion() {
  const names = ['coat', 'ring-0', 'ring-1', 'ring-2', 'ring-3', 'core']
  const it = fruit('red-onion', 'Red onion', 523, names), { rand } = it
  const tint = palette('fffdf8 fbf1f2 f2d6e4 dfa3cb bd64a6 93358a 6a1c6c 420f49')
  const edges = [1.02, .945, .85, .745, .635, .525, .415, .305, .2]
  const bands = [0, 0, 1, 2, 3, 4, 4, 5, 5]
  const outer = [1.02, .85, .745, .635, .525, .305]
  const cx = .025, cy = -.015
  for (const name of names) it.pivots[name] = [cx, cy]
  for (let i = 0; i < 38; i++) {
    const j = 1 + i % 7, r = lerp(edges[j], edges[j + 1], rand(.4, .8))
    flick(it, r, rand(0, tau), rand(.05, .2), rand(.006, .015), rand(.5, .95), i, names[bands[j]], { cx, cy, lean: PI / 2, curve: -rand(.004, .02) })
  }
  it.paint = (x, y, emit, { rim, alpha }) => {
    const [u, v] = wet(x, y, .7), { wash, pool, fleck } = washes(x, y, 1)
    const a = atan2(v - cy, u - cx), away = ramp(1, .75, rim)
    const b = lerp(rim, hypot((u - cx) * 1.02, (v - cy) * .985), away)
    const edge = i => i ? edges[i] * (1 + .021 * g(1.1 * cos(a) + 3.7 * i, 1.1 * sin(a)) * ramp(1, .9, edges[i])) : 1.02
    let i = 0
    while (i + 1 < edges.length && b < edge(i + 1)) i++
    const color = (i, b) => {
      const top = edge(i), low = i + 1 < edges.length ? edge(i + 1) : 0, t = sat((top - b) / (top - low))
      const streak = spoke(a, 19, 9 * i, b * 3), fine = spoke(a, 58, i, b * 6)
      const grip = .62 + .13 * n(i * 3.1, 2 * cos(a) + i) + .11 * (i < 3)
      let c = i === 0
        ? tint(.77 + .14 * wash + .1 * pool + .16 * bell((1 - b) / .02) - .22 * ramp(.6, 1, t) + .08 * streak)
        : tint(.05 + grip * exp(-t * 6.5) + .22 * exp(-t * 1.9) + .045 * wash + .04 * pool + .02 * fleck + .06 * streak * (1 - t) + .035 * fine)
      if (i) c = mix(c, tint(.62), .34 * glow(t, 1, .07))
      return mix(c, tint(0), .4 * glow(t, .16, .05) * (i > 0) * ramp(-.4, .5, fine))
    }
    const band = bands[i], ink = i === 8
      ? (() => {
        const lobe = smin(hypot((u - cx + .05) / .085, (v - cy) / .125), hypot((u - cx - .055) / .075, (v - cy - .01) / .11), .12)
        return mix(color(8, b), tint(.16 + .62 * bell((lobe - 1) / .13) + .2 * bell(lobe / .3) + .04 * pool), .82)
      })()
      : color(i, b)
    // Each group keeps a pale lip under its inner neighbor, so ripples never open a gap.
    for (let k = band; k >= 0; k--) {
      const inner = outer[k + 1]
      if (k && k < band && b < inner - .075) continue
      const top = k ? edge(edges.indexOf(outer[k])) : 9
      const lip = k < band ? tint(.13 + .05 * wash + .04 * pool) : ink
      emit(names[k], lip, (k ? ramp(-.002, .005, top - b) : 1) * alpha)
    }
  }
  return it
}

export function watermelon() {
  const names = even(6, i => `curl-${i}`)
  const it = fruit('watermelon', 'Watermelon', 624, ['flesh', 'swirl', ...names]), { rand } = it
  const flesh = palette('ffd9cb ff9f8e fb6660 f43a40 e41f2f c8122a a30d28')
  const coat = palette('fffce9 f4f6cf d5e8a2 9cc968 5a9a3f 2c6b2c 154320')
  const pip = palette('8a6a58 4a332e 261a1c 130d12 08060a'), pale = hex('ffd3c6')
  const curls = even(6, i => {
    const a = -1.02 + i * tau / 6 + rand(-.09, .09), r = rand(.55, .6)
    return { a, r, x: r * cos(a), y: r * sin(a), spin: i % 2 ? 1 : -1 }
  })
  const pips = []
  curls.forEach((curl, i) => {
    it.pivots[names[i]] = [curl.x, curl.y]
    even(5, j => {
      const b = curl.a + PI + (j - 2) * .74 + rand(-.13, .13), reach = rand(.125, .155)
      pips.push({ x: curl.x + reach * cos(b), y: curl.y + reach * sin(b), a: b + rand(-.4, .4), l: rand(.043, .051), w: rand(.027, .032), taper: .3, name: names[i] })
    })
    for (let j = 0; j < 5; j++) flick(it, curl.r + rand(-.2, .2), curl.a + rand(-.3, .3), rand(.05, .14), rand(.006, .014), rand(.4, .85), i, 'swirl', { lean: rand(.6, 2.4), curve: curl.spin * rand(.015, .035) })
  })
  const at = seeds(pips)
  for (const p of pips) mark(it, p.x - .008, p.y - .011, p.a, p.l * .7, .007, .85, pips.indexOf(p) & 3, .003, '#fffef7', p.name)
  it.paint = (x, y, emit, { rim, alpha }) => {
    const [u, v] = wet(x, y, .9), { wash, pool, fleck } = washes(x, y, 2)
    const depth = 1 - rim, a = atan2(v, u), r = hypot(u, v), sugar = n(150 * u, 150 * v) + n(90 * u + 7, 90 * v)
    let loop = 0, near = 9
    for (const c of curls) {
      const dx = u - c.x, dy = v - c.y, d = hypot(dx, dy)
      loop += bell(d / .27) * sin(d * 47 + c.spin * atan2(dy, dx) * 2 + 2.2 * wash)
      near = min(near, d)
    }
    const rays = spoke(a, 7, 0, r * 2.2)
    let red = flesh(.62 + .1 * wash + .08 * pool + .035 * fleck + .035 * sugar + .07 * rays - .12 * bell(near / .1) + .12 * glow(r, .36, .16) - .1 * bell(r / .12))
    const border = depth - .15 - .012 * pool - .014 * wash
    red = mix(flesh(.12 + .3 * ramp(-.02, .05, border)), red, ramp(-.005, .085, border))
    const stripe = spoke(a, 5.5, 0, 4) + .4 * pool
    let peel = coat(.08 + .05 * wash + .05 * pool + .26 * bell((depth - .035) / .03))
    peel = mix(peel, coat(.76 + .2 * stripe + .06 * fleck), ramp(.034, .017, depth + .004 * pool))
    emit('flesh', mix(peel, red, ramp(-.022, .018, border)), alpha)
    const curl = ramp(.3, .95, loop + .25 * pool) * ramp(.03, .12, border)
    if (curl > .02) emit('swirl', mix(pale, flesh(.2), .3 + .3 * wash), .58 * curl * alpha)
    const s = at(u, v, .05 * pool)
    if (s && s.d < 1.7) {
      const dark = ramp(1.1, .86, s.d)
      const halo = .5 * glow(s.d, 1.12, .3)
      emit(s.item.name, mix(flesh(.9), pip(.68 + .1 * pool - .5 * bell((s.lit - .45) / .33) - .16 * bell((s.d - .85) / .1)), dark), max(dark, halo) * alpha)
    }
  }
  return it
}

export function papaya() {
  const names = ['pearl-0', 'pearl-1', 'pearl-2']
  const it = fruit('papaya', 'Papaya', 731, ['flesh', ...names]), { rand } = it
  const flesh = palette('fff2c4 ffd58a ffb04b ff8d26 fb6c12 ea4d0c c8380c')
  const peel = palette('ffef8e ffd838 f5b81a cf9a18 7f8a24')
  const pearl = palette('b9aca2 6e5c55 3d2e2c 221819 120b0e 070408')
  const star = a => .335 + .125 * cos(5 * (a + PI / 2)) + .02 * cos(10 * (a + PI / 2)) + .02 * n(2 * cos(a) + 3, 2 * sin(a))
  const beads = scatter(rand, 62, .068, r => {
    const [x, y] = polar(sqrt(r()) * .47, r(0, tau)), size = r(.043, .054)
    return hypot(x, y) < star(atan2(y, x)) - .02 && { x, y, a: r(0, tau), l: size, w: size * r(.84, .98), taper: .1 }
  })
  beads.forEach((bead, i) => {
    bead.name = names[i % 3]
    mark(it, bead.x - .012, bead.y - .018, rand(-.9, .2), .024, .012, rand(.75, 1), i & 3, .004, '#fffef7', bead.name)
  })
  const at = seeds(beads)
  for (let i = 0; i < 24; i++) flick(it, rand(.58, .86), rand(0, tau), rand(.03, .13), rand(.006, .017), rand(.35, .8), i, 'flesh', { lean: rand(1.2, 1.9), curve: -rand(.002, .014) })
  it.paint = (x, y, emit, { rim, alpha }) => {
    const [u, v] = wet(x, y, .9), { wash, pool, fleck } = washes(x, y, 6)
    const a = atan2(v, u), r = hypot(u, v), depth = 1 - rim, hollow = star(a) - r + .008 * pool
    let c = flesh(.47 + .1 * wash + .08 * pool + .03 * fleck + .06 * spoke(a, 11, 0, r * 3) + .15 * glow(hollow, -.16, .1) - .28 * ramp(.13, .03, depth) - .4 * bell((hollow + .018) / .028))
    c = mix(c, peel(.3 + .2 * wash + .14 * pool + .3 * bell(depth / .012)), ramp(.05, .02, depth + .006 * pool))
    c = mix(c, mix(flesh(.93), pearl(.6), .72 + .2 * pool), ramp(-.006, .02, hollow))
    emit('flesh', c, alpha)
    const s = at(u, v, .035 * pool)
    if (s && s.d < 1.15) emit(s.item.name, pearl(.66 - .3 * s.lit * .7 + .07 * pool + .05 * fleck - .28 * bell((s.lit - .55) / .24) + .2 * glow(s.d, 1, .13)), ramp(1.06, .93, s.d) * alpha)
  }
  return it
}

export function coconut() {
  const it = fruit('coconut', 'Coconut', 837, ['meat', 'water', 'ripple']), { rand } = it
  const husk = palette('c79a6b 95663f 6a4329 472b1c 2c1a12 190e0b')
  const meat = palette('c3c9cc dfe1df f1efe9 fcfaf4 fffefb')
  const water = palette('f7fcfb dceff0 b9dde4 8fc3d1 6ba4b8 5289a0')
  const cx = -.025, cy = -.02
  it.pivots.water = it.pivots.ripple = [cx, cy]
  for (let i = 0; i < 30; i++) flick(it, rand(.955, .99), rand(0, tau), rand(.03, .1), rand(.004, .009), rand(.35, .8), i, 'meat', { ink: i % 2 ? '#e3b988' : '#2a170f', lean: rand(1.3, 1.85), curve: -.003 })
  for (let i = 0; i < 9; i++) flick(it, rand(.36, .5), rand(3.3, 4.5), rand(.06, .2), rand(.012, .03), rand(.7, 1), i, 'ripple', { cx, cy, lean: PI / 2, curve: -rand(.01, .03) })
  for (let i = 0; i < 5; i++) flick(it, rand(.34, .46), rand(.4, 1.3), rand(.05, .13), .012, rand(.5, .9), i, 'ripple', { cx, cy, lean: PI / 2, curve: -.012 })
  it.paint = (x, y, emit, { rim, alpha }) => {
    const [u, v] = wet(x, y, .8), { wash, pool, fleck } = washes(x, y, 4)
    const a = atan2(v - cy, u - cx), b = hypot(u - cx, v - cy), depth = 1 - rim
    const crease = spoke(a, 12, 0, b * 1.6), hair = spoke(a, 44, 0, b * 4), wall = b - .57 - .014 * n(3 * cos(a), 3 * sin(a) + 5)
    let c = meat(.72 + .07 * wash + .05 * pool + .03 * fleck - .2 * ramp(.1, .7, crease) - .07 * hair - .32 * bell(wall / .045) + .1 * glow(wall, .16, .1))
    const shell = husk(.52 + .16 * wash + .16 * pool + .1 * fleck + .16 * spoke(a, 60, 0, rim * 9) + .24 * bell(depth / .01) - .2 * glow(depth, .052, .012))
    c = mix(c, shell, ramp(.071, .054, depth + .005 * pool + .003 * hair))
    c = mix(c, water(.72), ramp(.004, -.012, wall))
    emit('meat', c, alpha)
    if (wall < .006) {
      const side = (u - cx) * .6 + (v - cy) * .8
      const pond = water(.3 - .34 * side + .1 * wash + .06 * pool + .02 * fleck + .3 * glow(wall, -.012, .035))
      emit('water', pond, ramp(.004, -.008, wall) * alpha)
      const wave = max(glow(b, .43, .018), .8 * glow(b, .27, .015), .6 * glow(b, .13, .012)) * ramp(-.5, .5, g(3 * cos(a) + 4, 3 * sin(a) + b * 3))
      if (wave > .02) emit('ripple', water(.02), .8 * wave * alpha)
    }
  }
  return it
}

export function pineapple() {
  const eyes = even(13, i => i / 13 * tau)
  const outline = a => {
    let bump = 0
    for (const e of eyes) bump = max(bump, 1 - abs(turn(a, e)) / (tau / 26))
    return .915 + .085 * bump ** .55 - .012 * abs(n(9 * cos(a), 9 * sin(a)))
  }
  const it = fruit('pineapple', 'Pineapple', 941, ['bark', 'flesh', 'core'], { outline, fray: 1.5 }), { rand } = it
  const gold = palette('fffbd0 fff096 ffe04c fccb1e f0ac0e d58708 a5620a')
  const bark = palette('f1c14a c98a25 96611d 6a4117 4a3a18 2f2410')
  for (let i = 0; i < 62; i++) flick(it, rand(.3, .76), rand(0, tau), rand(.04, .19), rand(.005, .015), rand(.45, .95), i, 'flesh', { lean: rand(-.12, .12), curve: rand(-.006, .006) })
  for (let i = 0; i < 8; i++) flick(it, rand(.04, .15), rand(0, tau), rand(.02, .05), .009, rand(.5, .9), i, 'core')
  it.paint = (x, y, emit, { rim, alpha }) => {
    const [u, v] = wet(x, y, 1), { wash, pool, fleck } = washes(x, y, 9)
    const a = atan2(v, u), r = hypot(u, v), depth = 1 - rim
    let bump = 0
    for (const e of eyes) bump = max(bump, bell(turn(a, e) / .115))
    const fibre = spoke(a, 17, 0, r * 2.6), fine = spoke(a, 52, 0, r * 5)
    const pulp = gold(.4 + .1 * wash + .07 * pool + .025 * fleck + .19 * fibre + .09 * fine + .16 * ramp(.55, .88, r) - .12 * glow(r, .3, .1))
    const rough = depth - .06 - .02 * pool - .045 * bump
    let c = mix(pulp, gold(.78 + .1 * pool), ramp(.06, .0, rough))
    c = mix(c, bark(.46 + .2 * pool + .16 * wash + .1 * fleck + .3 * bump * glow(depth, .05, .03) - .1 * fine), ramp(.012, -.014, rough))
    emit('bark', c, alpha)
    if (r < .83) emit('flesh', mix(pulp, gold(.02), .6 * ramp(.3, .8, fibre + .5 * fine)), ramp(.83, .72, r) * alpha)
    const heart = r + .012 * pool
    if (heart < .24) emit('core', gold(.2 + .09 * wash + .07 * pool + .05 * spoke(a, 9, 0, r * 9) + .22 * glow(heart, .222, .02)), ramp(.238, .222, heart) * alpha)
  }
  return it
}

export function passionfruit() {
  const names = ['sac-0', 'sac-1', 'sac-2']
  const it = fruit('passion-fruit', 'Passion fruit', 157, ['shell', ...names]), { rand } = it
  const shell = palette('e88bb0 bb3f7c 8c2263 65174f 45103c 2a0a28')
  const pith = palette('ffffff fff6f0 fbdfe0 f0b3c2 da7f9e')
  const jelly = palette('fff7b4 ffe467 ffc926 f8a50c e47c06 b95507')
  const pip = palette('8d7a4a 4b3c26 2a2219 15110f 080607')
  const sacs = scatter(rand, 66, .134, r => {
    const b = sqrt(r()) * .69, a = r(0, tau), [x, y] = polar(b, a)
    return { x, y, a: a + PI + r(-.5, .5), l: r(.1, .122), w: r(.072, .088), taper: .24, tone: r(-.09, .09) }
  }, 20000)
  sacs.forEach((sac, i) => {
    sac.name = names[i % 3]
    const c = cos(sac.a), s = sin(sac.a)
    sac.pip = { x: sac.x - .012 * c, y: sac.y - .012 * s }
    mark(it, sac.x - .028, sac.y - .042, -.7 + rand(-.4, .4), rand(.03, .06), rand(.012, .02), rand(.8, 1), i & 3, .006, '#fffef7', sac.name)
    if (rand() > .5) mark(it, sac.x + .03, sac.y + .042, -.6, .026, .008, .7, i & 3, -.004, '#fffbd6', sac.name)
  })
  const at = seeds(sacs)
  it.paint = (x, y, emit, { rim, alpha }) => {
    const [u, v] = wet(x, y, .9), { wash, pool, fleck } = washes(x, y, 5)
    const depth = 1 - rim, a = atan2(v, u), lake = depth - .185 - .012 * g(6 * cos(a), 6 * sin(a)) - .006 * pool
    let c = pith(.14 + .1 * wash + .1 * pool + .03 * fleck + .44 * bell((depth - .062) / .024) + .34 * bell(lake / .022))
    c = mix(c, shell(.48 + .16 * wash + .14 * pool + .1 * fleck + .3 * bell(depth / .012)), ramp(.066, .05, depth + .004 * pool))
    c = mix(c, jelly(.55 + .12 * wash + .14 * pool + .22 * bell(lake / .05)), ramp(-.008, .014, lake))
    emit('shell', c, alpha)
    const s = at(u, v, .05 * pool)
    if (s && s.d < 1.1) {
      const seed = hypot((u - s.item.pip.x) * s.item.c + (v - s.item.pip.y) * s.item.s, 1.55 * (-(u - s.item.pip.x) * s.item.s + (v - s.item.pip.y) * s.item.c)) / .057 + .06 * pool
      let sac = jelly(.27 + s.item.tone + .1 * wash + .07 * pool + .02 * fleck - .2 * s.lit * .7 + .3 * glow(s.d, 1, .13) - .18 * bell((s.lit - .5) / .3))
      sac = mix(sac, jelly(.9), .5 * bell((seed - 1.05) / .3))
      sac = mix(sac, pip(.6 + .12 * pool - .4 * bell((s.lit - .24) / .2)), .93 * ramp(1.08, .86, seed))
      emit(s.item.name, sac, ramp(1.06, .95, s.d) * alpha)
    }
  }
  return it
}

export function peach() {
  const it = fruit('peach', 'Peach', 263, ['flesh', 'halo', 'burst']), { rand } = it
  const flesh = palette('fff6cd ffe8a0 ffd36c ffb94a fb9a35 ee7430 d44d30')
  const skin = palette('ffb45a fb7f3f ec4b36 cc2836 9c1a33')
  const wine = palette('f98a72 e84f50 c92742 a31438 7c0d30 560924 34051a')
  const cx = .01, cy = .015
  it.pivots.halo = it.pivots.burst = [cx, cy]
  for (let i = 0; i < 46; i++) flick(it, rand(.46, .86), rand(0, tau), rand(.05, .19), rand(.004, .014), rand(.3, .8), i, 'flesh', { cx, cy, lean: rand(-.1, .1), curve: rand(-.008, .008) })
  for (let i = 0; i < 22; i++) flick(it, rand(.12, .3), rand(0, tau), rand(.05, .13), rand(.005, .012), rand(.35, .75), i, 'burst', { cx, cy, ink: '#ffb3a0', lean: rand(-.1, .1) })
  it.paint = (x, y, emit, { rim, alpha }) => {
    const [u, v] = wet(x, y, .9), { wash, pool, fleck } = washes(x, y, 7)
    const a = atan2(v - cy, u - cx), b = hypot(u - cx, v - cy), depth = 1 - rim
    const ray = spoke(a, 10, 0, b * 1.7), hair = spoke(a, 38, 0, b * 2.6), blush = .5 + .5 * sin(a * 1 + .8)
    let c = flesh(.3 + .09 * wash + .07 * pool + .025 * fleck + .11 * ray + .05 * hair + .28 * ramp(.62, .97, rim) + .1 * bell((b - .4) / .1))
    c = mix(c, skin(.12 + .5 * blush + .16 * wash + .1 * pool + .2 * bell(depth / .014)), ramp(.056 + .03 * blush, .014, depth + .008 * pool))
    emit('flesh', c, alpha)
    const reach = .335 + .05 * n(1.6 * cos(a) + 4, 1.6 * sin(a)), spike = .085 * ray + .06 * hair
    const far = reach + .16 + 1.6 * spike - b, close = reach + spike - b
    if (far > 0) emit('halo', mix(wine(.02), flesh(.8), .35 + .2 * wash), .72 * ramp(0, .2, far) * alpha)
    if (close > -.03) emit('burst', wine(.36 + .3 * ramp(.02, .2, close) + .13 * hair + .1 * ray + .07 * pool + .03 * fleck - .3 * bell(b / .085)), ramp(-.03, .05, close) * alpha)
  }
  return it
}

export function strawberry() {
  const dents = even(23, i => (i + .35 * sin(i * 7)) / 23 * tau)
  const outline = a => {
    let dip = 0
    for (const e of dents) dip = max(dip, bell(turn(a, e) / .05))
    return 1 - .024 * dip - .014 * abs(n(3 * cos(a), 3 * sin(a)))
  }
  const it = fruit('strawberry', 'Strawberry', 368, ['flesh', 'rays', 'core'], { outline, fray: 1.3 }), { rand } = it
  const red = palette('ffc9b4 ff8a6e fa5742 ee3030 d81a28 b50f26 8a0b22')
  const milk = palette('fffaf2 ffe9df ffcdbf ffa792 fb7d68'), gold = palette('fff0a4 f3cd58 cf9630 8c5a1e')
  const pips = dents.map(e => ({ x: .952 * cos(e), y: .952 * sin(e), a: e + PI, l: .03, w: .018, taper: -.3 }))
  const at = seeds(pips)
  for (let i = 0; i < 44; i++) flick(it, rand(.42, .82), rand(0, tau), rand(.05, .2), rand(.005, .016), rand(.4, .9), i, 'rays', { lean: rand(-.07, .07), curve: rand(-.005, .005) })
  it.paint = (x, y, emit, { rim, alpha }) => {
    const [u, v] = wet(x, y, 1), { wash, pool, fleck } = washes(x, y, 2)
    const a = atan2(v, u), r = hypot(u, v), depth = 1 - rim, ray = spoke(a, 6.5, 0, r * 1.1), hair = spoke(a, 34, 0, r * 3)
    let c = red(.36 + .09 * wash + .08 * pool + .035 * fleck + .06 * hair + .34 * ramp(.5, .98, r) + .1 * bell(depth / .02))
    const s = at(x, y, .05 * pool)
    if (s && s.d < 2.1) {
      c = mix(c, red(.96), .55 * glow(s.d, 1.3, .45))
      c = mix(c, gold(.35 - .3 * s.lit + .1 * pool), ramp(1.1, .85, s.d))
    }
    emit('flesh', c, alpha)
    const beam = ramp(-.08, .62, ray + .34 * hair + .12 * pool) * ramp(.2, .36, r) * ramp(.9, .4, r)
    const ring = glow(r, .335 + .02 * pool, .075)
    const milkA = max(.82 * beam, .92 * ring)
    if (milkA > .02) emit('rays', milk(.2 + .42 * ramp(.35, .85, r) + .06 * wash + .08 * pool), milkA * alpha)
    const heart = .275 + .025 * n(2 * cos(a), 2 * sin(a)) + .02 * hair - r
    if (heart > -.02) {
      let core = milk(.62 + .14 * wash + .2 * pool + .1 * hair - .3 * ramp(.1, 0, heart))
      core = mix(core, red(.52 + .2 * pool), .82 * ramp(.115, .04, r + .05 * spoke(a, 2, 1, 3) + .02 * pool))
      emit('core', core, ramp(-.02, .03, heart) * alpha)
    }
  }
  return it
}

export function fig() {
  const outline = a => {
    const up = abs(turn(a, -PI / 2))
    return .79 + .21 * exp(-((up / .36) ** 2)) + .02 * cos(up) * -1 + .015 * sin(a)
  }
  const names = ['seeds-0', 'seeds-1', 'seeds-2']
  const it = fruit('fig', 'Fig', 472, ['flesh', 'silk', ...names], { outline }), { rand } = it
  const skin = palette('a77aa8 6f3f7c 4a2459 32173f 1f0e2a 12081a')
  const pith = palette('fffef4 f8f5dc eae9b8 cfd68c')
  const jam = palette('ffd9bf fba79a f2707a df4262 bb264f 8d173f 5e0f2e')
  const gold = palette('fffbd2 fbe7a0 eec566 cf9440 8f5c2a')
  const list = scatter(rand, 128, .05, r => {
    const b = r(.12, .63), a = r(0, tau), [x, y] = polar(b, a)
    return { x, y, a: a + r(-.35, .35), l: r(.017, .025), w: r(.012, .017), taper: .25 }
  })
  list.forEach((p, i) => {
    p.name = names[i % 3]
    if (i % 2) mark(it, p.x - .004, p.y - .006, p.a, .014, .006, .9, i & 3, 0, '#fffef7', p.name)
  })
  const at = seeds(list, .06)
  for (let i = 0; i < 26; i++) flick(it, rand(.3, .6), rand(0, tau), rand(.06, .16), rand(.003, .008), rand(.4, .75), i, 'silk', { ink: '#ffe3d2', lean: rand(-.15, .15), curve: rand(-.01, .01) })
  it.paint = (x, y, emit, { rim, alpha }) => {
    const [u, v] = wet(x, y, .9), { wash, pool, fleck } = washes(x, y, 1)
    const a = atan2(v, u), r = hypot(u, v), depth = 1 - rim, thread = spoke(a, 13, 0, r * 3), hair = spoke(a, 42, 0, r * 5)
    const room = depth - .245 - .02 * n(3 * cos(a), 3 * sin(a)) - .018 * hair
    let c = pith(.12 + .1 * wash + .1 * pool + .03 * fleck + .5 * bell((depth - .06) / .025))
    c = mix(c, jam(.1), .5 * bell(room / .04))
    c = mix(c, skin(.5 + .16 * wash + .13 * pool + .08 * fleck + .24 * bell(depth / .012)), ramp(.06, .042, depth + .005 * pool))
    const slit = hypot(u * 1.25 + .02 * pool, v * .8) + .03 * hair
    const pulp = jam(.47 + .11 * wash + .1 * pool + .03 * fleck + .19 * thread + .1 * hair - .3 * bell((slit - .13) / .05) + .32 * ramp(.12, .03, slit) + .12 * bell((room - .06) / .06))
    emit('flesh', mix(c, pulp, ramp(-.02, .035, room)), alpha)
    const web = ramp(.2, .8, thread + .4 * hair) * ramp(.02, .1, room) * ramp(.1, .22, r)
    if (web > .03) emit('silk', jam(.06 + .1 * wash), .5 * web * alpha)
    const s = at(u, v, .05 * pool)
    if (s && s.d < 1.6) {
      const body = ramp(1.12, .86, s.d)
      emit(s.item.name, mix(jam(.86), gold(.36 - .3 * s.lit + .1 * pool), body), max(body, .5 * glow(s.d, 1.15, .25)) * alpha)
    }
  }
  return it
}

export function tomato() {
  const outline = a => .957 + .03 * cos(5 * a + .5) + .013 * cos(3 * a + 2)
  const names = even(5, i => `gel-${i}`)
  const it = fruit('tomato', 'Tomato', 579, ['flesh', ...names], { outline }), { rand } = it
  const flesh = palette('ffd7c2 ffa892 fb7663 f04b41 df2b2c c1181f 960f18')
  const gel = palette('fff0a6 fbd658 f7ad38 ee7f2a d9531f b0331a')
  const seed = palette('fffdea fdf0be f2d889 d4ab58')
  const spans = [78, 66, 74, 69, 73], offset = -.16
  const at = wedges(rand, spans, offset, () => ({ outer: .775 + rand(-.025, .02), gap: .052, inner: .2, round: .22 }))
  const list = []
  let from = offset
  spans.forEach((span, i) => {
    const wide = span / 360 * tau, mid = from + wide / 2
    from += wide
    it.pivots[names[i]] = polar(.5, mid)
    const own = scatter(rand, 9, .092, r => {
      const a = mid + r(-.5, .5) * wide * .62, b = r(.34, .69), [x, y] = polar(b, a)
      return at(a, b).d > .055 && { x, y, a: a + PI + r(-.5, .5), l: r(.04, .048), w: r(.026, .032), taper: .35, name: names[i] }
    })
    list.push(...own)
    for (let j = 0; j < 4; j++) flick(it, rand(.36, .68), mid + rand(-.3, .3), rand(.04, .11), rand(.01, .019), rand(.7, 1), i + j, names[i], { lean: rand(.9, 2), curve: -.01 })
  })
  const find = seeds(list)
  for (let i = 0; i < 20; i++) flick(it, rand(.83, .92), rand(0, tau), rand(.04, .13), rand(.006, .014), rand(.45, .85), i, 'flesh', { lean: PI / 2, curve: -.008 })
  it.paint = (x, y, emit, { rim, alpha }) => {
    const [u, v] = wet(x, y, .9), { wash, pool, fleck } = washes(x, y, 3)
    const a = atan2(v, u), r = hypot(u, v), depth = 1 - rim, s = at(a, r), d = s.d + .009 * pool, ray = spoke(a, 12, 0, r * 4)
    let c = flesh(.42 + .09 * wash + .08 * pool + .03 * fleck + .07 * ray - .24 * bell(r / .17) + .2 * ramp(.09, .02, depth) - .16 * bell(d / .025))
    c = mix(c, flesh(.8 + .1 * wash + .15 * bell(depth / .01)), ramp(.03, .016, depth + .004 * pool))
    emit('flesh', c, alpha)
    if (d > -.004) {
      let pulp = gel(.34 + .12 * wash + .12 * pool + .03 * fleck + .3 * bell(d / .04) - .1 * bell((d - .1) / .05) + .1 * g(5 * u + s.w.sid, 5 * v))
      const p = find(u, v, .05 * pool)
      if (p && p.d < 2 && p.item.name === names[s.w.i]) {
        pulp = mix(pulp, gel(.06), .7 * glow(p.d, 1.3, .32))
        pulp = mix(pulp, seed(.3 - .28 * p.lit + .1 * pool + .3 * glow(p.d, .95, .12)), ramp(1.06, .9, p.d))
      }
      emit(names[s.w.i], pulp, ramp(-.004, .008, d) * alpha)
    }
  }
  return it
}

export function cucumber() {
  const outline = a => .985 + .012 * cos(9 * a) + .006 * cos(17 * a + 2)
  const names = ['lobe-0', 'lobe-1', 'lobe-2']
  const it = fruit('cucumber', 'Cucumber', 683, ['flesh', ...names], { outline }), { rand } = it
  const skin = palette('8dbb4c 4f8a34 2d6529 1a4722 0f2f1a')
  const flesh = palette('fdfde8 f1f7cc dceca4 bddb79 93c152 659a38')
  const pale = palette('fffff4 fbfbdc eef0b4 cdd584')
  const spans = [122, 116, 122], offset = -2.2
  const at = wedges(rand, spans, offset, () => ({ outer: .6 + rand(-.015, .02), gap: .03, inner: .035, round: .26 }))
  const list = []
  let from = offset
  spans.forEach((span, i) => {
    const wide = span / 360 * tau, mid = from + wide / 2
    from += wide
    it.pivots[names[i]] = polar(.33, mid)
    even(7, j => {
      const side = (j - 3) / 3, a = mid + side * wide * .355, b = .475 - .05 * side * side + (j % 2 ? -.055 : .01), [x, y] = polar(b, a)
      list.push({ x, y, a: a + PI + rand(-.12, .12), l: rand(.074, .088), w: rand(.028, .034), taper: .42, name: names[i] })
    })
    even(3, j => {
      const a = mid + (j - 1) * .5, [x, y] = polar(.27, a)
      list.push({ x, y, a: a + PI, l: .056, w: .022, taper: .4, name: names[i] })
    })
  })
  for (const [i, p] of list.entries()) mark(it, p.x - .006, p.y - .009, p.a, .05, .011, .95, i & 3, .003, '#fffef7', p.name)
  const find = seeds(list)
  for (let i = 0; i < 30; i++) flick(it, rand(.68, .86), rand(0, tau), rand(.03, .1), rand(.005, .013), rand(.5, .95), i, 'flesh', { lean: rand(-.3, .3) })
  it.paint = (x, y, emit, { rim, alpha }) => {
    const [u, v] = wet(x, y, .9), { wash, pool, fleck } = washes(x, y, 4)
    const a = atan2(v, u), r = hypot(u, v), depth = 1 - rim, s = at(a, r), d = s.d + .008 * pool, ray = spoke(a, 15, 0, r * 3)
    let c = flesh(.24 + .08 * wash + .07 * pool + .03 * fleck + .07 * ray + .36 * ramp(.16, .05, depth) + .12 * bell((d + .02) / .03))
    c = mix(c, skin(.52 + .2 * spoke(a, 8, 0, 2) + .12 * pool + .08 * fleck + .2 * bell(depth / .012)), ramp(.06, .036, depth + .006 * pool))
    emit('flesh', c, alpha)
    if (d > -.005) {
      let jelly = flesh(.46 + .1 * wash + .1 * pool + .03 * fleck + .16 * bell(d / .04) - .16 * bell(s.t / .05) + .05 * ray)
      const p = find(u, v, .035 * pool)
      if (p && p.d < 1.8 && p.item.name === names[s.w.i]) {
        jelly = mix(jelly, flesh(.86), .55 * glow(p.d, 1.12, .24))
        jelly = mix(jelly, pale(.26 - .24 * p.lit + .08 * pool + .3 * glow(p.d, .93, .1)), ramp(1.05, .9, p.d))
      }
      emit(names[s.w.i], jelly, ramp(-.005, .012, d) * alpha)
    }
  }
  return it
}

export function lotusRoot() {
  const names = even(9, i => `hole-${i}`)
  const it = fruit('lotus-root', 'Lotus root', 787, ['flesh', ...names]), { rand } = it
  const flesh = palette('fffdf3 fbf3dc f3e2bf e4c794 c99f66 9c7142')
  const skin = palette('d8ab72 b07c45 85562d 5c391f 3d2516')
  const dark = palette('e6bd8c b98455 875435 5b3324 3a1f1a 231213')
  const holes = even(8, i => {
    const a = -.35 + i / 8 * tau + rand(-.06, .06), b = rand(.55, .59), [x, y] = polar(b, a)
    return { x, y, a: a + PI, l: rand(.175, .205), w: rand(.112, .138), taper: .3, name: names[i] }
  })
  holes.push({ x: .02, y: -.01, a: .6, l: .1, w: .085, taper: .1, name: names[8] })
  for (const [i, h] of holes.entries()) {
    it.pivots[h.name] = [h.x, h.y]
    for (let j = 0; j < 2; j++) mark(it, h.x + rand(.02, .07), h.y + rand(.05, .09), -.7 + rand(-.3, .3), rand(.05, .1), rand(.009, .017), rand(.45, .75), i & 3, -.014, '#ffeccb', h.name)
  }
  const find = seeds(holes, .2)
  const dots = scatter(rand, 15, .12, r => {
    const a = -.35 + (floor(r(0, 8)) + .5) / 8 * tau + r(-.09, .09), [x, y] = polar(r() > .5 ? r(.76, .86) : r(.3, .37), a)
    return { x, y, a, l: r(.012, .022), w: r(.01, .015) }
  })
  const spot = seeds(dots)
  for (let i = 0; i < 34; i++) flick(it, rand(.8, .93), rand(0, tau), rand(.03, .09), rand(.005, .012), rand(.5, .9), i, 'flesh', { lean: rand(-.2, .2) })
  it.paint = (x, y, emit, { rim, alpha }) => {
    const [u, v] = wet(x, y, .9), { wash, pool, fleck } = washes(x, y, 8)
    const a = atan2(v, u), r = hypot(u, v), depth = 1 - rim, ray = spoke(a, 17, 0, r * 3)
    const h = find(u, v, .03 * pool)
    let c = flesh(.2 + .1 * wash + .08 * pool + .03 * fleck + .06 * ray + .2 * ramp(.1, .03, depth))
    if (h) c = mix(c, flesh(.62), .55 * glow(h.d, 1.1, .11))
    const o = spot(u, v, .08 * pool)
    if (o) c = mix(c, dark(.62), .8 * ramp(1.2, .7, o.d))
    c = mix(c, skin(.38 + .2 * wash + .16 * pool + .1 * fleck + .24 * bell(depth / .012)), ramp(.044, .026, depth + .006 * pool))
    emit('flesh', c, alpha)
    if (h && h.d < 1.08) {
      const wall = ramp(.55, 1, h.d) * sat(.5 - .75 * h.lit)
      const tunnel = dark(.72 - .6 * wall + .09 * wash + .1 * pool + .03 * fleck + .16 * ramp(.1, .9, h.lit) + .06 * g(h.p * 5 + h.item.x * 9, h.q * 14))
      emit(h.item.name, tunnel, ramp(1.04, .96, h.d) * alpha)
    }
  }
  return it
}

export function redCabbage() {
  const it = fruit('red-cabbage', 'Red cabbage', 893, ['leaves', 'fold', 'heart']), { rand } = it
  const leaf = palette('fffaf8 f6e3ef e2b4db bd78c2 91449f 6a267f 4a1662 2e0c42')
  const ribs = even(5, i => ({ a: i / 5 * tau + rand(-.35, .35), w: rand(.05, .085), from: rand(.3, .4), to: rand(.74, .92) }))
  for (let i = 0; i < 40; i++) flick(it, rand(.12, .92), rand(0, tau), rand(.04, .14), rand(.005, .014), rand(.4, .85), i, i % 5 === 0 ? 'heart' : i % 2 ? 'fold' : 'leaves', { lean: PI / 2 + rand(-.5, .5), curve: rand(-.02, .02) })
  it.paint = (x, y, emit, { rim, alpha }) => {
    const [u, v] = wet(x, y, 1), { wash, pool, fleck } = washes(x, y, 6)
    const a = atan2(v, u), r = hypot(u, v), depth = 1 - rim, calm = ramp(1, .84, rim)
    const roll = .62 * n(2.3 * u + 7, 2.3 * v) + .4 * n(4.9 * u, 4.9 * v + 3) + .3 * sin(a * 9 + 6 * n(1.6 * u, 1.6 * v + 9)) * ramp(.1, .5, r) + .12 * n(12 * u, 12 * v)
    const q = rim * 7.2 + 1.35 * roll * calm, i = floor(q), t = q - i
    let rib = 0
    for (const w of ribs) rib = max(rib, bell(turn(a, w.a + .25 * n(3 * r, w.a)) * r / w.w) * ramp(w.from, w.from + .12, r) * ramp(w.to, w.to - .12, r))
    const skin = min(t, 1 - t), veinlets = spoke(a, 24, 0, r * 9)
    const stock = ramp(.1, .36, skin)
    let c = leaf(.83 - .77 * stock + .1 * wash + .07 * pool + .03 * fleck + .06 * veinlets + .1 * n(i, 5))
    c = mix(c, leaf(.98), .55 * bell(skin / .055))
    c = mix(c, leaf(.05 + .05 * pool + .1 * ramp(.5, .2, rib)), .9 * ramp(.3, .7, rib + .12 * pool))
    c = mix(c, leaf(.8 + .12 * wash + .1 * pool + .14 * bell(depth / .012)), ramp(.05, .03, depth + .006 * pool))
    emit('leaves', c, alpha)
    if (q < 4.03) emit('fold', c, ramp(4.03, 3.96, q) * alpha)
    if (q < 2.03) emit('heart', mix(c, leaf(.02), .1), ramp(2.03, 1.96, q) * alpha)
  }
  return it
}

export function avocado() {
  const outline = a => {
    const s = sin(a), wide = .775 * (1 + .2 * s)
    return 1 / hypot(cos(a) / wide, s / .985)
  }
  const it = fruit('avocado', 'Avocado', 991, ['flesh', 'pit'], { outline }), { rand } = it
  const skin = palette('7f9a45 4c6b2f 304b26 1e341d 111f13')
  const flesh = palette('fffbd3 fbf3a8 eeea80 d2de62 a6c647 74a336 4c7f2c')
  const pit = palette('f3c48c d3935a a9683a 82482a 5d301f 3b1c15')
  const cx = 0, cy = .23, size = .32
  it.pivots.pit = [cx, cy]
  for (let i = 0; i < 26; i++) flick(it, rand(.52, .8), rand(0, tau), rand(.05, .17), rand(.006, .018), rand(.45, .9), i, 'flesh', { lean: PI / 2, curve: -rand(.004, .02) })
  for (let i = 0; i < 6; i++) mark(it, cx - .11 + rand(-.05, .05), cy - .15 + rand(-.05, .05), -.65 + rand(-.2, .2), rand(.05, .14), rand(.014, .03), rand(.7, 1), i & 3, -.02, '#fffef7', 'pit')
  it.paint = (x, y, emit, { rim, alpha }) => {
    const [u, v] = wet(x, y, .9), { wash, pool, fleck } = washes(x, y, 5)
    const depth = 1 - rim, dx = u - cx, dy = v - cy, b = hypot(dx, dy), a = atan2(dy, dx), ray = spoke(a, 10, 0, b * 2)
    let c = flesh(.17 + .08 * wash + .06 * pool + .025 * fleck + .04 * ray + .62 * ramp(.24, .035, depth) ** 1.4)
    c = mix(c, flesh(.62), .55 * ramp(size + .075, size - .01, b + .01 * pool) * (.65 + .5 * (-dx * .6 - dy * .8) / size))
    c = mix(c, skin(.56 + .16 * wash + .16 * pool + .1 * fleck + .2 * bell(depth / .012)), ramp(.05, .032, depth + .005 * pool))
    emit('flesh', c, alpha)
    const e = b - size - .008 * pool - .008 * cos(2 * a)
    if (e < .008) {
      const z = sqrt(max(0, 1 - (b / size) ** 2)), light = (-.5 * dx - .62 * dy) / size + .6 * z
      let stone = pit(.76 - .52 * light + .1 * wash + .1 * pool + .04 * fleck + .1 * spoke(a, 5, 3, b * 7) + .16 * ramp(-.03, .002, e))
      stone = mix(stone, pit(.02), .3 * bell((light - 1) / .14))
      emit('pit', stone, ramp(.006, -.006, e) * alpha)
    }
  }
  return it
}

export function starfruit() {
  const arm = tau / 5, tip = -PI / 2, half = arm / 2, notch = .5
  const outline = a => {
    const t = sqrt(abs(turn(a * 5, tip * 5) / 5) ** 2 + .0075)
    const angle = min(half, t)
    return min(1, 1.1 * notch * sin(half) / (1.1 * sin(angle) + notch * sin(max(.001, half - angle))))
  }
  const names = even(5, i => `seed-${i}`)
  const it = fruit('starfruit', 'Starfruit', 196, ['flesh', 'light', ...names], { outline }), { rand } = it
  const flesh = palette('fffde0 fff7ae fbe96a f3d63a dcb91d b19a1c 7d8420')
  const pip = palette('d59a5c a2632f 703e1e 472515 2b150e')
  const list = even(5, i => {
    const a = tip + i * arm + rand(-.05, .05), [x, y] = polar(.255, a)
    it.pivots[names[i]] = [x, y]
    return { x, y, a: a + PI, l: .066, w: .032, taper: .35, name: names[i] }
  })
  list.forEach((p, i) => mark(it, p.x - .008, p.y - .012, p.a, .045, .009, .9, i & 3, .003, '#fffef7', p.name))
  const find = seeds(list)
  for (let i = 0; i < 40; i++) {
    const a = tip + (i % 5) * arm + rand(-.16, .16)
    flick(it, rand(.4, .82), a, rand(.05, .18), rand(.006, .017), rand(.5, .95), i, 'light', { lean: rand(-.12, .12), curve: rand(-.006, .006) })
  }
  it.paint = (x, y, emit, { rim, alpha }) => {
    const [u, v] = wet(x, y, .9), { wash, pool, fleck } = washes(x, y, 2)
    const a = atan2(v, u), r = hypot(u, v), depth = 1 - rim, t = turn(a * 5, tip * 5) / 5, seam = abs(abs(t) - half) * r
    const ray = g(t * 9 + 4, r * 4), hair = spoke(a, 30, 0, r * 4)
    let c = flesh(.34 + .1 * wash + .09 * pool + .03 * fleck + .08 * ray + .05 * hair + .26 * ramp(.13, .02, depth) - .14 * bell(t * r / .05) * ramp(.3, .5, r))
    c = mix(c, flesh(.84), .55 * bell(seam / .035) * ramp(.32, .62, r))
    c = mix(c, flesh(.8 + .1 * wash + .16 * bell(depth / .012)), ramp(.05, .02, depth + .006 * pool))
    const star = r - .135 - .2 * (1 - abs(t) / half) ** 1.1
    c = mix(c, flesh(.03), .62 * ramp(.05, -.03, star + .012 * pool))
    c = mix(c, flesh(.7), .5 * glow(star, .035, .018))
    emit('flesh', c, alpha)
    const beam = bell(t * r / .03) * ramp(.38, .5, r) * ramp(.88, .7, r) * ramp(-.4, .4, hair)
    if (beam > .03) emit('light', flesh(0), .7 * beam * alpha)
    const s = find(u, v, .04 * pool)
    if (s && s.d < 1.6) {
      const body = ramp(1.08, .9, s.d)
      emit(s.item.name, mix(flesh(.78), pip(.42 - .34 * s.lit + .1 * pool + .24 * glow(s.d, .95, .14)), body), max(body, .5 * glow(s.d, 1.15, .22)) * alpha)
    }
  }
  return it
}
