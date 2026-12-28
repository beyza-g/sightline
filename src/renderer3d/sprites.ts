// Draws the cut-outs: the crowd, the crew at the desk, lamps and phones, and the band.
import {
  Color,
  DynamicDrawUsage,
  InstancedBufferGeometry,
  InstancedInterleavedBuffer,
  InterleavedBufferAttribute,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
  Vector3,
  type Texture,
} from 'three'

import type { VenueEngine } from '@/engine'
import { CROWD_SPRITES } from '@/engine/images'
import { BAND_CELLS, type BandMember } from '@/engine/render/band'
import { SCENE, VIEW } from '@/engine/render/palette'
import { toWorld } from './camera'
import type { Sprite } from './crowd'
import { createAtlas, type UvBox } from './lights'
import { createSheet, createSheetTexture, OVER } from './materials'

/** The sheet is laid out again with room around each person, so that small copies do not mix. */
const CELL = 280
const PAD = 12
const COLUMNS = 3
const SHARP = 0.5 // of the size of crowd-heads.webp; a head is never larger than that on the screen
const LIGHTS_Y = 6 * CELL

function makePeopleSheet({ art, loaded }: VenueEngine['pictures']) {
  const [width, height] = [COLUMNS * CELL, LIGHTS_Y + 160]
  const { canvas, ctx } = createSheet(width, height)
  const box = (x: number, y: number, w: number, h: number): UvBox => [
    x / width,
    y / height,
    (x + w) / width,
    (y + h) / height,
  ]
  const cells: { sharp: UvBox; soft: UvBox }[] = CROWD_SPRITES.map(({ x, y, w, h }, i) => {
    const left = (i % COLUMNS) * CELL + PAD
    const top = Math.floor(i / COLUMNS) * CELL + PAD
    const size = [w * SHARP, h * SHARP] as const
    if (loaded.heads) ctx.drawImage(loaded.heads, x, y, w, h, left, top, ...size)
    // The soft sheet has the same layout at half the size.
    const low = top + 3 * CELL
    if (loaded.near) {
      ctx.drawImage(loaded.near, x / 2, y / 2, w / 2, h / 2, left, low, ...size)
    }
    return { sharp: box(left, top, ...size), soft: box(left, low, ...size) }
  })
  ctx.drawImage(art.practical(), PAD, LIGHTS_Y + PAD, 128, 128)
  ctx.drawImage(art.phone(), CELL + PAD, LIGHTS_Y + PAD, 128, 128)
  // The phone itself, in the middle of its glow.
  ctx.fillStyle = VIEW.phone
  ctx.fillRect(CELL + PAD + 57, LIGHTS_Y + PAD + 53, 14, 22)
  return {
    canvas,
    cells,
    lamp: box(PAD, LIGHTS_Y + PAD, 128, 128),
    phone: box(CELL + PAD, LIGHTS_Y + PAD, 128, 128),
  }
}

