<script setup lang="ts">
// A file of the app did not load, also not after a new page load (missingCode.ts).
import { missingCode as copy } from '@/copy'
import { missing, retry } from '@/missingCode'
import AppButton from './AppButton.vue'
</script>

<template>
  <!-- Always in the page: a live region must exist before its text does. -->
  <div class="place" role="alert">
    <div v-if="missing !== null" class="message">
      <span>{{ copy.text }}</span>
      <AppButton class="retry" @click="retry">{{ copy.retry }}</AppButton>
    </div>
  </div>
</template>

<style scoped>
.place {
  position: fixed;
  inset: 84px var(--pad-venue) auto;
  z-index: var(--z-ribbon);
  display: flex;
  justify-content: center;
  pointer-events: none;
}
.message {
  display: flex;
  align-items: center;
  gap: var(--space-18);
  padding: var(--space-14) var(--space-14) var(--space-14) var(--space-20);
  border-radius: var(--radius-size);
  background: var(--white);
  box-shadow: var(--shadow-toast);
  color: var(--ink);
  font-size: 15px;
  font-weight: 550;
  pointer-events: auto;
}
.retry {
  flex: none;
  min-height: var(--chip-height);
  padding: 0 var(--space-16);
  border-radius: var(--radius-chip);
  font-size: 15px;
  font-weight: 600;
}
</style>
