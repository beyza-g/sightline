import source from '../../../design/engine.js?raw'
import geometryJson from '../../../design/venue-geometry.json'
import { createVenueEngine, type VenueEngine, type VenueGeometry } from '..'
import type { Bounds, Blocker, Category } from '../types'
import { reprice } from './repriced'

export const geometry = geometryJson as unknown as VenueGeometry

type Drawing = 'whenReady' | 'SeatView' | 'drawPlan'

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
  const marker = 'return {\n    // data\n'
  const prototypeKey = '[place.x, place.y, place.eye].map((v) => v.toFixed(2)).join()'
  const patched = source
    .replace(/\r\n/g, '\n')
    .replace('export function createVenueEngine', 'function createVenueEngine')
    .replace(
      marker,
      'return {\n    internals: { pitCrowd, crowd, trees, blockers, categoriesById, PIT_BOUNDS },\n',
    )
    // The prototype's view cache key is incomplete. A complete key gives its cold-cache results (ADR-15).
    .replace(prototypeKey, '[place.x, place.y, place.eye, place.visibleShare].join()')
  if (!patched.includes('internals:')) throw new Error('oracle: return block not found')
  if (patched.includes(prototypeKey)) throw new Error('oracle: cache key not replaced')
  return new Function(patched + '\nreturn createVenueEngine')()
}

const createOracle = loadOracle()
const repriced = reprice(createOracle, geometry)

/** A fresh pair: both caches start empty, so paired calls stay in step. */
export const createPair = () => ({
  oracle: createOracle(repriced),
  port: createVenueEngine(geometry),
})
