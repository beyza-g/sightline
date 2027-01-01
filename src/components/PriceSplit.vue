<script setup lang="ts">
// The total, split into the tickets and the service fee that the prices include (spec §6).
import { computed } from 'vue'

import { useEngine } from '@/composables/useEngine'
import { summary as copy } from '@/copy'
import type { Group } from '@/engine'

const props = defineProps<{
  place: Group
  /** Without the total, where it is already on the screen. */
  partsOnly?: boolean
}>()

const engine = useEngine()
const rows = computed(() => {
  const { tickets, serviceFee, total } = engine.priceBreakdown(props.place)
  return [
    [copy.tickets(props.place.size), engine.formatPrice(tickets)],
    [copy.fee, engine.formatPrice(serviceFee)],
    ...(props.partsOnly ? [] : [[copy.total, engine.formatPrice(total)]]),
  ]
})
</script>

<template>
  <dl class="price" :class="{ whole: !partsOnly }">
    <div v-for="[name, value] in rows" :key="name">
      <dt>{{ name }}</dt>
      <dd>{{ value }}</dd>
    </div>
  </dl>
</template>

<style scoped>
.price {
  display: grid;
  gap: var(--space-4);
  margin-bottom: 0;
}
.price > div {
  display: flex;
  justify-content: space-between;
  gap: var(--space-12);
  color: var(--mute);
}
dd {
  margin: 0;
}
.whole {
  gap: 2px;
  margin-top: 0;
  font-size: 15px;
}
.whole > div:last-child {
  align-items: baseline;
  margin-top: var(--space-4);
  color: var(--ink);
  font-size: 20px;
  font-weight: 750;
  line-height: 1.3;
  letter-spacing: -0.02em;
}
.whole > div:last-child dd {
  font-size: 28px;
}
@container app (max-width: 1023.98px) {
  .whole {
    gap: 0;
    font-size: 14px;
  }
  .whole > div:last-child {
    margin-top: 0;
    font-size: 18px;
  }
  .whole > div:last-child dd {
    font-size: 22px;
  }
}
</style>
