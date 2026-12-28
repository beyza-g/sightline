<script setup lang="ts">
// "Bana öner": best view, balanced, best price (spec §5).
import { computed, onBeforeUnmount, onMounted, useTemplateRef } from 'vue'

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
  /** The places and their labels on the map of a phone, in the order of the cards. */
  marks?: Mark[]
}>()
const emit = defineEmits<{
  choose: [group: Group]
  /** The height that the sheet covers, for the map camera; null when it closes. */
  box: [height: number | null]
}>()

const flow = useFlowStore()
const ui = useUiStore()
const { recommend } = useEngine()
const root = useTemplateRef('root')
const sheet = useTemplateRef('sheet')
const list = useTemplateRef('list')
const cards = computed(() => recommend(flow.size))

/** The card in view in the carousel of a phone. */
const active = defineModel<number>('active', { default: 0 })
active.value = 0
const items = () => [...list.value!.children] as HTMLElement[]
/** From the start of the list to the start of a card. */
const offset = (card: HTMLElement) => card.offsetLeft - items()[0]!.offsetLeft
function onScroll() {
  const { scrollLeft, scrollWidth, clientWidth } = list.value!
  // The last card cannot reach the start of the list.
  if (scrollLeft >= scrollWidth - clientWidth - 2) return void (active.value = items().length - 1)
  const distances = items().map((card) => Math.abs(offset(card) - scrollLeft))
  active.value = distances.indexOf(Math.min(...distances))
}
function show(index: number) {
  active.value = index
  list.value!.scrollTo({
    left: offset(items()[index]!),
    behavior: ui.reducedMotion ? 'auto' : 'smooth',
  })
}

let observer: ResizeObserver | null = null
onMounted(() => {
  observer = new ResizeObserver(() => emit('box', sheet.value!.offsetHeight))
  observer.observe(sheet.value!)
})
onBeforeUnmount(() => {
  observer?.disconnect()
  emit('box', null)
})

useFocusTrap(root, () => props.returnFocus())
useSlideIn(sheet, () => ({ yPercent: 24 }), 0.34)
</script>

<template>
  <!-- The dialog holds the markers on the map too, so that Tab and screen readers reach them. -->
  <div
    ref="root"
    class="suggestions"
    role="dialog"
    aria-modal="true"
    :aria-label="copy.sheet"
    tabindex="-1"
  >
    <!-- A phone: over the map, in the place of the selectors. -->
    <template v-if="ui.isMobile">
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
      <header v-if="!ui.isMobile">
        <h2>{{ copy.title(flow.size) }}</h2>
        <AppButton variant="outline" @click="flow.openCompare()">{{ panel.compare }}</AppButton>
        <AppButton variant="outline" :aria-label="copy.close" @click="flow.suggestions = false">
          <span aria-hidden="true">✕</span>
        </AppButton>
      </header>
      <ul ref="list" @scroll.passive="onScroll">
        <SuggestionCard
          v-for="(card, i) in cards"
          :key="card.title + card.group.key"
          :suggestion="card"
          :number="i + 1"
          @choose="$emit('choose', card.group)"
        />
      </ul>
    </div>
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
  right: 0;
  bottom: 0;
  left: 0;
  max-height: 100%;
  padding: var(--space-24) var(--space-28) var(--space-28);
  overflow: auto;
  border-radius: var(--radius-sheet) var(--radius-sheet) 0 0;
  background: var(--white);
  color: var(--ink);
  box-shadow: var(--shadow-toast);
}
header {
  display: flex;
  align-items: center;
  gap: var(--space-10);
}
header .button {
  font-weight: 400;
}
h2 {
  flex: 1;
  margin: 0;
  font-size: var(--size-panel-title);
  font-weight: 750;
  line-height: 1.12;
  letter-spacing: -0.028em;
}
ul {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--space-18);
  margin: var(--space-18) 0 0;
  padding: 0;
  list-style: none;
}
@container app (max-width: 760px) {
  .top {
    position: absolute;
    inset: 0 0 auto;
    height: 56px;
    padding: 0 var(--space-4) 0 var(--space-16);
    color: var(--white);
    pointer-events: auto;
  }
  .top h2 {
    font-size: 20px;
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
    display: flex;
    height: calc(100% - 254px);
    max-height: none;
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
