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
import OverviewCard from '@/components/OverviewCard.vue'
import SeatCard from '@/components/SeatCard.vue'
import SeatLegend from '@/components/SeatLegend.vue'
import SectionPrice from '@/components/SectionPrice.vue'
import SeatPanel from '@/components/SeatPanel.vue'
import SeatSheet from '@/components/SeatSheet.vue'
import SiteHeader from '@/components/SiteHeader.vue'
import type { Mark } from '@/components/SuggestionMarkers.vue'
import SuggestionsSheet from '@/components/SuggestionsSheet.vue'
import VenueHeader from '@/components/VenueHeader.vue'
import VenueMap from '@/components/VenueMap.vue'
import ZoomControls from '@/components/ZoomControls.vue'
import { useEngine } from '@/composables/useEngine'
import { useLayerHistory } from '@/composables/useLayerHistory'
import { usePreparedView } from '@/composables/usePreparedView'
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
usePreparedView(() => !!flow.sectionId)
const { geometry, sectionsById, describeView, formatPrice, placeLabel, recommend } = useEngine()
const map = useTemplateRef('map')
const header = useTemplateRef('header')

const sectionName = computed(() => {
  if (!flow.sectionId) return null
  return flow.sectionId === 'P' ? geometry.pit.name : sectionsById[flow.sectionId]!.name
})
const seatsOpen = computed(() => !!flow.sectionId && flow.sectionId !== 'P')

const panel = useTemplateRef('panel')
const actions = useTemplateRef('actions')
const card = useTemplateRef('card')
/**
 * The selected place. The overview keeps it (ADR-19). With a section open on a phone it has to be in
 * that one, so that the map, the title and the selectors agree.
 */
const place = computed(() => {
  const { sectionId, selection } = flow
  if (sectionId && ui.isMobile && selection?.section.id !== sectionId) return null
  return selection
})
/** On the overview of desktop a small card has the place, so that the map is visible. */
const inCard = computed(() => !!place.value && !ui.isMobile && !flow.sectionId)
// Its code, in the background, so that "Devam et" does not wait for the network. If this fails, the
// router deals with it when the summary is opened.
watch(
  () => !!place.value,
  (isPlaced) => isPlaced && void import('@/views/SummaryView.vue').catch(() => {}),
  { immediate: true },
)

/** The full sheet covers the map and its controls, so nothing there can have the focus. */
const covered = computed(
  () => ui.isMobile && !!flow.sectionId && !!place.value && flow.sheet === 'full',
)
const panelBox = shallowRef<{ width: number; height: number } | null>(null)
const cardBox = shallowRef<{ width: number; height: number } | null>(null)

/** The map shows the suggested places above their sheet, or on desktop beside their panel. */
const sheetBox = shallowRef<{ width: number; height: number } | null>(null)
const marks = shallowRef<Mark[]>([])
/** The suggestion that is amber on the map. */
const active = shallowRef(0)
const suggested = computed(() =>
  flow.suggestions && sheetBox.value
    ? {
        groups: recommend(flow.size).map((card) => card.group),
        active: active.value,
        beside: ui.suggestsBeside,
        box: sheetBox.value,
      }
    : null,
)
/** On desktop the panel of the suggestions has the place of the seat panel. */
const rightPanel = computed(() => {
  if (ui.isMobile) return 0
  if (flow.suggestions) return ui.suggestsBeside ? (sheetBox.value?.width ?? 0) : 0
  return panelBox.value?.width ?? 0
})

/** For screen readers: the selected place after each change, with the chips that differ. */
const announcement = computed(() => {
  const group = place.value
  if (!group) return ''
  const words = `${venue.selected}: ${placeTitle(group, placeLabel(group))}, ${formatPrice(group.total)}`
  if (!flow.sectionId) return `${venue.overview}. ${words}`
  const chips = describeView(group)
    .chips.filter((chip) => flow.changed.includes(chip.key))
    .map((chip) => chip.text)
  return chips.length ? `${words}. ${panelCopy.changed(chips)}` : words
})

/** A place from the suggestions or Compare: the map flies there and the focus goes to the panel. */
async function choose(group: Group) {
  flow.pick(group)
  await nextTick()
  panel.value?.focus()
}

async function focusPlace() {
  await nextTick()
  map.value?.focusPlace()
}

function afterToast(placed: boolean) {
  if (placed) void nextTick(() => panel.value?.focus())
  else void focusPlace()
}

/** The panel closed with the focus inside: on to the seats, or to Blok ▾. */
function refocus() {
  if (flow.sectionId && !sectionsById[flow.sectionId]?.soldOut) map.value?.focusPlace()
  else header.value?.sectionButton()?.focus({ preventScroll: true })
}

/** The ✕ of the card: the card goes, and the focus with it to Blok ▾. */
function clear() {
  flow.closeSelection()
  header.value?.sectionButton()?.focus({ preventScroll: true })
}

/** ← and "Tüm mekân": as Back and Esc. "Tüm mekân" goes with the section. */
async function back() {
  const id = flow.sectionId
  flow.closeLayer()
  if (!id || flow.sectionId) return
  await nextTick()
  header.value?.sectionButton()?.focus({ preventScroll: true })
}

// The seats disappear with their section. When they held the focus, it goes to the new seats, or
// back to Blok ▾.
watch(
  () => flow.sectionId,
  async (id) => {
    if (!map.value?.holdsFocus()) return
    await nextTick()
    if (id && !sectionsById[id]?.soldOut) map.value?.focusPlace()
    else header.value?.sectionButton()?.focus({ preventScroll: true })
  },
)

