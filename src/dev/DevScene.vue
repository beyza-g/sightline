<script setup lang="ts">
// /dev/3d, registered in development only: 2D beside 3D for two seats and the overview of the map.
// scripts/measure-3d.mjs measures the flight here, with both 3D canvases live. ?post turns bloom
// and blur on, to see what they cost.
import { markRaw, onBeforeUnmount, onMounted, ref } from 'vue'

import geometry from '../../design/venue-geometry.json'
import { venueImageUrls } from '@/assets/venue'
import { createVenueEngine, type Backdrop, type MapView, type VenueGeometry } from '@/engine'
import type { SeatView } from '@/engine'
import { createBackdrop, createMapBackdrop } from '@/renderer3d'

const engine = markRaw(createVenueEngine(geometry as unknown as VenueGeometry))
engine.loadImages(venueImageUrls)

const place = (id: string, size: number) =>
  engine.fitGroup(
    engine.allSeats.find((seat) => seat.id === id)!,
    size,
  )!
const SEATS = [
  { name: 'D7', place: place('D7-4', 3) },
  { name: 'L4', place: place('L4-6', 2) },
]
const FLIGHT_VIEW = 700 // ms, as between sections
const MAP_INSETS = { left: 0, right: 0, top: 64, bottom: 80 } // as on /mekan at 1440

const root = ref<HTMLElement | null>(null)
const lines = ref(false)
const away = ref(false)
const post = new URLSearchParams(location.search).has('post') ? { bloom: true, blur: true } : {}
const views: SeatView[] = []
const backdrops: Pick<Backdrop, 'canvas' | 'dispose'>[] = []
let map: MapView | null = null

const box = (name: string) => root.value!.querySelector<HTMLElement>(`[data-box="${name}"]`)!
const canvasOf = (name: string) => box(name).querySelector('canvas')!

function drawLines() {
  for (const view of views) view.setShowLines(lines.value)
}

/** The map flies into D while the seat view goes from one section to another, and back. */
function fly() {
  away.value = !away.value
  const target = SEATS[0]!.place
  map!.set({
    sectionId: away.value ? 'D' : null,
    selection: away.value ? target : null,
  })
  views[1]!.go(away.value ? place('H11-12', 3) : target, FLIGHT_VIEW)
}

onMounted(() => {
  for (const seat of SEATS) {
    const flat = new engine.SeatView(canvasOf(`${seat.name}-2d`))
    const deep = new engine.SeatView(canvasOf(`${seat.name}-3d`))
    const backdrop = createBackdrop(engine, post)
    box(`${seat.name}-3d`).prepend(backdrop.canvas)
    deep.setBackdrop(backdrop)
    flat.go(seat.place)
    deep.go(seat.place)
    views.push(flat, deep)
    backdrops.push(backdrop)
  }
  const deepMap = createMapBackdrop(engine, post)
  box('map-3d').append(deepMap.canvas)
  backdrops.push(deepMap)
  const flat = canvasOf('map-2d')
  const { left, right, top, bottom } = MAP_INSETS
  const ignore = () => {}
  map = new engine.MapView(flat, {
    section: ignore,
    pick: ignore,
    fail: ignore,
    drawn() {
      const { clientWidth: width, clientHeight: height } = flat
      const centre = [left + (width - left - right) / 2, top + (height - top - bottom) / 2] as const
      deepMap.draw(map!.camera!, width, height, ...centre)
    },
  })
  map.set({ insets: MAP_INSETS, duration: 0 })
})

onBeforeUnmount(() => {
  map?.destroy()
  views.forEach((view) => view.destroy())
  backdrops.forEach((backdrop) => backdrop.dispose())
})
</script>

<template>
  <main ref="root">
    <p>
      <label><input v-model="lines" type="checkbox" @change="drawLines" /> Çizim</label>
      <button type="button" @click="fly">Uçuş</button>
    </p>
    <div v-for="seat in SEATS" :key="seat.name" class="pair" :data-pair="seat.name">
      <div class="view" :data-box="`${seat.name}-2d`"><canvas></canvas></div>
      <div class="view" :data-box="`${seat.name}-3d`"><canvas></canvas></div>
    </div>
    <div class="pair" data-pair="map">
      <div class="map" data-box="map-2d"><canvas></canvas></div>
      <div class="map" data-box="map-3d"></div>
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
.map {
  position: relative;
  width: 1440px;
  height: 803px;
}
.view :deep(canvas),
.map :deep(canvas) {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}
</style>
