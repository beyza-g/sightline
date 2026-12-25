// Runs in the browser: draws one camera with design/engine.js and with the port.
import geometry from '../../design/venue-geometry.json'
import { venueImageUrls } from '../../src/assets/venue'
import { createVenueEngine, type ImageUrls, type VenueGeometry } from '../../src/engine'
import { reprice } from '../../src/engine/__tests__/repriced'
import '../../src/styles/fonts.css'
import type { MapHandlers } from '../../src/engine'
import type { Camera, MapCamera, PlaceRef } from './cameras'

const originals = import.meta.glob<string>('../../design/assets/*.{jpg,webp}', {
  eager: true,
  query: '?url',
  import: 'default',
})
const original = (file: string) => originals[`../../design/assets/${file}`]!

const oracleUrls: ImageUrls = {
  heads: original('crowd-heads.webp'),
  near: original('crowd-heads-near.webp'),
  stage: original('stage-textures.jpg'),
  haze: original('stage-haze.jpg'),
  desk: original('sound-desk-screens.jpg'),
  hill: original('night-hills.webp'),
}

const SIZES = { view: [800, 560], plan: [168, 124] } as const

type Engine = ReturnType<typeof createVenueEngine>

async function createEngines() {
  // The app's own faces. The text picks the subsets to load.
  const faces = await document.fonts.load('600 14px Archivo', 'Aa0 ğİş₺ ←→')
  if (!faces.length) throw new Error('Archivo did not load')
  // A missing image would be skipped by both engines and still match, so decode them all first.
  await Promise.all(
    [...Object.values(oracleUrls), ...Object.values(venueImageUrls)].map((src) => {
      const image = new Image()
      image.src = src
      return image.decode()
    }),
  )
  const path = '/design/engine.js'
  const oracleModule = await import(/* @vite-ignore */ path)
  const data = geometry as unknown as VenueGeometry
  const prototype = oracleModule.createVenueEngine
  const oracle = prototype(reprice(prototype, data)) as Engine
  const port = createVenueEngine(data)
  oracle.loadImages(oracleUrls)
  port.loadImages(venueImageUrls)
  await Promise.all(
    [oracle, port].map((engine) => new Promise<void>((done) => engine.whenReady(done))),
  )
  return { oracle, port }
}

const engines = createEngines()

const nextFrame = () => new Promise((done) => requestAnimationFrame(done))

const findSeat = (engine: Engine, id: string) => engine.allSeats.find((s) => s.id === id)!

const resolvePlace = (engine: Engine, ref: PlaceRef) =>
  'standing' in ref
    ? engine.standingGroup(...ref.standing)
    : engine.fitGroup(findSeat(engine, ref.seat), ref.size)!

/** Label boxes of the last map, in CSS pixels, that may differ from the oracle (ADR-10). */
export interface Box {
  id: string
  x: number
  y: number
  width: number
  height: number
}
let larger: Box[] = []

async function renderMap(engine: Engine, camera: MapCamera, canvas: HTMLCanvasElement) {
  const ignore = () => {}
  const map = new engine.MapView(canvas, {
    section: ignore,
    pick: ignore,
    fail: ignore,
    soldOut: ignore, // the oracle's own; the port has no such handler
  } as MapHandlers)
  map.set({
    sectionId: camera.sectionId ?? null,
    selection: camera.place ? resolvePlace(engine, camera.place) : null,
    groupSize: camera.hover?.size ?? 2,
    insets: { left: 0, right: camera.insetRight ?? 0, top: 0, bottom: 0 },
    duration: 0,
  })
  await nextFrame()
  await nextFrame()
  if (camera.hover) {
    const seat = findSeat(engine, camera.hover.seat)
    const [x, y] = map.projection()(seat.x, seat.y, seat.z + 0.1)
    map.hover([x, y])
    await nextFrame()
    await nextFrame()
  }
  const url = canvas.toDataURL()
  // Only the port has restrictedFrom(): the labels with that extra line are larger on purpose.
  // The oracle keeps its labels elsewhere.
  larger = (map['hits']?.labels ?? []).filter(({ id }) => {
    const section = engine.sectionsById[id]
    return section && engine.restrictedFrom?.(section)
  })
  map.destroy()
  return url
}

async function render(engine: Engine, camera: Camera) {
  const [width, height] = camera.kind === 'map' ? camera.size : SIZES[camera.kind]
  const canvas = document.createElement('canvas')
  canvas.style.cssText = `display:block;width:${width}px;height:${height}px`
  document.body.replaceChildren(canvas)
  if (camera.kind === 'map') return renderMap(engine, camera, canvas)

  const place = resolvePlace(engine, camera.place)

  if (camera.kind === 'plan') {
    engine.drawPlan(canvas, place)
    return canvas.toDataURL()
  }
  const view = new engine.SeatView(canvas)
  view.setShowLines(!!camera.lines)
  view.go(place)
  await nextFrame()
  await nextFrame()
  const url = canvas.toDataURL()
  view.destroy()
  return url
}

declare global {
  interface Window {
    renderCamera: (camera: Camera) => Promise<{ oracle: string; port: string; larger: Box[] }>
  }
}

window.renderCamera = async (camera) => {
  const { oracle, port } = await engines
  const urls = { oracle: await render(oracle, camera), port: await render(port, camera) }
  return { ...urls, larger: camera.kind === 'map' ? larger : [] }
}
