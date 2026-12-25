<script setup lang="ts">
// The sections as buttons, for the keyboard and screen readers. On screen only while focused.
import { computed, useTemplateRef } from 'vue'

import { useEngine } from '@/composables/useEngine'
import { venue } from '@/copy'

defineProps<{ current: string | null }>()
defineEmits<{ open: [id: string] }>()

const { geometry, formatPrice, restrictedFrom } = useEngine()

const items = computed(() => [
  ...geometry.sections.map((section) => {
    const restricted = restrictedFrom(section)
    return {
      id: section.id,
      name: section.name,
      soldOut: section.soldOut,
      details: section.soldOut
        ? venue.soldOut
        : formatPrice(section.price) +
          (restricted ? `, ${venue.restrictedFrom(formatPrice(restricted))}` : ''),
    }
  }),
  {
    id: 'P',
    name: geometry.pit.name,
    soldOut: false,
    details: formatPrice(geometry.pit.price),
  },
])

const list = useTemplateRef('list')
const button = (id?: string) =>
  list.value?.querySelector<HTMLElement>(id ? `[data-section="${id}"]` : 'button')

defineExpose({ button })
</script>

<template>
  <nav class="sections" :aria-label="venue.sections">
    <ul ref="list">
      <li v-for="item in items" :key="item.id">
        <button
          type="button"
          :data-section="item.id"
          :class="{ off: item.soldOut }"
          :aria-current="item.id === current ? 'true' : undefined"
          @click="$emit('open', item.id)"
        >
          {{ item.name }}, {{ item.details }}
        </button>
      </li>
    </ul>
  </nav>
</template>

<style scoped>
.sections {
  position: absolute;
  top: 84px;
  left: var(--pad-venue);
  /* Above the toast, which would hide the focused button on mobile. */
  z-index: calc(var(--z-toast) + 1);
  max-width: calc(100% - 2 * var(--pad-venue));
  max-height: calc(100% - 108px);
  overflow: auto;
  border-radius: var(--radius-button);
  background: var(--night);
  box-shadow: inset 0 0 0 1px var(--glass-line);
}
.sections:not(:has(:focus-visible)) {
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
}
ul {
  margin: 0;
  padding: var(--space-8);
  list-style: none;
}
button {
  width: 100%;
  min-height: 36px;
  padding: 0 var(--space-12);
  border: 0;
  border-radius: var(--radius-stepper);
  background: transparent;
  color: var(--white);
  font: 550 15px / 1.3 var(--font);
  text-align: left;
  white-space: nowrap;
  cursor: pointer;
}
button:hover,
button[aria-current] {
  background: var(--glass-hover-chip);
}
button:focus-visible {
  outline-offset: -3px;
}
.off {
  color: var(--sold-label);
}
</style>
