// The 3D scene against the 2D renderers and lineOfSight. jsdom has no WebGL, so nothing is drawn.
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Box3, InstancedMesh, Matrix4, Mesh, PerspectiveCamera, Raycaster, Vector3 } from 'three'

import geometryJson from '../../../design/venue-geometry.json'
import { createVenueEngine, type VenueGeometry } from '@/engine'
import type { Vec3 } from '@/engine/render/project3d'
import { createShot } from '@/engine/render/shot'
import { createVenueScene } from '..'
import { applyPinhole, mapPinhole, toWorld, viewPinhole, type Pinhole } from '../camera'

const engine = createVenueEngine(geometryJson as unknown as VenueGeometry)
const { scene } = createVenueScene(engine)
scene.updateMatrixWorld()

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

/** Points all over the venue: seats, stage, and the corners of everything in the way. */
const POINTS: Vec3[] = [
  ...engine.allSeats.filter((_, i) => i % 7 === 0).map((s): Vec3 => [s.x, s.y, s.z]),
  ...engine.blockers.flatMap(({ x, y, z }) =>
    x.flatMap((a) => y.flatMap((b) => z.map((c): Vec3 => [a, b, c]))),
  ),
  [0, -2.5, 1.5],
  [-11, -9, 10],
  [11, 0, 1.5],
]

/** Where WebGL puts a point, in CSS pixels; null outside the picture. */
function projector(lens: Pinhole) {
  const camera = new PerspectiveCamera()
  applyPinhole(camera, lens)
  return (point: Vec3) => {
    const at = new Vector3(...toWorld(point)).project(camera)
    if (Math.abs(at.x) > 1 || Math.abs(at.y) > 1 || Math.abs(at.z) > 1) return null
    return [((at.x + 1) / 2) * lens.width, ((1 - at.y) / 2) * lens.height] as const
  }
}

describe('the cameras', () => {
  it('put every point of the seat view within half a pixel of the 2D canvas', () => {
    // The 2D canvas rounds its size to whole pixels at 1.6 per CSS pixel; the box need not be whole.
    const [width, height] = [835.2, 566.7]
    const [W, H] = [Math.round(width * 1.6), Math.round(height * 1.6)]
    let worst = 0
    let checked = 0
    for (const seat of engine.allSeats.filter((_, i) => i % 53 === 0)) {
      const project = projector(viewPinhole(seat, width, height))
      const shot = createShot({} as CanvasRenderingContext2D, W, H, seat)
      for (const point of POINTS) {
        const at = project(point)
        if (!at) continue
        const [x, y] = shot.project(point)
        worst = Math.max(worst, Math.hypot(at[0] - (x * width) / W, at[1] - (y * height) / H))
        checked++
      }
    }
    expect(checked).toBeGreaterThan(3000)
    console.info(`projection: worst of ${checked} points is ${worst.toFixed(3)} px`)
    expect(worst).toBeLessThan(0.5)
  })

  it('agree with MapView.projection()', () => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        disconnect() {}
      },
    )
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
    const canvas = document.createElement('canvas')
    Object.defineProperties(canvas, { clientWidth: { value: 1440 }, clientHeight: { value: 803 } })
    const ignore = () => {}
    const map = new engine.MapView(canvas, { section: ignore, pick: ignore, fail: ignore })
    const project = projector(mapPinhole(map.target(), 1440, 803))
    const flat = map.projection()
    let checked = 0
    for (const point of POINTS) {
      const at = project(point)
      if (!at) continue
      const [x, y] = flat(...point)
      expect(Math.hypot(at[0] - x, at[1] - y)).toBeLessThan(0.01)
      checked++
    }
    expect(checked).toBe(POINTS.length)
    map.destroy()
  })
})

const meshes: Mesh[] = []
scene.traverse((object) => {
  if (object instanceof Mesh) meshes.push(object)
})

describe('the scene', () => {
  it('has a solid mesh for each box of lineOfSight, and no other', () => {
    const named = meshes.filter((mesh) => mesh.name)
    expect(named.map((mesh) => mesh.name)).toEqual(engine.blockers.map(({ name }) => name))
    named.forEach((mesh, i) => {
      const { x, y, z } = engine.blockers[i]!
      const box = new Box3().setFromObject(mesh)
      const low = toWorld([x[0], y[0], z[0]])
      const high = toWorld([x[1], y[1], z[1]])
      low.forEach((value, axis) => expect(box.min.getComponent(axis)).toBeCloseTo(value, 5))
      high.forEach((value, axis) => expect(box.max.getComponent(axis)).toBeCloseTo(value, 5))
    })
  })

  it('has every seat and every person at their place', () => {
    const counts = meshes.filter((mesh) => mesh instanceof InstancedMesh).map((m) => m.count)
    const people = engine.scene.crowd.length
    expect(counts[0]).toBe(2012)
    expect(counts[1]! + counts[2]!).toBe(people)
    const seats = meshes.find((mesh) => mesh instanceof InstancedMesh) as InstancedMesh
    const matrix = new Matrix4()
    engine.allSeats.forEach((seat, i) => {
      seats.getMatrixAt(i, matrix)
      const at = new Vector3().setFromMatrixPosition(matrix)
      expect(at.distanceTo(new Vector3(...toWorld([seat.x, seat.y, seat.z])))).toBeLessThan(1e-4)
    })
  })

  it('hides nothing of the stage that lineOfSight shows, apart from people', () => {
    // From every 40th seat. The boxes are checked above; here it is the ground, terraces and stage.
    const building = meshes.filter((mesh) => !(mesh instanceof InstancedMesh) && !mesh.name)
    expect(building).toHaveLength(3)
    const ray = new Raycaster()
    const hidden: string[] = []
    for (const seat of engine.allSeats.filter((_, i) => i % 40 === 0)) {
      const eye = new Vector3(...toWorld([seat.x, seat.y, seat.eye]))
      for (const x of [-9, 0, 9]) {
        for (const z of [1.7, 3.4]) {
          const target = new Vector3(...toWorld([x, -2.5, z]))
          const way = target.clone().sub(eye)
          ray.set(eye, way.clone().normalize())
          ray.far = way.length() * 0.999
          if (ray.intersectObjects(building).length) hidden.push(`${seat.id} ${x} ${z}`)
        }
      }
    }
    expect(hidden).toEqual([])
  })
})
