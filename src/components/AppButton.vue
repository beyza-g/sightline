<script setup lang="ts">
withDefaults(defineProps<{ variant?: 'primary' | 'white' | 'outline' | 'glass' }>(), {
  variant: 'primary',
})
</script>

<template>
  <button type="button" class="button" :class="variant">
    <slot />
  </button>
</template>

<style scoped>
.button {
  min-height: var(--button-height);
  padding: 0 var(--space-24);
  border: 0;
  border-radius: var(--radius-button);
  font: 650 var(--size-button) / var(--leading) var(--font);
  cursor: pointer;
  transition:
    background-color var(--time-button) ease,
    border-color var(--time-button) ease,
    transform var(--time-button) ease;
}
.button:active:not(:disabled) {
  transform: scale(0.98);
}
.button:disabled {
  opacity: 0.5;
  cursor: default;
}
.primary {
  background: var(--blue);
  color: var(--white);
}
.primary:hover:not(:disabled) {
  background: var(--blue-hover);
}
.white {
  background: var(--white);
  color: var(--ink);
}
.white:hover:not(:disabled) {
  background: var(--white-hover);
}
.outline {
  border: 1px solid var(--line-button);
  background: transparent;
  color: var(--ink);
}
.outline:hover:not(:disabled) {
  border-color: var(--ink);
}
.glass {
  min-height: var(--chip-height);
  border-radius: var(--radius-chip);
  background: var(--glass);
  box-shadow: inset 0 0 0 1px var(--glass-line);
  color: var(--white);
}
.glass:hover:not(:disabled) {
  background: var(--glass-hover);
}
</style>
