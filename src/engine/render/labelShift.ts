// Moves the labels that cover the selected seats on the overview, so that the seats can be seen and
// tapped (ADR-19). Everything in CSS pixels on the canvas.

export interface LabelBox {
  id: string
  x: number
  y: number
  width: number
  height: number
}

/** A selected seat, as large as it is drawn. */
export interface Spot {
  x: number
  y: number
  radius: number
}

/** Where a label may go. */
interface Area {
  left: number
  right: number
  top: number
  bottom: number
}

const REACH = 72 // px, the farthest a label moves to each side
const STEP = 2 // px between the places that are tried
/** A pixel of another label that gets covered counts as much as this many pixels of way. */
const COVERED = 50

const isOn = (box: LabelBox, { x, y, radius }: Spot) =>
  x + radius > box.x &&
  x - radius < box.x + box.width &&
  y + radius > box.y &&
  y - radius < box.y + box.height

const shared = (a: LabelBox, b: LabelBox) =>
  Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x)) *
  Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y))

/** How far each label moves, by its id: the shortest way off the seats that covers no other label. */
export function shiftLabels(labels: readonly LabelBox[], spots: readonly Spot[], area: Area) {
  const shifts = new Map<string, [dx: number, dy: number]>()
  const boxes = labels.map((label) => ({ ...label }))
  for (const box of boxes) {
    if (!spots.some((spot) => isOn(box, spot))) continue
    const others = boxes.filter((other) => other !== box)
    let best: [number, number] | null = null
    let least = Infinity
    for (let dx = -REACH; dx <= REACH; dx += STEP) {
      for (let dy = -REACH; dy <= REACH; dy += STEP) {
        const way = Math.hypot(dx, dy)
        if (way >= least) continue
        const moved = { ...box, x: box.x + dx, y: box.y + dy }
        if (
          moved.x < area.left ||
          moved.x + moved.width > area.right ||
          moved.y < area.top ||
          moved.y + moved.height > area.bottom ||
          spots.some((spot) => isOn(moved, spot))
        ) {
          continue
        }
        const cost = way + COVERED * others.reduce((sum, other) => sum + shared(moved, other), 0)
        if (cost < least) {
          least = cost
          best = [dx, dy]
        }
      }
    }
    if (!best) continue
    shifts.set(box.id, best)
    box.x += best[0]
    box.y += best[1]
  }
  return shifts
}
