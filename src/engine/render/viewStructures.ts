// What stands between a seat and the stage: roof, towers, side screens and the sound desk. The boxes
// are those of lineOfSight, so the picture and the chips agree. Everything here is opaque, or drawn
// with plain transparency, because it is also kept as a separate layer (view.ts).
import type { Images } from '../images'
import { lerp } from '../math'
import type { LinkedGeometry } from '../types'
import { VIEW } from './palette'
import { NEAR, type Vec2 } from './project3d'
import type { DepthItem, Shot } from './shot'
import type { StageArt } from './stageArt'
import type { Head } from './viewCrowd'
import { STAGE_TEXTURES } from './viewStage'

const LATTICE_STEPS = 16

export function createStructures(
  geometry: LinkedGeometry,
  images: Images,
  art: StageArt,
  drawHead: (shot: Shot, head: Head, phoneGlow: HTMLCanvasElement) => void,
) {
  const { desk, roof } = geometry

  function roofItem(shot: Shot): DepthItem {
    const { cam, depthOf, drawTexturedQuad } = shot
    const [x0, x1] = roof.x
    const [z0, z1] = roof.z
    return [
      depthOf(0, 0) - 0.1,
      () => {
        const { stage } = images.loaded
        drawTexturedQuad(
          stage,
          ...STAGE_TEXTURES.roofBeam,
          [x0, 0, z1],
          [x1, 0, z1],
          [x1, 0, z0],
          [x0, 0, z0],
          10,
          1,
        )
        if (cam.x < x0) {
          drawTexturedQuad(
            stage,
            ...STAGE_TEXTURES.roofSide,
            [x0, -9, z1],
            [x0, 0, z1],
            [x0, 0, z0],
            [x0, -9, z0],
            5,
            1,
          )
        }
        if (cam.x > x1) {
          drawTexturedQuad(
            stage,
            ...STAGE_TEXTURES.roofSide,
            [x1, 0, z1],
            [x1, -9, z1],
            [x1, -9, z0],
            [x1, 0, z0],
            5,
            1,
          )
        }
      },
    ]
  }

  /** One face of a truss tower. */
  function drawLattice(shot: Shot, A: Vec2, B: Vec2, z0: number, z1: number) {
    const { ctx, lensHeight, fillPoly, toCamera, toScreen, drawSegment } = shot
    fillPoly(
      [
        [...A, z0],
        [...B, z0],
        [...B, z1],
        [...A, z1],
      ],
      VIEW.tower,
    )
    ctx.lineWidth = Math.max(1, lensHeight / 620)
    ctx.strokeStyle = VIEW.truss
    ctx.beginPath()
    for (let i = 0; i <= LATTICE_STEPS; i++) {
      const at = toCamera([...(i % 2 ? B : A), lerp(z0, z1, i / LATTICE_STEPS)])
      if (at[1] < NEAR) return
      const [x, y] = toScreen(at)
      if (i) ctx.lineTo(x, y)
      else ctx.moveTo(x, y)
    }
    ctx.stroke()
    ctx.strokeStyle = VIEW.trussEdge
    for (const corner of [A, B]) drawSegment([...corner, z0], [...corner, z1])
  }

  function towerItems(shot: Shot): DepthItem[] {
    const { cam, depthOf } = shot
    return geometry.towers.map((tower) => {
      const [a, b] = tower.x
      const [c, d] = tower.y
      return [
        depthOf((a + b) / 2, (c + d) / 2),
        () => {
          if (cam.x < a) drawLattice(shot, [a, c], [a, d], ...tower.z)
          if (cam.x > b) drawLattice(shot, [b, c], [b, d], ...tower.z)
          if (cam.y > d) drawLattice(shot, [a, d], [b, d], ...tower.z)
        },
      ]
    })
  }

  function screenItems(shot: Shot): DepthItem[] {
    const { ctx, cam, lensHeight, depthOf, fillPoly, drawTexturedQuad, drawSegment } = shot
    return geometry.screens.map((screen) => {
      const [a, b] = screen.x
      const y = screen.y
      const [c, d] = screen.z
      const side = (x: number) =>
        fillPoly(
          [
            [x, y - 0.2, c],
            [x, y + 0.2, c],
            [x, y + 0.2, d],
            [x, y - 0.2, d],
          ],
          VIEW.screenSide,
        )
      return [
        depthOf((a + b) / 2, y),
        () => {
          fillPoly(
            [
              [a - 0.12, y, c - 0.12],
              [b + 0.12, y, c - 0.12],
              [b + 0.12, y, d + 0.12],
              [a - 0.12, y, d + 0.12],
            ],
            VIEW.screenFrame,
          )
          if (cam.y > y + 0.05) {
            drawTexturedQuad(
              art.feed(),
              1,
              1,
              618,
              658,
              [a, y, d],
              [b, y, d],
              [b, y, c],
              [a, y, c],
              6,
              3,
            )
          }
          if (cam.x < a) side(a)
          if (cam.x > b) side(b)
          if (cam.y <= y + 0.05) {
            ctx.strokeStyle = VIEW.screenBack
            ctx.lineWidth = Math.max(1, lensHeight / 700)
            for (let i = 1; i < 5; i++) {
              drawSegment([lerp(a, b, i / 5), y, c], [lerp(a, b, i / 5), y, d])
              drawSegment([a, y, lerp(c, d, i / 5)], [b, y, lerp(c, d, i / 5)])
            }
          }
        },
      ]
    })
  }

  function deskItem(shot: Shot): DepthItem {
    const { ctx, cam, lensHeight, depthOf, pixelsAt, project, toCamera, toScreen } = shot
    const { fillPoly, drawSegment, drawTexturedQuad } = shot
    const [x0, x1] = desk.x
    const [y0, y1] = desk.y
    /** The two boxes of the desk, console and canopy: [front, side, top] colours. */
    const drawBox = (z0: number, z1: number, [front, side, top]: readonly string[]) => {
      const flat = (z: number, fill: string) =>
        fillPoly(
          [
            [x0, y0, z],
            [x1, y0, z],
            [x1, y1, z],
            [x0, y1, z],
          ],
          fill,
        )
      const end = (x: number) =>
        fillPoly(
          [
            [x, y0, z0],
            [x, y1, z0],
            [x, y1, z1],
            [x, y0, z1],
          ],
          side!,
        )
      if (cam.eye > z1) flat(z1, top!)
      if (cam.eye < z0) flat(z0, VIEW.deskUnder)
      if (cam.x < x0) end(x0)
      if (cam.x > x1) end(x1)
      // A little light from below the canopy falls on the upper part of the front.
      const [, upper] = project([0, y1, z1])
      const [, lower] = project([0, y1, z0])
      const fade = ctx.createLinearGradient(0, upper, 0, Math.max(lower, upper + 1))
      fade.addColorStop(0, front!)
      fade.addColorStop(1, VIEW.deskFoot)
      fillPoly(
        [
          [x0, y1, z0],
          [x1, y1, z0],
          [x1, y1, z1],
          [x0, y1, z1],
        ],
        fade,
      )
    }
    const drawPosts = (y: number) => {
      ctx.strokeStyle = VIEW.deskPost
      for (const x of [x0, x1]) {
        const d = depthOf(x, y)
        if (d < NEAR) continue
        ctx.lineWidth = Math.max(1, pixelsAt(d) * 0.06)
        drawSegment([x, y, 0], [x, y, desk.canopy[0]])
      }
    }
    return [
      depthOf(cam.x > x1 ? x1 : cam.x < x0 ? x0 : cam.x, y1),
      () => {
        drawPosts(y0)
        if (cam.y > y0) {
          drawTexturedQuad(
            images.loaded.desk,
            0,
            0,
            900,
            269,
            [x0 + 0.15, 11.6, 1.62],
            [x1 - 0.15, 11.6, 1.62],
            [x1 - 0.15, 11.9, 0.85],
            [x0 + 0.15, 11.9, 0.85],
            6,
            1,
          )
          // Dimmed: the screens of the desk must not compete with the stage.
          fillPoly(
            [
              [x0 + 0.15, 11.6, 1.62],
              [x1 - 0.15, 11.6, 1.62],
              [x1 - 0.15, 11.9, 0.85],
              [x0 + 0.15, 11.9, 0.85],
            ],
            VIEW.deskDim,
          )
        }
        for (const [x, y, sprite] of [
          [-1.7, 12.6, 7],
          [0.15, 12.8, 0],
          [1.75, 12.5, 6],
        ] as const) {
          const at = toCamera([x, y, desk.crew[1] - 0.06])
          if (at[1] <= 0.7) continue
          const [screenX, screenY] = toScreen(at)
          drawHead(
            shot,
            {
              depth: at[1],
              x: screenX,
              y: screenY,
              scale: pixelsAt(at[1]),
              sprite,
              flip: x > 0,
              shade: 1,
            },
            art.phone(),
          )
        }
        drawBox(0, desk.console[1], VIEW.deskConsole)
        // The seams of the panels at the back of the console.
        ctx.strokeStyle = VIEW.deskSeam
        ctx.lineWidth = Math.max(1, lensHeight / 700)
        for (let i = 1; i < 4; i++) {
          const x = lerp(x0, x1, i / 4)
          drawSegment([x, y1, 0], [x, y1, desk.console[1]])
        }
        ctx.strokeStyle = VIEW.deskEdge
        ctx.lineWidth = Math.max(1, lensHeight / 520)
        drawSegment([x0, y1, desk.console[1]], [x1, y1, desk.console[1]])
        drawPosts(y1)
        drawBox(desk.canopy[0], desk.canopy[1], VIEW.deskCanopy)
        ctx.strokeStyle = VIEW.canopyEdge
        for (const y of [y0, y1]) {
          drawSegment([x0, y, desk.canopy[1]], [x1, y, desk.canopy[1]])
        }
        // The working light under the canopy.
        ctx.strokeStyle = VIEW.deskLight
        ctx.lineWidth = Math.max(1, lensHeight / 420)
        drawSegment([x0 + 0.3, y1, desk.canopy[0]], [x1 - 0.3, y1, desk.canopy[0]])
      },
    ]
  }

  return (shot: Shot): DepthItem[] => [
    roofItem(shot),
    ...towerItems(shot),
    ...screenItems(shot),
    deskItem(shot),
  ]
}
