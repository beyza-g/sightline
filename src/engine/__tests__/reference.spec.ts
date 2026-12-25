// @vitest-environment node
// The reference results of design/spec.md, section 8, with the prices of ADR-13.
import { describe, expect, it } from 'vitest'

import { createVenueEngine, type Group } from '..'
import { geometry } from './oracle'

const engine = createVenueEngine(geometry)

/** "D7-4" = section D, row 7, seat 4 */
const seat = (ref: string) => {
  const [, section, row, number] = /^([A-Z])(\d+)-(\d+)$/.exec(ref)!
  return engine.allSeats.find((s) => s.id === `${section}${row}-${number}`)!
}

const summary = (group: Group) => {
  const view = engine.describeView(group)
  return [
    engine.placeLabel(group),
    view.distance.toFixed(2),
    view.azimuth.toFixed(1),
    view.visibleShare,
    view.rating,
    view.chips.map((c) => c.text).join(' · '),
    engine.formatPrice(group.total),
  ].join(' | ')
}

describe('spec §8', () => {
  it.each([
    [
      'D7-4',
      'D Blok, sıra 7, koltuk 3–5 | 25.85 | 19.3 | 100 | Mükemmel | Orta mesafe · Hafif sağdan · Sol ekran kısmen | 7.350 ₺',
    ],
    [
      'H11-12',
      'H Blok, sıra 11, koltuk 11–13 | 31.47 | -8.3 | 100 | Mükemmel | Orta mesafe · Tam karşıdan · Ekranlar net | 5.850 ₺',
    ],
    [
      'F11-4',
      'F Blok, sıra 11, koltuk 3–5 | 30.03 | -63.4 | 89 | Kısıtlı | Orta mesafe · Tam sol yandan · Kule sahneyi kesiyor | 3.450 ₺',
    ],
  ])('fitGroup(%s, 3)', (ref, expected) => {
    expect(summary(engine.fitGroup(seat(ref), 3)!)).toBe(expected)
  })

  it('fitGroup(L4-6, 2)', () => {
    expect(summary(engine.fitGroup(seat('L4-6'), 2)!)).toBe(
      'Sol Yan, sıra 4, koltuk 5–6 | 23.35 | -91.0 | 100 | Kısıtlı | Sahneye yakın · Tam sol yandan · Ekranlar görünmüyor | 2.300 ₺',
    )
  })

  it('standingGroup(2, 0, 5)', () => {
    expect(summary(engine.standingGroup(2, 0, 5))).toBe(
      'Ayakta alan | 7.50 | 0.0 | 100 | Mükemmel | Sahnenin dibinde · Tam karşıdan · Ekranlar kısmen | 3.300 ₺',
    )
  })

  it('fitGroup(D4-7, 3) does not fit; nearest is D6 7–9', () => {
    const target = seat('D4-7')
    expect(engine.fitGroup(target, 3)).toBeNull()
    expect(engine.placeLabel(engine.nearestGroup(target, 3, target.sectionRef)!)).toBe(
      'D Blok, sıra 6, koltuk 7–9',
    )
  })

  it.each([
    [1, 1088, ['C 7 8 2450', 'H 11 18 1950', 'L 1 11 1150']],
    [2, 621, ['C 8 11–12 4900', 'H 11 15–16 3900', 'L 1 10–11 2300']],
    [3, 367, ['C 8 5–7 7350', 'H 11 11–13 5850', 'L 1 9–11 3450']],
    [8, 27, ['I 12 5–12 15600', 'F 15 15–22 11600', 'R 1 3–10 9200']],
  ])('N=%i: %i groups and three suggestions', (size, count, expected) => {
    // A fresh engine, as after a page load: the view cache ignores visibleShare (ADR-6), so an
    // earlier group size can change a pick.
    const fresh = createVenueEngine(geometry)
    expect(fresh.allGroups(size)).toHaveLength(count)
    const picks = fresh.recommend(size).map(({ group }) => {
      const first = group.seats[0]!.number
      const last = group.seats.at(-1)!.number
      const numbers = size > 1 ? `${first}–${last}` : first
      return `${group.section.id} ${group.row.row} ${numbers} ${group.total}`
    })
    expect(picks).toEqual(expected)
  })

  // Not in the prototype (ADR-13): a side angle alone also lowers the price.
  it('every seat rated "Kısıtlı" costs the restricted price, and no other seat does', () => {
    const wrong = engine.allSeats.filter((s) => {
      const low = engine.describeView(s).rating === 'Kısıtlı'
      const price = low ? s.sectionRef.restrictedPrice : s.sectionRef.price
      return s.restricted !== low || s.price !== price || (low && s.state === 'available')
    })
    expect(wrong.map((s) => s.id)).toEqual([])
    const angleOnly = engine.allSeats.filter((s) => s.restricted && s.visibleShare >= 95)
    expect(angleOnly.filter((s) => s.state !== 'sold')).toHaveLength(91)
  })

  it('words the price gap of an angle-only seat', () => {
    const side = engine.fitGroup(seat('L4-6'), 2)!
    const front = engine.fitGroup(seat('D7-4'), 2)!
    expect(engine.compareDifferences(front, side).at(-1)).toBe('2.600 ₺ daha uygun')
    expect(engine.priceBreakdown(side)).toEqual({ tickets: 2162, serviceFee: 138, total: 2300 })
  })

  it('seat counts', () => {
    const count = (test: (s: (typeof engine.allSeats)[number]) => boolean) =>
      engine.allSeats.filter(test).length
    expect(engine.geometry.sections).toHaveLength(13)
    expect(engine.allSeats).toHaveLength(2012)
    expect(count((s) => s.state === 'available')).toBe(810)
    expect(count((s) => s.state === 'restricted')).toBe(278)
    expect(count((s) => s.state === 'accessible')).toBe(12)
    expect(count((s) => s.state === 'sold')).toBe(912)
  })
})
