<script setup lang="ts">
// The four times of the night.
import { summary as copy } from '@/copy'
</script>

<template>
  <ul class="hours" :aria-label="copy.hoursTitle">
    <li v-for="[hour, what] in copy.hours" :key="hour">
      <strong>{{ hour }}</strong>
      <span>{{ what }}</span>
    </li>
  </ul>
</template>

<style scoped>
.hours {
  display: flex;
  justify-content: space-between;
  gap: var(--space-8);
  margin: 0;
  padding: 0;
  list-style: none;
}
li {
  display: grid;
  gap: var(--space-4);
}
strong {
  font-size: 18px;
  font-weight: 700;
}
span {
  color: var(--mute);
  font-size: var(--size-small);
}
@container app (max-width: 760px) {
  strong {
    font-size: 16px;
  }
}
</style>
