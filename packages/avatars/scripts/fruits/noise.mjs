import { f } from './paper.mjs'

// The water field does not tile, so reflect it at its border instead of jumping across.
const SPAN = 15.9
const fold = v => { const t = v - Math.floor(v / (2 * SPAN)) * 2 * SPAN; return t > SPAN ? 2 * SPAN - t : t }
export const g = (x, y) => f(fold(x), fold(y))
