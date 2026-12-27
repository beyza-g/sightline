import { describe, expect, it } from 'vitest'

import { useEngine } from '@/composables/useEngine'
import { event } from '@/copy'
import { activeStep, captionAt } from '../timeline'

describe('scroll story', () => {
  it('shows one hour at every point, and goes through all four in order', () => {
    const seen = Array.from({ length: 1001 }, (_, i) => activeStep(i / 1000))
    expect([...new Set(seen)]).toEqual([0, 1, 2, 3])
    expect(seen).toEqual([...seen].sort())
  })

  it('changes the hour at the midpoints', () => {
    for (const [i, midpoint] of [2 / 9, 1 / 2, 7 / 9].entries()) {
      expect(activeStep(midpoint - 0.001)).toBe(i)
      expect(activeStep(midpoint + 0.001)).toBe(i + 1)
    }
  })

  it('changes the caption at y = 28 and y = 17 of the journey', () => {
    const { journeyCamera } = useEngine()
    for (let progress = 0; progress <= 1; progress += 0.05) {
      const { y } = journeyCamera(progress)
      expect(captionAt(progress)).toBe(y > 28 ? 0 : y > 17 ? 1 : 2)
    }
  })
})

it('the "from" prices are the cheapest in the venue', () => {
  const { geometry, formatPrice } = useEngine()
  const seats = geometry.sections.flatMap((section) => section.rows.flatMap((row) => row.seats))
  const cheapest = (restricted: boolean) =>
    formatPrice(
      Math.min(
        ...seats
          .filter((seat) => !!seat.restricted === restricted && seat.state !== 'sold')
          .map((seat) => seat.price),
      ),
    )
  const plain = (text: string) => text.replace(/\s/g, ' ')
  expect(event.bar.from).toBe(`${plain(cheapest(false))}'den`)
  expect(event.bar.restrictedFrom).toBe(`Kısıtlı görüş ${plain(cheapest(true))}'den`)
})
