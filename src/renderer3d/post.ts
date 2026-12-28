// Bloom and depth of field. Both are off for now: B2 turns the bloom on and B5 the blur. They are
// here so that the size of the 3D chunk is measured with them.
import {
  BloomEffect,
  DepthOfFieldEffect,
  EffectComposer,
  EffectPass,
  RenderPass,
} from 'postprocessing'
import { HalfFloatType, type PerspectiveCamera, type Scene, type WebGLRenderer } from 'three'

export interface PostOptions {
  bloom?: boolean
  blur?: boolean
}

const SAMPLES = 4

/** What draws the scene, or null when the renderer can do it alone. */
export function createPost(
  renderer: WebGLRenderer,
  scene: Scene,
  camera: PerspectiveCamera,
  { bloom, blur }: PostOptions,
) {
  if (!bloom && !blur) return null
  const composer = new EffectComposer(renderer, {
    frameBufferType: HalfFloatType,
    multisampling: SAMPLES,
  })
  composer.addPass(new RenderPass(scene, camera))
  // The numbers of docs/v2-visual-spec.md §5.
  if (blur) {
    const effect = new DepthOfFieldEffect(camera, {
      focusDistance: 20,
      focusRange: 14,
      bokehScale: 2,
    })
    composer.addPass(new EffectPass(camera, effect))
  }
  if (bloom) {
    const effect = new BloomEffect({ luminanceThreshold: 0.85, intensity: 0.22, radius: 0.35 })
    composer.addPass(new EffectPass(camera, effect))
  }
  return composer
}
