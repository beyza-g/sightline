<script setup lang="ts">
// The map canvas, driven by the flow store, with its keyboard controls on top.
import { computed, onBeforeUnmount, onMounted, shallowRef, useTemplateRef, watch } from 'vue'

import { useEngine } from '@/composables/useEngine'
import { useImagesReady } from '@/composables/useImagesReady'
import { placeTitle, venue } from '@/copy'
import {
  coneEnds,
  placeNearTags,
  placeTags,
  type Group,
  type MapInsets,
  type MapView,
  type Seat,
} from '@/engine'
import { useFlowStore } from '@/stores/flow'
import { useUiStore } from '@/stores/ui'
import LoadingNote from './LoadingNote.vue'
import SeatGrid, { type Spot } from './SeatGrid.vue'
import type { Mark } from './SuggestionMarkers.vue'

/** Where Enter puts the group in the standing area: in the middle, 5 m from the stage. */
const STANDING_START = [0, 5] as const

/** The box of the seat panel, while it is open. On a phone never the full sheet. */
const props = defineProps<{
  panel?: { width: number; height: number } | null
  /** On a phone the bar of a seat in another section, at the bottom. */
  bar?: { width: number; height: number } | null
  /** On desktop the card of a seat that has no panel, at the bottom right. */
  card?: { width: number; height: number } | null
  /** With the suggestions open: their places, and the box that covers the map, under or beside it. */
  suggested?: {
    groups: Group[]
    active: number
    beside: boolean
    box: { width: number; height: number }
  } | null
}>()
const emit = defineEmits<{ marks: [marks: Mark[]] }>()

const flow = useFlowStore()
const ui = useUiStore()
const engine = useEngine()
const ready = useImagesReady()
const canvas = useTemplateRef('canvas')
const grid = useTemplateRef('grid')
const standingButton = useTemplateRef('standing')

const section = computed(() => {
  const open = engine.sectionsById[flow.sectionId ?? '']
  return open?.soldOut ? null : open // no seat of a sold-out section can be chosen
})
const standing = computed(() =>
  flow.selection?.pit ? flow.selection : engine.standingGroup(flow.size, ...STANDING_START),
)

// The header, the actions and the key at the bottom, as in design/screens, and the seat panel: on
// the right on desktop, at the bottom on mobile.
const PHONE_OVERVIEW = 148
/** The legend, and in a narrow window also the card above it, which would cover J and K. */
const DESKTOP_OVERVIEW = 80
const NARROW_OVERVIEW = 180
/** The actions above the seat sheet, which must not cover the selected seat. */
const PHONE_ACTIONS = 72
/** The price of the section and the actions, without the seat legend. */
const NO_LEGEND = 128
/** The zoom buttons side by side, above the price. */
const ZOOM_ROW = 54
/** On both sides of the card of the selected seat. */
const CARD_SIDES = 24 + 16
/** The title and the buttons over the map of the suggestions. */
const SUGGEST_TOP = 56
/** The selectors over it, and air for the labels, on desktop. */
const SUGGEST_BESIDE = { top: 76, bottom: 20, edge: 16 }
/** Metres from the middle to the outer edge of F and K. */
const VENUE_HALF = 35
/** The zoom buttons of desktop: multiples of the overview, or of the open section. */
const DESKTOP_ZOOM = { steps: [1, 1.4, 1.9], ofView: true }
const PHONE_ZOOM = { steps: [1, 2, 4, 7], ofView: false }
const insets = computed<MapInsets>(() => {
  const side = ui.isMobile ? 6 : 0
  // Phones: the price of the section is above the actions, and the seat legend between them, which
  // the standing area does not have. On the overview the key, "Bana öner" and its hint.
  // Desktop: the legend and the actions are at the bottom left.
  const open = !ui.isMobile ? 130 : flow.sectionId === 'P' ? NO_LEGEND : 166
  const bottom = flow.sectionId
    ? open
    : ui.isMobile
      ? PHONE_OVERVIEW
      : ui.isNarrow
        ? NARROW_OVERVIEW
        : DESKTOP_OVERVIEW
  const { panel, bar, card, suggested } = props
  if (suggested?.beside) {
    const { top, bottom } = SUGGEST_BESIDE
    return { left: 0, right: suggested.box.width, top, bottom }
  }
  if (suggested) return { left: 6, right: 6, top: SUGGEST_TOP, bottom: suggested.box.height }
  if (panel && ui.isMobile) {
    return { left: side, right: side, top: 64, bottom: panel.height + PHONE_ACTIONS }
  }
  // The bar takes the room of the seat legend. It lifts the zoom buttons, which cover no seat either.
  if (bar) return { left: side, right: side, top: 64, bottom: NO_LEGEND + ZOOM_ROW + bar.height }
  if (card) {
    const bottom = flow.sectionId ? open : DESKTOP_OVERVIEW
    return { left: 0, right: card.width + CARD_SIDES, top: 64, bottom }
  }
  return { left: side, right: side + (panel?.width ?? 0), top: 64, bottom }
})

