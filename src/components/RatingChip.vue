<script setup lang="ts">
import { computed } from 'vue'

import type { Rating } from '@/engine'

const props = defineProps<{ rating: Rating }>()

const BARS: Record<Rating, number> = { Mükemmel: 3, İyi: 2, Kısıtlı: 1 }
const filled = computed(() => BARS[props.rating])
</script>

<template>
  <span class="rating" :class="{ low: rating === 'Kısıtlı' }">
    <span class="bars" aria-hidden="true">
      <i v-for="n in 3" :key="n" :class="{ on: n <= filled }"></i>
    </span>
    {{ rating }} görüş
  </span>
</template>

<style scoped>
.rating {
  display: inline-flex;
  align-items: center;
  gap: var(--space-8);
  color: var(--ink);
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
  background: var(--blue);
}
.low {
  color: var(--low-text);
}
.low i.on {
  background: var(--low);
}
</style>
