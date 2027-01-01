<script setup lang="ts">
// + and − over the map: the zoom without a pinch or a wheel.
import { venue } from '@/copy'

defineProps<{ canZoom: { in: boolean; out: boolean } }>()
defineEmits<{ step: [direction: 1 | -1] }>()
</script>

<template>
  <!-- aria-disabled and not disabled: at the last step the button keeps the focus. -->
  <div class="zoom">
    <button
      type="button"
      :aria-label="venue.zoomIn"
      :aria-disabled="!canZoom.in"
      @click="$emit('step', 1)"
    >
      <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 8h12M8 2v12" /></svg>
    </button>
    <button
      type="button"
      :aria-label="venue.zoomOut"
      :aria-disabled="!canZoom.out"
      @click="$emit('step', -1)"
    >
      <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 8h12" /></svg>
    </button>
  </div>
</template>

<style scoped>
.zoom {
  position: absolute;
  right: var(--pad-venue);
  bottom: calc(var(--zoom-bottom) + env(safe-area-inset-bottom));
  width: 46px;
  border-radius: var(--radius-button);
  background: var(--glass);
  box-shadow: inset 0 0 0 1px var(--glass-line);
}
button {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 46px;
  height: 46px;
  padding: 0;
  border: 0;
  border-radius: var(--radius-button);
  background: none;
  color: var(--white);
  cursor: pointer;
  /* Quick taps are steps, and not the double tap that zooms the page. */
  touch-action: manipulation;
}
button + button::before {
  position: absolute;
  inset: 50% 10px auto;
  height: 1px;
  background: var(--glass-line);
  content: '';
}
button[aria-disabled='true'] {
  color: var(--step-off-text);
  cursor: default;
}
svg {
  width: 16px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.8;
  stroke-linecap: round;
}
/* On the overview of a short phone, a column would cover the price of J. With a seat the sheet makes
   every phone short, and so does the bar of a seat in another section. */
.zoom:is(.seated:not(.open), .barred) {
  display: flex;
  width: auto;
}
.zoom:is(.seated:not(.open), .barred) button + button::before {
  inset: 10px auto 10px 50%;
  width: 1px;
  height: auto;
}
@media (max-height: 700px) {
  .zoom:not(.open, .desktop) {
    display: flex;
    width: auto;
  }
  .zoom:not(.open, .desktop) button + button::before {
    inset: 10px auto 10px 50%;
    width: 1px;
    height: auto;
  }
}
</style>
