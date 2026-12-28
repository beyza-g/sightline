// The WebGL renderer, a chunk of its own: only import() may reach it (docs/plan-v2.md §2).
import {
  AmbientLight,
  Color,
  DirectionalLight,
  Mesh,
  PerspectiveCamera,
  PointLight,
  Scene,
  SRGBColorSpace,
  WebGLRenderer,
  type Material,
  type Object3D,
} from 'three'

import type { Backdrop, MapCamera, VenueEngine } from '@/engine'
import { NIGHT } from '@/engine/render/palette'
import { applyPinhole, mapPinhole, toWorld, viewPinhole, type Pinhole } from './camera'
import { createPeople, createSeats } from './people'
import { createPost, type PostOptions } from './post'
import { blockerMeshes, createSolid, groundGeometry, stageGeometry, terraceGeometry } from './venue'

/** What the scene is built from. */
export type SceneSource = Pick<VenueEngine, 'geometry' | 'allSeats' | 'blockers' | 'scene'>

const MAX_PIXEL_RATIO = 2
/** A camera with everything in front of it. */
const WHOLE_VENUE = { x: 0, y: 60, eye: 20 }

/** The scene without a canvas, so that tests can build it. */
export function createVenueScene({ geometry, allSeats, blockers, scene: { crowd } }: SceneSource) {
  const scene = new Scene()
  scene.background = new Color(NIGHT.background)
  // Plain light for now: the stage shines on the audience, and a little from above. B2 lights it.
  scene.add(new AmbientLight(NIGHT.haze, 1.6))
  const above = new DirectionalLight(NIGHT.haze, 1.2)
  above.position.set(...toWorld([-20, 30, 60]))
  const stage = new PointLight(NIGHT.keyLight, 2.2, 0, 0)
  stage.position.set(...toWorld([0, 3, 9]))
  scene.add(above, stage)

  const solid = createSolid()
  const people = createPeople(crowd, geometry)
  scene.add(
    new Mesh(groundGeometry(geometry), solid),
    new Mesh(terraceGeometry(geometry), solid),
    new Mesh(stageGeometry(geometry), solid),
    ...blockerMeshes(blockers, solid),
    createSeats(allSeats, solid),
    ...people.meshes,
  )
  return { scene, people }
}

const isMesh = (object: Object3D): object is Mesh => 'isMesh' in object

function createRenderer3d(source: SceneSource, postOptions: PostOptions) {
  const canvas = document.createElement('canvas')
  const renderer = new WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
  })
  renderer.outputColorSpace = SRGBColorSpace
  const { scene, people } = createVenueScene(source)
  const camera = new PerspectiveCamera()
  const post = createPost(renderer, scene, camera, postOptions)

  let disposed = false
  canvas.addEventListener('webglcontextlost', () => {
    if (disposed) return
    lost.splice(0).forEach((callback) => callback())
  })
  const lost: (() => void)[] = []

  let [boxWidth, boxHeight, ratio] = [0, 0, 0]
  function resize(width: number, height: number) {
    const next = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO)
    if (width === boxWidth && height === boxHeight && next === ratio) return
    ;[boxWidth, boxHeight, ratio] = [width, height, next]
    renderer.setPixelRatio(ratio)
    // The size on the page comes from CSS.
    renderer.setSize(width, height, false)
    post?.setSize(width, height, false)
  }

  return {
    canvas,
    people,
    draw(lens: Pinhole) {
      if (disposed) return
      resize(lens.width, lens.height)
      applyPinhole(camera, lens)
      if (post) post.render()
      else renderer.render(scene, camera)
    },
    onLost: (callback: () => void) => void lost.push(callback),
    dispose() {
      disposed = true
      post?.dispose()
      const materials = new Set<Material>()
      scene.traverse((object) => {
        if (!isMesh(object)) return
        object.geometry.dispose()
        materials.add(object.material as Material)
        if ('dispose' in object) (object as { dispose(): void }).dispose()
      })
      materials.forEach((material) => material.dispose())
      renderer.dispose()
      // Browsers keep a context until it is collected, and allow only a few of them.
      renderer.forceContextLoss()
    },
  }
}

/** The scene of the seat view. Throws without WebGL2. */
export function createBackdrop(source: SceneSource, post: PostOptions = {}): Backdrop {
  const { canvas, people, draw, onLost, dispose } = createRenderer3d(source, post)
  const backdrop: Backdrop = {
    canvas,
    draw(cam, width, height) {
      people.clearAround(cam)
      draw(viewPinhole(cam, width, height))
    },
    onLost,
    dispose,
  }
  // Compiles the shaders and fills the buffers now, so that the first real picture is not late.
  backdrop.draw(WHOLE_VENUE, 16, 16)
  return backdrop
}

/** The same scene from the camera of the map. Only the dev page and the measurements use it. */
export function createMapBackdrop(source: SceneSource, post: PostOptions = {}) {
  const { canvas, draw, onLost, dispose } = createRenderer3d(source, post)
  return {
    canvas,
    draw(cam: MapCamera, width: number, height: number, centreX?: number, centreY?: number) {
      draw(mapPinhole(cam, width, height, centreX, centreY))
    },
    onLost,
    dispose,
  }
}
