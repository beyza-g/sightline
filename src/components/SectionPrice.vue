<script setup lang="ts">
// The prices of the open section: its label with them is off the screen by then (backlog 6).
import { computed } from 'vue'

import { useEngine } from '@/composables/useEngine'
import { venue } from '@/copy'

const props = defineProps<{ sectionId: string }>()

const engine = useEngine()
const section = computed(() =>
  engine.sectionOptions().find((option) => option.id === props.sectionId),
)
</script>

<template>
  <p v-if="section" class="price" :class="{ alone: sectionId === 'P' }">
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
/* Above the seat legend, or in its place in the standing area, which has none. */
.price {
  position: absolute;
  right: var(--pad-venue);
  bottom: calc(122px + env(safe-area-inset-bottom));
  left: var(--pad-venue);
  z-index: var(--z-legend);
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 36px;
  margin: 0;
  padding: 0 var(--space-12);
  border-radius: var(--radius-button);
  background: var(--glass-soft);
  font-size: 15px;
  font-weight: 650;
  white-space: nowrap;
  pointer-events: none;
}
.alone {
  bottom: calc(84px + env(safe-area-inset-bottom));
}
.restricted {
  color: var(--map-key-text);
  font-weight: 500;
}
@container app (max-width: 370px) {
  .price {
    padding: 0 var(--space-8);
    font-size: 14px;
  }
}
</style>
