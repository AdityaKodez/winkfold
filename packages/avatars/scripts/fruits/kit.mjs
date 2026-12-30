import { rg, mark, bell, smin, n } from './paper.mjs'
import { g } from './noise.mjs'
import { polar } from './shape.mjs'
const { floor, hypot, cos, sin, atan2, PI } = Math

export const tau = 2 * PI

/** Streaks that follow the angle and meet themselves after a full turn. */
export const spoke = (a, k, shift, r) => g(k * cos(a) + 8 + shift + r, k * sin(a) + 8 - .6 * r)

export function wet(x, y, amount = 1) {
  return [
    x + amount * (.011 * g(4 * x + 7, 4 * y + 8) + .0038 * g(23 * x, 23 * y + 6) + .0022 * n(180 * x, 180 * y)),
    y + amount * (.011 * g(4 * y + 7, 4 * x + 8) + .0038 * g(23 * y + 9, 23 * x) + .0022 * n(180 * y - 6, 180 * x)),
  ]
}
export const turn = (a, b) => atan2(sin(a - b), cos(a - b))

export function fruit(slug, name, seed, layerNames, extra = {}) {
  return { slug, name, seed, layerNames, rand: rg(seed), marks: [], pivots: {}, ...extra }
}

/** The three washes shared by every painting: slow water, pigment blooms and grain. */
export const washes = (x, y, seed) => ({
  wash: g(4 * x + 6 + seed * .4, 4 * y + 8), pool: g(18 * x + 5, 18 * y + seed), fleck: g(68 * x, 68 * y + seed),
})

/** Nearest seed in its own elliptical space. `taper` narrows the leading end. */
export function seeds(items, cell = .12) {
  const grid = new Map()
  for (const item of items) {
    item.c = cos(item.a); item.s = sin(item.a)
    const reach = Math.max(item.l, item.w) * 1.9
    for (let i = floor((item.x - reach) / cell); i <= floor((item.x + reach) / cell); i++)
      for (let j = floor((item.y - reach) / cell); j <= floor((item.y + reach) / cell); j++) {
        const key = i * 1000 + j
        if (!grid.has(key)) grid.set(key, [])
        grid.get(key).push(item)
      }
  }
  return (x, y, bend = 0) => {
    let best = null, d = 9, p = 0, q = 0
    for (const item of grid.get(floor(x / cell) * 1000 + floor(y / cell)) ?? []) {
      const dx = x - item.x, dy = y - item.y
      const along = (dx * item.c + dy * item.s) / item.l
      const across = (-dx * item.s + dy * item.c) / (item.w * Math.max(.2, 1 - (item.taper ?? .25) * along))
      const near = hypot(along, across) + bend
      if (near < d) [best, d, p, q] = [item, near, along, across]
    }
    if (!best) return null
    const lit = ((best.x - x) * .55 + (best.y - y) * .83) / best.w
    return { item: best, d, p, q, lit }
  }
}

/** Uneven dart throwing. Keeps a hand-placed look without collisions. */
export function scatter(rand, count, gap, place, tries = 9000) {
  const points = []
  while (points.length < count && tries-- > 0) {
    const point = place(rand)
    if (point && points.every(other => hypot(point.x - other.x, point.y - other.y) > gap)) points.push(point)
  }
  return points
}

/** Rounded wedges around a center, as signed distance from the flank. */
export function wedges(rand, widths, offset, make) {
  const total = widths.reduce((sum, w) => sum + w, 0)
  let start = offset
  const list = widths.map((w, i) => {
    const wide = w / total * tau, wedge = { start, half: wide / 2, mid: start + wide / 2, sid: rand(0, 80), i, ...make(i) }
    start += wide
    return wedge
  })
  return (a, b) => {
    let theta = a
    while (theta < offset) theta += tau
    while (theta >= offset + tau) theta -= tau
    let i = 0
    while (i + 1 < list.length && theta >= list[i + 1].start) i++
    const w = list[i], t = theta - w.mid
    const flank = smin(b * sin(Math.min(PI / 2, t + w.half)), b * sin(Math.min(PI / 2, w.half - t)), .02) - w.gap
    const crown = w.outer - b
    return { w, t, flank, crown, d: smin(smin(flank, crown, w.round), b - w.inner, .04) }
  }
}
export const flick = (fruit, r, a, len, width, opacity, group, part, { ink = '#fffef7', lean = 0, curve = 0, cx = 0, cy = 0 } = {}) => {
  const [x, y] = polar(r, a)
  mark(fruit, x + cx, y + cy, a + lean, len, width, opacity, group & 3, curve, ink, part)
}

export const glow = (at, center, width) => bell((at - center) / width)
export { g }
