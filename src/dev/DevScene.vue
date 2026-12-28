<script setup lang="ts">
// /dev/3d, registered in development only: 2D beside 3D for two seats. ?bloom=0 turns the bloom
// off. ?cam=x,y,eye adds a view from any point, such as from above.
import { markRaw, onBeforeUnmount, onMounted, ref } from 'vue'

import geometry from '../../design/venue-geometry.json'
import { venueImageUrls } from '@/assets/venue'
import {
  createVenueEngine,
  type Backdrop,
  type SeatView,
  type VenueGeometry,
  type ViewPlace,
} from '@/engine'
import { createBackdrop } from '@/renderer3d'

const engine = markRaw(createVenueEngine(geometry as unknown as VenueGeometry))
engine.loadImages(venueImageUrls)

const place = (id: string, size: number) =>
  engine.fitGroup(
    engine.allSeats.find((seat) => seat.id === id)!,
    size,
  )!
const query = new URLSearchParams(location.search)
const SEATS: { name: string; place: ViewPlace }[] = [
  { name: 'D7', place: place('D7-4', 3) },
  { name: 'L4', place: place('L4-6', 2) },
]
const free = query.get('cam')?.split(',').map(Number)
if (free) SEATS.push({ name: 'cam', place: { x: free[0]!, y: free[1]!, eye: free[2]! } })

const root = ref<HTMLElement | null>(null)
const lines = ref(false)
const views: SeatView[] = []
const backdrops: Backdrop[] = []

const box = (name: string) => root.value!.querySelector<HTMLElement>(`[data-box="${name}"]`)!
const canvasOf = (name: string) => box(name).querySelector('canvas')!

function drawLines() {
  for (const view of views) view.setShowLines(lines.value)
}

// The scene is made from the pictures, as on /mekan, where it is built after them.
onMounted(() =>
  engine.whenReady(() => {
    for (const seat of SEATS) {
      const flat = new engine.SeatView(canvasOf(`${seat.name}-2d`))
      const deep = new engine.SeatView(canvasOf(`${seat.name}-3d`))
      const backdrop = createBackdrop(engine, { bloom: query.get('bloom') !== '0' })
      box(`${seat.name}-3d`).prepend(backdrop.canvas)
      deep.setBackdrop(backdrop)
      flat.go(seat.place)
      deep.go(seat.place)
      views.push(flat, deep)
      backdrops.push(backdrop)
    }
  }),
)

onBeforeUnmount(() => {
  views.forEach((view) => view.destroy())
  backdrops.forEach((backdrop) => backdrop.dispose())
})
</script>

<template>
  <main ref="root">
    <p>
      <label><input v-model="lines" type="checkbox" @change="drawLines" /> Çizim</label>
    </p>
    <div v-for="seat in SEATS" :key="seat.name" class="pair" :data-pair="seat.name">
      <div class="view" :data-box="`${seat.name}-2d`"><canvas></canvas></div>
      <div class="view" :data-box="`${seat.name}-3d`"><canvas></canvas></div>
    </div>
  </main>
</template>

<style scoped>
main {
  padding: 16px;
  font-family: sans-serif;
}
.pair {
  display: flex;
  gap: 16px;
  width: max-content;
  margin-bottom: 16px;
}
/* The sizes on /mekan at 1440×900. */
.view {
  position: relative;
  width: 835px;
  height: 567px;
}
.view :deep(canvas) {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}
</style>
