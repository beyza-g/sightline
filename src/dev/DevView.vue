<script setup lang="ts">
// /dev/view, registered in development only: the seat preview, to check by eye.
import { markRaw, ref } from 'vue'

import geometry from '../../design/venue-geometry.json'
import { venueImageUrls } from '@/assets/venue'
import { createVenueEngine, type VenueGeometry } from '@/engine'
import SeatPreview from './SeatPreview.vue'

const engine = markRaw(createVenueEngine(geometry as unknown as VenueGeometry))
engine.loadImages(venueImageUrls)

// [seat in the group, group size]
const places = (
  [
    ['D7-4', 3],
    ['C2-10', 1],
    ['H11-12', 3],
    ['F11-4', 3],
  ] as const
).map(([id, size]) =>
  engine.fitGroup(
    engine.allSeats.find((s) => s.id === id)!,
    size,
  )!,
)

const showLines = ref(false)
</script>

<template>
  <main>
    <label><input v-model="showLines" type="checkbox" /> Çizim</label>
    <div class="grid">
      <SeatPreview
        v-for="place in places"
        :key="place.key"
        :engine="engine"
        :start="place"
        :show-lines="showLines"
      />
    </div>
  </main>
</template>

<style scoped>
main {
  padding: 16px;
  font-family: sans-serif;
}
.grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(420px, 1fr));
  gap: 24px;
  margin-top: 12px;
}
</style>
