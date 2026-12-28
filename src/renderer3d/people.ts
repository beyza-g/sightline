// The instanced parts: 2,012 seats, and a person in every one of them and in the standing area.
import {
  BufferGeometry,
  Color,
  InstancedMesh,
  Matrix4,
  MeshLambertMaterial,
  type Material,
  type WebGLProgramParametersWithUniforms,
} from 'three'

import type { LinkedGeometry, Person, Seat } from '@/engine'
import { placeBand } from '@/engine/render/band'
import { CATEGORY_COLORS, NIGHT } from '@/engine/render/palette'
import type { ViewCamera } from '@/engine/render/shot'
import { MeshBuilder } from './builder'
import { toWorld } from './camera'

const BAND_HEIGHT = 1.85 // metres

/** Turns a shape that faces the stage from the middle (towards -y) by an angle, and moves it. */
function place(target: Matrix4, x: number, y: number, z: number, angle: number) {
  return target.makeRotationY(angle).setPosition(...toWorld([x, y, z]))
}

/** Seats of a curved row face the middle of the stage front; those of a side section face across. */
const facingOf = ({ x, y, sectionRef }: Seat) =>
  sectionRef.shape === 'rect' ? (Math.sign(x) * Math.PI) / 2 : Math.atan2(x, y)

/** The pan and the back, 0.9 m high. White, so that the instance colour is the colour. */
function seatGeometry() {
  return new MeshBuilder()
    .box({ x: [-0.24, 0.24], y: [-0.24, 0.2], z: [0.36, 0.46] }, { top: '#fff', side: '#fff' })
    .box({ x: [-0.24, 0.24], y: [0.2, 0.28], z: [0.36, 0.9] }, { top: '#fff', side: '#fff' })
    .build()
}

/** A ring of a body: metres below the top of the head, half width, half depth. */
type Ring = readonly [down: number, halfWidth: number, halfDepth: number]
const HEAD: readonly Ring[] = [
  [0, 0, 0],
  [0.03, 0.065, 0.07],
  [0.12, 0.095, 0.105],
  [0.2, 0.07, 0.08],
  [0.25, 0.055, 0.06],
]
const SEATED: readonly Ring[] = [...HEAD, [0.3, 0.2, 0.1], [0.42, 0.24, 0.13], [0.84, 0.19, 0.13]]
const STANDING: readonly Ring[] = [
  ...HEAD,
  [0.3, 0.2, 0.1],
  [0.42, 0.24, 0.13],
  [0.9, 0.17, 0.12],
  [1.62, 0.13, 0.1],
]
const RING_SIDES = 8

/** A person from rings, the top of the head at the origin. */
function personGeometry(rings: readonly Ring[]): BufferGeometry {
  const builder = new MeshBuilder()
  const at = ([down, a, b]: Ring, i: number): [number, number, number] => {
    const angle = (i / RING_SIDES) * 2 * Math.PI
    return [Math.sin(angle) * a, Math.cos(angle) * b, -down]
  }
  for (let r = 0; r < rings.length - 1; r++) {
    for (let i = 0; i < RING_SIDES; i++) {
      const [upper, lower] = [rings[r]!, rings[r + 1]!]
      const middle = at([0, 1, 1], i + 0.5)
      builder.quad(
        [at(upper, i), at(upper, i + 1), at(lower, i + 1), at(lower, i)],
        [middle[0], middle[1], 0.01],
        '#fff',
      )
    }
  }
  return builder.build()
}

export function createSeats(seats: Seat[], material: Material) {
  const mesh = new InstancedMesh(seatGeometry(), material, seats.length)
  const matrix = new Matrix4()
  const color = new Color()
  seats.forEach((seat, i) => {
    mesh.setMatrixAt(i, place(matrix, seat.x, seat.y, seat.z, facingOf(seat)))
    const { category } = seat.sectionRef
    mesh.setColorAt(i, color.set(seat.state === 'sold' ? NIGHT.sold : CATEGORY_COLORS[category]!))
  })
  mesh.computeBoundingSphere()
  return mesh
}

/** The people that the 2D view leaves out around the camera (visibleHeads in viewCrowd.ts). */
const HIDE_NEAR = /* glsl */ `
  vec3 head = (modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
  bool hidden = -head.z < nearLimit;
  #ifdef STANDING
    hidden = hidden || (nearLimit > 0.0 && (length(head.xz) < 0.75 ||
      (-head.z < 1.7 && abs(head.x) < 0.42 && head.y > -0.02)));
  #endif
  if (hidden) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
`

export function createPeople(crowd: Person[], geometry: LinkedGeometry) {
  /** Metres; nobody is hidden at 0, for the camera of the map. */
  const nearLimit = { value: 0 }
  const materialFor = (standing: boolean) => {
    const material = new MeshLambertMaterial()
    if (standing) material.defines = { STANDING: '' }
    material.onBeforeCompile = (shader: WebGLProgramParametersWithUniforms) => {
      shader.uniforms.nearLimit = nearLimit
      shader.vertexShader = shader.vertexShader
        .replace('void main() {', 'uniform float nearLimit;\nvoid main() {')
        .replace('#include <project_vertex>', `#include <project_vertex>\n${HIDE_NEAR}`)
    }
    return material
  }
  const matrix = new Matrix4()
  const color = new Color()
  const [shade, light] = [new Color(NIGHT.crowd), new Color(NIGHT.crowdLight)]
  const isSeated = (person: Person) => 'seated' in person && !!person.seated

  const meshes = [true, false].map((seated) => {
    const people = crowd.filter((person) => isSeated(person) === seated)
    const shape = personGeometry(seated ? SEATED : STANDING)
    const mesh = new InstancedMesh(shape, materialFor(!seated), people.length)
    people.forEach((person, i) => {
      mesh.setMatrixAt(
        i,
        place(matrix, person.x, person.y, person.z, Math.atan2(person.x, person.y)),
      )
      // Some clothes are lighter, so that a row does not melt into one shape.
      mesh.setColorAt(i, color.lerpColors(shade, light, 0.12 + (person.sprite % 8) * 0.05))
    })
    mesh.computeBoundingSphere()
    return mesh
  })

  const band = placeBand(geometry)
  const performers = new InstancedMesh(
    personGeometry(STANDING),
    new MeshLambertMaterial(),
    band.length,
  )
  band.forEach(({ x, y, z }, i) => {
    performers.setMatrixAt(i, place(matrix, x, y, z + BAND_HEIGHT, 0))
    performers.setColorAt(i, color.set(NIGHT.keyLight))
  })
  performers.computeBoundingSphere()

  return {
    meshes: [...meshes, performers],
    /** Leaves out who stands in the camera; null shows everyone. */
    clearAround(cam: Pick<ViewCamera, 'nearLimit'> | null) {
      nearLimit.value = cam ? cam.nearLimit || 0.62 : 0
    },
  }
}