// The seat sheet of a phone stays while the map zooms out or back in. On the way out most of it
// cannot have the focus any more; on the way in, a tap on the map leaves the focus nowhere.
watch(
  () => flow.sectionId,
  async (id, before) => {
    if (!ui.isMobile || (id && before)) return
    const sheet = panel.value?.$el as HTMLElement | undefined
    if (!sheet || !place.value) return
    const hadFocus = sheet.contains(document.activeElement)
    await nextTick()
    if (!id && hadFocus) header.value?.sectionButton()?.focus({ preventScroll: true })
    if (id && document.activeElement === document.body) panel.value?.focus()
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
    <SiteHeader v-if="!ui.isMobile" bar :inert="!flow.asked" />
    <div class="area">
      <!-- Before the dialog: when it closes, this must be usable again before it gets the focus. -->
      <div
        class="layer"
        :inert="!flow.asked"
        :style="{
          '--panel-width': `${rightPanel}px`,
          '--sheet-height': `${ui.isMobile && !flow.suggestions ? (panelBox?.height ?? 0) : 0}px`,
        }"
      >
        <VenueHeader
          v-show="!flow.suggestions || ui.suggestsBeside"
          ref="header"
          :section="sectionName"
          :section-id="flow.sectionId ?? place?.section.id ?? null"
          :place="place"
          :size="flow.size"
          @back="back"
          @size="flow.setSize"
          @section="flow.chooseSection"
          @pick="flow.pick"
        />
        <VenueMap
          ref="map"
          :panel="panelBox"
          :card="cardBox"
          :suggested="suggested"
          :inert="covered || flow.suggestions"
          @marks="marks = $event"
        />
        <AppToast @acted="afterToast" />
        <ZoomControls
          v-show="!flow.suggestions"
          :class="{
            desktop: !ui.isMobile,
            open: flow.sectionId,
            standing: flow.sectionId === 'P',
            seated: place && ui.isMobile,
          }"
          :inert="covered"
          :can-zoom="map?.canZoom ?? { in: true, out: false }"
          @step="map?.step($event)"
        />
        <div class="sr-only" role="status" data-testid="selected-place">{{ announcement }}</div>
        <component
          :is="ui.isMobile ? SeatSheet : SeatPanel"
          v-if="place && !inCard"
          v-show="!flow.suggestions"
          ref="panel"
          :place="place"
          :overview="ui.isMobile ? !flow.sectionId : undefined"
          @box="panelBox = $event"
          :lost-focus="refocus"
          @proceed="router.push('/ozet')"
        />
        <!-- On desktop a column at the bottom left; on a phone each of them places itself. -->
        <!-- "away" and not v-show: "Bana öner" gets the focus back in the update that shows it. -->
        <div class="dock" :class="{ away: flow.suggestions && !ui.isMobile }">
          <template v-if="flow.asked && !flow.suggestions">
            <SectionPrice v-if="flow.sectionId && !place" :section-id="flow.sectionId" />
          </template>
          <BottomActions
            v-if="ui.isMobile || flow.sectionId || place"
            ref="actions"
            :seated="!!place"
            :inert="covered"
            @overview="back"
          />
          <template v-if="flow.asked && !flow.suggestions">
            <MapKey v-if="!flow.sectionId && (!ui.isMobile || !place)" />
            <SeatLegend v-if="seatsOpen && (!ui.isMobile || !place)" />
          </template>
        </div>
        <SeatCard
          v-if="place && inCard"
          v-show="!flow.suggestions"
          :place="place"
          @box="cardBox = $event"
          @proceed="router.push('/ozet')"
          @back="flow.openSection(place.section.id)"
          @close="clear"
        />
        <OverviewCard
          v-else-if="!ui.isMobile && !flow.sectionId"
          ref="card"
          :class="{ away: flow.suggestions }"
        />
        <SuggestionsSheet
          v-if="flow.suggestions"
          :return-focus="() => card?.suggestButton() ?? actions?.suggestButton()"
          v-model:active="active"
          :marks="suggested ? marks : undefined"
          @box="sheetBox = $event"
          @choose="choose"
        />
      </div>
      <CompareOverlay v-if="flow.compare" :groups="flow.compare" @choose="choose" />
      <GroupSizeDialog
        v-if="!flow.asked"
        :return-focus="() => header?.sectionButton()"
        @choose="flow.setSize"
      />
    </div>
  </main>
</template>

<style scoped>
.venue {
  display: flex;
  flex: 1;
  flex-direction: column;
  overflow: clip;
}
.area {
  position: relative;
  flex: 1;
  overflow: clip;
}
.layer {
  position: absolute;
  inset: 0;
}
/* Right above the legend of the overview, the price line of a section, or the seat panel. */
.zoom {
  --zoom-bottom: 152px;
}
.zoom.open {
  --zoom-bottom: 170px;
}
.zoom.standing {
  --zoom-bottom: 132px;
}
.zoom.seated {
  --zoom-bottom: 12px;
  transform: translateY(calc(-1 * var(--sheet-height, 0px)));
  transition: transform var(--time-sheet) var(--ease-out);
}
/* On the overview beside "Bana öner", which is 52 px high, 16 px above the sheet. */
.zoom.seated:not(.open) {
  --zoom-bottom: 19px;
}
.zoom.desktop {
  right: auto;
  bottom: 24px;
  left: var(--pad-venue);
}
.dock {
  position: absolute;
  right: calc(var(--panel-width) + var(--space-12));
  bottom: 24px;
  /* Right of the zoom buttons. */
  left: calc(var(--pad-venue) + 56px);
  z-index: var(--z-header);
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--space-8);
  pointer-events: none;
}
.away {
  display: none;
}
@container app (max-width: 760px) {
  .dock {
    display: contents;
  }
}
</style>
