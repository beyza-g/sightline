<script setup lang="ts">
// The selected place on the overview of desktop, in the place of OverviewCard: the seat panel is
// closed there, so that the map is visible (ADR-19). A phone has its small sheet.
import { computed, onBeforeUnmount, onMounted, useTemplateRef } from 'vue'

import { useEngine } from '@/composables/useEngine'
import { priceNoteOf } from '@/composables/useSeatPanel'
import { panel as copy, placeTitle, venue } from '@/copy'
import type { Group } from '@/engine'
import AppButton from './AppButton.vue'
import RatingChip from './RatingChip.vue'

const props = defineProps<{ place: Group }>()
const emit = defineEmits<{
  proceed: []
  /** To the seat, in its section. */
  back: []
  /** ✕: the seat is no longer selected. */
  close: []
  /** What the map leaves free; null when it closes. */
  box: [box: { width: number; height: number } | null]
}>()

const engine = useEngine()
const root = useTemplateRef('root')
const title = computed(() => placeTitle(props.place, engine.placeLabel(props.place)))
const rating = computed(() => engine.describeView(props.place).rating)

let observer: ResizeObserver | null = null
onMounted(() => {
  const element = root.value!
  // Hidden behind the suggestions it has no size, and the map must not move for that.
  const measure = () => {
    const { offsetWidth: width, offsetHeight: height } = element
    if (width) emit('box', { width, height })
  }
  observer = new ResizeObserver(measure)
  observer.observe(element)
  measure()
})
onBeforeUnmount(() => {
  observer?.disconnect()
  emit('box', null)
})
</script>

<template>
  <section ref="root" class="seat-card" :aria-label="copy.region">
    <div class="head">
      <h2>{{ title }}</h2>
      <button type="button" class="close" :aria-label="copy.close" @click="$emit('close')">
        <span aria-hidden="true">✕</span>
      </button>
    </div>
    <RatingChip :rating="rating" />
    <p class="total">
      <strong>{{ engine.formatPrice(place.total) }}</strong>
      <span>{{ priceNoteOf(place) }}</span>
    </p>
    <AppButton @click="$emit('proceed')">{{ copy.proceed(place) }}</AppButton>
    <AppButton variant="outline" class="back" @click="$emit('back')">{{ venue.toSeat }}</AppButton>
  </section>
</template>

<style scoped>
.seat-card {
  position: absolute;
  right: var(--pad-venue);
  bottom: 24px;
  z-index: var(--z-header);
  display: flex;
  flex-direction: column;
  width: 335px;
  padding: var(--space-20);
  border-radius: var(--radius-card);
  background: var(--white);
  color: var(--ink);
  box-shadow: var(--shadow-toast);
}
.head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--space-8);
}
h2 {
  margin: 0;
  font-size: 19px;
  font-weight: 750;
  line-height: 1.25;
  letter-spacing: -0.02em;
}
.close {
  flex: none;
  width: var(--chip-height);
  height: var(--chip-height);
  margin: -10px -10px 0 0;
  padding: 0;
  border: 0;
  border-radius: var(--radius-chip);
  background: none;
  color: var(--ink);
  font: 600 15px / 1 var(--font);
  cursor: pointer;
}
.close:hover {
  background: var(--chip);
}
.total {
  display: flex;
  flex-direction: column;
  margin: var(--space-12) 0 var(--space-14);
}
.total strong {
  font-size: 25px;
  font-weight: 750;
  line-height: 1.15;
  letter-spacing: -0.03em;
}
.total span {
  color: var(--mute);
  font-size: var(--size-small);
}
.back {
  min-height: var(--chip-height);
  margin-top: var(--space-8);
  border-color: var(--line-control);
}
/* A narrow window: the legend has the bottom line. */
@container app (max-width: 1180px) {
  .seat-card {
    bottom: 80px;
    width: 280px;
  }
}
</style>
