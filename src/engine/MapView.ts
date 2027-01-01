import { fitGroup, type Groups } from './groups'
import type { Images } from './images'
import { clamp, easeInOutPower3, easeOutPower2, lerp, prefersReducedMotion } from './math'
import type { Ghost, MapHits, MapInsets, MapRenderer, Project } from './render/map'
import type { Group, Seat, SeatGroup, Section } from './types'
import { PIT_BOUNDS, type Venue } from './venue'

export type { MapInsets } from './render/map'

/** x, y, z: aim point in metres. scale: pixels per metre. pitch: radians. */
export interface MapCamera {
  x: number
  y: number
  z: number
  scale: number
  pitch: number
}

export interface MapHandlers {
  /** Enter a section ("P" = standing area), sold out or not, or go back to the overview with null. */
  section(id: string | null): void
  pick(group: Group): void
  /** The group does not fit at this seat, or the seat is sold. */
  fail(seat: Seat, nearest: SeatGroup | null, isSold: boolean): void
  /** After each drawn frame. */
  drawn?(): void
}

export interface MapState {
  sectionId?: string | null
  selection?: Group | null
  groupSize?: number
  /** The parts of the canvas covered by UI, so the camera centres on what is left. */
  insets?: MapInsets
  /** The insets on the overview, which the zoom steps start from. Default: insets. */
  overviewInsets?: MapInsets
  /** The zoom buttons of desktop. Default: the steps of a phone, counted from the overview. */
  zoom?: ZoomSteps
  /**
   * The suggestions, on a map of the whole venue; null when they are closed. Drawn: on the usual
   * picture of it, and the camera comes back to where it was. Default: on a flat one.
   */
  suggested?: Suggested | null
  /** Of the glide, in ms. Default: by what changed (MOTIONS); 0 = jump. */
  duration?: number
}

interface Suggested {
  groups: readonly Group[]
  active: number
  drawn?: boolean
}

/** The camera before the suggestions, and what it was made for. */
interface KeptCamera {
  cam: MapCamera
  roaming: boolean
  sectionId: string | null
  selectionKey: string | undefined
  insets: MapInsets
  width: number
  height: number
}

export interface ZoomSteps {
  steps: readonly number[]
  /** In a section, count from its own camera and not from the overview. */
  ofView: boolean
}

/** Safari's trackpad pinch. Not in the DOM types: no other browser has it. */
type GestureEvent = MouseEvent & { scale: number }

/** Canvas position in CSS pixels. */
export type MapPoint = [x: number, y: number]

const MAX_SCALE = 74
const DRAG_START = 5 // px
const WHEEL_PAUSE = 200 // ms without wheel events that end a wheel gesture
const PINCH_OPEN = 1.15 // spread that opens a section on the overview
const CARD_MIN = 100 // px on the right that are a card, and not the edge of a phone
const NARROW_CROP = 1.15 // the venue's width in a narrow box, as a share of the box (ADR-19)
/** The zoom buttons of a phone, as multiples of the overview (ADR-19). */
const PHONE_STEPS: ZoomSteps = { steps: [1, 2, 4, 7], ofView: false }
const STEP_SLACK = 1.15 // a step this close to the current zoom would look like no step
/** Where the middle of the free part may go while the overview is dragged, in metres. */
const SEAT_EDGE = 20 // px between a selected seat on the overview and the edge of a narrow box
const ROAM = { x0: -34, x1: 34, y0: -4, y1: 38 }
const REVEAL_MARGIN = 40 // px between a keyboard seat and the edge of the free part

interface Motion {
  /** ms */
  duration: number
  ease: (t: number) => number
}
/** ADR-17. */
const MOTIONS = {
  section: { duration: 850, ease: easeInOutPower3 },
  overview: { duration: 650, ease: easeInOutPower3 },
  settle: { duration: 450, ease: easeOutPower2 },
  step: { duration: 320, ease: easeOutPower2 },
} satisfies Record<string, Motion>
const SELECT_TIME = 180 // ms
const CONE_TIME = 300 // ms, from one suggestion to the next (ADR-19)

const NO_INSETS: MapInsets = { left: 0, right: 0, top: 0, bottom: 0 }
const sameInsets = (a: MapInsets, b: MapInsets) =>
  a.left === b.left && a.right === b.right && a.top === b.top && a.bottom === b.bottom

