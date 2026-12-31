<script setup lang="ts">
// The four times of the night, beside each other or one under the other.
import { summary as copy } from '@/copy'

defineProps<{ stacked?: boolean }>()
</script>

<template>
  <ul class="hours" :class="{ stacked }" :aria-label="copy.hoursTitle">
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
.stacked {
  flex-direction: column;
  gap: var(--space-14);
}
.stacked li {
  grid-template-columns: 68px 1fr;
  align-items: baseline;
  line-height: 20px;
}
.stacked strong {
  font-size: 16px;
}
.stacked span {
  font-size: 15px;
}
@container app (max-width: 1023.98px) {
  li {
    gap: 0;
  }
  strong {
    font-size: 16px;
    line-height: 20px;
  }
  span {
    font-size: 13.5px;
    line-height: 18px;
  }
}
</style>
