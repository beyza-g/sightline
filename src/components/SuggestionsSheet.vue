<script setup lang="ts">
// "Bana öner": best view, balanced, best price (spec §5).
import { computed, useTemplateRef } from 'vue'

import { useEngine } from '@/composables/useEngine'
import { useFocusTrap } from '@/composables/useFocusTrap'
import { useSlideIn } from '@/composables/useSlideIn'
import { panel, suggestions as copy } from '@/copy'
import type { Group } from '@/engine'
import { useFlowStore } from '@/stores/flow'
import AppButton from './AppButton.vue'
import SuggestionCard from './SuggestionCard.vue'

const props = defineProps<{ returnFocus: () => HTMLElement | null | undefined }>()
defineEmits<{ choose: [group: Group] }>()

const flow = useFlowStore()
const { recommend } = useEngine()
const sheet = useTemplateRef('sheet')
const cards = computed(() => recommend(flow.size))

useFocusTrap(sheet, () => props.returnFocus())
useSlideIn(sheet, () => ({ yPercent: 24 }), 0.34)
</script>

<template>
  <div
    ref="sheet"
    class="sheet"
    role="dialog"
    aria-modal="true"
    :aria-label="copy.sheet"
    tabindex="-1"
  >
    <header>
      <h2>{{ copy.title(flow.size) }}</h2>
      <AppButton variant="outline" @click="flow.openCompare()">{{ panel.compare }}</AppButton>
      <AppButton variant="outline" :aria-label="copy.close" @click="flow.suggestions = false">
        <span aria-hidden="true">✕</span>
      </AppButton>
    </header>
    <ul>
      <SuggestionCard
        v-for="card in cards"
        :key="card.title + card.group.key"
        :suggestion="card"
        @choose="$emit('choose', card.group)"
      />
    </ul>
  </div>
</template>

<style scoped>
.sheet {
  position: absolute;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: var(--z-suggestions);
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
  .sheet {
    max-height: 85%;
    padding: var(--space-16) var(--space-16) calc(var(--space-16) + env(safe-area-inset-bottom));
  }
  header .button {
    padding: 0 var(--space-14);
  }
  ul {
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-12);
  }
}
</style>
