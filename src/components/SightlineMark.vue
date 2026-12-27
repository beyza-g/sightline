<script setup lang="ts">
// The product's mark: the stage, the seat rows that spread from it, and your seat in amber.
// For 24 px and up; the favicon has a simpler drawing. The app icon in art/ has the same shapes.
</script>

<template>
  <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
    <rect class="stage" x="8.5" y="2.4" width="7" height="2.6" rx="1.3" />
    <path
      class="rows"
      d="M7.64 8.11A8 8 0 0 0 16.36 8.11M4.92 12.3A13 13 0 0 0 19.08 12.3M2.2 16.5A18 18 0 0 0 16.96 18.7"
    />
    <circle class="seat" cx="21.54" cy="16.66" r="2.3" />
  </svg>
</template>

<style scoped>
.stage {
  fill: currentcolor;
}
.rows {
  fill: none;
  stroke: currentcolor;
  stroke-width: 2.5;
  stroke-linecap: round;
}
.seat {
  fill: var(--amber);
}
</style>
