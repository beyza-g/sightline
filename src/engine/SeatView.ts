import { FLIGHT_TIME, flightCamera, type FlightStart } from './flight'
import type { Images } from './images'
import { clamp, easeInOutCubic, easeOutPower2, lerp, prefersReducedMotion } from './math'
import { dropFor } from './render/shot'
import { ViewLayers, type createViewRenderer, type ViewCamera } from './render/view'
import { STAGE_CENTRED, stageReach, type SeenScreens } from './lens'
import type { Sight } from './sight'
import type { LinkedGeometry, Place } from './types'

export interface SeatViewOptions {
  /** Lower resolution, for the suggestion cards. */
  thumb?: boolean
  /** The LED wall plays for 5 s after each arrival, then holds. Without it the wall is still. */
  live?: boolean
  /**
   * The whole width of the stage is in the picture, and the side screens that the place sees
   * (ADR-19). A taller box shows more sky and crowd, and not a closer stage.
   */
  wholeStage?: boolean
  /** With wholeStage: the stage is halfway up the picture, with less of the dark ground below it. */
  centred?: boolean
  /** With wholeStage: this lens and not the one of the place (sharedReach). */
  reach?: number
  /** With wholeStage: the scene is lower by up to this share of the height, with the same lens. */
  tilt?: number
}

/** What other things cover of the canvas, in CSS pixels. The stage stays beside them. */
export interface Covered {
  left?: number
  bottom?: number
}

/** A group, a point, or journeyCamera(). */
export type ViewPlace = Place & { nearLimit?: number }

/** Where an eye is. */
export type ViewPoint = Pick<Place, 'x' | 'y' | 'eye'>

const LED_PLAY = 5000 // ms; short enough to need no pause button (WCAG 2.2.2)
const LED_STEADY = 0.7 // the share of that time before it slows down

/** The way of the LED picture from 0 to 1: steady, then slowing down to a stop. */
export function ledProgress(u: number) {
  const speed = 2 / (1 + LED_STEADY)
  if (u <= LED_STEADY) return speed * u
  const rest = Math.min(1, u) - LED_STEADY
  return speed * (LED_STEADY + rest - (rest * rest) / (2 * (1 - LED_STEADY)))
}

