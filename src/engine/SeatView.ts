import { makeCanvas, type Images } from './images'
import { clamp, easeInOutCubic, easeOutPower2, lerp, prefersReducedMotion } from './math'
import type { Backdrop } from './render/backdrop'
import { ViewLayers, type ViewCamera, type ViewRenderer } from './render/view'
import type { Sight } from './sight'
import type { Place } from './types'

export interface SeatViewOptions {
  /** Lower resolution, for the suggestion cards. */
  thumb?: boolean
  /** The LED wall plays for 5 s after each arrival, then holds. Without it the wall is still. */
  live?: boolean
}

/** A group, a point, or journeyCamera(). */
export type ViewPlace = Place & { nearLimit?: number }

/** Where an eye is. */
export type ViewPoint = Pick<Place, 'x' | 'y' | 'eye'>

const LED_PLAY = 5000 // ms; short enough to need no pause button (WCAG 2.2.2)
const LED_STEADY = 0.7 // the share of that time before it slows down
const FADE = 200 // ms from the 2D picture to a backdrop that comes later
const LINES_STAY = 420 // ms after an arrival, and the same again to fade out

/** The way of the LED picture from 0 to 1: steady, then slowing down to a stop. */
export function ledProgress(u: number) {
  const speed = 2 / (1 + LED_STEADY)
  if (u <= LED_STEADY) return speed * u
  const rest = Math.min(1, u) - LED_STEADY
  return speed * (LED_STEADY + rest - (rest * rest) / (2 * (1 - LED_STEADY)))
}

