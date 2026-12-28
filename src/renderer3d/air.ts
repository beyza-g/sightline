// What fills the whole picture: the night sky with the hills behind everything, and in front of it
// the haze of the distance, the dark foreground, vignette and grain. The numbers are those of
// drawSky and drawAir in render/view.ts, and of render/post.ts.
import {
  Color,
  Mesh,
  MirroredRepeatWrapping,
  PlaneGeometry,
  ShaderMaterial,
  Vector2,
  Vector3,
  type MaterialParameters,
} from 'three'

import type { VenueEngine } from '@/engine'
import { clamp } from '@/engine/math'
import { VIEW } from '@/engine/render/palette'
import { viewLens, type ViewCamera } from '@/engine/render/shot'
import { HILL_LIGHTS, HILL_SIZE } from '@/engine/render/view'
import { createSheet, createSheetTexture, OVER, SCREEN, SOLID } from './materials'
import { ORDER } from './order'

const VERTEX = /* glsl */ `
  uniform vec2 size;
  varying vec2 pixel;
  void main() {
    pixel = vec2(position.x + 0.5, 0.5 - position.y) * size;
    gl_Position = vec4(position.xy * 2.0, 0.0, 1.0);
  }
`
const SKY = /* glsl */ `
  uniform vec2 size;
  uniform vec3 sky[3];
  uniform vec3 ground[2];
  uniform sampler2D hill;
  uniform vec3 hillAt; // left, top and width
  uniform float horizon;
  varying vec2 pixel;
  void main() {
    float up = clamp((pixel.y - horizon) / (0.75 * size.y) + 1.0, 0.0, 1.0);
    vec3 color = up < 0.55 ? mix(sky[0], sky[1], up / 0.55) : mix(sky[1], sky[2], (up - 0.55) / 0.45);
    vec2 at = vec2(pixel.x - hillAt.x, pixel.y - hillAt.y) / hillAt.z;
    at.y *= ${(HILL_SIZE[0] / HILL_SIZE[1]).toFixed(4)};
    vec4 far = texture2D(hill, at);
    if (at.y > 0.0 && at.y < 1.0) color = far.rgb + color * (1.0 - far.a);
    if (pixel.y > horizon) {
      color = mix(ground[0], ground[1], (pixel.y - horizon) / max(1.0, size.y - horizon));
    }
    gl_FragColor = vec4(color, 1.0);
  }
`
const HAZE = /* glsl */ `
  uniform vec2 size;
  uniform vec3 haze;
  uniform float stageY;
  uniform float strength;
  varying vec2 pixel;
  void main() {
    float t = (pixel.y - stageY + 0.3 * size.y) / (0.66 * size.y);
    float alpha = t < 0.62 ? t / 0.62 : (1.0 - t) / 0.38;
    gl_FragColor = vec4(haze, 1.0) * strength * clamp(alpha, 0.0, 1.0);
  }
`
const SHADE = /* glsl */ `
  uniform vec2 size;
  uniform vec3 dark;
  uniform float from;
  varying vec2 pixel;
  float noise(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * 0.1031);
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
  }
  void main() {
    float foot = 0.72 * clamp((pixel.y - from) / (size.y - from), 0.0, 1.0);
    vec2 middle = size * 0.5;
    float corner = length(middle);
    float rim = 0.36 * clamp((length(pixel - middle) - 0.5 * corner) / (0.5 * corner), 0.0, 1.0);
    float alpha = 1.0 - (1.0 - foot) * (1.0 - rim);
    float grain = (noise(floor(gl_FragCoord.xy)) * 2.0 - 1.0) * 0.025;
    float speck = abs(grain);
    vec3 color = dark * alpha * (1.0 - speck) + max(grain, 0.0);
    gl_FragColor = vec4(color, 1.0 - (1.0 - alpha) * (1.0 - speck));
  }
`

const rgb = (text: string) => {
  const [r, g, b] = text.split(',').map((value) => Number(value) / 255) as [number, number, number]
  return new Color(r, g, b)
}

/** The photo of the hills with the lights of the town on it. */
function makeHills({ art, loaded }: VenueEngine['pictures']) {
  const [width, height] = HILL_SIZE
  const { canvas, ctx } = createSheet(width, height)
  if (!loaded.hill) return canvas
  ctx.drawImage(loaded.hill, 0, 0, width, height)
  // In 2D the hills are 1.75 pictures wide, and a light is 1/190 of the picture.
  const unit = width / (1.13 * 1.55 * 190)
  for (const light of HILL_LIGHTS) {
    const r = light.size * unit
    ctx.drawImage(art.practical(), light.x * width - r, light.y * height - r, 2 * r, 2 * r)
  }
  return canvas
}

export function createAir(pictures: VenueEngine['pictures']) {
  const size = { value: new Vector2() }
  const face = (
    fragmentShader: string,
    uniforms: Record<string, { value: unknown }>,
    how: MaterialParameters,
    order: number,
  ) => {
    const material = new ShaderMaterial({
      ...how,
      uniforms: { size, ...uniforms },
      vertexShader: VERTEX,
      fragmentShader,
      depthTest: false,
      depthWrite: false,
    })
    const mesh = new Mesh(new PlaneGeometry(1, 1), material)
    mesh.frustumCulled = false
    mesh.renderOrder = order
    return mesh
  }

  const hill = createSheetTexture(makeHills(pictures))
  hill.wrapS = MirroredRepeatWrapping // every other one is mirrored, as in 2D
  const horizon = { value: 0 }
  const hillAt = { value: new Vector3() }
  const stageY = { value: 0 }
  const strength = { value: 0 }
  const from = { value: 0 }
  const colors = (list: readonly string[]) => ({ value: list.map((color) => new Color(color)) })

  return {
    meshes: [
      face(
        SKY,
        {
          sky: colors(VIEW.sky),
          ground: colors(VIEW.ground),
          hill: { value: hill },
          hillAt,
          horizon,
        },
        SOLID,
        ORDER.sky,
      ),
      face(HAZE, { haze: { value: rgb(VIEW.haze) }, stageY, strength }, SCREEN, ORDER.air),
      face(SHADE, { dark: { value: rgb('4,7,13') }, from }, OVER, ORDER.shade),
    ],
    look(cam: ViewCamera, width: number, height: number) {
      const lens = viewLens(width, height, cam)
      size.value.set(width, height)
      horizon.value = lens.horizonY
      const hillWidth = lens.focal * 1.55
      const yaw = Math.atan2(cam.x, cam.y + 2.5)
      hillAt.value.set(
        width / 2 - yaw * lens.focal * 0.9 - hillWidth / 2,
        lens.horizonY - (hillWidth * HILL_SIZE[1] * 0.86) / HILL_SIZE[0],
        hillWidth,
      )
      const depth = -cam.x * lens.forwardX + (-6 - cam.y) * lens.forwardY
      stageY.value = lens.horizonY - (lens.focal * (5 - cam.eye)) / depth
      strength.value = 0.04 + 0.12 * clamp((lens.aimDistance - 18) / 26, 0, 1)
      from.value = Math.min(height * 0.86, Math.max(lens.horizonY, height * 0.5))
    },
  }
}
