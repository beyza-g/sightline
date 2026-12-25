import { createRandom } from './math'
import type { SeatedPerson, StandingPerson, Tree } from './types'
import type { Venue } from './venue'

/** The demo crowd and the trees around the venue. */
export function createScene({ geometry, allSeats }: Venue) {
  // TECH-DEBT(ADR-6): one random stream for pit, seats, then trees, so this order is fixed.
  const random = createRandom(7)

  const pitCrowd: StandingPerson[] = []
  const SPACING = 0.6
  for (let gridY = 1.3; gridY < 14; gridY += SPACING) {
    for (let gridX = -14; gridX < 14; gridX += SPACING) {
      const x = gridX + random() * 0.42
      const y = gridY + random() * 0.42
      const outside = Math.hypot(x, y) > 13.6 || Math.abs(Math.atan2(x, y)) > 1.33
      const inDesk = x > -3 && x < 3 && y > 10.5 && y < 13.9
      if (outside || inDesk) continue
      pitCrowd.push({
        x,
        y,
        z: 1.63 + random() * 0.2, // top of the head
        sprite: random() < 0.13 ? 8 : Math.floor(random() * 8), // 13 % have raised arms
        flip: random() < 0.5,
        order: random(),
      })
    }
  }
  pitCrowd.sort((a, b) => a.order - b.order)
  pitCrowd.length = Math.min(pitCrowd.length, geometry.pit.capacity)

  // On the night every seat is taken, so the preview fills them all, whatever their booking state.
  const crowd: (StandingPerson | SeatedPerson)[] = [
    ...pitCrowd,
    ...allSeats.map((s): SeatedPerson => ({
      x: s.x,
      y: s.y,
      z: s.z + 1.27 + random() * 0.07,
      sprite: Math.floor(random() * 8),
      flip: random() < 0.5,
      seated: true,
    })),
  ]

  const trees: Tree[] = []
  for (let i = 0; i < 900; i++) {
    const a = random() * 6.28
    const r = 40 + random() * 46
    const x = Math.sin(a) * r
    const y = 8 + Math.cos(a) * r * 0.9
    if (y < 30 && Math.abs(x) < 34) continue
    if (Math.hypot(x, y) < 39) continue
    trees.push([x, y, 0.7 + random() * 1.2, random()])
  }
  trees.sort((a, b) => a[1] - b[1])

  return { pitCrowd, crowd, trees }
}
