<script setup lang="ts">
// The selected place on a phone while another section is open: a slim bar, so that "Devam et" is
// always there (ADR-19). In its own section and on the overview the place has SeatSheet.
import { useTemplateRef } from 'vue'

import { useBox, type Box } from '@/composables/useBox'
import { useEngine } from '@/composables/useEngine'
import { useSlideIn } from '@/composables/useSlideIn'
import { compare, panel as copy, venue } from '@/copy'
import type { Group } from '@/engine'
import AppButton from './AppButton.vue'

defineProps<{ place: Group }>()
const emit = defineEmits<{
  proceed: []
  /** To the seat, in its section. */
  back: []
  /** ✕: the seat is no longer selected. */
  close: []
  /** What the map leaves free; null when it closes. */
  box: [box: Box | null]
}>()

const { formatPrice } = useEngine()
const root = useTemplateRef('root')
useBox(root, (box) => emit('box', box))
useSlideIn(root, () => ({ yPercent: 100 }), 0.3)
</script>

<template>
  <section ref="root" class="seat-bar" :aria-label="copy.region">
    <button type="button" class="place" @click="$emit('back')">
      <span class="sr-only">{{ venue.toSeat }}: </span>
      <span class="line">
        <strong class="name">{{ place.section.name }}</strong>
        <strong>· {{ formatPrice(place.total) }}</strong>
      </span>
      <span class="seats">{{ compare.seats(place) ?? venue.people(place.size) }}</span>
    </button>
    <AppButton class="proceed" @click="$emit('proceed')">{{ copy.proceedShort }}</AppButton>
    <button type="button" class="close" :aria-label="copy.close" @click="$emit('close')">
      <span aria-hidden="true">✕</span>
    </button>
  </section>
</template>

<style scoped>
.seat-bar {
  position: absolute;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: var(--z-panel);
  display: flex;
  align-items: center;
  gap: var(--space-8);
  padding: var(--space-10) var(--space-12) calc(var(--space-10) + env(safe-area-inset-bottom))
    var(--space-20);
  border-radius: var(--radius-card) var(--radius-card) 0 0;
  background: var(--white);
  color: var(--ink);
}
button {
  border: 0;
  cursor: pointer;
}
.place {
  display: flex;
  flex: 1;
  flex-direction: column;
  justify-content: center;
  min-width: 0;
  min-height: var(--chip-height);
  padding: 0;
  background: none;
  color: inherit;
  font: 500 14px / 1.35 var(--font);
  text-align: left;
  white-space: nowrap;
}
.line {
  display: flex;
  gap: var(--space-4);
  font-size: 16px;
}
.line strong {
  font-weight: 700;
}
.name {
  overflow: hidden;
  text-overflow: ellipsis;
}
.seats {
  color: var(--mute);
}
.seat-bar .proceed {
  flex: none;
  min-height: var(--chip-height);
  padding: 0 var(--space-18);
  font-size: 16px;
}
.close {
  flex: none;
  width: var(--chip-height);
  height: var(--chip-height);
  padding: 0;
  border-radius: var(--radius-chip);
  background: var(--chip);
  color: var(--ink);
  font: 600 15px / 1 var(--font);
}
@container app (max-width: 370px) {
  .seat-bar {
    padding-left: var(--space-12);
  }
  .line {
    font-size: 14px;
  }
  .place {
    font-size: 13px;
  }
  .seat-bar .proceed {
    padding: 0 var(--space-12);
    font-size: 15px;
  }
}
</style>
