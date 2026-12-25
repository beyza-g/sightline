<script setup lang="ts">
// Over a dark canvas until there is something to draw on it. Its box must be positioned.
import { LOADING } from '@/copy'
</script>

<template>
  <p class="loading" role="status">{{ LOADING }}</p>
</template>

<style scoped>
.loading {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 0;
  color: var(--white);
  font-size: var(--size-small);
  font-weight: 600;
  pointer-events: none;
  /* Not for pictures that are there almost at once. */
  animation: appear 0s 250ms both;
}
@keyframes appear {
  from {
    visibility: hidden;
  }
}
</style>