const VERTEX = /* glsl */ `
  attribute vec3 anchor;
  attribute vec4 rect;   // left, right, top and bottom, in metres
  attribute vec4 uvBox;
  attribute vec4 look;   // blur, shade, tone, metres down to the feet
  uniform vec3 light;    // where the light of the stage comes from
  varying vec2 local;
  varying vec2 vUv;
  varying vec4 vLook;
  varying vec4 vBox;
  varying vec2 toLight;
  void main() {
    float foot = max(rect.w, look.w);
    local = vec2(mix(-rect.x, rect.y, position.x + 0.5), mix(foot, -rect.z, position.y + 0.5));
    vec2 share = vec2((local.x + rect.x) / (rect.x + rect.y), (local.y + rect.z) / (rect.z + rect.w));
    vUv = mix(uvBox.xy, uvBox.zw, share);
    vBox = vec4(min(uvBox.xy, uvBox.zw), max(uvBox.xy, uvBox.zw));
    vLook = look;
    vec4 at = viewMatrix * vec4(anchor, 1.0);
    vec3 lamp = (viewMatrix * vec4(light, 1.0)).xyz;
    // On the screen, from the head to the light, as a step in the picture of 2.5 cm.
    vec2 way = lamp.xy / max(0.5, -lamp.z) - at.xy / max(0.5, -at.z);
    way = normalize(way + vec2(0.0, 0.12)) * 0.025;
    toLight = vec2(way.x, -way.y) * (uvBox.zw - uvBox.xy) / vec2(rect.x + rect.y, rect.z + rect.w);
    at.xy += vec2(local.x, -local.y);
    gl_Position = projectionMatrix * at;
  }
`
const FRAGMENT = /* glsl */ `
  uniform sampler2D map;
  uniform vec3 body;
  uniform vec4 shades[3];
  uniform vec3 rims[2];
  varying vec2 local;
  varying vec2 vUv;
  varying vec4 vLook;
  varying vec4 vBox;
  varying vec2 toLight;
  vec4 look(vec2 at, float blur) {
    // Read before the test: inside a branch the size of a pixel is unknown at the edge.
    vec4 color = texture2D(map, at, blur);
    vec2 inside = step(vBox.xy, at) * step(at, vBox.zw);
    return color * inside.x * inside.y;
  }
  void main() {
    float blur = max(0.0, vLook.x - 1.0) * 2.0;
    vec4 color = look(vUv, blur);
    if (vLook.y >= 0.0) {
      // The light on the crowd, by the distance from the stage.
      vec4 shade = vLook.y < 0.5
        ? mix(shades[0], shades[1], vLook.y * 2.0)
        : mix(shades[1], shades[2], vLook.y * 2.0 - 1.0);
      color.rgb = mix(color.rgb, shade.rgb * color.a, shade.a) * vLook.z;
      // The edge towards the stage shines.
      float edge = color.a * (1.0 - look(vUv + toLight * (1.0 + vLook.x), blur).a);
      vec3 rim = mix(rims[0], rims[1], vLook.y);
      color.rgb += rim * edge * mix(0.14, 0.08, vLook.y) * vLook.z;
      // Standing people have a dark body under the cut-out.
      if (vLook.w > 0.0) {
        float torso = smoothstep(0.24, 0.17, abs(local.x)) * step(0.2, local.y);
        color += vec4(body, 1.0) * torso * (1.0 - color.a);
      }
    }
    gl_FragColor = color;
  }
`
const STRIDE = 15

/** A number of faces that all use one texture. */
function createFaces(capacity: number, map: Texture, order: number) {
  const plane = new PlaneGeometry(1, 1)
  const geometry = new InstancedBufferGeometry()
  geometry.index = plane.index
  geometry.setAttribute('position', plane.getAttribute('position'))
  const data = new Float32Array(capacity * STRIDE)
  const buffer = new InstancedInterleavedBuffer(data, STRIDE)
  buffer.setUsage(DynamicDrawUsage)
  for (const [name, size, offset] of [
    ['anchor', 3, 0],
    ['rect', 4, 3],
    ['uvBox', 4, 7],
    ['look', 4, 11],
  ] as const) {
    geometry.setAttribute(name, new InterleavedBufferAttribute(buffer, size, offset))
  }
  const shades = VIEW.crowdShade.map((text) => {
    const [r, g, b, a] = text.match(/[\d.]+/g)!.map(Number) as [number, number, number, number]
    return [r / 255, g / 255, b / 255, a]
  })
  const material = new ShaderMaterial({
    ...OVER,
    uniforms: {
      map: { value: map },
      body: { value: new Color(VIEW.body) },
      shades: { value: shades.flat() },
      rims: { value: SCENE.rim.map((color) => new Color(color)) },
      light: { value: new Vector3(...toWorld([0, -4, 9])) },
    },
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
  })
  const mesh = new Mesh(geometry, material)
  mesh.frustumCulled = false
  mesh.renderOrder = order
  geometry.instanceCount = 0
  return {
    mesh,
    material,
    write(sprites: Sprite[], boxOf: (sprite: Sprite) => UvBox) {
      const count = Math.min(sprites.length, capacity)
      for (let i = 0, o = 0; i < count; i++, o += STRIDE) {
        const s = sprites[i]!
        const [u0, v0, u1, v1] = boxOf(s)
        // [x, y, z] of the venue is [x, z, y] in WebGL.
        data[o] = s.x
        data[o + 1] = s.z
        data[o + 2] = s.y
        data[o + 3] = s.left
        data[o + 4] = s.right
        data[o + 5] = s.top
        data[o + 6] = s.bottom
        data[o + 7] = s.flip ? u1 : u0
        data[o + 8] = v0
        data[o + 9] = s.flip ? u0 : u1
        data[o + 10] = v1
        data[o + 11] = s.blur
        data[o + 12] = s.cell < 0 ? -1 : s.shade // lights have no shade
        data[o + 13] = s.tone
        data[o + 14] = s.body
      }
      geometry.instanceCount = count
      buffer.clearUpdateRanges()
      buffer.addUpdateRange(0, count * STRIDE)
      buffer.needsUpdate = true
    },
  }
}

