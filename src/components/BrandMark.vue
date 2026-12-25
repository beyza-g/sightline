<script setup lang="ts">
// The plain-text wordmark with its "Konsept" tag. No logo file.
import { event } from '@/copy'
</script>

<template>
  <p class="brand">
    <span class="wordmark">{{ event.wordmark }}</span>
    <span class="tag">{{ event.tag }}</span>
  </p>
</template>

<style scoped>
.brand {
  display: flex;
  align-items: center;
  gap: var(--space-8);
  margin: 0;
}
.wordmark {
  font-size: 22.5px;
  font-weight: 800;
  line-height: 36px;
  letter-spacing: -0.03em;
}
.tag {
  padding: 0 7px;
  border: 1px solid currentcolor;
  border-radius: var(--radius-tag);
  font-size: 12px;
  font-weight: 600;
  line-height: 18px;
}
</style>
