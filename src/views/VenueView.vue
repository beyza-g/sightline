<script setup lang="ts">
import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  shallowRef,
  useTemplateRef,
  watch,
} from 'vue'
import { useRouter } from 'vue-router'

import AppToast from '@/components/AppToast.vue'
import BottomActions from '@/components/BottomActions.vue'
import CompareOverlay from '@/components/CompareOverlay.vue'
import GroupSizeDialog from '@/components/GroupSizeDialog.vue'
import MapKey from '@/components/MapKey.vue'
import SeatLegend from '@/components/SeatLegend.vue'
import SectionPrice from '@/components/SectionPrice.vue'
import SectionList from '@/components/SectionList.vue'
import SeatPanel from '@/components/SeatPanel.vue'
import SeatSheet from '@/components/SeatSheet.vue'
import type { Spot } from '@/components/SuggestionMarkers.vue'
import SuggestionsSheet from '@/components/SuggestionsSheet.vue'
import VenueHeader from '@/components/VenueHeader.vue'
import VenueMap from '@/components/VenueMap.vue'
import { useEngine } from '@/composables/useEngine'
import { useLayerHistory } from '@/composables/useLayerHistory'
import { panel as panelCopy, placeTitle, venue } from '@/copy'
import type { Direction, Group } from '@/engine'
import { useFlowStore } from '@/stores/flow'
import { useUiStore } from '@/stores/ui'

const DIRECTIONS: Record<string, Direction> = {
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowUp: 'forward',
  ArrowDown: 'back',
}

const flow = useFlowStore()
const ui = useUiStore()
const router = useRouter()
useLayerHistory()
const { geometry, sectionsById, describeView, formatPrice, placeLabel, recommend } = useEngine()
const map = useTemplateRef('map')
const list = useTemplateRef('list')

const sectionName = computed(() => {
  if (!flow.sectionId) return null
  return flow.sectionId === 'P' ? geometry.pit.name : sectionsById[flow.sectionId]!.name
})
const seatsOpen = computed(() => !!flow.sectionId && flow.sectionId !== 'P')

const panel = useTemplateRef('panel')
const actions = useTemplateRef('actions')
/** On a phone only in the open section, so that the map, the title and the selectors agree. */
const place = computed(() => {
  const { sectionId, selection } = flow
  if (!sectionId || (ui.isMobile && selection?.section.id !== sectionId)) return null
  return selection
})
/** The full sheet covers the map and its controls, so nothing there can have the focus. */
const covered = computed(() => ui.isMobile && !!place.value && flow.sheet === 'full')
const panelBox = shallowRef<{ width: number; height: number } | null>(null)

/** On a phone the map shows the suggested places above their sheet. */
const sheetHeight = shallowRef<number | null>(null)
const marks = shallowRef<Spot[]>([])
const suggesting = computed(() => ui.isMobile && flow.suggestions)
const suggested = computed(() =>
  suggesting.value && sheetHeight.value !== null
    ? { groups: recommend(flow.size).map((card) => card.group), height: sheetHeight.value }
    : null,
)

/** For screen readers: the selected place after each change, with the chips that differ. */
const announcement = computed(() => {
  const group = place.value
  if (!group) return ''
  const chips = describeView(group)
    .chips.filter((chip) => flow.changed.includes(chip.key))
    .map((chip) => chip.text)
  const text = `${venue.selected}: ${placeTitle(group, placeLabel(group))}, ${formatPrice(group.total)}`
  return chips.length ? `${text}. ${panelCopy.changed(chips)}` : text
})

/** A place from the suggestions or Compare: the map flies there and the focus goes to the panel. */
async function choose(group: Group) {
  flow.pick(group)
  await nextTick()
  panel.value?.focus()
}

/** From the keyboard list: the focus goes on to the seats, which exist after the next render. */
async function openFromList(id: string) {
  flow.openSection(id)
  await focusPlace()
}
async function focusPlace() {
  await nextTick()
  map.value?.focusPlace()
}

function afterToast(placed: boolean) {
  if (placed) void nextTick(() => panel.value?.focus())
  else void focusPlace()
}

/** The panel closed with the focus inside: on to the seats, or the section in the list. */
function refocus(id: string) {
  if (flow.sectionId && !sectionsById[flow.sectionId]?.soldOut) map.value?.focusPlace()
  else list.value?.button(id)?.focus()
}

/** ← and "Tüm mekân" on a phone: as Back and Esc. Both buttons go with the section. */
async function back() {
  const id = flow.sectionId
  flow.closeLayer()
  if (!id || flow.sectionId) return
  await nextTick()
  list.value?.button(id)?.focus()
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
  if (flow.suggestions || flow.compare) return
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
    <div
      class="layer"
      :inert="!flow.asked"
      :style="{
        '--panel-width': `${ui.isMobile ? 0 : (panelBox?.width ?? 0)}px`,
        '--sheet-height': `${ui.isMobile && !suggesting ? (panelBox?.height ?? 0) : 0}px`,
      }"
    >
      <VenueHeader
        :section="sectionName"
        :section-id="flow.sectionId"
        :place="place"
        :size="flow.size"
        @overview="flow.openSection(null)"
        @back="back"
        @size="flow.setSize"
        @section="flow.chooseSection"
        @pick="flow.pick"
      />
      <SectionList ref="list" :current="flow.sectionId" @open="openFromList" />
      <VenueMap
        ref="map"
        :panel="panelBox"
        :suggested="suggested"
        :inert="covered || suggesting"
        @marks="marks = $event"
      />
      <AppToast @acted="afterToast" />
      <template v-if="flow.asked && !suggesting">
        <MapKey v-if="!flow.sectionId" />
        <SeatLegend v-else-if="seatsOpen && !place" />
        <SectionPrice v-if="ui.isMobile && flow.sectionId && !place" :section-id="flow.sectionId" />
      </template>
      <div class="sr-only" role="status" data-testid="selected-place">{{ announcement }}</div>
      <component
        :is="ui.isMobile ? SeatSheet : SeatPanel"
        v-if="place"
        v-show="!suggesting"
        ref="panel"
        :place="place"
        @box="panelBox = $event"
        :lost-focus="refocus"
        @proceed="router.push('/ozet')"
      />
      <BottomActions
        ref="actions"
        :inert="covered"
        @overview="ui.isMobile ? back() : flow.openSection(null)"
      />
      <SuggestionsSheet
        v-if="flow.suggestions"
        :return-focus="() => actions?.suggestButton()"
        :spots="suggested ? marks : undefined"
        @box="sheetHeight = $event"
        @choose="choose"
      />
    </div>
    <CompareOverlay v-if="flow.compare" :groups="flow.compare" @choose="choose" />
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