export function createPeopleSprites(
  pictures: VenueEngine['pictures'],
  capacity: number,
  orders: readonly [far: number, near: number],
) {
  const { canvas, cells, lamp, phone } = makePeopleSheet(pictures)
  const texture = createSheetTexture(canvas)
  const [far, near] = orders.map((order) => createFaces(capacity, texture, order)) as [
    ReturnType<typeof createFaces>,
    ReturnType<typeof createFaces>,
  ]
  const boxOf = ({ cell, blur }: Sprite) =>
    cell === -1 ? lamp : cell === -2 ? phone : blur ? cells[cell]!.soft : cells[cell]!.sharp
  return {
    meshes: [far.mesh, near.mesh],
    /** The furthest first. Those beyond the limit are drawn before the stage. */
    write(sprites: Sprite[], limit: number) {
      let split = sprites.findIndex((sprite) => sprite.depth <= limit)
      if (split < 0) split = sprites.length
      far.write(sprites.slice(0, split), boxOf)
      near.write(sprites.slice(split), boxOf)
    },
  }
}

/** Of the size of band.webp; from the nearest seat a member is smaller than that on the screen. */
const BAND_SHARP = 0.5

/** The band, on planes where each member stands. */
export function createBandSprites(
  sheet: HTMLImageElement | undefined,
  band: BandMember[],
  order: number,
) {
  const { canvas, boxes } = createAtlas(
    Object.fromEntries(
      band.map(({ role }) => {
        const { x, y, w, h } = BAND_CELLS[role]
        const { canvas: cell, ctx } = createSheet(
          Math.round(w * BAND_SHARP),
          Math.round(h * BAND_SHARP),
        )
        if (sheet) ctx.drawImage(sheet, x, y, w, h, 0, 0, cell.width, cell.height)
        return [role, cell]
      }),
    ),
    640,
  )
  const faces = createFaces(band.length, createSheetTexture(canvas), order)
  faces.material.depthTest = false // drawn right after the stage; only the floor could cut it
  const members = band.map(({ role, x, y, z }) => {
    const { footX, footY, w, h, ppm } = BAND_CELLS[role]
    const sides = {
      left: footX / ppm,
      right: (w - footX) / ppm,
      top: footY / ppm,
      bottom: (h - footY) / ppm,
    }
    const plain = { cell: -1, flip: false, blur: 0, shade: 0, tone: 1, body: 0 }
    const sprite: Sprite = { x, y, z, depth: 0, ...sides, ...plain }
    return { sprite, box: boxes[role]! }
  })
  const boxOf = new Map(members.map(({ sprite, box }) => [sprite, box]))
  const sprites = members.map(({ sprite }) => sprite)
  return {
    mesh: faces.mesh,
    /** Sorts them for a camera, the furthest first. */
    look(depthOf: (x: number, y: number) => number) {
      for (const sprite of sprites) sprite.depth = depthOf(sprite.x, sprite.y)
      sprites.sort((a, b) => b.depth - a.depth)
      faces.write(sprites, (sprite) => boxOf.get(sprite)!)
    },
  }
}
