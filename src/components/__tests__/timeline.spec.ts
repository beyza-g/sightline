import { describe, expect, it } from 'vitest'

import { useEngine } from '@/composables/useEngine'
import { event } from '@/copy'
import { captionAt, photoOpacity, storyValue, textOpacity, trackPosition } from '../timeline'

describe('scroll story', () => {
  it('runs c from 0 to 3, with a rest at both ends', () => {
    expect([0, 0.05, 1].map(storyValue)).toEqual([0, 0, 3])
    expect(storyValue(0.5)).toBeCloseTo(1.5)
  })

  it('fades photo i in from i - .75 to i - .25', () => {
    expect([1.25, 1.5, 1.75].map((c) => photoOpacity(c, 2))).toEqual([0, 0.5, 1])
    expect(photoOpacity(0, 0)).toBe(1)
  })

  it('shows one text at a time', () => {
    expect(textOpacity(1.34, 1)).toBeCloseTo(1)
    expect(textOpacity(1.5, 1)).toBe(0)
    expect(textOpacity(1.5, 2)).toBe(0)
  })

  it('moves the line from hour to hour', () => {
    expect([0, 1, 2, 3].map(trackPosition)).toEqual([0, 0.25, 0.5625, 1])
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
