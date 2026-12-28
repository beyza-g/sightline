// The materials. Colours are the finished colours of the 2D view, so nothing is lit or tone mapped,
// and light is added in the same space as on a 2D canvas.
import {
  AddEquation,
  CustomBlending,
  DoubleSide,
  LinearMipmapLinearFilter,
  MeshBasicMaterial,
  NoBlending,
  NormalBlending,
  OneFactor,
  OneMinusSrcAlphaFactor,
  OneMinusSrcColorFactor,
  Texture,
  type MaterialParameters,
} from 'three'

import { makeCanvas } from '@/engine/images'

/**
 * Everything counts as transparent, so that renderOrder alone gives the order: the 2D view draws
 * from back to front as well. Only solids write the depth.
 */
export const SOLID: MaterialParameters = { transparent: true, blending: NoBlending }

const premultiplied: MaterialParameters = {
  transparent: true,
  depthWrite: false,
  blending: CustomBlending,
  blendEquation: AddEquation,
  blendSrc: OneFactor,
  premultipliedAlpha: true,
}
/** As "source-over", "lighter" and "screen" of a 2D canvas. */
export const OVER: MaterialParameters = { ...premultiplied, blendDst: OneMinusSrcAlphaFactor }
export const ADD: MaterialParameters = { ...premultiplied, blendDst: OneFactor }
export const SCREEN: MaterialParameters = { ...premultiplied, blendDst: OneMinusSrcColorFactor }

export const createSolid = () => new MeshBasicMaterial({ vertexColors: true, ...SOLID })

export const createPicture = (map: Texture, how: MaterialParameters = SOLID) =>
  new MeshBasicMaterial({ map, side: DoubleSide, ...how })

export const createScrim = (opacity: number) =>
  new MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    blending: NormalBlending,
    opacity,
    depthWrite: false,
  })

/**
 * A canvas to put a texture together on. It is kept in main memory: the texture is the only copy
 * that the graphics card needs.
 */
export function createSheet(width: number, height: number) {
  const canvas = makeCanvas(width, height)
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  ctx.imageSmoothingQuality = 'high'
  return { canvas, ctx }
}

/** The texture of a sheet that is used once: its pixels are given back after the upload. */
export function createSheetTexture(canvas: HTMLCanvasElement) {
  const texture = createTexture(canvas)
  texture.onUpdate = () => {
    canvas.width = canvas.height = 0
  }
  return texture
}

/** A picture with its first row at the top: v runs down, as in the pixels. */
export function createTexture(image: HTMLCanvasElement | HTMLImageElement, mips = true) {
  const texture = new Texture(image)
  texture.flipY = false
  texture.premultiplyAlpha = true
  if (mips) {
    texture.generateMipmaps = true
    texture.minFilter = LinearMipmapLinearFilter
    texture.anisotropy = 4
  } else texture.generateMipmaps = false
  texture.needsUpdate = true
  return texture
}
