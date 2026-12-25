// The one intended difference in the data (ADR-13). The prototype engine gets a geometry in which
// every seat that it rates "Kısıtlı" itself has the restricted price, so the rest of the parity
// stays exact. No imports: the unit tests and the browser harness both use it.
import type { VenueEngine, VenueGeometry } from '..'

type Prototype = (geometry: VenueGeometry) => Pick<VenueEngine, 'allSeats' | 'describeView'>

export function reprice(createPrototype: Prototype, source: VenueGeometry): VenueGeometry {
  const prototype = createPrototype(source)
  const rated = new Set(
    prototype.allSeats
      .filter((seat) => prototype.describeView(seat).rating === 'Kısıtlı')
      .map((seat) => seat.id),
  )
  const prices = new Map(source.sections.map((s) => [s.id, s.restrictedPrice]))
  return {
    ...source,
    seats: source.seats.map((seat) =>
      rated.has(seat.id)
        ? {
            ...seat,
            restricted: true,
            price: prices.get(seat.section)!,
            state: seat.state === 'available' ? 'restricted' : seat.state,
          }
        : seat,
    ),
  }
}
