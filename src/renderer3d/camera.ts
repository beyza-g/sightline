// The camera of the 2D seat view, for WebGL. It is a pinhole camera with a shifted lens: the
// picture is never tilted to fit, its centre moves instead. So the projection is written out here
// and not derived from a field of view.
import { Matrix4, Vector3, type PerspectiveCamera } from 'three'

import { NEAR, type Vec3 } from '@/engine/render/project3d'
import { viewLens, type ViewCamera } from '@/engine/render/shot'

/** The venue has z up and is left-handed. In WebGL, y is up and z points away from the stage. */
export const toWorld = ([x, y, z]: Vec3): Vec3 => [x, z, y]

export interface Pinhole {
  /** The picture, in pixels. */
  width: number
  height: number
  /** Where the camera looks at, in pixels from the top left. */
  centreX: number
  centreY: number
  /** Pixels per metre at a depth of one metre. */
  focal: number
  /** In metres of the venue. */
  position: Vec3
  right: Vec3
  up: Vec3
  /** Away from what it looks at. */
  back: Vec3
  near: number
  far: number
}

const VIEW_FAR = 140 // metres; behind it is only the night

export function viewPinhole(cam: ViewCamera, width: number, height: number): Pinhole {
  const lens = viewLens(width, height, cam)
  return {
    width,
    height,
    centreX: width / 2,
    centreY: lens.horizonY,
    focal: lens.focal,
    position: [cam.x, cam.y, cam.eye],
    right: [lens.rightX, lens.rightY, 0],
    up: [0, 0, 1],
    back: [-lens.forwardX, -lens.forwardY, 0],
    near: NEAR,
    far: VIEW_FAR,
  }
}

const axis = (v: Vec3) => new Vector3(...toWorld(v))

/** Sets the matrices. updateProjectionMatrix() would undo them, so nothing may call it. */
export function applyPinhole(camera: PerspectiveCamera, lens: Pinhole) {
  const { width, height, centreX, centreY, focal, near, far } = lens
  camera.near = near
  camera.far = far
  camera.matrixAutoUpdate = false
  camera.matrix.makeBasis(axis(lens.right), axis(lens.up), axis(lens.back))
  camera.matrix.setPosition(...toWorld(lens.position))
  camera.matrix.decompose(camera.position, camera.quaternion, camera.scale)
  camera.matrixWorldNeedsUpdate = true
  camera.updateMatrixWorld()
  camera.projectionMatrix.copy(
    new Matrix4().set(
      (2 * focal) / width,
      0,
      1 - (2 * centreX) / width,
      0,
      0,
      (2 * focal) / height,
      (2 * centreY) / height - 1,
      0,
      0,
      0,
      -(far + near) / (far - near),
      (-2 * far * near) / (far - near),
      0,
      0,
      -1,
      0,
    ),
  )
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
}
