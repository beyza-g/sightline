// The stage with its LED wall, light, haze and band, as in render/viewStage.ts.
import {
  BufferGeometry,
  Float32BufferAttribute,
  Mesh,
  type Material,
  type MaterialParameters,
  type Texture,
} from 'three'

import type { VenueEngine } from '@/engine'
import { makeCanvas } from '@/engine/images'
import { clamp } from '@/engine/math'
import { RISER, placeBand } from '@/engine/render/band'
import { LED_HEIGHT, LED_WIDTH, drawLed } from '@/engine/render/led'
import { VIEW } from '@/engine/render/palette'
import type { Vec3 } from '@/engine/render/project3d'
import { viewLens, type ViewCamera } from '@/engine/render/shot'
import { LED_TOP, SKY_BEAMS, STAGE_BEAMS, STAGE_TEXTURES } from '@/engine/render/viewStage'
import { MeshBuilder } from './builder'
import { toWorld } from './camera'
import { createBeams, createGlows, createLightAtlas, type UvBox } from './lights'
import { ADD, createPicture, createSheet, createTexture, SCREEN } from './materials'
import { ORDER } from './order'
import { createBandSprites } from './sprites'

/** A picture on four corners, clockwise from its top left. */
export function pictureGeometry(corners: readonly Vec3[], [u0, v0, u1, v1]: UvBox) {
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(corners.flatMap(toWorld), 3))
  geometry.setAttribute('uv', new Float32BufferAttribute([u0, v0, u1, v0, u1, v1, u0, v1], 2))
  geometry.setIndex([0, 1, 2, 0, 2, 3])
  return geometry
}

const WHOLE: UvBox = [0, 0, 1, 1]

