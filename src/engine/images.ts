export const IMAGE_KEYS = ['heads', 'stage', 'haze', 'desk', 'hill', 'near'] as const

export type ImageKey = (typeof IMAGE_KEYS)[number]
export type ImageUrls = Record<ImageKey, string>

// Where each cut-out person sits in the sprite sheet (crowd-heads.webp), in pixels.
// headX/headY = top of the head inside the cell; ppm = sprite pixels per metre. The last one has raised arms.
export const CROWD_SPRITES = [
  { x: 0, y: 0, w: 304, h: 257, headX: 159.3, headY: 16.5, ppm: 504.0 },
  { x: 306, y: 0, w: 283, h: 243, headX: 134.1, headY: 16.5, ppm: 525.0 },
  { x: 591, y: 0, w: 295, h: 303, headX: 140.0, headY: 20.0, ppm: 560 },
  { x: 0, y: 305, w: 426, h: 406, headX: 242.8, headY: 18.8, ppm: 512.0 },
  { x: 428, y: 305, w: 280, h: 290, headX: 125.0, headY: 20.0, ppm: 520 },
  { x: 710, y: 305, w: 262, h: 178, headX: 136.2, headY: 21.8, ppm: 390.0 },
  { x: 0, y: 713, w: 290, h: 322, headX: 163.0, headY: 20.0, ppm: 560 },
  { x: 292, y: 713, w: 289, h: 284, headX: 135.6, headY: 19.1, ppm: 544.0 },
  { x: 0, y: 1037, w: 478, h: 519, headX: 235.3, headY: 180.2, ppm: 494.0 },
]

export function makeCanvas(width: number, height: number) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  return canvas
}

/** The crowd sheet at 1, 1/2, 1/4 ... size, so far heads stay smooth. */
function makeHeadMips(heads: HTMLImageElement) {
  let { width, height } = heads
  let source: HTMLImageElement | HTMLCanvasElement = heads
  const mips: (HTMLImageElement | HTMLCanvasElement)[] = [source]
  for (let i = 0; i < 5; i++) {
    width >>= 1
    height >>= 1
    const canvas = makeCanvas(width, height)
    const ctx = canvas.getContext('2d')!
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(source, 0, 0, width, height)
    mips.push(canvas)
    source = canvas
  }
  return mips
}

/** The image store of one engine. Creating it needs no DOM. */
export function createImages() {
  const loaded: Partial<Record<ImageKey, HTMLImageElement>> = {}
  const headMips: (HTMLImageElement | HTMLCanvasElement)[] = []
  let pending: number = IMAGE_KEYS.length
  let loadStarted = false
  const readyCallbacks: (() => void)[] = []

  /** Runs the callback once all images have settled, at once if they already have. */
  const whenReady = (callback: () => void) => {
    if (pending <= 0) callback()
    else readyCallbacks.push(callback)
  }

  // A failed image also counts as settled: its layer is skipped and the rest still draws.
  function imageSettled() {
    pending--
    if (pending === 0) {
      if (loaded.heads) headMips.push(...makeHeadMips(loaded.heads))
      readyCallbacks.splice(0).forEach((callback) => callback())
    }
  }

  /** Only the first call loads. Without a DOM (Node, a torn-down test) it does nothing. */
  function loadImages(urls: ImageUrls) {
    if (loadStarted || typeof Image === 'undefined') return
    loadStarted = true
    IMAGE_KEYS.forEach((key) => {
      const image = new Image()
      image.onload = () => {
        loaded[key] = image
        imageSettled()
      }
      image.onerror = imageSettled
      image.src = urls[key]
    })
  }

  return { loaded, headMips, isReady: () => pending <= 0, whenReady, loadImages }
}

export type Images = ReturnType<typeof createImages>
