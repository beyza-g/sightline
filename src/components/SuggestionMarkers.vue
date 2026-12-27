<script lang="ts">
/** A point on the map, in CSS pixels. */
export interface Spot {
  x: number
  y: number
}
</script>

<script setup lang="ts">
// The numbered places of the suggestions on the map of a phone. Amber is the card in view.
import { suggestions as copy } from '@/copy'

defineProps<{ spots: Spot[]; active: number }>()
defineEmits<{ show: [index: number] }>()
</script>

<template>
  <button
    v-for="(spot, i) in spots"
    :key="i"
    type="button"
    class="marker"
    :class="{ on: i === active }"
    :style="{ transform: `translate(${spot.x - 22}px, ${spot.y - 22}px)` }"
    :aria-label="copy.marker(i + 1)"
    :aria-current="i === active"
    @click="$emit('show', i)"
  >
    <span aria-hidden="true">{{ i + 1 }}</span>
  </button>
</template>

<style scoped>
.marker {
  position: absolute;
  top: 0;
  left: 0;
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: none;
  cursor: pointer;
  pointer-events: auto;
}
span {
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background: var(--white);
  color: var(--ink);
  font: 800 14px / 1 var(--font);
  box-shadow: var(--shadow-toast);
}
.on {
  z-index: 1;
}
.on span {
  background: var(--amber);
  color: var(--amber-number);
}
</style>
