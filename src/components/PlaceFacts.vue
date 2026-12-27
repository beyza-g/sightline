<script setup lang="ts">
// "Kategori 1 · Mükemmel görüş" under the name of a place, on desktop.
import { computed } from 'vue'

import type { Group, Rating } from '@/engine'
import RatingChip from './RatingChip.vue'

const props = defineProps<{ place: Group; rating: Rating }>()
const category = computed(() => props.place.section.categoryInfo)
</script>

<template>
  <p class="facts">
    <i
      aria-hidden="true"
      :style="{ background: `var(--category-${category.id}, var(--pit-dot))` }"
    ></i>
    <span>{{ category.name }}</span>
    <span aria-hidden="true">·</span>
    <!-- A restricted view has bars and a colour of its own, everywhere (backlog 7). -->
    <RatingChip v-if="rating === 'Kısıtlı'" :rating="rating" />
    <strong v-else>{{ rating }} görüş</strong>
  </p>
</template>

<style scoped>
.facts {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-4) var(--space-8);
  margin: 0;
  color: var(--mute);
  font-size: var(--size-chip);
}
i {
  width: 11px;
  height: 11px;
  border: 1px solid var(--sold-seat-edge);
  border-radius: 50%;
}
strong {
  color: var(--blue);
}
</style>
