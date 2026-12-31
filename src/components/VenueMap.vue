<script setup lang="ts">
// The map canvas, driven by the flow store, with its keyboard controls on top.
import { computed, onBeforeUnmount, onMounted, shallowRef, useTemplateRef, watch } from 'vue'

import { useEngine } from '@/composables/useEngine'
import { useImagesReady } from '@/composables/useImagesReady'
import { placeTitle, venue } from '@/copy'
import { placeTags, type Group, type MapInsets, type MapView, type Seat } from '@/engine'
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
  /** On a phone with the suggestions open: their places, and the height of their sheet. */
  suggested?: { groups: Group[]; active: number; height: number } | null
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
/** The title and the buttons over the map of the suggestions. */
const SUGGEST_TOP = 56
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
  const open = !ui.isMobile ? 130 : flow.sectionId === 'P' ? 128 : 166
  const bottom = flow.sectionId
    ? open
    : ui.isMobile
      ? PHONE_OVERVIEW
      : ui.isNarrow
        ? NARROW_OVERVIEW
        : DESKTOP_OVERVIEW
  const { panel, suggested } = props
  if (suggested) return { left: side, right: side, top: SUGGEST_TOP, bottom: suggested.height }
  if (panel && ui.isMobile) {
    return { left: side, right: side, top: 64, bottom: panel.height + PHONE_ACTIONS }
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
  const { top, bottom } = insets.value
  const project = map.projection()
  const places = props.suggested.groups.map((group) => {
    const [x, y] = project(group.x, group.y, group.pit ? 0.1 : group.z)
    const { name } = group.section
    return { x: Math.round(x), y: Math.round(y), name, width: 48 + 8 * name.length }
  })
  const key = JSON.stringify([places, width, height, top, bottom])
  if (key === marked) return
  marked = key
  const [middle, , metre] = project(0, 12, 0)
  const half = Math.min(width / 2 - 10, VENUE_HALF * metre + 36)
  const [stageLeft, stageTop] = project(-11, -10, 1.5)
  const [stageRight, stageBottom] = project(11, 0, 1.5)
  const tags = placeTags(
    places,
    { left: middle - half, right: middle + half, top, bottom: height - bottom - 4 },
    { left: stageLeft - 4, right: stageRight + 4, top: stageTop, bottom: stageBottom },
  )
  emit(
    'marks',
    places.map((place, i) => ({ ...place, tag: tags[i]! })),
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

// With the suggestions of a phone the whole venue shows, with only their numbers on it.
const state = () => ({
  sectionId: props.suggested ? null : flow.sectionId,
  selection: props.suggested ? null : flow.selection,
  groupSize: flow.size,
  suggested: props.suggested ?? null,
  zoom: ui.isMobile ? PHONE_ZOOM : DESKTOP_ZOOM,
  insets: insets.value,
  overviewInsets: ui.isMobile ? { left: 6, right: 6, top: 64, bottom: PHONE_OVERVIEW } : undefined,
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
