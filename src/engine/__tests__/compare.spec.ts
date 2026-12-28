// @vitest-environment node
import { expect, it } from 'vitest'

import { ratingStep } from '../compare'

it.each([
  ['Kısıtlı', 'İyi', 1],
  ['Kısıtlı', 'Mükemmel', 1],
  ['İyi', 'İyi', 0],
  ['Mükemmel', 'İyi', -1],
  ['İyi', 'Kısıtlı', -1],
] as const)('from %s to %s is %i', (reference, other, step) => {
  expect(ratingStep(reference, other)).toBe(step)
})
