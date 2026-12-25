<script setup lang="ts">
import { venue } from '@/copy'
import { MAX_SIZE, MIN_SIZE } from '@/stores/flow'

defineProps<{ size: number }>()
defineEmits<{ change: [size: number] }>()
</script>

<template>
  <!-- aria-disabled and not disabled: the button keeps the focus at 1 and 8, so the keys still work. -->
  <div class="stepper" role="group" :aria-label="venue.size">
    <button
      type="button"
      :aria-label="venue.less"
      :aria-disabled="size <= MIN_SIZE"
      @click="$emit('change', size - 1)"
    >
      <span aria-hidden="true">−</span>
    </button>
    <output>{{ venue.people(size) }}</output>
    <button
      type="button"
      :aria-label="venue.more"
      :aria-disabled="size >= MAX_SIZE"
      @click="$emit('change', size + 1)"
    >
      <span aria-hidden="true">+</span>
    </button>
  </div>
</template>

<style scoped>
.stepper {
  display: flex;
  flex: none;
  align-items: center;
  padding: 4px;
  border-radius: var(--radius-button);
  background: var(--glass);
  box-shadow: inset 0 0 0 1px var(--glass-line);
}
output {
  min-width: 70px;
  font-size: var(--size-base);
  font-weight: 650;
  text-align: center;
}
button {
  width: var(--stepper-size);
  height: var(--stepper-size);
  padding: 0;
  border: 0;
  border-radius: var(--radius-stepper);
  background: transparent;
  color: var(--white);
  font: 600 24px / 1 var(--font);
  cursor: pointer;
}
button:hover {
  background: var(--glass-hover-stepper);
}
button[aria-disabled='true'] {
  background: transparent;
  color: var(--step-off-text);
  cursor: default;
}
</style>
