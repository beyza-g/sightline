<script setup lang="ts">
import { computed } from 'vue'

import { RATING_LEVEL, type Rating } from '@/engine'

const props = defineProps<{
  rating: Rating
  /** Only the bars; the caller says the rating in words. */
  bare?: boolean
}>()

const filled = computed(() => RATING_LEVEL[props.rating])
</script>

<template>
  <span class="rating" :class="{ low: rating === 'Kısıtlı' }">
    <span class="bars" aria-hidden="true">
      <i v-for="n in 3" :key="n" :class="{ on: n <= filled }"></i>
    </span>
    <template v-if="!bare">{{ rating }} görüş</template>
  </span>
</template>

<style scoped>
.rating {
  display: inline-flex;
  align-items: center;
  gap: var(--space-8);
  color: var(--rating);
  font-size: var(--size-chip);
  font-weight: 700;
}
.bars {
  display: inline-flex;
  gap: 3px;
}
i {
  width: 5px;
  height: 14px;
  border-radius: var(--radius-bar);
  background: var(--rating-empty);
}
i.on {
  background: var(--rating);
}
.low {
  color: var(--low-text);
}
.low i.on {
  background: var(--low);
}
</style>
