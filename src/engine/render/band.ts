// The five band members, cut from one sheet (band.webp), and where they stand.
import { makeMips } from '../images'
import type { LinkedGeometry } from '../types'

export type BandRole = 'guitar' | 'keys' | 'singer' | 'drums' | 'bass'

interface BandCell {
  /** The cell in the sheet, in pixels. */
  x: number
  y: number
  w: number
  h: number
  /** The point on the floor, inside the cell. */
  footX: number
  footY: number
  /** Sheet pixels per metre. */
  ppm: number
}

export const BAND_CELLS: Record<BandRole, BandCell> = {
  guitar: { x: 4, y: 4, w: 315, h: 496, footX: 127, footY: 494, ppm: 268 },
  keys: { x: 327, y: 4, w: 378, h: 440, footX: 196, footY: 420, ppm: 241 },
  singer: { x: 713, y: 4, w: 408, h: 582, footX: 157, footY: 578, ppm: 310 },
  drums: { x: 1129, y: 4, w: 568, h: 418, footX: 310, footY: 416, ppm: 257 },
  bass: { x: 1705, y: 4, w: 412, h: 546, footX: 183, footY: 540, ppm: 288 },
}

/** The riser under the drums, in metres. The kit is beside the singer, so neither hides the other. */
export const RISER = { x: [0.9, 4.7], y: -6.2, depth: 2.4, height: 0.55 } as const

export interface BandMember {
  role: BandRole
  x: number
  y: number
  z: number
}

export function placeBand({ artist }: LinkedGeometry): BandMember[] {
  const { x, y, z } = artist
  return [
    { role: 'keys', x: -2.5, y: -6.4, z },
    { role: 'drums', x: 2.8, y: -7, z: z + RISER.height },
    { role: 'guitar', x: -4.7, y: -4.2, z },
    { role: 'bass', x: 5.1, y: -4.4, z },
    { role: 'singer', x, y, z },
  ]
}

type Sheet = HTMLImageElement | HTMLCanvasElement

/** Draws a member with the feet at a canvas point. `scale` = canvas pixels per metre. */
export function createBand(sheet: HTMLImageElement) {
  const mips: Sheet[] = makeMips(sheet)
  return (
    ctx: CanvasRenderingContext2D,
    role: BandRole,
    feetX: number,
    feetY: number,
    scale: number,
  ) => {
    const cell = BAND_CELLS[role]
    const k = scale / cell.ppm
    let level = 0
    while (k * (1 << level) < 0.6 && level < mips.length - 1) level++
    const m = 1 / (1 << level)
    ctx.drawImage(
      mips[level]!,
      cell.x * m,
      cell.y * m,
      cell.w * m,
      cell.h * m,
      feetX - cell.footX * k,
      feetY - cell.footY * k,
      cell.w * k,
      cell.h * k,
    )
  }
}
