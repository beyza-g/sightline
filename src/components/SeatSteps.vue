<script setup lang="ts">
// The buttons on the view that move the group to the next place: four on desktop. A phone has only
// ↑ ↓, because a swipe goes to the side.
import { computed } from 'vue'

import { useEngine } from '@/composables/useEngine'
import { step } from '@/copy'
import type { Direction, Group } from '@/engine'
import { useFlowStore } from '@/stores/flow'

const props = defineProps<{ place: Group; rowsOnly?: boolean }>()

const STEPS: [Direction, string, 'before' | 'after'][] = [
  ['left', '←', 'before'],
  ['forward', '↑', 'before'],
  ['back', '↓', 'before'],
  ['right', '→', 'after'],
]

const flow = useFlowStore()
const engine = useEngine()
const steps = computed(() =>
  (props.rowsOnly ? STEPS.slice(1, 3) : STEPS).map(([direction, arrow, side]) => {
    const [text, more] = step[props.place.pit ? 'standing' : 'seats'][direction]
    const off = !engine.moveGroup(props.place, direction)
    const label = more ? `${text}, ${more}` : text
    return { direction, arrow, side, text, label, off }
  }),
)
</script>

<template>
  <!-- aria-disabled and not disabled: at the end of a row the button keeps the focus. -->
  <div class="steps" :class="{ rows: rowsOnly }">
    <button
      v-for="s in steps"
      :key="s.direction"
      type="button"
      :data-step="s.direction"
      :aria-label="s.label"
      :aria-disabled="s.off"
      @click="flow.move(s.direction)"
    >
      <template v-if="rowsOnly">{{ s.arrow }}</template>
      <template v-else>{{
        s.side === 'before' ? `${s.arrow} ${s.text}` : `${s.text} ${s.arrow}`
      }}</template>
    </button>
  </div>
</template>

<style scoped>
.steps {
  position: absolute;
  right: var(--pad-preview);
  bottom: var(--pad-preview);
  left: var(--pad-preview);
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: var(--space-8);
}
button {
  min-width: var(--chip-height);
  min-height: var(--chip-height);
  padding: 0 var(--space-16);
  border: 0;
  border-radius: var(--radius-chip);
  background: var(--step);
  box-shadow: inset 0 0 0 1px var(--step-line);
  color: var(--white);
  font: 600 15px / var(--leading) var(--font);
  white-space: nowrap;
  cursor: pointer;
}
button:hover {
  background: var(--step-hover);
}
button[aria-disabled='true'] {
  background: var(--step-off);
  box-shadow: inset 0 0 0 1px var(--step-off-line);
  color: var(--step-off-text);
  cursor: default;
}
/* At the right edge. The square is 34 px and the finger gets 44. */
.rows {
  top: 0;
  right: var(--space-4);
  bottom: 0;
  left: auto;
  flex-flow: column;
  gap: 0;
  pointer-events: none;
}
.rows button {
  position: relative;
  z-index: 0;
  width: var(--chip-height);
  padding: 0;
  background: none;
  box-shadow: none;
  font-size: 17px;
  pointer-events: auto;
}
.rows button::before {
  position: absolute;
  inset: 5px;
  z-index: -1;
  border-radius: var(--radius-stepper);
  background: var(--step);
  box-shadow: inset 0 0 0 1px var(--step-line);
  content: '';
}
.rows button[aria-disabled='true']::before {
  background: var(--step-off);
  box-shadow: inset 0 0 0 1px var(--step-off-line);
}
</style>
