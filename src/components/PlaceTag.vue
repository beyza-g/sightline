<script setup lang="ts">
// A small label on or beside a view. Amber means "you", white names a suggestion, dark is a warning.
defineProps<{ tone: 'you' | 'suggestion' | 'warning' }>()
</script>

<template>
  <span class="tag" :class="tone"><slot /></span>
</template>

<style scoped>
.tag {
  padding: 5px var(--space-10);
  border-radius: 999px;
  background: var(--white);
  color: var(--card-ink);
  font-size: 12.5px;
  font-weight: 700;
  line-height: 1.25;
  white-space: nowrap;
}
.you {
  background: var(--amber);
}
.warning {
  background: var(--tag-dark);
  color: var(--white);
  font-size: 12px;
  font-weight: 600;
}
</style>
