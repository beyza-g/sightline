// The WebGL renderer, a chunk of its own: only import() may reach it (docs/plan-v2.md §2). It draws
// the seat view as the 2D renderer does, with the same pictures and colours, but in real depth.
import {
  ColorManagement,
  LinearSRGBColorSpace,
  Mesh,
  PerspectiveCamera,
  Scene,
  WebGLRenderer,
  type Material,
  type Object3D,
  type Texture,
} from 'three'

import type { Backdrop, VenueEngine } from '@/engine'
import { viewLens, type ViewCamera } from '@/engine/render/shot'
import { createAir } from './air'
import { applyPinhole, viewPinhole } from './camera'
import { createCrowd } from './crowd'
import { createSolid } from './materials'
import { ORDER } from './order'
import { createPost, type PostOptions } from './post'
import { createPeopleSprites } from './sprites'
import { createStage } from './stage'
import { createStructures } from './structures'
import { createTerraces } from './terraces'

/** What the scene is built from. */
export type SceneSource = Pick<
  VenueEngine,
  'geometry' | 'allSeats' | 'blockers' | 'scene' | 'pictures'
>

/** As the 2D canvas, so that both are equally sharp, and the memory stays within its limit. */
const MAX_PIXEL_RATIO = 1.6
/** A camera with everything in front of it. */
const WHOLE_VENUE = { x: 0, y: 60, eye: 20 }
const LIGHTS = 80 // room for lamps, phones and the crew beside the crowd

/** The scene without a canvas of its own, so that tests can build it. */
export function createVenueScene(source: SceneSource) {
  // Colours are used as they are written, and light adds up as on a 2D canvas.
  ColorManagement.enabled = false
  const { geometry, scene: people, pictures } = source
  const solid = createSolid()
  const scene = new Scene()
  const air = createAir(pictures)
  const stage = createStage(source, solid)
  const visibleSprites = createCrowd(people.crowd, geometry)
  const sprites = createPeopleSprites(pictures, people.crowd.length + LIGHTS, [
    ORDER.farPeople,
    ORDER.people,
  ])
  scene.add(
    ...air.meshes,
    createTerraces(geometry, solid),
    ...stage.meshes,
    ...createStructures(source, solid),
    ...sprites.meshes,
  )
  return {
    scene,
    /** Turns everything to a camera. */
    look(cam: ViewCamera, width: number, height: number, phase: number) {
      air.look(cam, width, height)
      stage.look(cam, width, height, phase)
      const { aimDistance } = viewLens(width, height, cam)
      sprites.write(visibleSprites(cam, width, height), aimDistance + 2)
    },
  }
}

const isMesh = (object: Object3D): object is Mesh => 'isMesh' in object

/** The scene of the seat view. Throws without WebGL2. */
export function createBackdrop(source: SceneSource, options: PostOptions = {}): Backdrop {
  const canvas = document.createElement('canvas')
  const hasPost = !!(options.bloom || options.blur)
  const renderer = new WebGLRenderer({
    canvas,
    alpha: false,
    // The effects smooth the edges on their own buffers, so the canvas needs no samples then.
    antialias: !hasPost,
    depth: !hasPost,
    powerPreference: 'high-performance',
  })
  renderer.outputColorSpace = LinearSRGBColorSpace
  const { scene, look } = createVenueScene(source)
  const camera = new PerspectiveCamera()
  const post = createPost(renderer, scene, camera, options)

  let disposed = false
  const lost: (() => void)[] = []
  canvas.addEventListener('webglcontextlost', () => {
    if (!disposed) lost.splice(0).forEach((callback) => callback())
  })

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

  const backdrop: Backdrop = {
    canvas,
    draw(cam, width, height, phase = 0) {
      if (disposed) return
      resize(width, height)
      applyPinhole(camera, viewPinhole(cam, width, height))
      look(cam, width, height, phase)
      if (post) post.render()
      else renderer.render(scene, camera)
    },
    onLost: (callback) => void lost.push(callback),
    dispose() {
      disposed = true
      post?.dispose()
      const materials = new Set<Material>()
      const textures = new Set<Texture>()
      scene.traverse((object) => {
        if (!isMesh(object)) return
        object.geometry.dispose()
        const material = object.material as Material & {
          map?: Texture | null
          uniforms?: Record<string, { value: unknown }>
        }
        materials.add(material)
        for (const value of [
          material.map,
          ...Object.values(material.uniforms ?? {}).map((uniform) => uniform.value),
        ]) {
          if (value && typeof value === 'object' && 'isTexture' in value) {
            textures.add(value as Texture)
          }
        }
      })
      materials.forEach((material) => material.dispose())
      textures.forEach((texture) => texture.dispose())
      renderer.dispose()
      // Browsers keep a context until it is collected, and allow only a few of them.
      renderer.forceContextLoss()
    },
  }
  // Compiles the shaders and fills the buffers now, so that the first real picture is not late.
  backdrop.draw(WHOLE_VENUE, 16, 16)
  return backdrop
}
