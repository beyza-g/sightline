<script setup lang="ts">
// The prices of the open section: its label with them is off the screen by then (backlog 6).
import { computed } from 'vue'

import { useEngine } from '@/composables/useEngine'
import { venue } from '@/copy'

const props = defineProps<{
  sectionId: string
  /** The seat legend is not there. */
  noLegend?: boolean
}>()

const engine = useEngine()
const section = computed(() =>
  engine.sectionOptions().find((option) => option.id === props.sectionId),
)
</script>

<template>
  <p v-if="section" class="price" :class="{ alone: noLegend || sectionId === 'P' }">
    <span v-if="section.soldOut">{{ venue.soldOut }}</span>
    <template v-else>
      <span>{{ venue.perPerson(engine.formatPrice(section.price)) }}</span>
      <span v-if="section.restrictedPrice" class="restricted">
        {{ venue.restrictedFrom(engine.formatPrice(section.restrictedPrice)) }}
      </span>
    </template>
  </p>
</template>

<style scoped>
.price {
  display: flex;
  align-items: center;
  gap: var(--space-16);
  height: 36px;
  margin: 0;
  padding: 0 var(--space-14);
  border-radius: var(--radius-button);
  background: var(--glass-soft);
  font-size: 15px;
  font-weight: 650;
  white-space: nowrap;
}
.restricted {
  color: var(--map-key-text);
  font-weight: 500;
}
/* Above the seat legend, or in its place in the standing area and over the bar of a seat. */
@container app (max-width: 760px) {
  .price {
    position: absolute;
    right: var(--pad-venue);
    bottom: calc(122px + env(safe-area-inset-bottom));
    left: var(--pad-venue);
    z-index: var(--z-legend);
    transform: translateY(calc(-1 * var(--sheet-height, 0px)));
    justify-content: space-between;
    padding: 0 var(--space-12);
    pointer-events: none;
  }
  .alone {
    bottom: calc(84px + env(safe-area-inset-bottom));
  }
}
@container app (max-width: 370px) {
  .price {
    padding: 0 var(--space-8);
    font-size: 14px;
  }
}
</style>
