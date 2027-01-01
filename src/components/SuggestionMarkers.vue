<script lang="ts">
import type { Tag } from '@/engine'

/** A suggested place on the map, in CSS pixels, and its label at the side. */
export interface Mark {
  x: number
  y: number
  name: string
  tag: Tag
}
</script>

<script setup lang="ts">
// The numbered places of the suggestions on the map. Amber is the card in view.
import { suggestions as copy } from '@/copy'
import { lineEnd } from '@/engine'

defineProps<{ marks: Mark[]; active: number }>()
defineEmits<{
  show: [index: number]
  /** The pointer or the focus came to a label. */
  reach: [index: number]
}>()
</script>

<template>
  <div class="marks">
    <svg aria-hidden="true">
      <line
        v-for="(mark, i) in marks"
        :key="i"
        :x1="mark.x"
        :y1="mark.y"
        :x2="lineEnd(mark.tag, mark).x"
        :y2="mark.tag.y"
      />
      <g v-for="(mark, i) in marks" :key="i" :class="{ on: i === active }">
        <circle :cx="mark.x" :cy="mark.y" r="6" />
        <circle class="amber" :cx="mark.x" :cy="mark.y" r="6" />
      </g>
    </svg>
    <button
      v-for="(mark, i) in marks"
      :key="i"
      type="button"
      class="marker"
      :class="{ on: i === active }"
      :style="{
        width: `${mark.tag.width}px`,
        transform: `translate(${mark.tag.x}px, ${mark.tag.y - 22}px)`,
      }"
      :aria-label="copy.marker(i + 1, mark.name)"
      :aria-current="i === active"
      @click="$emit('show', i)"
      @pointerenter="$emit('reach', i)"
      @focus="$emit('reach', i)"
    >
      <span class="pill" aria-hidden="true">
        <span class="number">{{ i + 1 }}</span>
        {{ mark.name }}
      </span>
    </button>
  </div>
</template>

<style scoped>
.marks {
  position: absolute;
  inset: 0;
  animation: appear var(--time-sheet) ease;
}
@keyframes appear {
  from {
    opacity: 0;
  }
}
svg {
  position: absolute;
  width: 100%;
  height: 100%;
}
line {
  stroke: var(--white);
  stroke-width: 1.5;
}
circle {
  fill: var(--white);
  stroke: var(--night);
  stroke-width: 2.5;
}
.amber {
  fill: var(--amber);
}
/* The amber lies over the white and fades, so nothing but opacity changes. */
.amber,
.pill::before,
.number::before {
  opacity: 0;
  transition: opacity var(--time-sheet) ease;
}
.on .amber,
.on .pill::before,
.on .number::before {
  opacity: 1;
}
/* 32 px to see, 44 px to touch. */
.marker {
  position: absolute;
  top: 0;
  left: 0;
  display: grid;
  align-items: center;
  height: 44px;
  padding: 0;
  border: 0;
  border-radius: 16px;
  background: none;
  cursor: pointer;
  pointer-events: auto;
}
.pill {
  position: relative;
  isolation: isolate;
  display: flex;
  align-items: center;
  gap: 7px;
  height: 32px;
  padding-left: 5px;
  overflow: clip;
  border-radius: 16px;
  background: var(--white);
  color: var(--card-ink);
  font: 700 14px / 1 var(--font);
  white-space: nowrap;
}
.pill::before,
.number::before {
  position: absolute;
  inset: 0;
  z-index: -1;
  background: var(--amber);
  content: '';
}
.number {
  position: relative;
  isolation: isolate;
  display: grid;
  place-items: center;
  width: 22px;
  height: 22px;
  overflow: clip;
  border-radius: 50%;
  background: var(--number-bg);
}
.number::before {
  background: var(--card-ink);
}
.on .number {
  color: var(--white);
}
</style>