export function createStage(
  { geometry, pictures }: Pick<VenueEngine, 'geometry' | 'pictures'>,
  solid: Material,
) {
  const { art, loaded } = pictures
  const [left, right] = geometry.stage.x
  const [stageBack, front] = geometry.stage.y
  const floor = geometry.stage.z as number
  const wallY = geometry.backdrop.y
  const ceiling = geometry.roof.z[0]
  const meshes: Mesh[] = []
  const add = (shape: BufferGeometry, material: Material, order: number) => {
    const mesh = new Mesh(shape, material)
    mesh.renderOrder = order
    meshes.push(mesh)
    return mesh
  }
  const picture = (
    map: Texture,
    corners: Vec3[],
    uv: UvBox,
    order: number,
    how?: MaterialParameters,
  ) => add(pictureGeometry(corners, uv), createPicture(map, how), order)

  // The LED wall, which is drawn again while it plays.
  const { canvas: wall, ctx: wallContext } = createSheet(LED_WIDTH, LED_HEIGHT)
  wallContext.drawImage(art.led(), 0, 0)
  let shownPhase = 0
  const wallTexture = createTexture(wall)
  picture(
    wallTexture,
    [
      [left, wallY, LED_TOP],
      [right, wallY, LED_TOP],
      [right, wallY, floor],
      [left, wallY, floor],
    ],
    WHOLE,
    ORDER.stage,
  )

  // Ceiling and hanging lights, from the photo.
  const photo = createTexture(loaded.stage ?? makeCanvas(1, 1))
  const part = ([x, y, w, h]: readonly [number, number, number, number]): UvBox => {
    const { width, height } = loaded.stage ?? { width: 1, height: 1 }
    return [x / width, y / height, (x + w) / width, (y + h) / height]
  }
  picture(
    photo,
    [
      [left, 0, ceiling],
      [right, 0, ceiling],
      [right, wallY, ceiling],
      [left, wallY, ceiling],
    ],
    part(STAGE_TEXTURES.ceiling),
    ORDER.stage,
  )
  picture(
    photo,
    [
      [-8.6, -5, 10.6],
      [8.6, -5, 10.6],
      [8.6, -5, 9.1],
      [-8.6, -5, 9.1],
    ],
    part(STAGE_TEXTURES.hangingLights),
    ORDER.stageLight,
    SCREEN,
  )

  const box = new MeshBuilder().quad(
    [
      [left, wallY, LED_TOP],
      [right, wallY, LED_TOP],
      [right, wallY, ceiling],
      [left, wallY, ceiling],
    ],
    [0, 1, 0],
    VIEW.stageHeader,
  )
  // The floor: the wall is mirrored at the back, and the front is in the warm light.
  const tones = VIEW.stageFloor
  tones.slice(1).forEach((tone, i) => {
    const [y0, y1] = [i, i + 1].map((n) => stageBack + ((front - stageBack) * n) / 3) as [
      number,
      number,
    ]
    box.quad(
      [
        [left, y0, floor],
        [right, y0, floor],
        [right, y1, floor],
        [left, y1, floor],
      ],
      [0, 0, 1],
      [tones[i]!, tones[i]!, tone, tone],
    )
  })
  add(box.build(), solid, ORDER.stage)

  // The side walls are cloth: seen from inside only, and a tower behind one shows through, because
  // it can hide the stage from the other side.
  const [deep, open] = VIEW.stageSide
  const cloth = new MeshBuilder()
  for (const [x, facing] of [
    [left, 1],
    [right, -1],
  ] as const) {
    cloth.quad(
      [
        [x, wallY, floor],
        [x, front, floor],
        [x, front, ceiling],
        [x, wallY, ceiling],
      ],
      [facing, 0, 0],
      [deep, open, open, deep],
    )
  }
  const clothMaterial = solid.clone()
  clothMaterial.depthWrite = false
  add(cloth.build(), clothMaterial, ORDER.stage)

  const top = floor + RISER.height
  const [riserFront, riserSide, riserTop] = VIEW.riser
  add(
    new MeshBuilder()
      .box(
        { x: [...RISER.x], y: [RISER.y - RISER.depth, RISER.y], z: [floor, top] },
        { top: riserTop, side: riserSide, front: riserFront },
      )
      .build(),
    solid,
    ORDER.riser,
  )

  const base = new MeshBuilder()
    .box(
      { x: [left, right], y: [stageBack, front], z: [0, floor - 0.01] },
      { top: VIEW.stageBase, side: VIEW.stageBase },
    )
    .box(
      { x: [left, right], y: [front, front + 0.03], z: [floor - 0.07, floor] },
      { top: VIEW.stageEdge, side: VIEW.stageEdge },
    )
  for (const x of [-8.2, -2.9, 2.9, 8.2]) {
    base.box(
      { x: [x - 0.42, x + 0.42], y: [-0.7, -0.4], z: [floor, floor + 0.38] },
      { top: VIEW.monitor, side: VIEW.monitor },
    )
  }
  add(base.build(), solid, ORDER.stageFront)

  const atlas = createLightAtlas(art)
  // The pool of warm light lies on the floor.
  const pool = 8.5
  const poolV = (y: number) => (y + 4 + pool) / (2 * pool)
  picture(
    createTexture(art.key()),
    [
      [-pool, wallY, floor + 0.01],
      [pool, wallY, floor + 0.01],
      [pool, front, floor + 0.01],
      [-pool, front, floor + 0.01],
    ],
    [0, poolV(wallY), 1, poolV(front)],
    ORDER.stageLight,
    ADD,
  )

  const glows = [
    createGlows(
      atlas,
      [{ picture: 'spill', at: [0, -6, 6], reach: 21, squash: 0.72 }],
      ADD,
      ORDER.spill,
    ),
    createGlows(
      atlas,
      STAGE_BEAMS.map(([x]) => ({ picture: 'lamp', at: [x, -0.7, 10.6], reach: 0.75 })),
      ADD,
      ORDER.lamps,
      true, // the front of the roof hides them from high seats
    ),
    createGlows(
      atlas,
      [
        { picture: 'coolHaze', at: [-3.5, -5, 6.6], reach: 13, squash: 0.46, alpha: 0.3 },
        { picture: 'coolHaze', at: [5, -4, 8.2], reach: 12, squash: 0.42, alpha: 0.26 },
        { picture: 'warmHaze', at: [0.5, -6, 2.6], reach: 11.5, squash: 0.2, alpha: 0.6 },
      ],
      SCREEN,
      ORDER.haze,
    ),
    createGlows(
      atlas,
      [
        {
          picture: 'warmHaze',
          at: [-1.5, -2.2, floor + 0.35],
          reach: 9.5,
          squash: 0.1,
          alpha: 0.6,
        },
      ],
      SCREEN,
      ORDER.fog,
    ),
    createBeams(
      atlas,
      SKY_BEAMS.map(([x, toX, y, z, half, color, alpha]) => ({
        picture: color,
        from: [x, -0.8, 11],
        to: [toX, y, z],
        half,
        alpha,
      })),
      ADD,
      ORDER.beams,
    ),
  ]
  const beams = createBeams(
    atlas,
    STAGE_BEAMS.map(([x, to, half, color, alpha]) => ({
      picture: color,
      from: [x, -1, 10.7],
      to: [to, -6, floor - 0.6],
      half,
      alpha,
    })),
    ADD,
    ORDER.beams,
  )
  meshes.push(...glows.map(({ mesh }) => mesh), beams.mesh)

  const screenGlows = geometry.screens.map(({ x, y, z }) =>
    createGlows(
      atlas,
      [{ picture: 'screenSpill', at: [(x[0] + x[1]) / 2, y, (z[0] + z[1]) / 2], reach: 7 }],
      ADD,
      ORDER.screenGlow,
    ),
  )
  meshes.push(...screenGlows.map(({ mesh }) => mesh))

  const band = createBandSprites(loaded.band, placeBand(geometry), ORDER.band)
  meshes.push(band.mesh)

  return {
    meshes,
    look(cam: ViewCamera, width: number, height: number, phase: number) {
      const { forwardX, forwardY, rightX } = viewLens(width, height, cam)
      band.look((x, y) => x * forwardX + y * forwardY)
      // The ten beams stand in one row. From the side they are behind each other, and their light
      // would add up to a white bar, so each gets weaker as the row closes up.
      beams.strength.value = 0.26 + 0.74 * clamp((Math.abs(rightX) - 0.15) / 0.6, 0, 1)
      // The picture of a side screen shines to the front only.
      geometry.screens.forEach(({ y }, i) => (screenGlows[i]!.mesh.visible = cam.y > y + 0.05))
      if (phase !== shownPhase) {
        drawLed(wallContext, phase)
        wallTexture.needsUpdate = true
        shownPhase = phase
      }
    },
  }
}
