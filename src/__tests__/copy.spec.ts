import { describe, expect, it } from 'vitest'

import { useEngine } from '@/composables/useEngine'
import { BLOCK_ENDINGS, compare, panel, possessive } from '../copy'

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

describe('Compare', () => {
  it('has the endings of every section, on its own name', () => {
    const { sections } = useEngine().geometry
    expect(Object.keys(BLOCK_ENDINGS).sort()).toEqual(sections.map(({ id }) => id).sort())
    for (const { id, name } of sections) {
      const vowel = name.endsWith('Blok') ? 'u' : 'ı'
      expect(BLOCK_ENDINGS[id]).toEqual([`${name}'a`, `${name}'${vowel}`])
    }
    expect(compare.moveTo('C')).toBe("C Blok'a geç")
    expect(compare.pick('R')).toBe("Sağ Yan'ı seç")
  })

  it.each([
    [2600, '2.600 ₺ daha pahalı'],
    [-2600, '2.600 ₺ daha uygun'],
    [0, 'Aynı fiyat'],
  ])('a difference of %i ₺ is "%s"', (difference, text) => {
    const amount = useEngine().formatPrice(Math.abs(difference))
    expect(compare.price(difference, amount)).toBe(text)
  })
})
