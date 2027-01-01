<script setup lang="ts">
// The four times of the night, one under the other.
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
  flex-direction: column;
  gap: var(--space-4);
  margin: 0;
  padding: 0;
  list-style: none;
}
li {
  display: grid;
  grid-template-columns: 68px 1fr;
  align-items: baseline;
  line-height: 20px;
}
strong {
  font-size: 16px;
  font-weight: 700;
}
span {
  color: var(--mute);
  font-size: 15px;
}
</style>
