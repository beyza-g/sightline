<script setup lang="ts">
import { RIBBON } from '@/brand'
</script>

<template>
  <p class="ribbon">{{ RIBBON }}</p>
</template>

<style scoped>
.ribbon {
  /* It stays on screen while the event page scrolls. */
  position: sticky;
  top: 0;
  z-index: var(--z-ribbon);
  display: flex;
  flex: none;
  align-items: center;
  justify-content: center;
  min-height: var(--ribbon-height);
  margin: 0;
  padding: 0 var(--space-8);
  background: var(--ribbon-bg);
  color: var(--ribbon-text);
  font-size: var(--size-ribbon);
  font-weight: 500;
  text-align: center;
}
</style>
