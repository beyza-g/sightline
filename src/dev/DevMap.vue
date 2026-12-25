<script setup lang="ts">
// /dev/map, registered in development only: the full MapView, to check by hand.
import { markRaw, onBeforeUnmount, onMounted, ref, shallowRef, useTemplateRef, watch } from 'vue'

import geometry from '../../design/venue-geometry.json'
import { venueImageUrls } from '@/assets/venue'
import {
  createVenueEngine,
  type Group,
  type MapCamera,
  type MapView,
  type Seat,
  type VenueGeometry,
} from '@/engine'
import { loadArchivo } from './archivo'

const engine = markRaw(createVenueEngine(geometry as unknown as VenueGeometry))
engine.loadImages(venueImageUrls)
void loadArchivo().then(() => map?.redraw())

const canvas = useTemplateRef('canvas')
const panel = useTemplateRef('panel')

const groupSize = ref(2)
const showPanel = ref(true)
const sectionId = ref<string | null>(null)
const selection = shallowRef<Group | null>(null)
const camera = shallowRef<Readonly<MapCamera> | null>(null)
const hoveredSeat = shallowRef<Seat | null>(null)
const message = ref('')

let map: MapView | null = null
let observer: ResizeObserver | null = null

/** What the panel covers: the right side, or the bottom on a narrow window. */
function measureInsets() {
  const insets = { left: 0, right: 0, top: 0, bottom: 0 }
  if (!showPanel.value || !panel.value || !canvas.value) return insets
  const { offsetWidth, offsetHeight } = panel.value
  if (offsetWidth < canvas.value.clientWidth) insets.right = offsetWidth
  else insets.bottom = offsetHeight
  return insets
}

const toOverview = () => (sectionId.value = null)

function updateHover(e: PointerEvent) {
  hoveredSeat.value = map?.seatAt([e.offsetX, e.offsetY]) ?? null
}

function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape') toOverview()
}

onMounted(() => {
  map = new engine.MapView(canvas.value!, {
    section: (id) => {
      sectionId.value = id
      message.value = ''
    },
    pick: (group) => {
      selection.value = group
      message.value = ''
    },
    fail: (seat, nearest, isSold) => {
      const where = nearest ? engine.placeLabel(nearest) : 'yok'
      message.value = `${seat.id}: ${isSold ? 'dolu' : 'sığmıyor'}. En yakını: ${where}`
    },
    soldOut: (section) => (message.value = `${section.name}: tükendi`),
    drawn: () => (camera.value = map!.camera),
  })
  map.set({ groupSize: groupSize.value, insets: measureInsets(), duration: 0 })
  observer = new ResizeObserver(() => map?.set({ insets: measureInsets() }))
  observer.observe(panel.value!)
  window.addEventListener('keydown', onKeydown)
})

// One set() for all changes of a tick, so they share one glide.
watch(
  [sectionId, selection, groupSize, showPanel],
  () => {
    hoveredSeat.value = null
    map?.set({
      sectionId: sectionId.value,
      selection: selection.value,
      groupSize: groupSize.value,
      insets: measureInsets(),
    })
  },
  { flush: 'post' },
)

// The old group has the wrong size. Moving it to the new one is product logic (session 5).
watch(groupSize, () => (selection.value = null))

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
  observer?.disconnect()
  map?.destroy()
})
</script>

<template>
  <main>
    <canvas
      ref="canvas"
      data-testid="map"
      @pointermove="updateHover"
      @pointerleave="hoveredSeat = null"
    ></canvas>
    <aside v-show="showPanel" ref="panel">Sahte panel (420 px)</aside>
    <div class="controls">
      <label>
        Kişi
        <select v-model.number="groupSize">
          <option v-for="n in 8" :key="n" :value="n">{{ n }}</option>
        </select>
      </label>
      <label><input v-model="showPanel" type="checkbox" /> Panel</label>
      <button type="button" :disabled="!sectionId" @click="toOverview">Tüm mekân</button>
      <button type="button" :disabled="!selection" @click="selection = null">Seçimi kaldır</button>
    </div>
    <dl>
      <dt>Bölüm</dt>
      <dd data-testid="section">{{ sectionId ?? 'genel' }}</dd>
      <dt>Kamera</dt>
      <dd data-testid="camera">
        <template v-if="camera">
          x {{ camera.x.toFixed(2) }} · y {{ camera.y.toFixed(2) }} · z {{ camera.z.toFixed(2) }} ·
          {{ camera.scale.toFixed(2) }} px/m · {{ camera.pitch.toFixed(2) }} rad
        </template>
      </dd>
      <dt>Koltuk</dt>
      <dd data-testid="seat">
        {{ hoveredSeat ? `${hoveredSeat.id} (${hoveredSeat.state})` : '–' }}
      </dd>
      <dt>Seçim</dt>
      <dd data-testid="selection">{{ selection ? engine.placeLabel(selection) : '–' }}</dd>
      <dt>Mesaj</dt>
      <dd data-testid="message">{{ message || '–' }}</dd>
    </dl>
  </main>
</template>

<style scoped>
main {
  position: fixed;
  inset: 0;
  overflow: hidden;
  background: #040818;
  color: #fff;
  font:
    13px/1.4 Archivo,
    sans-serif;
}
canvas {
  display: block;
  width: 100%;
  height: 100%;
}
aside {
  position: absolute;
  inset: 0 0 0 auto;
  box-sizing: border-box;
  width: 420px;
  padding: 20px;
  background: #fff;
  color: #0b1020;
}
.controls,
dl {
  position: absolute;
  left: 12px;
  margin: 0;
  padding: 8px 12px;
  border-radius: 10px;
  background: rgba(6, 12, 34, 0.9);
}
.controls {
  top: 12px;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}
dl {
  bottom: 12px;
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 0 12px;
  pointer-events: none;
  font-variant-numeric: tabular-nums;
}
dd {
  margin: 0;
}
@media (max-width: 760px) {
  aside {
    inset: auto 0 0;
    width: 100%;
    height: 40%;
  }
  dl {
    top: 64px;
    bottom: auto;
  }
}
</style>
