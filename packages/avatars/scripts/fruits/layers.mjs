import { sheet, rg, sat, bell, ramp } from './paper.mjs'
import { toDisc, fromDisc, wobble } from './shape.mjs'
const { max, min, round } = Math

export const LOOSE = 1.04

/** Paint every moving part of a fruit into its own RGBA buffer. */
export function renderLayers(fruit, size, shape) {
  const framed = shape !== 'auto', half = framed ? 1 : LOOSE
  const buffers = Object.fromEntries(fruit.layerNames.map(name => [name, Buffer.alloc(size * size * 4)]))
  const random = rg(fruit.seed + 7), map = toDisc(fruit, shape)
  let at = 0, X = 0, Y = 0, grain = null, painted = false
  const emit = (name, color, alpha) => {
    const a = sat(alpha)
    if (a <= 0) return
    grain ??= .77 * sheet(X + fruit.seed * .37, Y, random)
    const data = buffers[name]
    if (!data) throw new Error(`${fruit.slug} painted unknown layer ${name}`)
    for (let ch = 0; ch < 3; ch++) {
      const c = color[ch]
      if (!Number.isFinite(c)) throw new Error(`${fruit.slug}/${name} has a bad color at ${X},${Y}`)
      data[at + ch] = max(0, min(255, round(c + grain * (.64 + .46 * bell((c - 160) / 100)) + min(0, grain + 2.5) * .38)))
    }
    data[at + 3] = round(a * 255)
    if (name === fruit.layerNames[0]) painted = true
  }
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++, at += 4) {
    X = ((i + .5) / size * 2 - 1) * half
    Y = ((j + .5) / size * 2 - 1) * half
    grain = null
    const [x, y, r] = map(X, Y)
    if (framed) {
      // Framed shapes are always clipped to their outline in engine.ts; clamp outside r > 1
      // to the rim color so the base texture is 100% opaque (no WebP alpha chunk or edge halo).
      const rr = min(r, 1)
      painted = false
      for (let k = fruit.legacy ? .985 : 1; !painted && k > .9; k -= .006) {
        const q = min(k, k / max(r, 1e-6))
        fruit.paint(x * q, y * q, emit, { framed, rim: rr, alpha: 1 })
      }
      if (!painted) throw new Error(`${fruit.slug} left a gap in ${shape}`)
      buffers[fruit.layerNames[0]][at + 3] = 255
      if (r > 1.03) {
        for (let l = 1; l < fruit.layerNames.length; l++) {
          const b = buffers[fruit.layerNames[l]]
          b[at] = b[at + 1] = b[at + 2] = b[at + 3] = 0
        }
      }
    } else {
      const rim = r + (fruit.legacy ? 0 : wobble(x, y, fruit.seed) * (fruit.fray ?? 1))
      if (!fruit.legacy && rim > 1.001) continue
      fruit.paint(x, y, emit, { framed, rim, alpha: ramp(1.001, .995, rim) })
    }
  }
  return buffers
}

function simplify(points, start, end, output) {
  const [left, top] = points[start], [right, bottom] = points[end]
  const dx = right - left, dy = bottom - top, length2 = dx * dx + dy * dy
  let furthest = .08 ** 2, split = -1
  for (let index = start + 1; index < end; index++) {
    const offsetX = points[index][0] - left, offsetY = points[index][1] - top
    const along = length2 ? sat((offsetX * dx + offsetY * dy) / length2) : 0
    const distance = (offsetX - along * dx) ** 2 + (offsetY - along * dy) ** 2
    if (distance > furthest) {
      furthest = distance
      split = index
    }
  }
  if (split < 0) output.push(points[start])
  else {
    simplify(points, start, split, output)
    simplify(points, split, end, output)
  }
}

const fmt = n => {
  const s = n.toFixed(1).replace(/\.0$/, '')
  return s === '-0' ? '0' : s.replace(/^(-?)0\./, '$1.')
}

function encodePolygon(pts) {
  let [px, py] = pts[0]
  let d = `M${fmt(px)} ${fmt(py)}l`, prev = ''
  const append = (s) => {
    const needSep = prev && s[0] !== '-' && !(s[0] === '.' && prev.includes('.'))
    d += (needSep ? ' ' : '') + s
    prev = s
  }
  for (let i = 1; i < pts.length; i++) {
    const dx = +(pts[i][0] - px).toFixed(1), dy = +(pts[i][1] - py).toFixed(1)
    if (!dx && !dy) continue
    px = +(px + dx).toFixed(1); py = +(py + dy).toFixed(1)
    append(fmt(dx))
    append(fmt(dy))
  }
  return d + 'z'
}

/** Move brush marks from disc space onto the 100 unit canvas of a shape. */
export function placeMarks(fruit, shape) {
  const map = fromDisc(fruit, shape), half = shape === 'auto' ? LOOSE : 1
  return fruit.marks.map(mark => {
    const points = [...mark.d.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map(([, horizontal, vertical]) =>
      map((horizontal - 50) / 50 * LOOSE, (vertical - 50) / 50 * LOOSE).map(value => +(50 + 50 * value / half).toFixed(1)))
    const outline = []
    simplify(points, 0, points.length - 1, outline)
    const pts = outline.length < 3 ? points : outline
    return { ...mark, d: encodePolygon(pts) }
  })
}
