<script setup lang="ts">
// The same moment from up to three places (spec §5). The engine picks them.
import { computed, useTemplateRef } from 'vue'

import { useComparePlaces } from '@/composables/useComparePlaces'
import { useEngine } from '@/composables/useEngine'
import { useFocusTrap } from '@/composables/useFocusTrap'
import { useSlideIn } from '@/composables/useSlideIn'
import { compare as copy } from '@/copy'
import type { Group } from '@/engine'
import { useFlowStore } from '@/stores/flow'
import { COMPARE_COLUMNS_WIDTH, useUiStore } from '@/stores/ui'
import AppButton from './AppButton.vue'
import CompareCards from './CompareCards.vue'
import CompareColumn from './CompareColumn.vue'

const props = defineProps<{ groups: Group[] }>()
defineEmits<{ choose: [group: Group] }>()

const flow = useFlowStore()
const ui = useUiStore()
/** The three columns need 1,024 px; below that the cards of a phone show. */
const inColumns = computed(() => ui.width >= COMPARE_COLUMNS_WIDTH)
const places = useComparePlaces(() => props.groups)
const reach = computed(() => useEngine().sharedReach(props.groups))
const overlay = useTemplateRef('overlay')
useFocusTrap(overlay)
// ADR-17: the screen in 550 ms and its cards in 350 ms, starting together.
useSlideIn(overlay, () => ({ opacity: 0 }), 0.55, 'power2.out')
useSlideIn(useTemplateRef('list'), () => ({ x: 48 }), 0.55, 'power2.out')
</script>

<template>
  <div
    ref="overlay"
    class="compare"
    role="dialog"
    aria-modal="true"
    :aria-label="copy.screen"
    tabindex="-1"
  >
    <header>
      <button
        v-if="!inColumns"
        type="button"
        class="back"
        :aria-label="copy.close"
        @click="flow.compare = null"
      >
        <span aria-hidden="true">←</span>
      </button>
      <h2>{{ copy.title }}</h2>
      <AppButton v-if="inColumns" variant="outline" class="close" @click="flow.compare = null">
        {{ copy.close }}
      </AppButton>
    </header>
    <div v-if="!inColumns" ref="list" class="phone">
      <CompareCards :groups="groups" @choose="$emit('choose', $event)" />
    </div>
    <ul v-else ref="list">
      <CompareColumn
        v-for="place in places"
        :key="place.group.key"
        :place="place"
        :reach="reach"
        @choose="$emit('choose', place.group)"
      />
    </ul>
  </div>
</template>

<style scoped>
.compare {
  position: absolute;
  inset: 0;
  z-index: var(--z-compare);
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
  grid-template-columns: minmax(0, 1fr);
  gap: var(--space-24);
  padding: var(--space-12) var(--space-28) var(--space-16);
  overflow: auto;
  background: var(--summary-bg);
  color: var(--card-ink);
}
header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-12);
  width: 100%;
  max-width: 1400px;
  margin: 0 auto;
}
.close {
  min-height: var(--chip-height);
  padding: 0 var(--space-18);
  border-color: var(--line-control);
  border-radius: var(--radius-chip);
  background: var(--white);
  font-size: 15px;
  font-weight: 600;
}
h2 {
  margin: 0;
  font-size: 26px;
  font-weight: 750;
  line-height: 1.12;
  letter-spacing: -0.028em;
}
/* The rows of the cards are shared (subgrid in CompareColumn), so their parts line up. The views
   are 322 px high in a window of 800 px, and only they grow with a higher one. */
ul {
  display: grid;
  align-content: center;
  grid-template-rows: clamp(200px, 100dvh - 400px, max(322px, 100dvh - 478px)) auto auto;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  column-gap: var(--space-20);
  width: 100%;
  max-width: 1400px;
  margin: 0 auto;
  padding: 0;
  list-style: none;
}
/* The price is under the name (CompareColumn), so the views leave a line more. */
@container app (max-width: 1279.98px) {
  ul {
    grid-template-rows: clamp(200px, 100dvh - 430px, max(322px, 100dvh - 508px)) auto auto;
  }
}
/* A phone or a narrow window: every place on one screen (CompareCards). */
@container app (max-width: 1023.98px) {
  .compare {
    grid-template-rows: auto minmax(0, 1fr);
    gap: 3px;
    padding: 0 var(--space-12) calc(var(--space-12) + env(safe-area-inset-bottom));
    overflow: hidden;
    background: var(--summary-bg);
  }
  header {
    justify-content: flex-start;
    gap: var(--space-4);
  }
  h2 {
    font-size: 19px;
  }
  .back {
    flex: none;
    width: var(--chip-height);
    height: var(--chip-height);
    margin-left: calc(-1 * var(--space-8));
    padding: 0;
    border: 0;
    background: none;
    color: var(--ink);
    font: 650 22px / 1 var(--font);
    cursor: pointer;
  }
  .phone {
    min-height: 0;
  }
}
</style>
