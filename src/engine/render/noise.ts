import { createRandom } from '../math'

const SIDE = 64
/** The three sizes: [scale, shift of x, shift of y, share]. */
const SIZES = [
  [1, 0, 0, 0.55],
  [2.1, 9, 0, 0.3],
  [4.3, 0, 5, 0.15],
] as const

const smooth = (t: number) => t * t * (3 - 2 * t)

function createGrid(seed: number) {
  const random = createRandom(seed)
  return Array.from({ length: SIDE * SIDE }, random)
}

/** Smooth noise between 0 and 1, in three sizes. */
export function createNoise(seed: number) {
  const grid = createGrid(seed)
  const at = (x: number, y: number) => grid[(y & (SIDE - 1)) * SIDE + (x & (SIDE - 1))]!
  const layer = (x: number, y: number) => {
    const [i, j] = [Math.floor(x), Math.floor(y)]
    const [u, v] = [smooth(x - i), smooth(y - j)]
    const top = at(i, j) * (1 - u) + at(i + 1, j) * u
    return top * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v
  }
  return (x: number, y: number) =>
    SIZES.reduce((sum, [k, dx, dy, share]) => sum + layer(x * k + dx, y * k + dy) * share, 0)
}

/**
 * The same noise for a whole picture whose columns are at `xs` and rows at `ys`. What depends on
 * the column or the row alone is worked out once, so it is cheap enough for every frame.
 */
export function createNoiseField(seed: number) {
  const grid = Float64Array.from(createGrid(seed))
  return (xs: Float64Array, ys: Float64Array, out: Float64Array) => {
    const width = xs.length
    const left = new Uint8Array(width)
    const right = new Uint8Array(width)
    const across = new Float64Array(width)
    out.fill(0)
    for (const [k, dx, dy, share] of SIZES) {
      for (let c = 0; c < width; c++) {
        const x = xs[c]! * k + dx
        const i = Math.floor(x)
        left[c] = i & (SIDE - 1)
        right[c] = (i + 1) & (SIDE - 1)
        across[c] = smooth(x - i)
      }
      for (let r = 0, n = 0; r < ys.length; r++) {
        const y = ys[r]! * k + dy
        const j = Math.floor(y)
        const v = smooth(y - j)
        const above = (j & (SIDE - 1)) * SIDE
        const below = ((j + 1) & (SIDE - 1)) * SIDE
        for (let c = 0; c < width; c++, n++) {
          const u = across[c]!
          const [a, b] = [left[c]!, right[c]!]
          const top = grid[above + a]! * (1 - u) + grid[above + b]! * u
          const bottom = grid[below + a]! * (1 - u) + grid[below + b]! * u
          out[n]! += (top * (1 - v) + bottom * v) * share
        }
      }
    }
  }
}
