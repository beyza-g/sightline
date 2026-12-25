<script setup lang="ts">
// Playground only: one SeatView for one place. The product's SeatViewCanvas comes in session 4.
import { computed, onBeforeUnmount, onMounted, shallowRef, useTemplateRef, watch } from 'vue'

import type { Direction, Group, SeatView, VenueEngine } from '@/engine'

const props = defineProps<{ engine: VenueEngine; start: Group; showLines: boolean }>()

const STEPS: [Direction, string][] = [
  ['left', '← Sol'],
  ['right', 'Sağ →'],
  ['forward', '↑ Öne'],
  ['back', '↓ Arkaya'],
]

const viewCanvas = useTemplateRef('viewCanvas')
const planCanvas = useTemplateRef('planCanvas')
const group = shallowRef(props.start)
const moves = computed(() =>
  STEPS.map(([direction, label]) => ({
    label,
    to: props.engine.moveGroup(group.value, direction),
  })),
)

let view: SeatView | null = null
let observer: ResizeObserver | null = null

const drawPlan = () => props.engine.drawPlan(planCanvas.value!, group.value)

onMounted(() => {
  view = new props.engine.SeatView(viewCanvas.value!)
  view.setShowLines(props.showLines)
  view.go(group.value)
  observer = new ResizeObserver(() => {
    view?.redraw()
    drawPlan()
  })
  observer.observe(viewCanvas.value!)
})

watch(group, (to) => {
  view?.go(to, 480)
  drawPlan()
})
watch(
  () => props.showLines,
  (value) => view?.setShowLines(value),
)

onBeforeUnmount(() => {
  observer?.disconnect()
  view?.destroy()
})
</script>

<template>
  <figure>
    <div class="stack">
      <canvas ref="viewCanvas" class="view"></canvas>
      <canvas ref="planCanvas" class="plan"></canvas>
    </div>
    <figcaption>
      <strong>{{ engine.placeLabel(group) }}</strong>
      <span>{{
        engine
          .describeView(group)
          .chips.map((c) => c.text)
          .join(' · ')
      }}</span>
    </figcaption>
    <div class="steps">
      <button
        v-for="move in moves"
        :key="move.label"
        type="button"
        :disabled="!move.to"
        @click="group = move.to!"
      >
        {{ move.label }}
      </button>
      <button type="button" @click="group = start">Sıfırla</button>
    </div>
  </figure>
</template>

<style scoped>
figure {
  margin: 0;
}
.stack {
  position: relative;
}
.view {
  display: block;
  width: 100%;
  aspect-ratio: 10 / 7;
  background: #040818;
}
.plan {
  position: absolute;
  right: 8px;
  bottom: 8px;
  width: 168px;
  height: 124px;
  background: rgba(4, 9, 28, 0.84);
}
figcaption {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  padding: 8px 0;
}
.steps {
  display: flex;
  gap: 6px;
}
</style>
