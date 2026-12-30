// Every fruit is painted in a unit disc. These maps stretch that disc to the silhouette
// or to the avatar shape, so the rind itself follows the edge and no backdrop is needed.
import { ramp, lerp } from './paper.mjs'
import { g } from './noise.mjs'
const { hypot, atan2, sqrt, min, cos, sin } = Math

export const SHAPES = ['auto', 'circle', 'squircle', 'square']

const rho = {
  circle: (x, y, r) => r,
  // Exact on the engine's |x|^4 + |y|^4 = 1 outline, round near the middle.
  squircle: (x, y, r) => {
    const n4 = sqrt(sqrt(x ** 4 + y ** 4)), w = min(1, n4) ** 2
    return sqrt(r * r - w * 2 * x * x * y * y / (r * r + n4 * n4 || 1))
  },
  // Round in the middle, squarer toward the edge, so a rind keeps its width around corners.
  square: (x, y, r) => {
    const near = sqrt(Math.max(0, r * r - x * x * y * y)), p = 2 + 38 * min(1, near) ** 7
    const top = Math.max(Math.abs(x), Math.abs(y)) || 1
    return top * ((Math.abs(x) / top) ** p + (Math.abs(y) / top) ** p) ** (1 / p)
  },
}

export function radius(fruit, shape) {
  if (shape !== 'auto') return rho[shape]
  if (!fruit.outline) return rho.circle
  return (x, y, r) => {
    const edge = r / fruit.outline(atan2(y, x))
    return lerp(r, edge, ramp(.35, .95, edge))
  }
}

export function toDisc(fruit, shape) {
  const measure = radius(fruit, shape)
  return (x, y) => {
    const r = hypot(x, y)
    if (r < 1e-6) return [x, y, r]
    const k = measure(x, y, r) / r
    return [x * k, y * k, r * k]
  }
}

export function fromDisc(fruit, shape) {
  const measure = radius(fruit, shape)
  return (u, v) => {
    const goal = hypot(u, v)
    if (goal < 1e-6) return [u, v]
    const c = u / goal, s = v / goal
    let lo = 0, hi = 1.6
    for (let i = 0; i < 30; i++) {
      const mid = (lo + hi) / 2
      if (measure(mid * c, mid * s, mid) < goal) lo = mid
      else hi = mid
    }
    return [lo * c, lo * s]
  }
}

export const wobble = (x, y, seed) =>
  .009 * g(3 * x + 5 + seed, 3 * y + 5) + .003 * g(12 * x, 12 * y + seed) + .0019 * g(62 * x + seed, 62 * y)

export const polar = (r, a) => [r * cos(a), r * sin(a)]
