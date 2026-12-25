import { readFileSync } from 'node:fs'

import geometryJson from '../../../design/venue-geometry.json'
import { createVenueEngine, type VenueEngine, type VenueGeometry } from '..'
import type { Bounds, Blocker, Category } from '../types'

export const geometry = geometryJson as unknown as VenueGeometry

type Drawing = 'loadImages' | 'whenReady' | 'SeatView' | 'drawPlan'

type OracleEngine = Omit<VenueEngine, 'scene' | Drawing> & {
  internals: VenueEngine['scene'] & {
    blockers: Blocker[]
    categoriesById: Record<string, Category>
    PIT_BOUNDS: Bounds
  }
}

/**
 * design/engine.js, evaluated from its source so that the values it keeps private
 * (crowd, trees, blockers) can be compared too. The file itself is not changed.
 */
function loadOracle(): (g: VenueGeometry) => OracleEngine {
  const source = readFileSync(new URL('../../../design/engine.js', import.meta.url), 'utf8')
  const marker = 'return {\n    // data\n'
  const patched = source
    .replace(/\r\n/g, '\n')
    .replace('export function createVenueEngine', 'function createVenueEngine')
    .replace(
      marker,
      'return {\n    internals: { pitCrowd, crowd, trees, blockers, categoriesById, PIT_BOUNDS },\n',
    )
  if (!patched.includes('internals:')) throw new Error('oracle: return block not found')
  return new Function(patched + '\nreturn createVenueEngine')()
}

const createOracle = loadOracle()

/** A fresh pair: both caches start empty, so paired calls stay in step. */
export const createPair = () => ({
  oracle: createOracle(geometry),
  port: createVenueEngine(geometry),
})
