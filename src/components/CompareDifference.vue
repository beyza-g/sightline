<script setup lang="ts">
// The two lines that set a place apart from the first one. They never wrap. Only the bars have the
// colour of the rating.
import type { Rating } from '@/engine'
import RatingChip from './RatingChip.vue'

defineProps<{ rating: Rating; lines: { view: string; price: string } }>()
</script>

<template>
  <ul class="lines">
    <li>
      <span class="sr-only">{{ rating }} görüş, </span>
      <RatingChip :rating="rating" bare />
      {{ lines.view }}
    </li>
    <li>{{ lines.price }}</li>
  </ul>
</template>

<style scoped>
.lines {
  margin: 0;
  padding: 0;
  font-size: 13px;
  font-weight: 650;
  line-height: 1.4;
  white-space: nowrap;
  list-style: none;
}
li {
  position: relative;
}
.rating {
  margin-right: 2px;
  vertical-align: -2px;
}
/* 320 px: two cards beside each other leave 128 px. */
@container app (max-width: 345px) {
  .lines {
    font-size: 12px;
    letter-spacing: -0.01em;
  }
}
</style>
