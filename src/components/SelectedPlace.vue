<script setup lang="ts">
// The selected group in one line, also announced after each change.
// Until session 6, whose seat panel takes its place on the screen.
import { computed } from 'vue'

import { useEngine } from '@/composables/useEngine'
import { placeTitle, venue } from '@/copy'
import { useFlowStore } from '@/stores/flow'

const flow = useFlowStore()
const { formatPrice, placeLabel } = useEngine()
const place = computed(() => flow.sectionId && flow.selection)
</script>

<template>
  <div class="place" role="status" data-testid="selected-place">
    <p v-if="place">
      <span class="sr-only">{{ venue.selected }}: </span>
      <strong>{{ placeTitle(place, placeLabel(place)) }}</strong>
      <span class="sr-only">, </span>
      <span>{{ formatPrice(place.total) }}</span>
    </p>
  </div>
</template>

<style scoped>
.place {
  position: absolute;
  right: var(--pad-venue);
  bottom: 84px;
  z-index: var(--z-header);
  pointer-events: none;
}
p {
  display: flex;
  gap: var(--space-16);
  justify-content: space-between;
  margin: 0;
  padding: var(--space-12) var(--space-18);
  border-radius: var(--radius-button);
  background: var(--white);
  color: var(--ink);
}
strong {
  font-weight: 700;
}
@container app (max-width: 1180px) {
  .place {
    bottom: 24px;
  }
}
@container app (max-width: 760px) {
  .place {
    left: var(--pad-venue);
    bottom: calc(84px + env(safe-area-inset-bottom));
  }
}
</style>
