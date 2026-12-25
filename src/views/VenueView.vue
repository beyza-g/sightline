<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, useTemplateRef, watch } from 'vue'

import AppToast from '@/components/AppToast.vue'
import BottomActions from '@/components/BottomActions.vue'
import GroupSizeDialog from '@/components/GroupSizeDialog.vue'
import MapKey from '@/components/MapKey.vue'
import SeatLegend from '@/components/SeatLegend.vue'
import SectionList from '@/components/SectionList.vue'
import SelectedPlace from '@/components/SelectedPlace.vue'
import VenueHeader from '@/components/VenueHeader.vue'
import VenueMap from '@/components/VenueMap.vue'
import { useEngine } from '@/composables/useEngine'
import { venue } from '@/copy'
import type { Direction } from '@/engine'
import { useFlowStore } from '@/stores/flow'

const DIRECTIONS: Record<string, Direction> = {
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowUp: 'forward',
  ArrowDown: 'back',
}

const flow = useFlowStore()
const { geometry, sectionsById } = useEngine()
const map = useTemplateRef('map')
const list = useTemplateRef('list')

const sectionName = computed(() => {
  if (!flow.sectionId) return null
  return flow.sectionId === 'P' ? geometry.pit.name : sectionsById[flow.sectionId]!.name
})
const seatsOpen = computed(() => !!flow.sectionId && flow.sectionId !== 'P')

/** From the keyboard list: the focus goes on to the seats, which exist after the next render. */
async function openFromList(id: string) {
  flow.openSection(id)
  await focusPlace()
}
async function focusPlace() {
  await nextTick()
  map.value?.focusPlace()
}

// The seats disappear with their section. When they held the focus, it goes to the new seats, or
// back to the button of the section in the list.
watch(
  () => flow.sectionId,
  async (id, old) => {
    if (!map.value?.holdsFocus()) return
    await nextTick()
    if (id && !sectionsById[id]?.soldOut) map.value?.focusPlace()
    else list.value?.button(id ?? old!)?.focus()
  },
)

// The seat grid handles its own arrow keys first; elsewhere they move the selected group.
function onKeydown(e: KeyboardEvent) {
  if (!flow.asked || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return
  if (e.key === 'Escape') return flow.closeLayer()
  const direction = DIRECTIONS[e.key]
  if (!direction || !flow.selection || flow.selection.section.id !== flow.sectionId) return
  e.preventDefault()
  flow.move(direction)
}
onMounted(() => window.addEventListener('keydown', onKeydown))
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown))
</script>

<template>
  <main class="venue">
    <h1 class="sr-only">{{ venue.title }}</h1>
    <!-- Before the dialog: when it closes, this must be usable again before it gets the focus. -->
    <div class="layer" :inert="!flow.asked">
      <VenueHeader
        :section="sectionName"
        :size="flow.size"
        @overview="flow.openSection(null)"
        @size="flow.setSize"
      />
      <SectionList ref="list" :current="flow.sectionId" @open="openFromList" />
      <VenueMap ref="map" />
      <AppToast @acted="focusPlace" />
      <template v-if="flow.asked">
        <MapKey v-if="!flow.sectionId" />
        <SeatLegend v-else-if="seatsOpen" />
      </template>
      <SelectedPlace />
      <BottomActions @overview="flow.openSection(null)" />
    </div>
    <GroupSizeDialog
      v-if="!flow.asked"
      :return-focus="() => list?.button()"
      @choose="flow.setSize"
    />
  </main>
</template>

<style scoped>
.venue {
  position: relative;
  flex: 1;
  overflow: clip;
}
.layer {
  position: absolute;
  inset: 0;
}
</style>