export function createMapView(
  { geometry, sectionsById }: Venue,
  { nearestGroup, standingGroup }: Groups,
  images: Images,
  drawMap: MapRenderer,
) {
  const topmostFirst = [...geometry.sections].reverse()

  // One canvas and one tilted camera. Zooming is the navigation: overview and section are two
  // targets of the same camera. State comes in through set(), and goes out through the handlers.
  return class MapView {
    readonly canvas: HTMLCanvasElement
    private readonly ctx: CanvasRenderingContext2D
    private readonly handlers: MapHandlers
    private readonly observer: ResizeObserver
    private readonly listeners = new AbortController()

    private insets = NO_INSETS
    private overviewInsets: MapInsets | null = null
    private sectionId: string | null = null
    private selection: Group | null = null
    private groupSize = 2
    private steps = PHONE_STEPS
    private suggested: Suggested | null = null
    private kept: KeptCamera | null = null
    private cones: number[] = []
    private coneFrame = 0
    private ghost: Ghost | null = null
    private keyboardSeat: Seat | null = null
    private hoveredSection: string | null = null

    private cam: MapCamera | null = null
    private hits: MapHits | null = null
    private pixelRatio = 1
    private raf = 0
    private flying = false
    /** Where the last glide goes, so that quick zoom steps add up. */
    private goal: MapCamera | null = null
    /** The overview is zoomed in by the buttons: it can be dragged, and keeps its labels. */
    private roaming = false
    /** The least opacity of the labels: 1 while roaming, and gone when a section has opened. */
    private labels = 0
    private motion: Motion = MOTIONS.settle
    /** When the selection appeared; it grows in with the first frames of its glide. */
    private selectedAt = -Infinity
    private dead = false

    // Input. A press is one pointer that may become a drag; a pinch is two.
    private readonly pointers = new Map<number, MapPoint>()
    private press: { start: MapPoint; last: MapPoint; moved: boolean } | null = null
    private pinch: { distance: number; middle: MapPoint; spread: number; done: boolean } | null =
      null
    /** A trackpad pinch in Safari, which sends no pointers and no wheel events for it. */
    private gesture: { scale: number; spread: number; done: boolean } | null = null
    private lastWheel = -Infinity
    private wheelSpent = false

    constructor(canvas: HTMLCanvasElement, handlers: MapHandlers) {
      this.canvas = canvas
      this.ctx = canvas.getContext('2d')!
      this.handlers = handlers
      canvas.style.touchAction = 'none' // the map handles pan and pinch itself
      this.listen()
      this.observer = new ResizeObserver(() => {
        if (!this.cam) return
        // Resizing clears the canvas, so draw at once and not in the next frame.
        this.stop()
        this.roaming = false
        this.labels = 0
        this.cam = this.target()
        this.draw()
      })
      this.observer.observe(canvas)
      images.whenReady(() => this.redraw())
      // Labels drawn before the font arrives use the fallback. jsdom has no document.fonts.
      const fonts = document.fonts as FontFaceSet | undefined
      const redraw = () => this.redraw()
      fonts?.load('600 14px Archivo').then(redraw, redraw)
      fonts?.ready.then(redraw)
    }

    /** The current camera, or null before the first frame. */
    get camera(): Readonly<MapCamera> | null {
      return this.cam
    }

    /** The canvas box, and the part of it that no UI covers. */
    private size(insets = this.insets) {
      const width = this.canvas.clientWidth
      const height = this.canvas.clientHeight
      const { left, right, top, bottom } = insets
      return {
        width,
        height,
        freeWidth: Math.max(1, width - left - right),
        freeHeight: Math.max(1, height - top - bottom),
      }
    }

    /**
     * Camera for the whole venue. Narrow boxes look more from above, and the outer edges of F and K
     * run off the screen, so that the rest is larger. The labels stay on it (drawLabels). Nothing runs
     * off beside a card, and a selected seat stays on the screen too.
     */
    overview(insets = this.insets): MapCamera {
      const { freeWidth, freeHeight } = this.size(insets)
      const narrow = freeWidth < 700
      const pitch = narrow ? 1.42 : 1.0
      const { selection } = this
      const isWhole = !this.sectionId && !this.suggested
      const besideCard = isWhole && insets.right > CARD_MIN
      const crop = this.suggested || besideCard ? 1 : NARROW_CROP
      const reach =
        narrow && isWhole && selection
          ? Math.max(...[selection, ...selection.seats].map(({ x }) => Math.abs(x)))
          : 0
      const scale = Math.min(
        (freeWidth * (narrow ? 0.99 * crop : 0.93)) / (narrow ? 69.5 : 72),
        (freeHeight * 0.98) / (50 * Math.sin(pitch) + (narrow ? 4 : 5)),
        reach ? (freeWidth / 2 - SEAT_EDGE) / reach : Infinity,
      )
      return { x: 0, y: narrow ? 12.5 : 11.2, z: 3, scale, pitch }
    }

    /** Where the camera should be: overview, section, or section with a selected group. */
    target(): MapCamera {
      if (!this.sectionId) return this.overview()
      const { freeWidth, freeHeight } = this.size()
      const box = this.sectionId === 'P' ? PIT_BOUNDS : sectionsById[this.sectionId]!.bounds
      const pitch = 1.3
      let scale = Math.min(
        (freeWidth * 0.84) / (box.x1 - box.x0),
        (freeHeight * 0.8) / ((box.y1 - box.y0) * Math.sin(pitch)),
      )
      let x = (box.x0 + box.x1) / 2
      let y = (box.y0 + box.y1) / 2
      const { selection } = this
      if (selection && !selection.pit && selection.section.id === this.sectionId) {
        const closer = clamp(scale, Math.min(36, freeWidth / 9), 60)
        if (closer > scale) {
          x = lerp(x, selection.x, 0.75)
          y = lerp(y, selection.y, 0.75)
        }
        scale = closer
      }
      return { x, y, z: box.z, scale: Math.min(scale, 60), pitch }
    }

    private stop() {
      cancelAnimationFrame(this.raf)
      this.raf = 0
      this.flying = false
    }

    // Glide to the target. Scale is interpolated on a log curve, so the zoom feels even.
    private fly({ duration, ease }: Motion, to = this.target()) {
      this.stop()
      this.goal = to
      const labelsFrom = this.labels
      const labelsTo = this.roaming ? 1 : 0
      const from = this.cam
      if (!from || !duration || prefersReducedMotion()) {
        this.cam = to
        this.labels = labelsTo
        this.redraw()
        return
      }
      const startTime = performance.now()
      const logFrom = Math.log(from.scale)
      const logTo = Math.log(to.scale)
      const frame = (now: number) => {
        const u = clamp((now - startTime) / duration, 0, 1)
        const k = ease(u)
        this.cam = {
          x: lerp(from.x, to.x, k),
          y: lerp(from.y, to.y, k),
          z: lerp(from.z, to.z, k),
          pitch: lerp(from.pitch, to.pitch, k),
          scale: Math.exp(lerp(logFrom, logTo, k)),
        }
        // Back on the overview the labels stay until its own opacity has taken over.
        this.labels = u < 1 && !this.sectionId ? labelsFrom : lerp(labelsFrom, labelsTo, k)
        this.flying = u < 1
        this.raf = this.flying ? requestAnimationFrame(frame) : 0
        this.draw()
        if (!this.flying) this.revealKeyboardSeat()
      }
      this.flying = true
      this.raf = requestAnimationFrame(frame)
    }

    /** Draws in the next frame. A glide already draws every frame, so it is left alone. */
    redraw() {
      if (this.dead || this.raf) return
      this.raf = requestAnimationFrame(() => {
        this.raf = 0
        this.cam ??= this.target()
        this.draw()
      })
    }

    /** The only way in for state. */
    set(next: MapState) {
      if (this.dead) return
      const { sectionId, selection, groupSize, insets, overviewInsets, duration } = next
      const opened = next.suggested !== undefined && !next.suggested !== !this.suggested
      if (opened && next.suggested) this.keepCamera(next.suggested)
      if (next.suggested !== undefined) this.suggest(next.suggested)
      if (next.zoom) this.steps = next.zoom
      const cameraChanged =
        opened ||
        (sectionId !== undefined && sectionId !== this.sectionId) ||
        (insets !== undefined && !sameInsets(insets, this.insets)) ||
        (selection !== undefined && selection?.key !== this.selection?.key)
      const sectionChanged = sectionId !== undefined && sectionId !== this.sectionId
      const selected = !!selection && selection.key !== this.selection?.key
      if (sectionId !== undefined) this.sectionId = sectionId
      if (selection !== undefined) this.selection = selection
      if (groupSize !== undefined) this.groupSize = groupSize
      if (insets !== undefined) this.insets = { ...insets }
      if (overviewInsets !== undefined) this.overviewInsets = overviewInsets
      this.ghost = null
      if (cameraChanged) {
        this.hoveredSection = null
        this.roaming = false
        // A group chosen together with its section, or the panel that opens for it, is part of the
        // fly-in and adds no camera move of its own.
        if (sectionChanged) this.motion = this.sectionId ? MOTIONS.section : MOTIONS.overview
        else if (selected || !this.flying) this.motion = MOTIONS.settle
        if (selected) this.selectedAt = performance.now()
        const motion = { ...this.motion, duration: duration ?? this.motion.duration }
        const kept = opened && !this.suggested ? this.takeKept() : null
        this.roaming = !!kept?.roaming
        this.fly(motion, kept?.cam)
      } else {
        this.redraw()
      }
    }

    /** Before the suggestions take the whole venue. A phone always returns to the usual camera. */
    private keepCamera({ drawn }: Suggested) {
      const cam = this.flying ? this.goal : this.cam
      const { insets, roaming, sectionId, selection } = this
      const { width, height } = this.size()
      this.kept =
        drawn && cam
          ? { cam, roaming, sectionId, selectionKey: selection?.key, insets, width, height }
          : null
    }

    /** The kept camera, if the map shows the same place in the same room as before. */
    private takeKept() {
      const { kept, insets, sectionId, selection } = this
      this.kept = null
      const { width, height } = this.size()
      const isSame =
        kept?.sectionId === sectionId &&
        kept.selectionKey === selection?.key &&
        kept.width === width &&
        kept.height === height &&
        sameInsets(kept.insets, insets)
      return isSame ? kept : null
    }

    /** The camera is on its way, so the places on the screen are not their last ones. */
    get isFlying() {
      return this.flying
    }

    /** The cone fades over from the last suggestion to the active one. */
    private suggest(next: typeof this.suggested) {
      const isSame =
        !!next && !!this.suggested && next.groups[0]?.key === this.suggested.groups[0]?.key
      if (isSame && next.active === this.suggested!.active) return
      this.suggested = next
      cancelAnimationFrame(this.coneFrame)
      if (!next) return
      const end = next.groups.map((_, i) => (i === next.active ? 1 : 0))
      const from = this.cones
      if (!isSame || prefersReducedMotion()) {
        this.cones = end
        return
      }
      const startTime = performance.now()
      const frame = (now: number) => {
        const k = easeOutPower2(clamp((now - startTime) / CONE_TIME, 0, 1))
        this.cones = end.map((value, i) => lerp(from[i] ?? 0, value, k))
        this.redraw()
        if (k < 1) this.coneFrame = requestAnimationFrame(frame)
      }
      this.coneFrame = requestAnimationFrame(frame)
    }

    /**
     * 0 on the overview, 1 in a section. In a narrow box the standing area is only 1.8 times the
     * overview, so there the labels must be gone sooner.
     */
    private zoom() {
      const { freeWidth } = this.size()
      const range = freeWidth < 700 ? 0.5 : 1.1
      return clamp((this.cam!.scale / this.overview().scale - 1.15) / range, 0, 1)
    }

    /** From metres to the canvas, by default with the current camera. */
    projection(cam = this.cam ?? this.target()): Project {
      const { width, height, freeWidth, freeHeight } = this.size()
      const focal = Math.max(height, width) * 2.1
      const cameraDistance = focal / cam.scale
      const sinPitch = Math.sin(cam.pitch)
      const cosPitch = Math.cos(cam.pitch)
      const centreX = this.insets.left + freeWidth / 2
      const centreY = this.insets.top + freeHeight / 2
      return (x, y, z) => {
        const a = x - cam.x
        const b = y - cam.y
        const e = z - cam.z
        const k = focal / (cameraDistance - b * cosPitch - e * sinPitch)
        return [centreX + a * k, centreY + (b * sinPitch - e * cosPitch) * k, k]
      }
    }

    // Hit tests use the last drawn frame, which is what the person sees.

    /**
     * The section under a point: a visible label, then the terrace floor, the pit, a back wall,
     * the nearest seat. "P" is the standing area.
     */
    sectionAt([x, y]: MapPoint): Section | 'P' | null {
      const { ctx, hits } = this
      if (!hits || !this.cam) return null
      const label = hits.labels.find(
        (l) => x >= l.x && x <= l.x + l.width && y >= l.y && y <= l.y + l.height,
      )
      if (label) return label.id === 'P' ? 'P' : sectionsById[label.id]!

      // The current transform also applies to a Path2D in isPointInPath, so test in device pixels.
      const isInside = (path: Path2D | undefined) =>
        !!path && ctx.isPointInPath(path, x * this.pixelRatio, y * this.pixelRatio)
      ctx.save()
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      const found =
        topmostFirst.find((s) => isInside(hits.floors.get(s.id))) ??
        (isInside(hits.pit) ? 'P' : null) ??
        topmostFirst.find((s) => isInside(hits.walls.get(s.id)))
      ctx.restore()
      if (found) return found

      return (
        this.nearestSeat(hits.seats.keys(), [x, y], Math.max(9, this.cam.scale * 0.7))
          ?.sectionRef ?? null
      )
    }

    /** The nearest seat of the open section, within half a metre or 13 px, whichever is larger. */
    seatAt(point: MapPoint): Seat | null {
      const section = this.sectionId ? sectionsById[this.sectionId] : undefined
      if (!section || !this.cam) return null
      const seats = section.rows.flatMap((row) => row.seats)
      return this.nearestSeat(seats, point, Math.max(13, this.cam.scale * 0.5))
    }

    private nearestSeat(seats: Iterable<Seat>, [x, y]: MapPoint, within: number) {
      let best: Seat | null = null
      let bestDistance = within
      for (const seat of seats) {
        const p = this.hits?.seats.get(seat)
        if (!p) continue
        const d = Math.hypot(p[0] - x, p[1] - y)
        if (d < bestDistance) {
          bestDistance = d
          best = seat
        }
      }
      return best
    }

    /** Canvas point to floor point in the standing area, by bisection on y. */
    pitPointAt(point: MapPoint): [x: number, y: number] {
      const project = this.projection()
      let low = -2
      let high = 16
      for (let i = 0; i < 30; i++) {
        const middle = (low + high) / 2
        if (project(0, middle, 0)[1] < point[1]) low = middle
        else high = middle
      }
      const [centreX, , k] = project(0, low, 0)
      return [(point[0] - centreX) / k, low]
    }

    private ghostAt(seat: Seat | null): Ghost | null {
      if (!seat || seat.state === 'sold') return null
      const group = fitGroup(seat, this.groupSize)
      if (group) return { group }
      return { failedSeat: seat, group: nearestGroup(seat, this.groupSize, seat.sectionRef) }
    }

    /** The keyboard's hover: the ghost group of a focused seat, which is also kept in view. */
    previewSeat(seat: Seat | null) {
      if (this.dead) return
      this.keyboardSeat = seat
      if (!this.flying) this.revealKeyboardSeat()
      this.ghost = this.ghostAt(seat)
      this.redraw()
    }

    private revealKeyboardSeat() {
      const seat = this.keyboardSeat
      if (!seat || !this.cam) return
      const { width, height } = this.size()
      const { left, right, top, bottom } = this.insets
      const [x, y] = this.projection()(seat.x, seat.y, seat.z)
      const dx = clamp(x, left + REVEAL_MARGIN, width - right - REVEAL_MARGIN) - x
      const dy = clamp(y, top + REVEAL_MARGIN, height - bottom - REVEAL_MARGIN) - y
      if (dx || dy) this.pan(dx, dy)
    }

    /** Shows the ghost group under a point, or the nearest place that fits when this seat has no room. */
    hover(point: MapPoint) {
      const seat = this.seatAt(point)
      const section = this.sectionAt(point)
      const ghost = this.ghostAt(seat)
      const hoveredId = section === 'P' ? 'P' : (section?.id ?? null)
      const canOpen = section === 'P' || (!!section && section.id !== this.sectionId)
      this.canvas.style.cursor = ghost || canOpen ? 'pointer' : this.isFree() ? 'grab' : 'default'
      if (
        ghost?.group?.key !== this.ghost?.group?.key ||
        ghost?.failedSeat !== this.ghost?.failedSeat ||
        hoveredId !== this.hoveredSection
      ) {
        this.ghost = ghost
        this.hoveredSection = hoveredId
        this.redraw()
      }
    }

    // Seat of the open section: pick or fail. Standing area: a point, kept inside the area and off
    // the sound desk. Another section: enter it. A finger is less exact than a mouse, so its tap
    // takes the nearest place that fits (ADR-19).
    click(point: MapPoint, isTouch = false) {
      const section = this.sectionAt(point)
      const isOpen = !!section && section !== 'P' && section.id === this.sectionId
      const seat = this.seatAt(point)
      if (isTouch && (seat ? !section || section === 'P' || isOpen : isOpen)) {
        return this.tapPlace(point, seat)
      }
      if (seat && (!section || section === 'P' || section.id === this.sectionId)) {
        const group = fitGroup(seat, this.groupSize) // null for a sold seat
        if (group) {
          this.handlers.pick(group)
        } else {
          const nearest = nearestGroup(seat, this.groupSize, seat.sectionRef)
          this.handlers.fail(seat, nearest, seat.state === 'sold')
        }
      } else if (section === 'P') {
        if (this.sectionId === 'P') this.handlers.pick(this.standingGroupAt(point))
        else this.handlers.section('P')
      } else if (section && section.id !== this.sectionId) {
        this.handlers.section(section.id)
      }
    }

    /** A tap in the open section. The seat is null when none is under the finger. */
    private tapPlace(point: MapPoint, seat: Seat | null) {
      const open = sectionsById[this.sectionId!]!
      const seats = open.rows.flatMap((row) => row.seats)
      const at = seat ?? this.nearestSeat(seats, point, Infinity)
      if (!at) return
      // A wheelchair place is only for a tap on the seat itself.
      const isMeant = !!seat || at.state !== 'accessible'
      const group = isMeant ? fitGroup(at, this.groupSize) : null
      const place = group ?? nearestGroup(at, this.groupSize, open)
      if (place?.section === open) this.handlers.pick(place)
      // No room in the whole section, or it is sold out: the toast says where there is.
      else this.handlers.fail(at, place, at.state === 'sold')
    }

    private standingGroupAt(point: MapPoint) {
      let [x, y] = this.pitPointAt(point)
      y = clamp(y, 1.6, 13.4)
      const r = Math.hypot(x, y)
      if (r > 13.2) {
        x *= 13.2 / r
        y *= 13.2 / r
      }
      if (Math.abs(x) < 3.2 && y > 10.2) y = 10
      return standingGroup(this.groupSize, x, y)
    }

    private draw() {
      const { canvas } = this
      const { width, height } = this.size()
      if (this.dead || !this.cam || !width || !height || !images.isReady()) return
      const ratio = (this.pixelRatio = Math.min(2, window.devicePixelRatio || 1))
      const W = Math.round(width * ratio)
      const H = Math.round(height * ratio)
      if (canvas.width !== W || canvas.height !== H) {
        canvas.width = W
        canvas.height = H
      }
      const { scale } = this.cam
      const overview = this.overview()
      this.hits = drawMap({
        ctx: this.ctx,
        width,
        height,
        ratio,
        project: this.projection(),
        scale,
        zoom: this.zoom(),
        labels: Math.max(1 - this.zoom(), this.labels),
        insets: this.insets,
        overview: { project: this.projection(overview), scale: overview.scale },
        sectionId: this.sectionId,
        hoveredSection: this.hoveredSection,
        selection: this.selection,
        selectionIn: this.flying
          ? easeOutPower2(clamp((performance.now() - this.selectedAt) / SELECT_TIME, 0, 1))
          : 1,
        ghost: this.ghost,
        groupSize: this.groupSize,
        suggested: this.suggested && {
          groups: this.suggested.groups,
          cones: this.cones,
          drawn: this.suggested.drawn,
        },
      })
      this.handlers.drawn?.()
    }

    // --- Input ---

    private listen() {
      const { canvas } = this
      const { signal } = this.listeners
      canvas.addEventListener('pointerdown', (e) => this.pointerDown(e), { signal })
      canvas.addEventListener('pointermove', (e) => this.pointerMove(e), { signal })
      canvas.addEventListener('pointerup', (e) => this.pointerEnd(e, true), { signal })
      canvas.addEventListener('pointercancel', (e) => this.pointerEnd(e, false), { signal })
      canvas.addEventListener('pointerleave', (e) => this.pointerLeave(e), { signal })
      canvas.addEventListener('wheel', (e) => this.wheel(e), { signal, passive: false })
      for (const type of ['gesturestart', 'gesturechange', 'gestureend']) {
        canvas.addEventListener(type, (e) => this.trackpadPinch(e as GestureEvent), { signal })
      }
    }

    private positionOf(e: MouseEvent): MapPoint {
      const box = this.canvas.getBoundingClientRect()
      const k = box.width / this.canvas.clientWidth || 1 // a CSS transform may scale the canvas
      return [(e.clientX - box.left) / k, (e.clientY - box.top) / k]
    }

    private pointerDown(e: PointerEvent) {
      if (e.pointerType === 'mouse' && e.button !== 0) return
      // A drag goes on when the pointer leaves the canvas or passes over a panel.
      this.canvas.setPointerCapture(e.pointerId)
      const point = this.positionOf(e)
      this.pointers.set(e.pointerId, point)
      if (this.pointers.size === 1) {
        this.press = { start: point, last: point, moved: false }
      } else if (this.pointers.size === 2) {
        this.press = null
        this.pinch = { ...this.fingers(), spread: 1, done: false }
      }
    }

    private pointerMove(e: PointerEvent) {
      const point = this.positionOf(e)
      if (this.pointers.has(e.pointerId)) {
        this.pointers.set(e.pointerId, point)
        if (this.pinch) {
          if (this.pointers.size > 1) this.movePinch(this.pinch)
          return
        }
        if (this.press && this.movePress(this.press, point)) return
      }
      if (e.pointerType !== 'touch') this.hover(point)
    }

    /** True when the press drags the map. On the whole overview a drag does nothing. */
    private movePress(press: NonNullable<typeof this.press>, point: MapPoint) {
      press.moved ||= Math.hypot(point[0] - press.start[0], point[1] - press.start[1]) > DRAG_START
      if (!press.moved || !this.isFree() || !this.cam) return false
      this.pan(point[0] - press.last[0], point[1] - press.last[1])
      press.last = point
      return true
    }

    private pointerEnd(e: PointerEvent, isClick: boolean) {
      if (!this.pointers.delete(e.pointerId)) return
      const { press } = this
      if (this.pinch) {
        if (this.pointers.size > 1) {
          // One of three fingers left: measure from the two that stay.
          Object.assign(this.pinch, this.fingers())
        } else if (this.pointers.size === 1 && !this.pinch.done) {
          // The finger that stays goes on dragging, but its release is not a click.
          const [last] = this.pointers.values()
          this.pinch = null
          this.press = { start: last!, last: last!, moved: true }
        } else if (!this.pointers.size) {
          this.pinch = null
        }
        return
      }
      this.press = null
      if (isClick && press && !press.moved) {
        this.click(this.positionOf(e), e.pointerType === 'touch')
      }
    }

    private pointerLeave(e: PointerEvent) {
      this.pointerEnd(e, false)
      if (!this.ghost && !this.hoveredSection) return
      this.ghost = null
      this.hoveredSection = null
      this.redraw()
    }

    /** Distance and middle of the first two pointers. */
    private fingers(): { distance: number; middle: MapPoint } {
      const [a, b] = [...this.pointers.values()] as [MapPoint, MapPoint]
      return {
        distance: Math.max(1, Math.hypot(a[0] - b[0], a[1] - b[1])),
        middle: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2],
      }
    }

    private movePinch(pinch: NonNullable<typeof this.pinch>) {
      const { distance, middle } = this.fingers()
      const factor = distance / pinch.distance
      const [dx, dy] = [middle[0] - pinch.middle[0], middle[1] - pinch.middle[1]]
      pinch.spread *= factor
      pinch.distance = distance
      pinch.middle = middle
      if (pinch.done) return
      if (this.isFree()) this.pan(dx, dy)
      pinch.done = this.zoomOrOpen(factor, pinch.spread, middle)
    }

    /**
     * One step of a pinch: zooms inside a section or the zoomed overview, or opens a section from
     * the whole overview. True when it has opened or closed one, so the rest of the gesture is
     * ignored.
     */
    private zoomOrOpen(factor: number, spread: number, middle: MapPoint) {
      if (this.isFree()) return this.zoomBy(factor, middle)
      return spread > PINCH_OPEN && this.openAt(middle)
    }

    // iOS sends these events too, along with its touch pointers; there the pointers do the pinch.
    private trackpadPinch(e: GestureEvent) {
      e.preventDefault() // or Safari zooms the page
      if (e.type === 'gestureend' || this.pointers.size) {
        this.gesture = null
        return
      }
      if (e.type === 'gesturestart') {
        this.gesture = { scale: e.scale, spread: 1, done: false }
        return
      }
      const { gesture } = this
      if (!gesture || gesture.done || this.flying || !this.cam) return
      const factor = e.scale / gesture.scale
      gesture.scale = e.scale
      gesture.spread *= factor
      gesture.done = this.zoomOrOpen(factor, gesture.spread, this.positionOf(e))
    }

    private pan(dx: number, dy: number) {
      const { cam } = this
      if (!cam) return
      this.stop()
      this.cam = this.inRoam({
        ...cam,
        x: cam.x - dx / cam.scale,
        y: cam.y - dy / cam.scale / Math.sin(cam.pitch),
      })
      this.ghost = null
      this.redraw()
    }

    /** The camera can be moved by hand: in a section, and on the zoomed overview. */
    private isFree() {
      return !!this.sectionId || this.roaming
    }

    /** Keeps the venue on the screen while the overview is dragged. */
    private inRoam(cam: MapCamera): MapCamera {
      if (!this.roaming) return cam
      return { ...cam, x: clamp(cam.x, ROAM.x0, ROAM.x1), y: clamp(cam.y, ROAM.y0, ROAM.y1) }
    }

    /** The scale of the whole venue. The seat panel leaves less room, and must not move the steps. */
    private stepBase() {
      return this.overview(this.overviewInsets ?? this.insets).scale
    }

    /** The scale of the next zoom step that way, or null at the end. The lowest is the overview. */
    private nextStep(direction: 1 | -1): number | null {
      const now = (this.flying ? this.goal : this.cam)?.scale
      if (!now) return null
      const lowest = this.stepBase()
      const { steps, ofView } = this.steps
      const base = ofView && this.sectionId ? this.target().scale : lowest
      const scales = steps.map((step) => Math.min(step * base, MAX_SCALE))
      if (direction > 0) return scales.find((scale) => scale > now * STEP_SLACK) ?? null
      const lower = scales.filter((scale) => scale * STEP_SLACK < now).at(-1)
      // A section is never the overview, however close its zoom is.
      return lower ?? (this.sectionId ? lowest : null)
    }

    canStep(direction: 1 | -1): boolean {
      return this.nextStep(direction) !== null
    }

    /** One press of + or −, around the middle of the free part. */
    step(direction: 1 | -1) {
      const cam = this.flying ? this.goal : this.cam
      const scale = this.nextStep(direction)
      if (this.dead || !cam || !scale) return
      this.ghost = null
      if (scale === this.stepBase()) return this.toOverview(MOTIONS.step)
      if (!this.sectionId) {
        this.roaming = true
        this.labels = 1
      }
      this.fly(MOTIONS.step, { ...cam, scale })
    }

    /** Closes the section, or takes the zoomed overview back to the whole one. */
    private toOverview(motion: Motion) {
      if (this.sectionId) return this.handlers.section(null)
      this.roaming = false
      this.fly(motion)
    }

    /**
     * Zooms by hand, around the canvas centre or an anchor point.
     * Zooming out near the overview goes back to it; then this returns true.
     */
    private zoomBy(factor: number, anchor?: MapPoint) {
      const { cam } = this
      if (!cam) return false
      const min = this.overview().scale
      const scale = clamp(cam.scale * factor, min, MAX_SCALE)
      if (factor < 1 && scale < min * 1.22) {
        this.toOverview(MOTIONS.overview)
        return true
      }
      this.stop()
      this.cam = { ...cam, scale }
      if (anchor) {
        const { freeWidth, freeHeight } = this.size()
        const shift = 1 / cam.scale - 1 / scale
        this.cam.x += (anchor[0] - this.insets.left - freeWidth / 2) * shift
        this.cam.y += ((anchor[1] - this.insets.top - freeHeight / 2) * shift) / Math.sin(cam.pitch)
      }
      this.cam = this.inRoam(this.cam)
      this.redraw()
      return false
    }

    /** Opens the section under a point, from the overview. */
    private openAt(point: MapPoint) {
      const section = this.sectionAt(point)
      if (!section) return false
      this.handlers.section(section === 'P' ? 'P' : section.id)
      return true
    }

    // Wheel in on the overview opens the section under the pointer; inside a section it zooms.
    // A trackpad keeps sending events after the fingers lift. When a gesture has opened or closed
    // a section, the rest of it is ignored, so it does not disturb the glide.
    private wheel(e: WheelEvent) {
      e.preventDefault()
      const now = performance.now()
      if (now - this.lastWheel > WHEEL_PAUSE) this.wheelSpent = false
      this.lastWheel = now
      if (this.wheelSpent || this.flying || !this.cam || !e.deltaY) return
      if (this.isFree()) {
        // A trackpad pinch arrives as a wheel event with ctrlKey and much smaller steps.
        // The clamp is for a real mouse wheel with Ctrl held.
        const step = e.ctrlKey ? clamp(e.deltaY, -25, 25) * 0.01 : e.deltaY * 0.0016
        this.wheelSpent = this.zoomBy(Math.exp(-step))
      } else if (e.deltaY < 0) {
        this.wheelSpent = this.openAt(this.positionOf(e))
      }
    }

    destroy() {
      this.dead = true
      cancelAnimationFrame(this.coneFrame)
      this.stop()
      this.observer.disconnect()
      this.listeners.abort()
    }
  }
}

export type MapView = InstanceType<ReturnType<typeof createMapView>>
