<script setup lang="ts">
// The place on a ticket, with large seat numbers. Read as one line: "D Blok, sıra 7, koltuk 3–5".
import { computed } from 'vue'

import { placeLines } from '@/copy'
import type { Group } from '@/engine'

const props = defineProps<{ place: Group }>()
const lines = computed(() => placeLines(props.place))
</script>

<template>
  <span class="where">{{ `${lines[0]} ` }}</span>
  <span class="numbers">{{ lines[1] }}</span>
</template>

<style scoped>
.where,
.numbers {
  display: block;
}
.where {
  font-size: 17px;
  font-weight: 700;
  line-height: 1.3;
}
.numbers {
  font-size: var(--size-ticket-seats);
  font-weight: 800;
  line-height: 1;
  letter-spacing: -0.03em;
  white-space: nowrap;
}
</style>
