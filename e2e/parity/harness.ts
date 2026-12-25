// Runs in the browser: draws one camera with design/engine.js and with the port.
import geometry from '../../design/venue-geometry.json'
import { venueImageUrls } from '../../src/assets/venue'
import { createVenueEngine, type ImageUrls, type VenueGeometry } from '../../src/engine'
import type { Camera } from './cameras'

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

// The canvases draw no text in the views and the plan, so no font has to load first.
const SIZES = { view: [800, 560], plan: [168, 124] } as const

type Engine = ReturnType<typeof createVenueEngine>

async function createEngines() {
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
  const oracle = oracleModule.createVenueEngine(data) as Engine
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

async function render(engine: Engine, camera: Camera) {
  const [width, height] = SIZES[camera.kind]
  const canvas = document.createElement('canvas')
  canvas.style.cssText = `display:block;width:${width}px;height:${height}px`
  document.body.replaceChildren(canvas)

  const { place: ref } = camera
  const place =
    'standing' in ref
      ? engine.standingGroup(...ref.standing)
      : engine.fitGroup(
          engine.allSeats.find((s) => s.id === ref.seat)!,
          ref.size,
        )!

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
    renderCamera: (camera: Camera) => Promise<{ oracle: string; port: string }>
  }
}

window.renderCamera = async (camera) => {
  const { oracle, port } = await engines
  return { oracle: await render(oracle, camera), port: await render(port, camera) }
}
