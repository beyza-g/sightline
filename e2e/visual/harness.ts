// Runs in the browser: draws one camera.
import geometry from '../../design/venue-geometry.json'
import { venueImageUrls } from '../../src/assets/venue'
import { createVenueEngine, type VenueGeometry } from '../../src/engine'
import { TERRACE_COLORS } from '../../src/engine/render/palette'
import '../../src/styles/fonts.css'
import type { Camera, MapCamera, PlaceRef } from './cameras'

const SIZES = { view: [800, 560], plan: [168, 124] } as const

type Engine = ReturnType<typeof createVenueEngine>

async function createEngine() {
  // The app's own faces. The text picks the subsets to load.
  const faces = await document.fonts.load('600 14px Archivo', 'Aa0 ğİş₺ ←→')
  if (!faces.length) throw new Error('Archivo did not load')
  // A missing image would be skipped by the engine, so decode them all first.
  await Promise.all(
    Object.values(venueImageUrls).map((src) => {
      const image = new Image()
      image.src = src
      return image.decode()
    }),
  )
  const engine = createVenueEngine(geometry as unknown as VenueGeometry)
  engine.loadImages(venueImageUrls)
  await new Promise<void>((done) => engine.whenReady(done))
  return engine
}

const engine = createEngine()

const nextFrame = () => new Promise((done) => requestAnimationFrame(done))

const findSeat = (engine: Engine, id: string) => engine.allSeats.find((s) => s.id === id)!

const resolvePlace = (engine: Engine, ref: PlaceRef) =>
  'standing' in ref
    ? engine.standingGroup(...ref.standing)
    : engine.fitGroup(findSeat(engine, ref.seat), ref.size)!

async function renderMap(engine: Engine, camera: MapCamera, canvas: HTMLCanvasElement) {
  const ignore = () => {}
  const map = new engine.MapView(canvas, { section: ignore, pick: ignore, fail: ignore })
  map.set({
    sectionId: camera.sectionId ?? null,
    selection: camera.place ? resolvePlace(engine, camera.place) : null,
    groupSize: camera.hover?.size ?? 2,
    insets: {
      left: 0,
      right: camera.insetRight ?? 0,
      top: camera.suggestions?.insetTop ?? 0,
      bottom: camera.suggestions?.insetBottom ?? 0,
    },
    suggested: camera.suggestions && {
      groups: engine.recommend(camera.suggestions.size).map(({ group }) => group),
      active: camera.suggestions.active ?? 0,
      drawn: camera.suggestions.drawn,
    },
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
  map.destroy()
  return url
}

async function render(engine: Engine, camera: Camera) {
  const [width, height] =
    camera.kind === 'map' ? camera.size : (camera.whole ?? camera.box ?? SIZES[camera.kind])
  const canvas = document.createElement('canvas')
  canvas.style.cssText = `display:block;width:${width}px;height:${height}px`
  document.body.replaceChildren(canvas)
  if (camera.kind === 'map') return renderMap(engine, camera, canvas)

  const place = resolvePlace(engine, camera.place)

  if (camera.kind === 'plan') {
    engine.drawPlan(canvas, place)
    return canvas.toDataURL()
  }
  const view = new engine.SeatView(canvas, {
    wholeStage: !!camera.whole,
    centred: camera.centred,
    reach:
      camera.beside &&
      engine.sharedReach([place, ...camera.beside.map((ref) => resolvePlace(engine, ref))]),
  })
  view.setCovered({ bottom: camera.coveredBottom })
  view.setShowLines(!!camera.lines)
  view.go(place)
  await nextFrame()
  await nextFrame()
  const url = canvas.toDataURL()
  view.destroy()
  return url
}

/** Every channel of a "#rrggbb" colour, raised by `levels`. */
const lift = (hex: string, levels: number) =>
  `#${[1, 3, 5]
    .map((i) => Math.min(255, parseInt(hex.slice(i, i + 2), 16) + levels))
    .map((value) => value.toString(16).padStart(2, '0'))
    .join('')}`

declare global {
  interface Window {
    renderCamera: (camera: Camera) => Promise<string>
    /** For the sensitivity test: the map draws its terraces lighter from now on. */
    liftTerraces: (levels: number) => void
  }
}

window.renderCamera = async (camera) => render(await engine, camera)

window.liftTerraces = (levels) => {
  for (const colors of Object.values(TERRACE_COLORS)) {
    colors[0] = lift(colors[0], levels)
    colors[1] = lift(colors[1], levels)
  }
}
