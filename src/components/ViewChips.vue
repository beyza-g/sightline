<script setup lang="ts">
import type { Chip } from '@/engine'

defineProps<{ chips: Chip[]; changed?: Chip['key'][] }>()
</script>

<template>
  <ul class="chips">
    <!-- A new text is a new element, so the flash starts again. -->
    <li
      v-for="chip in chips"
      :key="chip.key + chip.text"
      :class="{ warn: chip.warn, changed: changed?.includes(chip.key) }"
    >
      {{ chip.text }}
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
