<script setup lang="ts">
// The preview of one place: an engine SeatView on a canvas that fills its box.
import { onBeforeUnmount, onMounted, useTemplateRef, watch } from 'vue'

import { backdrop } from '@/composables/useBackdrop'
import { useEngine } from '@/composables/useEngine'
import { useImagesReady } from '@/composables/useImagesReady'
import type { SeatView, ViewPlace, ViewPoint } from '@/engine'
import LoadingNote from './LoadingNote.vue'

type SectionPlace = ViewPlace & { section?: { id: string } }

const props = defineProps<{
  place: SectionPlace
  /** Of the camera move, in ms. Default: 480 inside a section, 700 across sections, 240 after a drag. */
  duration?: number
  showLines?: boolean
  thumb?: boolean
  /** The LED wall plays for a moment after each arrival. */
  live?: boolean
  /** The wall waits, while a drag needs the frames. */
  held?: boolean
  /** The alt text, "{yer} konumundan sahne görünümü: {etiketler}". */
  label?: string
}>()

defineOptions({ inheritAttrs: false })

const ready = useImagesReady()
const canvas = useTemplateRef('canvas')
const behind = useTemplateRef('behind')
let view: SeatView | null = null
let observer: ResizeObserver | null = null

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

/** Only the live view is drawn in 3D. There is one 3D canvas, and it moves to the view on the page. */
function setBackdrop() {
  const scene = backdrop.value
  if (scene) behind.value!.replaceChildren(scene.canvas)
  view?.setBackdrop(scene)
}

onMounted(() => {
  view = new (useEngine().SeatView)(canvas.value!, { thumb: props.thumb, live: props.live })
  if (props.live) setBackdrop()
  view.setShowLines(!!props.showLines)
  view.go(props.place)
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
  () => props.held,
  (value) => view?.hold(!!value),
)

// After the box for the 3D canvas is there, or gone.
watch(
  backdrop,
  () => {
    if (props.live) setBackdrop()
  },
  { flush: 'post' },
)

onBeforeUnmount(() => {
  observer?.disconnect()
  view?.destroy()
})
</script>

<template>
  <div v-if="live && backdrop" ref="behind" class="behind" aria-hidden="true"></div>
  <canvas
    ref="canvas"
    :class="{ clear: live && backdrop }"
    v-bind="$attrs"
    role="img"
    :aria-label="label"
  ></canvas>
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
/* Over the 3D canvas. */
.clear {
  position: relative;
  background: none;
}
.behind {
  position: absolute;
  inset: 0;
  background: var(--night);
}
.behind :deep(canvas) {
  display: block;
  width: 100%;
  height: 100%;
}
</style>
