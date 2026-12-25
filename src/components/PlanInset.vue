<script setup lang="ts">
// The plan with the sight cone. The cone moves to a new place in 480 ms, ease-out cubic (spec §2).
import { onBeforeUnmount, onMounted, useTemplateRef, watch } from 'vue'

import { useEngine } from '@/composables/useEngine'
import type { PlanPlace } from '@/engine'
import { useUiStore } from '@/stores/ui'

const MOVE = 480

const props = defineProps<{ place: PlanPlace }>()

const ui = useUiStore()
const canvas = useTemplateRef('canvas')
let shown: PlanPlace = props.place
let observer: ResizeObserver | null = null
let raf = 0

const draw = () => useEngine().drawPlan(canvas.value!, shown)

watch(
  () => props.place,
  (to) => {
    cancelAnimationFrame(raf)
    const from = shown
    if (ui.reducedMotion || useEngine().prefersReducedMotion()) {
      shown = to
      draw()
      return
    }
    const start = performance.now()
    const frame = (now: number) => {
      const u = Math.min(1, Math.max(0, (now - start) / MOVE))
      const k = 1 - Math.pow(1 - u, 3)
      shown = {
        x: from.x + (to.x - from.x) * k,
        y: from.y + (to.y - from.y) * k,
        section: to.section,
      }
      draw()
      if (u < 1) raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
  },
)

onMounted(() => {
  draw()
  observer = new ResizeObserver(draw)
  observer.observe(canvas.value!)
})

onBeforeUnmount(() => {
  cancelAnimationFrame(raf)
  observer?.disconnect()
})
</script>

<template>
  <canvas ref="canvas" role="img" aria-label="Mekân planında yerin ve sahneye bakış açın"></canvas>
</template>

<style scoped>
canvas {
  display: block;
  width: var(--inset-width);
  height: var(--inset-height);
  border-radius: var(--radius-button);
  background: var(--glass-soft);
}
</style>
