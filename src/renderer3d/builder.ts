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
  private readonly colors: number[] = []
  private readonly color = new Color()

  /** A flat four-sided face that is seen from the side of `facing`, in one colour or one per corner. */
  quad(
    points: readonly [Vec3, Vec3, Vec3, Vec3],
    facing: Vec3,
    color: string | readonly [string, string, string, string],
  ) {
    const [a, b, c, d] = points.map((p) => new Vector3(...toWorld(p))) as [
      Vector3,
      Vector3,
      Vector3,
      Vector3,
    ]
    const normal = c.clone().sub(a).cross(d.clone().sub(b)).normalize()
    const turned = normal.dot(new Vector3(...toWorld(facing))) < 0
    if (turned) normal.negate()
    const corners = [a, b, c, d]
    for (const i of turned ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]) {
      const p = corners[i]!
      this.color.set(typeof color === 'string' ? color : color[i]!)
      this.positions.push(p.x, p.y, p.z)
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

  /** A straight bar with a square section. */
  bar(from: Vec3, to: Vec3, thickness: number, color: string) {
    const along = new Vector3(to[0] - from[0], to[1] - from[1], to[2] - from[2]).normalize()
    const other = Math.abs(along.z) > 0.9 ? new Vector3(1, 0, 0) : new Vector3(0, 0, 1)
    const u = along.clone().cross(other).normalize()
    const v = along.clone().cross(u)
    const at = (end: Vec3, i: number, j: number): Vec3 => {
      const shift = u
        .clone()
        .multiplyScalar(i)
        .addScaledVector(v, j)
        .multiplyScalar(thickness / 2)
      return [end[0] + shift.x, end[1] + shift.y, end[2] + shift.z]
    }
    for (const [i, j, k, l] of [
      [1, 1, 1, -1],
      [1, -1, -1, -1],
      [-1, -1, -1, 1],
      [-1, 1, 1, 1],
    ] as const) {
      const out = u
        .clone()
        .multiplyScalar(i + k)
        .addScaledVector(v, j + l)
      const points = [at(from, i, j), at(to, i, j), at(to, k, l), at(from, k, l)] as const
      this.quad(points, [out.x, out.y, out.z], color)
    }
    return this
  }

  build() {
    const geometry = new BufferGeometry()
    for (const [name, values] of [
      ['position', this.positions],
      ['color', this.colors],
    ] as const) {
      geometry.setAttribute(name, new BufferAttribute(new Float32Array(values), 3))
    }
    return geometry
  }
}
