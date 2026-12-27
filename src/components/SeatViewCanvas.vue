<script setup lang="ts">
// The preview of one place: an engine SeatView on a canvas that fills its box.
import { onBeforeUnmount, onMounted, useTemplateRef, watch } from 'vue'

import { useEngine } from '@/composables/useEngine'
import { useImagesReady } from '@/composables/useImagesReady'
import type { SeatView, ViewPlace } from '@/engine'
import LoadingNote from './LoadingNote.vue'

type SectionPlace = ViewPlace & { section?: { id: string } }

const props = defineProps<{
  place: SectionPlace
  /** Of the camera move, in ms. Default: 480 inside a section, 700 across sections. */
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
let view: SeatView | null = null
let observer: ResizeObserver | null = null

onMounted(() => {
  view = new (useEngine().SeatView)(canvas.value!, { thumb: props.thumb, live: props.live })
  view.setShowLines(!!props.showLines)
  view.go(props.place)
  observer = new ResizeObserver(() => view?.resize())
  observer.observe(canvas.value!)
})

watch(
  () => props.place,
  (to, from) => {
    const same = to.section?.id === from.section?.id
    view?.go(to, props.duration ?? (same ? 480 : 700))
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

onBeforeUnmount(() => {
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
