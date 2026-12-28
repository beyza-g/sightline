// The 3D scene against the 2D renderer and lineOfSight. jsdom has no WebGL, so nothing is drawn.
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { Box3, Mesh, PerspectiveCamera, Raycaster, Vector3, type Material, type Scene } from 'three'

import geometryJson from '../../../design/venue-geometry.json'
import { createVenueEngine, type VenueGeometry } from '@/engine'
import type { Vec3 } from '@/engine/render/project3d'
import { createShot, viewLens, type ViewCamera } from '@/engine/render/shot'
import { segmentHitsBox } from '@/engine/sight'
import { createVenueScene } from '..'
import { applyPinhole, toWorld, viewPinhole } from '../camera'
import { createCrowd, STAGE_POINTS } from '../crowd'
import { ORDER } from '../order'

const engine = createVenueEngine(geometryJson as unknown as VenueGeometry)
const [WIDTH, HEIGHT] = [835, 567]
let scene: Scene
let meshes: Mesh[]

beforeAll(() => {
  // The pictures are drawn on canvases, which jsdom does not have.
  const gradient = { addColorStop: () => {} }
  const context = new Proxy(
    {},
    {
      get: (_, key) =>
        key === 'createRadialGradient'
          ? () => gradient
          : key === 'createImageData'
            ? (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) })
            : () => {},
      set: () => true,
    },
  )
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(context as never)
  scene = createVenueScene(engine).scene
  scene.updateMatrixWorld()
  meshes = scene.children.filter((child): child is Mesh => child instanceof Mesh)
})
afterAll(() => {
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

it('puts every point within half a pixel of the 2D canvas', () => {
  // The 2D canvas rounds its size to whole pixels at 1.6 per CSS pixel; the box need not be whole.
  const [width, height] = [835.2, 566.7]
  const [W, H] = [Math.round(width * 1.6), Math.round(height * 1.6)]
  const camera = new PerspectiveCamera()
  let worst = 0
  let checked = 0
  for (const seat of engine.allSeats.filter((_, i) => i % 53 === 0)) {
    applyPinhole(camera, viewPinhole(seat, width, height))
    const shot = createShot({} as CanvasRenderingContext2D, W, H, seat)
    for (const point of POINTS) {
      const at = new Vector3(...toWorld(point)).project(camera)
      if (Math.abs(at.x) > 1 || Math.abs(at.y) > 1 || Math.abs(at.z) > 1) continue
      const [x, y] = shot.project(point)
      const dx = ((at.x + 1) / 2) * width - (x * width) / W
      const dy = ((1 - at.y) / 2) * height - (y * height) / H
      worst = Math.max(worst, Math.hypot(dx, dy))
      checked++
    }
  }
  expect(checked).toBeGreaterThan(3000)
  expect(worst).toBeLessThan(0.5)
})

describe('what hides the stage', () => {
  it('is a solid mesh for each box of lineOfSight', () => {
    const named = meshes.filter((mesh) => mesh.name)
    expect(named.map((mesh) => mesh.name)).toEqual(engine.blockers.map(({ name }) => name))
    const { console: base, crew } = engine.geometry.desk
    named.forEach((mesh, i) => {
      const { name, x, y, z } = engine.blockers[i]!
      // The crew area starts on the console, which fills the part below.
      const isCrew = name === 'desk' && z[1] === crew[1]
      const box = new Box3().setFromObject(mesh)
      const low = toWorld([x[0], y[0], isCrew ? base[1] : z[0]])
      const high = toWorld([x[1], y[1], z[1]])
      low.forEach((value, axis) => expect(box.min.getComponent(axis)).toBeCloseTo(value, 5))
      high.forEach((value, axis) => expect(box.max.getComponent(axis)).toBeCloseTo(value, 5))
      expect((mesh.material as Material).depthWrite).toBe(!isCrew)
    })
  })

  it('is not the ground, the terraces or the stage itself', () => {
    const building = meshes.filter(({ renderOrder }) =>
      [ORDER.terraces, ORDER.stage, ORDER.riser, ORDER.stageFront].includes(renderOrder as never),
    )
    expect(building.length).toBeGreaterThan(5)
    const floor = engine.geometry.stage.z as number
    const isMonitor = ({ y, z }: Vector3) => y > floor && y < floor + 0.39 && z > -0.71 && z < -0.39
    const ray = new Raycaster()
    const hidden: string[] = []
    for (const seat of engine.allSeats.filter((_, i) => i % 40 === 0)) {
      const eye = new Vector3(...toWorld([seat.x, seat.y, seat.eye]))
      for (const x of [-9, 0, 9]) {
        for (const z of [1.7, 3.4]) {
          const way = new Vector3(...toWorld([x, -2.5, z])).sub(eye)
          ray.set(eye, way.clone().normalize())
          ray.far = way.length() * 0.999
          // The monitors on the stage are as in the 2D view; lineOfSight does not know them.
          const hits = ray.intersectObjects(building).filter(({ point }) => !isMonitor(point))
          if (hits.length) hidden.push(`${seat.id} ${x} ${z}`)
        }
      }
    }
    expect(hidden).toEqual([])
  })
})

describe('the crowd', () => {
  const visibleSprites = createCrowd(engine.scene.crowd, engine.geometry)

  /** The stage points that lineOfSight calls visible, but a head covers. */
  function covered(cam: ViewCamera) {
    const { rightX, rightY, forwardX, forwardY } = viewLens(WIDTH, HEIGHT, cam)
    const points = STAGE_POINTS.flatMap(([x, y]) => {
      const [dx, dy] = [x - cam.x, y - cam.y]
      const depth = dx * forwardX + dy * forwardY
      const side = (dx * rightX + dy * rightY) / depth
      return [1.7, 2.6, 3.4]
        .filter(
          (z) =>
            !engine.blockers.some((box) => segmentHitsBox([cam.x, cam.y, cam.eye], [x, y, z], box)),
        )
        .map((z) => ({ depth, side, rise: (z - cam.eye) / depth }))
    })
    let count = 0
    for (const s of visibleSprites(cam, WIDTH, HEIGHT)) {
      if (s.cell < 0) continue
      const side = (s.x - cam.x) * rightX + (s.y - cam.y) * rightY
      for (const point of points) {
        if (point.depth <= s.depth) continue
        const across = point.side * s.depth - side
        if (across < -s.left || across > s.right) continue
        if (s.z + s.top > cam.eye + point.rise * s.depth) count++
      }
    }
    return count
  }

  it('hides no visible stage point from any seat', () => {
    const wrong = engine.allSeats.filter((seat) => covered(seat) > 0).map((seat) => seat.id)
    expect(wrong).toEqual([])
  })

  it('hides no visible stage point from the standing area', () => {
    const wrong: string[] = []
    for (let x = -12; x <= 12; x += 1.5) {
      for (let y = 1.5; y <= 13; y += 1.15) {
        if (Math.hypot(x, y) > 13.5) continue
        if (covered({ x, y, eye: 1.62 })) wrong.push(`${x} ${y}`)
      }
    }
    expect(wrong).toEqual([])
  })

  it('does not jump while the camera moves', () => {
    // From D7 to the seat beside it, in steps of 1 cm: a head may follow the line, but not leap.
    const from = engine.allSeats.find((seat) => seat.id === 'D7-4')!
    const to = engine.allSeats.find((seat) => seat.id === 'D7-6')!
    const heights = (share: number) => {
      const cam = {
        x: from.x + (to.x - from.x) * share,
        y: from.y + (to.y - from.y) * share,
        eye: from.eye,
      }
      const sprites = visibleSprites(cam, WIDTH, HEIGHT).filter((s) => s.cell >= 0)
      return new Map(sprites.map((s) => [`${s.x},${s.y}`, s]))
    }
    let worst = 0
    let before = heights(0)
    for (let i = 1; i <= 120; i++) {
      const now = heights(i / 120)
      for (const [key, { z, depth }] of now) {
        const last = before.get(key)
        if (last) worst = Math.max(worst, Math.abs(z - last.z) / depth)
      }
      before = now
    }
    // As a share of the distance: 0.004 is 2.6 px on the screen.
    expect(worst).toBeLessThan(0.004)
  })
})
