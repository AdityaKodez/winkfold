import { citrus } from './citrus.mjs'
import { kiwi } from './kiwi.mjs'
import * as fresh from './fresh.mjs'

// The three approved paintings. Their painters are untouched, only sampled per shape.
const keep = (fruit, base) => {
  const { paintLayers } = fruit, pivot = fruit.pivot.map(v => (v - 50) / 50 * 1.04)
  return {
    ...fruit, legacy: true, paint: (x, y, emit) => paintLayers(x, y, emit),
    pivots: Object.fromEntries(fruit.layerNames.map(name => [name, pivot])), base,
  }
}

export const makers = {
  grapefruit: () => keep(citrus(true)),
  kiwi: () => keep(kiwi()),
  orange: () => keep(citrus(false)),
  mangosteen: fresh.mangosteen,
  blueberry: fresh.blueberry,
  'red-onion': fresh.onion,
  watermelon: fresh.watermelon,
  papaya: fresh.papaya,
  coconut: fresh.coconut,
  pineapple: fresh.pineapple,
  'passion-fruit': fresh.passionfruit,
  peach: fresh.peach,
  strawberry: fresh.strawberry,
  fig: fresh.fig,
  tomato: fresh.tomato,
  cucumber: fresh.cucumber,
  'lotus-root': fresh.lotusRoot,
  'red-cabbage': fresh.redCabbage,
  avocado: fresh.avocado,
  starfruit: fresh.starfruit,
}
