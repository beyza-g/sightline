// Light in the air: glows, haze and beams. They are the pictures of the 2D view (stageArt.ts), on
// one texture, as faces that turn to the camera.
import {
  BufferGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Mesh,
  ShaderMaterial,
  type IUniform,
  type MaterialParameters,
  type Texture,
} from 'three'

import type { VenueEngine } from '@/engine'
import { LIGHT } from '@/engine/render/palette'
import type { Vec3 } from '@/engine/render/project3d'
import type { BeamColor } from '@/engine/render/stageArt'
import { toWorld } from './camera'
import { createSheet, createSheetTexture } from './materials'

type Art = VenueEngine['pictures']['art']
/** left, top, right and bottom in the texture, 0 to 1. */
export type UvBox = readonly [u0: number, v0: number, u1: number, v1: number]

const SIZE = 1024
const GAP = 16 // px, so that small copies of two pictures do not mix

/** Packs pictures into one, in rows. Tall ones first. */
export function createAtlas(pictures: Record<string, HTMLCanvasElement>, height = SIZE) {
  const { canvas, ctx } = createSheet(SIZE, height)
  const boxes: Record<string, UvBox> = {}
  let [x, y, row] = [GAP, GAP, 0]
  const sorted = Object.entries(pictures).sort(([, a], [, b]) => b.height - a.height)
  for (const [name, picture] of sorted) {
    const { width: w, height: h } = picture
    if (x + w + GAP > SIZE) [x, y, row] = [GAP, y + row + GAP, 0]
    ctx.drawImage(picture, x, y)
    boxes[name] = [x / SIZE, y / height, (x + w) / SIZE, (y + h) / height]
    x += w + GAP
    row = Math.max(row, h)
  }
  return { canvas, boxes }
}

export function createLightAtlas(art: Art) {
  const beams = Object.keys(LIGHT.beams) as BeamColor[]
  const { canvas, boxes } = createAtlas({
    ...Object.fromEntries(beams.map((color) => [color, art.beam(color)])),
    lamp: art.lamp(),
    spill: art.spill(),
    screenSpill: art.screenSpill(),
    coolHaze: art.coolHaze(),
    warmHaze: art.warmHaze(),
  })
  return { texture: createSheetTexture(canvas), boxes }
}

export interface Glow {
  picture: string
  at: Vec3
  /** Metres to each side. */
  reach: number
  /** Height as a share of the width. */
  squash?: number
  alpha?: number
}
export interface Beam {
  picture: string
  from: Vec3
  to: Vec3
  /** Half the width, in metres. */
  half: number
  alpha: number
}

/** Four corners with shared attributes for each face. */
function createFaces(faces: { uv: UvBox; alpha: number; from: Vec3; to: Vec3; half: Vec3 }[]) {
  const geometry = new BufferGeometry()
  const rows: Record<string, number[]> = { position: [], to: [], corner: [], look: [] }
  const index: number[] = []
  faces.forEach(({ uv: [u0, v0, u1, v1], alpha, from, to, half }, i) => {
    for (const [side, end] of [
      [-1, 0],
      [1, 0],
      [1, 1],
      [-1, 1],
    ] as const) {
      rows.position!.push(...toWorld(from))
      rows.to!.push(...toWorld(to))
      rows.corner!.push(side * half[0], (1 - 2 * end) * half[1], end)
      rows.look!.push(side < 0 ? u0 : u1, end ? v1 : v0, alpha)
    }
    index.push(...[0, 1, 2, 0, 2, 3].map((n) => i * 4 + n))
  })
  for (const [name, values] of Object.entries(rows)) {
    geometry.setAttribute(name, new Float32BufferAttribute(values, 3))
  }
  geometry.setIndex(index)
  return geometry
}

const VERTEX = /* glsl */ `
  attribute vec3 to;
  attribute vec3 corner;
  attribute vec3 look;
  varying vec3 vLook;
  void main() {
    vLook = look;
    vec4 at = viewMatrix * vec4(position, 1.0);
    #ifdef BEAM
      vec3 end = (viewMatrix * vec4(to, 1.0)).xyz;
      vec3 side = normalize(cross(end - at.xyz, mix(at.xyz, end, 0.5)));
      at.xyz = mix(at.xyz, end, corner.z) - side * corner.x;
    #else
      at.xy += corner.xy;
    #endif
    gl_Position = projectionMatrix * at;
  }
`
const FRAGMENT = /* glsl */ `
  uniform sampler2D map;
  uniform float strength;
  varying vec3 vLook;
  void main() {
    gl_FragColor = texture2D(map, vLook.xy) * vLook.z * strength;
  }
`

function createLight(
  geometry: BufferGeometry,
  map: Texture,
  how: MaterialParameters,
  order: number,
  isBeam: boolean,
  depthTest = false,
) {
  const strength: IUniform<number> = { value: 1 }
  const material = new ShaderMaterial({
    ...how,
    uniforms: { map: { value: map }, strength },
    defines: isBeam ? { BEAM: '' } : {},
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    side: DoubleSide,
    // In front of what was drawn before and behind what comes later, as in 2D. With a depth test
    // the floor would cut the haze in a hard line.
    depthTest,
  })
  const mesh = new Mesh(geometry, material)
  mesh.renderOrder = order
  mesh.frustumCulled = false
  return { mesh, strength }
}

type LightAtlas = ReturnType<typeof createLightAtlas>

export const createGlows = (
  { texture, boxes }: LightAtlas,
  glows: Glow[],
  how: MaterialParameters,
  order: number,
  depthTest = false,
) =>
  createLight(
    createFaces(
      glows.map(({ picture, at, reach, squash = 1, alpha = 1 }) => ({
        uv: boxes[picture]!,
        alpha,
        from: at,
        to: at,
        half: [reach, reach * squash, 0],
      })),
    ),
    texture,
    how,
    order,
    false,
    depthTest,
  )

export const createBeams = (
  { texture, boxes }: LightAtlas,
  beams: Beam[],
  how: MaterialParameters,
  order: number,
) =>
  createLight(
    createFaces(
      beams.map(({ picture, from, to, half, alpha }) => ({
        uv: boxes[picture]!,
        alpha,
        from,
        to,
        half: [half * 1.2, 0, 0],
      })),
    ),
    texture,
    how,
    order,
    true,
  )