export function createSeatView(
  images: Images,
  describeView: Sight['describeView'],
  { renderView, renderOverlay }: ViewRenderer,
) {
  // Owns one canvas and one camera. go() moves the camera; every frame is a full redraw of the scene,
  // so the picture between two seats is also a true view, not a cross-fade.
  return class SeatView {
    readonly canvas: HTMLCanvasElement
    private readonly ctx: CanvasRenderingContext2D
    private readonly options: SeatViewOptions
    private cam: ViewCamera | null = null
    private blockedBy: string | null = null
    private lineOpacity = 0
    private showLines = false
    private raf = 0
    private moving = false
    /** The camera is between two places. Not true while it only settles. */
    private gliding = false
    /** Where the camera was when a finger took it, until the next go(). */
    private grabbed: ViewCamera | null = null
    /** The LED picture, 0 to 1. It stops at a whole number, which is the still picture. */
    private phase = 0
    private readonly layers = new ViewLayers()
    private held = false
    /** Draws the scene behind this canvas, which then has the outline drawing only. */
    private backdrop: Backdrop | null = null
    /** A backdrop that takes over when the view comes to rest. */
    private waiting: Backdrop | null = null
    /** The camera of the backdrop's picture. A new camera is always a new object. */
    private behind: ViewCamera | null = null
    /** The last 2D picture, while it fades out over the backdrop. */
    private fading: { picture: HTMLCanvasElement; opacity: number } | null = null
    private dead = false

    constructor(canvas: HTMLCanvasElement, options: SeatViewOptions = {}) {
      this.canvas = canvas
      this.ctx = canvas.getContext('2d')!
      this.options = options
      images.whenReady(() => this.redraw())
    }

    // Match the canvas pixels to its box, at most 1.6 pixels per CSS pixel (the scene is heavy to draw).
    private size() {
      const w = this.canvas.clientWidth
      const h = this.canvas.clientHeight
      if (!w || !h) return false
      const k = Math.min(window.devicePixelRatio || 1, this.options.thumb ? 1.5 : 1.6)
      const W = Math.round(w * k)
      const H = Math.round(h * k)
      if (this.canvas.width !== W || this.canvas.height !== H) {
        this.canvas.width = W
        this.canvas.height = H
      }
      return true
    }

    // Move to a group or a point. duration 0 = jump. The prototype uses 480 ms inside a section,
    // 700 ms across sections. Reduced motion always jumps.
    go(place: ViewPlace, duration?: number) {
      if (this.dead) return
      const target = { x: place.x, y: place.y, eye: place.eye, nearLimit: place.nearLimit }
      this.blockedBy = describeView(place).blockedBy
      cancelAnimationFrame(this.raf)
      this.moving = false
      // A new place during a glide: the camera goes on from where it is, without stopping first.
      const ease = this.gliding ? easeOutPower2 : easeInOutCubic
      this.gliding = false
      this.grabbed = null
      this.fading = null
      this.layers.clear()
      const from = this.cam && { ...this.cam }
      if (!from || !duration || prefersReducedMotion()) {
        this.cam = target
        this.lineOpacity = this.showLines ? 1 : 0
        if (this.plays() && !prefersReducedMotion()) this.settle(false)
        else {
          this.redraw()
          this.takeOver()
        }
        return
      }
      const startTime = performance.now()
      const lines = this.lineOpacity
      const frame = (now: number) => {
        if (this.dead) return
        const u = clamp((now - startTime) / duration, 0, 1)
        const k = ease(u)
        this.cam = {
          x: lerp(from.x, target.x, k),
          y: lerp(from.y, target.y, k),
          eye: lerp(from.eye, target.eye, k),
        }
        // The outline drawing fades in while moving. This helps the eye follow what moved.
        this.lineOpacity = this.showLines ? 1 : Math.max(lines, Math.min(1, u * 5))
        this.draw()
        if (u < 1) this.raf = requestAnimationFrame(frame)
        else {
          this.gliding = false
          this.settle(true)
        }
      }
      this.moving = true
      this.gliding = true
      this.raf = requestAnimationFrame(frame)
    }

    /**
     * A finger holds the camera at a share of the way to another place, from where it was when the
     * finger took it, also in the middle of a move. go() lets it go. Nothing moves with reduced motion.
     */
    between(to: ViewPoint, share: number) {
      if (this.dead || !this.cam || prefersReducedMotion()) return
      this.grabbed ??= { ...this.cam }
      const from = this.grabbed
      const k = clamp(share, 0, 1)
      this.cam = {
        x: lerp(from.x, to.x, k),
        y: lerp(from.y, to.y, k),
        eye: lerp(from.eye, to.eye, k),
      }
      // The outline drawing comes in as at the start of go().
      this.lineOpacity = Math.max(this.lineOpacity, Math.min(1, k * 5))
      this.fading = null
      // Not "moving": no frame follows by itself, so "Çizim" and a new size must be able to draw.
      this.moving = false
      this.gliding = true // go() carries on without starting from a standstill
      this.layers.clear()
      this.redraw()
    }

    /**
     * After the camera stops: the outline drawing stays for a moment and fades out (with "Çizim" on
     * it stays), and a live LED wall plays on to its still picture. The camera is still, so these
     * frames only redraw the stage.
     */
    private settle(fadeLines: boolean) {
      let startTime = performance.now()
      let last = startTime
      const live = this.plays()
      const from = this.phase
      // A move can interrupt the wall. It goes on from there, and never races to its end.
      const way = (from > 0.6 ? 2 : 1) - from
      const total = Math.max(live ? LED_PLAY : 0, fadeLines ? LINES_STAY * 2 : 0)
      this.moving = true
      const frame = (now: number) => {
        if (this.dead) return
        if (this.held) startTime += Math.max(0, now - last)
        last = now
        if (this.held) {
          this.raf = requestAnimationFrame(frame)
          return
        }
        const after = Math.max(0, now - startTime)
        if (this.showLines) this.lineOpacity = 1
        else this.lineOpacity = fadeLines ? clamp(2 - after / LINES_STAY, 0, 1) : 0
        this.moving = after < total
        if (live) this.phase = this.moving ? (from + way * ledProgress(after / LED_PLAY)) % 1 : 0
        this.draw(this.layers)
        if (this.moving) this.raf = requestAnimationFrame(frame)
        else {
          this.layers.clear()
          this.takeOver()
        }
      }
      this.raf = requestAnimationFrame(frame)
    }

    /** The LED wall of the 2D picture plays. A backdrop has a still one. */
    private plays() {
      return !!this.options.live && !this.backdrop
    }

    /**
     * What draws the scene from now on; null = this canvas. A backdrop waits until nothing moves,
     * and then fades in. Back to 2D goes at once, because the backdrop may be gone.
     */
    setBackdrop(backdrop: Backdrop | null) {
      if (this.dead || backdrop === (this.waiting ?? this.backdrop)) return
      this.waiting = backdrop
      if (backdrop) return this.takeOver()
      if (!this.backdrop) return
      const wasFading = !!this.fading
      this.backdrop = this.fading = null
      this.phase = 0
      if (wasFading) {
        cancelAnimationFrame(this.raf)
        this.moving = false
      }
      // Now and not in the next frame: until then nothing would be behind the outline drawing.
      this.draw()
    }

    /** The waiting backdrop takes over, if the view is at rest. */
    private takeOver() {
      if (!this.waiting || this.moving || this.gliding) return
      const { width, height } = this.canvas
      const shown = !!this.cam && images.isReady() && this.size() && !prefersReducedMotion()
      this.backdrop = this.waiting
      this.waiting = this.behind = null
      if (!shown) return this.redraw()
      const picture = makeCanvas(width, height)
      renderView(picture.getContext('2d')!, width, height, this.cam!, {
        lineOpacity: 0,
        blockedBy: null,
      })
      this.fading = { picture, opacity: 1 }
      this.moving = true
      cancelAnimationFrame(this.raf)
      const startTime = performance.now()
      const frame = (now: number) => {
        if (this.dead) return
        const opacity = 1 - clamp((now - startTime) / FADE, 0, 1)
        this.moving = opacity > 0
        this.fading = this.moving ? { picture, opacity } : null
        this.draw()
        if (this.moving) this.raf = requestAnimationFrame(frame)
      }
      this.raf = requestAnimationFrame(frame)
    }

    /** The "Çizim" switch. */
    setShowLines(value: boolean) {
      this.showLines = value
      this.lineOpacity = value ? 1 : 0
      this.redraw()
    }

    /**
     * Stops the wall and the fading lines where they are, and lets them go on later: a finger that
     * drags the sheet needs the frames (ADR-19). A camera move is not stopped.
     */
    hold(value: boolean) {
      this.held = value
    }

    redraw() {
      // The images can settle after destroy(); no frame may be scheduled then.
      // A running move draws every frame, with the current "Çizim" and size, so it is left alone:
      // cancelling it would leave the camera between the two places.
      if (this.dead || this.moving) return
      cancelAnimationFrame(this.raf)
      this.raf = requestAnimationFrame(() => this.draw())
    }

    /** The box changed. */
    resize() {
      this.layers.clear()
      this.behind = null
      this.redraw()
    }

    private draw(layers?: ViewLayers) {
      if (this.dead || !this.cam || !images.isReady() || !this.size()) return
      const { width, height } = this.canvas
      const { lineOpacity, blockedBy, phase, backdrop } = this
      if (backdrop) {
        // Between two cameras its picture stays on the screen.
        if (this.behind !== this.cam) {
          backdrop.draw(this.cam, this.canvas.clientWidth, this.canvas.clientHeight)
        }
        this.behind = this.cam
        renderOverlay(this.ctx, width, height, this.cam, { lineOpacity, blockedBy }, this.fading)
        return
      }
      renderView(this.ctx, width, height, this.cam, { lineOpacity, blockedBy, phase, layers })
    }

    destroy() {
      this.dead = true
      this.layers.clear()
      cancelAnimationFrame(this.raf)
    }
  }
}

export type SeatView = InstanceType<ReturnType<typeof createSeatView>>
