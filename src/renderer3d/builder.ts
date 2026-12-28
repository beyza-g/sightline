// Flat faces in venue metres, collected into one geometry with a colour per face.
import { BufferAttribute, BufferGeometry, Color, Vector3 } from 'three'

import type { Vec3 } from '@/engine/render/project3d'
import type { Box } from '@/engine'
import { toWorld } from './camera'

/** The sides of a box: below and above in z, stage side and audience side in y, left and right in x. */
export interface BoxColors {
  top: string
  side: string
  /** Towards the audience. Default: side. */
  front?: string
}

export class MeshBuilder {
  private readonly positions: number[] = []
  private readonly normals: number[] = []
  private readonly colors: number[] = []
  private readonly color = new Color()

  /** A flat four-sided face that is seen from the side of `facing`. */
  quad(points: readonly [Vec3, Vec3, Vec3, Vec3], facing: Vec3, color: string) {
    const [a, b, c, d] = points.map((p) => new Vector3(...toWorld(p))) as [
      Vector3,
      Vector3,
      Vector3,
      Vector3,
    ]
    const normal = c.clone().sub(a).cross(d.clone().sub(b)).normalize()
    const turned = normal.dot(new Vector3(...toWorld(facing))) < 0
    if (turned) normal.negate()
    this.color.set(color)
    for (const p of turned ? [a, c, b, a, d, c] : [a, b, c, a, c, d]) {
      this.positions.push(p.x, p.y, p.z)
      this.normals.push(normal.x, normal.y, normal.z)
      this.colors.push(this.color.r, this.color.g, this.color.b)
    }
    return this
  }

  box({ x: [x0, x1], y: [y0, y1], z: [z0, z1] }: Box, { top, side, front = side }: BoxColors) {
    const wallX = (x: number, out: number) =>
      this.quad(
        [
          [x, y0, z0],
          [x, y1, z0],
          [x, y1, z1],
          [x, y0, z1],
        ],
        [out, 0, 0],
        side,
      )
    const wallY = (y: number, out: number, color: string) =>
      this.quad(
        [
          [x0, y, z0],
          [x1, y, z0],
          [x1, y, z1],
          [x0, y, z1],
        ],
        [0, out, 0],
        color,
      )
    const flat = (z: number, out: number, color: string) =>
      this.quad(
        [
          [x0, y0, z],
          [x1, y0, z],
          [x1, y1, z],
          [x0, y1, z],
        ],
        [0, 0, out],
        color,
      )
    wallX(x0, -1)
    wallX(x1, 1)
    wallY(y0, -1, side)
    wallY(y1, 1, front)
    flat(z0, -1, side)
    flat(z1, 1, top)
    return this
  }

  build() {
    const geometry = new BufferGeometry()
    for (const [name, values] of [
      ['position', this.positions],
      ['normal', this.normals],
      ['color', this.colors],
    ] as const) {
      geometry.setAttribute(name, new BufferAttribute(new Float32Array(values), 3))
    }
    return geometry
  }
}
