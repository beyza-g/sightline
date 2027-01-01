<script setup lang="ts">
// "Bana öner": best view, balanced, best price (spec §5). A panel beside the map, or on a phone and
// in a window without room for both, a sheet under it.
import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue'

import { useEngine } from '@/composables/useEngine'
import { useFocusTrap } from '@/composables/useFocusTrap'
import { useSlideIn } from '@/composables/useSlideIn'
import { panel, suggestions as copy } from '@/copy'
import type { Group } from '@/engine'
import { useFlowStore } from '@/stores/flow'
import { useUiStore } from '@/stores/ui'
import AppButton from './AppButton.vue'
import SuggestionCard from './SuggestionCard.vue'
import SuggestionMarkers, { type Mark } from './SuggestionMarkers.vue'

const props = defineProps<{
  returnFocus: () => HTMLElement | null | undefined
  /** The places and their labels on the map, in the order of the cards. */
  marks?: Mark[]
}>()
const emit = defineEmits<{
  choose: [group: Group]
  /** What the sheet covers, for the map camera; null when it closes. */
  box: [box: { width: number; height: number } | null]
}>()

const flow = useFlowStore()
const ui = useUiStore()
const { recommend } = useEngine()
const root = useTemplateRef('root')
const sheet = useTemplateRef('sheet')
const list = useTemplateRef('list')
const cards = computed(() => recommend(flow.size))

/** The place that is amber on the map: on a phone the card in view, else the last one reached. */
const active = defineModel<number>('active', { default: 0 })
/** Beside the map the current place comes first, if it is a suggestion. */
function start() {
  const current = cards.value.findIndex(({ group }) => group.key === flow.selection?.key)
  active.value = ui.suggestsBeside ? Math.max(0, current) : 0
}
start()
/** For screen readers. Empty until the size changes: the dialog announces itself when it opens. */
const announcement = ref('')
watch(
  () => flow.size,
  (size) => {
    start()
    announcement.value = copy.changed(size)
  },
)
const items = () => [...list.value!.children] as HTMLElement[]
/** From the start of the list to the start of a card. */
const offset = (card: HTMLElement) => card.offsetLeft - items()[0]!.offsetLeft
function onScroll() {
  if (ui.suggestsBeside) return
  const { scrollLeft, scrollWidth, clientWidth } = list.value!
  // The last card cannot reach the start of the list.
  if (scrollLeft >= scrollWidth - clientWidth - 2) return void (active.value = items().length - 1)
  const distances = items().map((card) => Math.abs(offset(card) - scrollLeft))
  active.value = distances.indexOf(Math.min(...distances))
}
function show(index: number) {
  active.value = index
  if (ui.suggestsBeside) return
  list.value!.scrollTo({
    left: offset(items()[index]!),
    behavior: ui.reducedMotion ? 'auto' : 'smooth',
  })
}

let observer: ResizeObserver | null = null
onMounted(() => {
  observer = new ResizeObserver(() => {
    const { offsetWidth: width, offsetHeight: height } = sheet.value!
    emit('box', { width, height })
  })
  observer.observe(sheet.value!)
})
onBeforeUnmount(() => {
  observer?.disconnect()
  emit('box', null)
})

// Beside the map the selectors and the group size stay in use, so the panel is not modal.
useFocusTrap(
  root,
  () => props.returnFocus(),
  () => !ui.suggestsBeside,
)
useSlideIn(sheet, () => (ui.suggestsBeside ? { xPercent: 12 } : { yPercent: 24 }), 0.34)
</script>

