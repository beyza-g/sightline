import { describe, expect, it } from 'vitest'

import { panel, possessive } from '../copy'

describe('Detaylar', () => {
  it.each([
    [0, 'ı'],
    [1, 'i'],
    [2, 'si'],
    [3, 'ü'],
    [6, 'sı'],
    [9, 'u'],
    [10, 'u'],
    [40, 'ı'],
    [50, 'si'],
    [70, 'i'],
    [90, 'ı'],
    [96, 'sı'],
    [100, 'ü'],
  ])('%i takes "%s"', (share, ending) => {
    expect(possessive(share)).toBe(ending)
  })

  it('puts the ending on the share', () => {
    expect(panel.detailsText(20, 3, 10, 100)).toContain("sahnenin %100'ü açık")
  })
})
