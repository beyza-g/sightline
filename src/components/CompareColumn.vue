<script setup lang="ts">
// One place of Compare on desktop. The first one is what the others are compared with.
import { useTemplateRef } from 'vue'

import type { ComparePlace } from '@/composables/useComparePlaces'
import { useSlideIn } from '@/composables/useSlideIn'
import AppButton from './AppButton.vue'
import CompareDifference from './CompareDifference.vue'
import PlaceTag from './PlaceTag.vue'
import PlanInset from './PlanInset.vue'
import RatingChip from './RatingChip.vue'
import SeatViewCanvas from './SeatViewCanvas.vue'

defineProps<{
  place: ComparePlace
  /** The lens that the three views share. */
  reach: number
}>()
defineEmits<{ choose: [] }>()

useSlideIn(useTemplateRef('column'), () => ({ x: 24, opacity: 0 }), 0.35, 'power2.out')
</script>

<template>
  <li ref="column" class="column" :class="{ current: place.isCurrent }">
    <div class="view">
      <SeatViewCanvas
        :key="reach"
        :place="place.group"
        :label="place.alt"
        :reach="reach"
        thumb
        whole-stage
        centred
      />
      <PlaceTag v-if="place.tag" class="top-left" :tone="place.isCurrent ? 'you' : 'suggestion'">
        {{ place.tag }}
      </PlaceTag>
      <PlaceTag v-if="place.warning" class="bottom-right" tone="warning">
        {{ place.warning }}
      </PlaceTag>
    </div>
    <div class="text">
      <div class="title">
        <h3>{{ place.title }}</h3>
        <strong>{{ place.price }}</strong>
      </div>
      <div class="facts">
        <CompareDifference v-if="place.lines" :rating="place.rating" :lines="place.lines" />
        <div v-else class="reference">
          <RatingChip :rating="place.rating" />
          <p>{{ place.priceNote }}</p>
        </div>
        <PlanInset class="inset" :place="place.group" />
      </div>
    </div>
    <AppButton
      class="choose"
      :variant="place.isCurrent ? 'keep' : 'primary'"
      @click="$emit('choose')"
    >
      {{ place.action }}<span class="sr-only">: {{ place.fullName }}</span>
    </AppButton>
  </li>
</template>

<style scoped>
/* View, words, button: one shared row each. */
.column {
  position: relative;
  display: grid;
  grid-template-rows: subgrid;
  grid-row: span 3;
  border-radius: var(--radius-card);
  background: var(--white);
  color: var(--card-ink);
}
.current {
  box-shadow: 0 0 0 4px var(--amber);
}
.view {
  position: relative;
  min-height: 0;
  overflow: clip;
  border-radius: var(--radius-card) var(--radius-card) 0 0;
}
.view > canvas {
  position: absolute;
  inset: 0;
}
.top-left,
.bottom-right {
  position: absolute;
}
.top-left {
  top: var(--space-12);
  left: var(--space-12);
  padding: 6px var(--space-14);
  font-size: 15px;
}
.bottom-right {
  right: var(--space-12);
  bottom: var(--space-12);
  font-size: 13px;
}
.text {
  padding: 22px var(--space-20);
}
.title {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--space-8);
  letter-spacing: -0.02em;
  line-height: 1.3;
  white-space: nowrap;
}
h3,
p {
  margin: 0;
}
h3 {
  font-size: 18px;
  font-weight: 700;
}
.title strong {
  font-size: 22px;
  font-weight: 750;
}
.facts {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--space-8);
  margin-top: var(--space-14);
}
.lines {
  font-size: 16px;
  line-height: 1.6;
}
.reference {
  font-size: 15px;
  line-height: 1.6;
}
.reference .rating {
  gap: 6px;
  font-size: 16px;
}
.reference p {
  color: var(--mute);
}
.inset {
  --inset-width: 90px;
  --inset-height: 48px;

  flex: none;
  border-radius: var(--radius-view-chip);
  background: var(--night);
}
.choose {
  min-height: 56px;
  margin: 0 var(--space-20) var(--space-20);
}
/* No room for the price beside the name. */
@container app (max-width: 1279.98px) {
  .title {
    flex-direction: column;
    gap: 0;
  }
}
</style>