export function createSeatView(
  geometry: LinkedGeometry,
  images: Images,
  describeView: Sight['describeView'],
  renderView: ReturnType<typeof createViewRenderer>,
) {
  // Owns one canvas and one camera. go() moves the camera; every frame is a full redraw of the scene,
  // so the picture between two seats is also a true view, not a cross-fade.
  return class SeatView {
    readonly canvas: HTMLCanvasElement
    private readonly ctx: CanvasRenderingContext2D
    private readonly options: SeatViewOptions
    private cam: ViewCamera | null = null
    private blockedBy: string | null = null
    private showLines = false
    /** The side screens that the place sees. */
    private screens: SeenScreens = { left: 0, right: 0 }
    private covered: Covered = {}
    private raf = 0
    private moving = false
    /** The camera is between two places. Not true while it only settles. */
    private gliding = false
    /** The place at the end of a flight, while it runs or waits for the pictures. */
    private landing: ViewCamera | null = null
    /** Where the camera was when a finger took it, until the next go(). */
    private grabbed: ViewCamera | null = null
    /** The LED picture, 0 to 1. It stops at a whole number, which is the still picture. */
    private phase = 0
    private readonly layers = new ViewLayers()
    private held = false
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
      const view = describeView(place)
      this.blockedBy = view.blockedBy
      this.screens = view.screens
      cancelAnimationFrame(this.raf)
      this.moving = false
      // A new place during a flight: from the seat it flew to, not from the air.
      if (this.landing) this.cam = this.landing
      this.landing = null
      // A new place during a glide: the camera goes on from where it is, without stopping first.
      const ease = this.gliding ? easeOutPower2 : easeInOutCubic
      this.gliding = false
      this.grabbed = null
      this.layers.clear()
      const from = this.cam && { ...this.cam }
      if (!from || !duration || prefersReducedMotion()) {
        this.cam = target
        if (this.options.live && !prefersReducedMotion()) this.settle()
        else this.redraw()
        return
      }
      const startTime = performance.now()
      const frame = (now: number) => {
        if (this.dead) return
        const u = clamp((now - startTime) / duration, 0, 1)
        const k = ease(u)
        this.cam = {
          x: lerp(from.x, target.x, k),
          y: lerp(from.y, target.y, k),
          eye: lerp(from.eye, target.eye, k),
        }
        this.draw()
        if (u < 1) this.raf = requestAnimationFrame(frame)
        else {
          this.gliding = false
          this.moving = false
          if (this.options.live) this.settle()
        }
      }
      this.moving = true
      this.gliding = true
      this.raf = requestAnimationFrame(frame)
    }

    /**
     * Flies to a place from high and far back. It starts with the first picture, so it waits for the
     * images. skip(), go() and between() end it at the place. Reduced motion jumps.
     */
    fly(place: ViewPlace, start: FlightStart) {
      this.go(place)
      if (this.dead || prefersReducedMotion()) return
      cancelAnimationFrame(this.raf)
      const landing = this.cam!
      this.landing = landing
      this.moving = true
      images.whenReady(() => {
        if (this.dead || this.landing !== landing) return
        // The first picture is slow: it makes everything that later ones copy. So it stands still,
        // and the time starts with the second one.
        let startTime: number | null = null
        this.cam = flightCamera(landing, start, 0)
        const frame = (now: number) => {
          if (this.dead) return
          if (startTime === null) {
            this.draw()
            startTime = performance.now()
            this.raf = requestAnimationFrame(frame)
            return
          }
          const u = clamp((now - startTime) / FLIGHT_TIME, 0, 1)
          if (u === 1) return this.skip()
          this.cam = flightCamera(landing, start, easeInOutCubic(u))
          this.draw()
          this.raf = requestAnimationFrame(frame)
        }
        this.raf = requestAnimationFrame(frame)
      })
    }

    /** Ends a flight at its place. Does nothing without one. */
    skip() {
      if (this.dead || !this.landing) return
      cancelAnimationFrame(this.raf)
      this.cam = this.landing
      this.landing = null
      this.moving = false
      if (this.options.live) this.settle()
      else this.redraw()
    }

    /**
     * A finger holds the camera at a share of the way to another place, from where it was when the
     * finger took it, also in the middle of a move. go() lets it go. Nothing moves with reduced motion.
     */
    between(to: ViewPoint, share: number) {
      if (this.dead || !this.cam || prefersReducedMotion()) return
      this.skip()
      this.grabbed ??= { ...this.cam }
      const from = this.grabbed
      const k = clamp(share, 0, 1)
      this.cam = {
        x: lerp(from.x, to.x, k),
        y: lerp(from.y, to.y, k),
        eye: lerp(from.eye, to.eye, k),
      }
      // Not "moving": no frame follows by itself, so "Çizim" and a new size must be able to draw.
      this.moving = false
      this.gliding = true // go() carries on without starting from a standstill
      this.layers.clear()
      this.redraw()
    }

    /**
     * After the camera stops, a live LED wall plays on to its still picture. These frames only redraw
     * the stage.
     */
    private settle() {
      let startTime = performance.now()
      let last = startTime
      const from = this.phase
      // A move can interrupt the wall. It goes on from there, and never races to its end.
      const way = (from > 0.6 ? 2 : 1) - from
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
        this.moving = after < LED_PLAY
        this.phase = this.moving ? (from + way * ledProgress(after / LED_PLAY)) % 1 : 0
        this.draw(this.layers)
        if (this.moving) this.raf = requestAnimationFrame(frame)
        else this.layers.clear()
      }
      this.raf = requestAnimationFrame(frame)
    }

    /** The "Çizim" switch, the only thing that shows the outline drawing. */
    setShowLines(value: boolean) {
      this.showLines = value
      this.redraw()
    }

    /**
     * Stops the wall where it is, and lets it go on later: a finger that drags the sheet needs the
     * frames (ADR-19). A camera move is not stopped.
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

    /** Keeps the stage beside what covers the canvas. */
    setCovered(value: Covered) {
      this.covered = value
      this.resize()
    }

    /** The camera with the lens for the whole stage. */
    private lens(cam: ViewCamera, width: number, height: number): ViewCamera {
      if (!this.options.wholeStage) return cam
      const k = width / this.canvas.clientWidth
      const { left = 0, bottom = 0 } = this.covered
      const usual: ViewCamera = {
        ...cam,
        reach: this.options.reach ?? stageReach(geometry, cam, this.screens),
        level: this.options.centred ? STAGE_CENTRED : undefined,
        frame: {
          left: left * k,
          width: Math.max(1, width - left * k),
          // On a very low screen the stage goes behind what covers it, and does not vanish.
          height: Math.max(height * 0.3, height - bottom * k),
        },
      }
      return { ...usual, drop: dropFor(this.options.tilt ?? 0, this.ctx, width, height, usual) }
    }

    /** The box changed. */
    resize() {
      this.layers.clear()
      this.redraw()
    }

    private draw(layers?: ViewLayers) {
      if (this.dead || !this.cam || !images.isReady() || !this.size()) return
      const { width, height } = this.canvas
      const { showLines, blockedBy, phase } = this
      const cam = this.lens(this.cam, width, height)
      renderView(this.ctx, width, height, cam, { showLines, blockedBy, phase, layers })
    }

    destroy() {
      this.dead = true
      this.layers.clear()
      cancelAnimationFrame(this.raf)
    }
  }
}

export type SeatView = InstanceType<ReturnType<typeof createSeatView>>