let map: MapView | null = null
let focusedSeat: Seat | null = null
const spot = shallowRef<Spot | null>(null)

/** Keeps the focus ring on its seat, or on the standing point, while the camera moves. */
function placeSpot() {
  if (!map?.camera) return
  const at = focusedSeat ?? (flow.sectionId === 'P' ? standing.value : null)
  if (!at) return
  const [x, y, metre] = map.projection()(at.x, at.y, at.z + 0.1)
  spot.value = { x, y, size: Math.max(24, metre * 0.6) }
}

/** The numbered places of the suggestions and their labels, once the camera is there. */
let marked = ''
function placeMarks() {
  if (!map?.camera || !props.suggested) return void (marked = '')
  if (map.isFlying) return
  const { clientWidth: width, clientHeight: height } = canvas.value!
  const { top, right, bottom } = insets.value
  const { beside } = props.suggested
  const project = map.projection()
  const places = props.suggested.groups.map((group) => {
    const [x, y] = project(group.x, group.y, group.pit ? 0.1 : group.z)
    const { name } = group.section
    return { x: Math.round(x), y: Math.round(y), name, width: 48 + 8 * name.length }
  })
  const key = JSON.stringify([places, width, height, top, right, bottom])
  if (key === marked) return
  marked = key
  const [middle, , metre] = project(0, 12, 0)
  const half = Math.min(width / 2 - 10, VENUE_HALF * metre + 36)
  const [stageLeft, stageTop] = project(-11, -10, 1.5)
  const [stageRight, stageBottom] = project(11, 0, 1.5)
  const tags = beside
    ? nearTags(places, props.suggested.groups, width - right)
    : placeTags(
        places,
        { left: middle - half, right: middle + half, top, bottom: height - bottom - 4 },
        { left: stageLeft - 4, right: stageRight + 4, top: stageTop, bottom: stageBottom },
      )
  emit(
    'marks',
    places.map((place, i) => ({ ...place, tag: tags[i]! })),
  )
}

/** The labels on the drawn venue: off the suggested blocks, the sight cones and the stage. */
function nearTags(places: Parameters<typeof placeNearTags>[0], groups: Group[], width: number) {
  const project = map!.projection()
  const { screens } = engine.geometry
  const [left, right] = [
    Math.min(...screens.map(({ x }) => project(x[0], -2, 4)[0])),
    Math.max(...screens.map(({ x }) => project(x[1], -2, 4)[0])),
  ]
  const shares = Array.from({ length: 21 }, (_, i) => i / 20)
  const cones = groups.flatMap((group) => {
    const [a, b] = coneEnds(group).map(([x, y]) => project(x, y, 1.5))
    const [x, y] = project(group.x, group.y, group.z)
    return shares.slice(2).flatMap((far) =>
      shares.map((across) => ({
        x: x + (a![0] + (b![0] - a![0]) * across - x) * far,
        y: y + (a![1] + (b![1] - a![1]) * across - y) * far,
      })),
    )
  })
  const { top, bottom, edge } = SUGGEST_BESIDE
  const seats = groups.flatMap(({ section }) => ('rows' in section ? section.rows : []))
  const blocks = seats.flatMap((row) =>
    row.seats.map((seat) => {
      const [x, y] = project(seat.x, seat.y, seat.z)
      return { x, y }
    }),
  )
  return placeNearTags(
    places,
    { left: edge, right: width - edge, top, bottom: canvas.value!.clientHeight - bottom },
    { left, right, top: project(0, -9, 11.4)[1], bottom: project(0, 0, 0)[1] },
    [...blocks, ...cones],
  )
}

