import { createRandom } from '../math'

/** Smooth noise between 0 and 1, in three sizes. */
export function createNoise(seed: number) {
  const SIDE = 64
  const random = createRandom(seed)
  const grid = Array.from({ length: SIDE * SIDE }, random)
  const at = (x: number, y: number) => grid[(y & (SIDE - 1)) * SIDE + (x & (SIDE - 1))]!
  const smooth = (t: number) => t * t * (3 - 2 * t)
  const layer = (x: number, y: number) => {
    const [i, j] = [Math.floor(x), Math.floor(y)]
    const [u, v] = [smooth(x - i), smooth(y - j)]
    const top = at(i, j) * (1 - u) + at(i + 1, j) * u
    return top * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v
  }
  return (x: number, y: number) =>
    layer(x, y) * 0.55 + layer(x * 2.1 + 9, y * 2.1) * 0.3 + layer(x * 4.3, y * 4.3 + 5) * 0.15
}
