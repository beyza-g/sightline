<script setup lang="ts">
import { panel } from '@/copy'
import type { Chip, Rating } from '@/engine'
import RatingChip from './RatingChip.vue'

/** With a rating, it is the first chip of the row. Plain: a line of words with dots between. */
defineProps<{ chips: Chip[]; changed?: Chip['key'][]; rating?: Rating; plain?: boolean }>()
</script>

<template>
  <ul class="chips" :class="{ plain }" :aria-label="panel.view">
    <li v-if="rating" class="first"><RatingChip :rating="rating" /></li>
    <!-- A new text is a new element, so the flash starts again. -->
    <li
      v-for="chip in chips"
      :key="chip.key + chip.text"
      :class="{ warn: chip.warn, changed: changed?.includes(chip.key) }"
    >
      <span v-if="chip.warn" class="sr-only">{{ panel.warning }}</span>{{ chip.text }}
    </li>
  </ul>
</template>

<style scoped>
.chips {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-8);
  margin: 0;
  padding: 0;
  list-style: none;
}
li {
  padding: var(--space-4) var(--space-10);
  border-radius: var(--radius-view-chip);
  background: var(--chip);
  color: var(--ink);
  font-size: var(--size-chip);
  font-weight: 550;
}
li.warn {
  background: var(--warn-bg);
  color: var(--warn-text);
}
.plain {
  gap: 0;
}
.plain li {
  padding: 0;
  background: none;
  color: var(--mute);
  font-weight: 500;
}
.plain li.warn {
  color: var(--warn-text);
  font-weight: 650;
}
.plain li + li::before {
  margin: 0 var(--space-4);
  color: var(--mute);
  content: '·';
}
li.changed {
  animation: flash var(--time-flash) ease;
}
@keyframes flash {
  0%,
  55% {
    background: var(--amber);
    color: var(--amber-text);
  }
}
</style>