const canZoom = shallowRef({ in: true, out: false })

/** After each frame. A new object only when something changed, or every frame would render. */
function onDrawn() {
  placeSpot()
  placeMarks()
  if (!map) return
  const next = { in: map.canStep(1), out: map.canStep(-1) }
  if (next.in !== canZoom.value.in || next.out !== canZoom.value.out) canZoom.value = next
}

function preview(seat: Seat | null) {
  focusedSeat = seat
  map?.previewSeat(seat)
  placeSpot()
}

// With the suggestions the whole venue shows, with only their numbers on it.
const state = () => ({
  sectionId: props.suggested ? null : flow.sectionId,
  selection: props.suggested ? null : flow.selection,
  groupSize: flow.size,
  suggested: props.suggested ? { ...props.suggested, drawn: props.suggested.beside } : null,
  zoom: ui.isMobile ? PHONE_ZOOM : DESKTOP_ZOOM,
  insets: insets.value,
  // In a section the steps do not change with the seat sheet. On the overview the first step is what
  // shows, which the small sheet makes smaller.
  overviewInsets:
    ui.isMobile && flow.sectionId
      ? { left: 6, right: 6, top: 64, bottom: PHONE_OVERVIEW }
      : insets.value,
})

onMounted(() => {
  map = new engine.MapView(canvas.value!, {
    section: flow.openSection,
    pick: flow.pick,
    fail: flow.fail,
    drawn: onDrawn,
  })
  map.set({ ...state(), duration: 0 })
})
// One set() for all changes of a tick, so they share one glide.
watch(state, (next) => map?.set(next), { flush: 'post' })
onBeforeUnmount(() => map?.destroy())

const holdsFocus = () =>
  !!grid.value?.$el.contains(document.activeElement) ||
  (!!standingButton.value && standingButton.value === document.activeElement)

/** Moves the focus to the seats or the standing point. Nothing happens in a sold-out section. */
function focusPlace() {
  if (grid.value) void grid.value.focus()
  else standingButton.value?.focus({ preventScroll: true })
}

/** For the zoom buttons, which are after the toast in VenueView, so Tab reaches the toast first. */
const step = (direction: 1 | -1) => map?.step(direction)

defineExpose({ holdsFocus, focusPlace, canZoom, step })
</script>

<template>
  <div class="map">
    <canvas ref="canvas" role="img" :aria-label="venue.map(ui.isMobile)"></canvas>
    <LoadingNote v-if="!ready" />
    <SeatGrid
      v-if="section"
      ref="grid"
      :section="section"
      :selection="flow.selection"
      :size="flow.size"
      :spot="spot"
      @preview="preview"
      @choose="flow.chooseSeat"
    />
    <button
      v-else-if="flow.sectionId === 'P'"
      ref="standing"
      type="button"
      class="standing"
      :aria-label="`${placeTitle(standing, engine.placeLabel(standing))}, ${engine.formatPrice(standing.total)}`"
      :aria-pressed="!!flow.selection?.pit"
      :style="spot ? { transform: `translate(${spot.x - 22}px, ${spot.y - 22}px)` } : undefined"
      @click="flow.pick(standing)"
    ></button>
  </div>
</template>

<style scoped>
.map {
  position: absolute;
  inset: 0;
  z-index: var(--z-map);
  /* clip and not hidden: focusing a control must not scroll the box. */
  overflow: clip;
}
canvas {
  display: block;
  width: 100%;
  height: 100%;
}
button.standing {
  position: absolute;
  top: 0;
  left: 0;
  width: 44px;
  height: 44px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: none;
  pointer-events: none;
}
</style>