<template>
  <!-- The dialog holds the markers on the map too, so that Tab and screen readers reach them. -->
  <div
    ref="root"
    class="suggestions"
    role="dialog"
    :aria-modal="!ui.suggestsBeside"
    :aria-label="copy.sheet"
    tabindex="-1"
  >
    <p class="sr-only" role="status" data-testid="suggestions-changed">{{ announcement }}</p>
    <!-- A phone: over the map, in the place of the selectors. Desktop: the head of the panel. -->
    <template v-if="!ui.suggestsBeside">
      <header class="top">
        <h2>{{ copy.count(cards.length) }}</h2>
        <AppButton variant="glass" @click="flow.openCompare()">{{ panel.compare }}</AppButton>
        <button
          type="button"
          class="close"
          :aria-label="copy.close"
          @click="flow.suggestions = false"
        >
          <span aria-hidden="true">✕</span>
        </button>
      </header>
      <SuggestionMarkers v-if="marks" :marks="marks" :active="active" @show="show" />
    </template>
    <div ref="sheet" class="sheet">
      <header v-if="ui.suggestsBeside">
        <h2>{{ copy.count(cards.length) }}</h2>
        <AppButton variant="outline" @click="flow.openCompare()">{{ panel.compare }}</AppButton>
        <AppButton
          variant="outline"
          class="close"
          :aria-label="copy.close"
          @click="flow.suggestions = false"
        >
          <span aria-hidden="true">✕</span>
        </AppButton>
      </header>
      <ul ref="list" @scroll.passive="onScroll">
        <SuggestionCard
          v-for="(card, i) in cards"
          :key="card.title + card.group.key"
          :suggestion="card"
          :number="i + 1"
          :active="ui.suggestsBeside && i === active"
          @reach="ui.suggestsBeside && (active = i)"
          @choose="$emit('choose', card.group)"
        />
      </ul>
    </div>
    <!-- After the cards, so that Tab goes through the panel first. -->
    <SuggestionMarkers
      v-if="ui.suggestsBeside && marks"
      :marks="marks"
      :active="active"
      @show="show"
      @reach="active = $event"
    />
  </div>
</template>

<style scoped>
.suggestions {
  position: absolute;
  inset: 0;
  z-index: var(--z-suggestions);
  /* The map and the top bar are beside the sheet, not under this box. */
  pointer-events: none;
}
.sheet {
  pointer-events: auto;
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  z-index: 1;
  display: flex;
  flex-direction: column;
  /* 520 px, and 400 px beside a map of 480 px. */
  width: clamp(400px, 40cqw + 48px, 520px);
  padding: var(--space-8) var(--space-16) 13px;
  overflow: hidden auto;
  background: var(--summary-bg);
  color: var(--card-ink);
}
header {
  display: flex;
  flex: none;
  align-items: center;
  gap: var(--space-8);
  padding-left: var(--space-4);
}
.sheet .button {
  min-height: var(--chip-height);
  padding: 0 var(--space-16);
  border-color: var(--line-control);
  border-radius: var(--radius-chip);
  background: var(--white);
  font-size: 15px;
  font-weight: 600;
}
.sheet .close {
  width: var(--chip-height);
  padding: 0;
  font-size: 18px;
}
h2 {
  flex: 1;
  margin: 0;
  font-size: 22px;
  font-weight: 750;
  line-height: 1.12;
  letter-spacing: -0.02em;
}
/* The three cards share the height; only their views grow. */
ul {
  display: grid;
  flex: 1;
  grid-template-rows: repeat(3, minmax(160px, 1fr));
  gap: var(--space-10);
  margin: 6px 0 0;
  padding: 0;
  list-style: none;
}
@container app (max-width: 879.98px) {
  .top {
    position: absolute;
    inset: 0 0 auto;
    gap: var(--space-10);
    height: 56px;
    padding: 0 var(--space-4) 0 var(--space-16);
    color: var(--white);
    pointer-events: auto;
  }
  .top h2 {
    font-size: 20px;
    letter-spacing: -0.028em;
  }
  .top .button {
    padding: 0 var(--space-16);
    font-size: 15px;
    font-weight: 600;
  }
  .close {
    width: var(--chip-height);
    height: var(--chip-height);
    padding: 0;
    border: 0;
    background: none;
    color: inherit;
    font: 400 19px / 1 var(--font);
    cursor: pointer;
  }
  /* The top row and the map keep their height, so only the seat views grow with the screen. */
  .sheet {
    top: auto;
    left: 0;
    z-index: auto;
    flex-direction: row;
    width: auto;
    height: calc(100% - 254px);
    border-radius: var(--radius-sheet) var(--radius-sheet) 0 0;
    background: var(--white);
    color: var(--ink);
    box-shadow: var(--shadow-toast);
    padding: var(--space-14) 0 calc(var(--space-14) + env(safe-area-inset-bottom));
    overflow: clip;
  }
  /* One card in view and the edge of the next one. */
  ul {
    display: flex;
    flex: 1;
    min-width: 0;
    gap: var(--space-12);
    /* Room for the focus ring of the buttons. */
    margin: calc(-1 * var(--space-8)) 0;
    padding: var(--space-8) var(--space-16);
    overflow: auto hidden;
    overscroll-behavior-x: contain;
    scroll-padding-inline: var(--space-16);
    scroll-snap-type: x mandatory;
    scrollbar-width: none;
  }
}
</style>
