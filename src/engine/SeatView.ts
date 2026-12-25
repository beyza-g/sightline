import type { Images } from './images'
import { clamp, easeInOutCubic, lerp, prefersReducedMotion } from './math'
import type { createViewRenderer, ViewCamera } from './render/view'
import type { Sight } from './sight'
import type { Place } from './types'

export interface SeatViewOptions {
  /** Lower resolution, for the suggestion cards. */
  thumb?: boolean
}

/** A group, a point, or journeyCamera(). */
export type ViewPlace = Place & { nearLimit?: number }

export function createSeatView(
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
    private lineOpacity = 0
    private showLines = false
    private raf = 0
    private moving = false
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
      const from = this.cam && { ...this.cam }
      if (!from || !duration || prefersReducedMotion()) {
        this.cam = target
        this.lineOpacity = this.showLines ? 1 : 0
        this.redraw()
        return
      }
      const startTime = performance.now()
      const frame = (now: number) => {
        if (this.dead) return
        const u = clamp((now - startTime) / duration, 0, 1)
        const k = easeInOutCubic(u)
        this.cam = {
          x: lerp(from.x, target.x, k),
          y: lerp(from.y, target.y, k),
          eye: lerp(from.eye, target.eye, k),
        }
        const after = now - startTime - duration
        // The outline drawing fades in while moving, stays 420 ms after arrival, then fades out in 420 ms.
        // This helps the eye follow what moved. With "Çizim" on it simply stays.
        this.lineOpacity = this.showLines
          ? 1
          : u < 1
            ? Math.min(1, u * 5)
            : clamp(1 - (after - 420) / 420, 0, 1)
        this.draw()
        this.moving = u < 1 || (!this.showLines && after < 860)
        if (this.moving) this.raf = requestAnimationFrame(frame)
      }
      this.moving = true
      this.raf = requestAnimationFrame(frame)
    }

    /** The "Çizim" switch. */
    setShowLines(value: boolean) {
      this.showLines = value
      this.lineOpacity = value ? 1 : 0
      this.redraw()
    }

    redraw() {
      // The images can settle after destroy(); no frame may be scheduled then.
      if (this.dead) return
      // TECH-DEBT(ADR-6): this also cancels a running move, so toggling "Çizim" or resizing
      // during a move leaves the camera between the two places.
      cancelAnimationFrame(this.raf)
      this.moving = false
      this.raf = requestAnimationFrame(() => this.draw())
    }

    /** The box changed. A running move draws every frame at the new size, so it is left alone. */
    resize() {
      if (!this.moving) this.redraw()
    }

    private draw() {
      if (this.dead || !this.cam || !images.isReady() || !this.size()) return
      const { width, height } = this.canvas
      renderView(this.ctx, width, height, this.cam, this.lineOpacity, this.blockedBy)
    }

    destroy() {
      this.dead = true
      cancelAnimationFrame(this.raf)
    }
  }
}

export type SeatView = InstanceType<ReturnType<typeof createSeatView>>
