<script setup lang="ts">
// The preview of one place: an engine SeatView on a canvas that fills its box.
import { onBeforeUnmount, onMounted, useTemplateRef, watch } from 'vue'

import { useEngine } from '@/composables/useEngine'
import { useImagesReady } from '@/composables/useImagesReady'
import type { Covered, FlightStart, SeatView, ViewPlace, ViewPoint } from '@/engine'
import LoadingNote from './LoadingNote.vue'

type SectionPlace = ViewPlace & { section?: { id: string } }

const props = defineProps<{
  place: SectionPlace
  /** Of the camera move, in ms. Default: 480 inside a section, 700 across sections, 240 after a drag. */
  duration?: number
  showLines?: boolean
  thumb?: boolean
  /** Never closer than the whole stage (ADR-19), beside what covers the canvas. */
  wholeStage?: boolean
  /** With wholeStage: the stage is halfway up. */
  centred?: boolean
  /** With wholeStage: the lens that views beside each other share. */
  reach?: number
  /** The camera looks up, and the scene is lower in the picture by this share of its height. */
  tilt?: number
  covered?: Covered
  /** The LED wall plays for a moment after each arrival. */
  live?: boolean
  /** The camera flies to the first place. Any click, key or touch skips that. */
  flight?: FlightStart
  /** The wall waits, while a drag needs the frames. */
  held?: boolean
  /** The alt text, "{yer} konumundan sahne görünümü: {etiketler}". */
  label?: string
}>()

defineOptions({ inheritAttrs: false })

const ready = useImagesReady()
const canvas = useTemplateRef('canvas')
let view: SeatView | null = null
let observer: ResizeObserver | null = null
const input = new AbortController()

/** ms from the release of a finger to the place. */
const SWIPE = 240
let isDragged = false

/** A finger holds the camera on the way to a place beside this one. */
function between(to: ViewPoint, share: number) {
  isDragged = true
  view?.between(to, share)
}
/** Released without a new place. */
function back() {
  if (!isDragged) return
  isDragged = false
  view?.go(props.place, SWIPE)
}
defineExpose({ between, back })

/** The input still reaches its own target: nothing is stopped here. */
function skipOnInput() {
  const skip = (e: Event) => {
    // A key held down since the selection, or the click that ends its press.
    if ((e as KeyboardEvent).repeat || (e.type === 'click' && (e as MouseEvent).detail)) return
    view?.skip()
    input.abort()
  }
  // "click" is for assistive tech, which sends it without a press.
  for (const type of ['pointerdown', 'keydown', 'click']) {
    window.addEventListener(type, skip, { capture: true, passive: true, signal: input.signal })
  }
}

onMounted(() => {
  view = new (useEngine().SeatView)(canvas.value!, {
    thumb: props.thumb,
    live: props.live,
    wholeStage: props.wholeStage,
    centred: props.centred,
    reach: props.reach,
    tilt: props.tilt,
  })
  if (props.covered) view.setCovered(props.covered)
  view.setShowLines(!!props.showLines)
  if (props.flight) {
    view.fly(props.place, props.flight)
    skipOnInput()
  } else view.go(props.place)
  observer = new ResizeObserver(() => view?.resize())
  observer.observe(canvas.value!)
})

watch(
  () => props.place,
  (to, from) => {
    const same = to.section?.id === from.section?.id
    view?.go(to, props.duration ?? (isDragged ? SWIPE : same ? 480 : 700))
    isDragged = false
  },
)
watch(
  () => props.showLines,
  (value) => view?.setShowLines(!!value),
)
watch(
  () => props.covered,
  (value) => view?.setCovered(value ?? {}),
)
watch(
  () => props.held,
  (value) => view?.hold(!!value),
)

onBeforeUnmount(() => {
  input.abort()
  observer?.disconnect()
  view?.destroy()
})
</script>

<template>
  <canvas ref="canvas" v-bind="$attrs" role="img" :aria-label="label"></canvas>
  <!-- Not on the small cards: several would be announced at once. -->
  <LoadingNote v-if="!ready && !thumb" />
</template>

<style scoped>
canvas {
  display: block;
  width: 100%;
  height: 100%;
  background: var(--night);
}
</style>
