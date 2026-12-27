<script setup lang="ts">
// The four buttons on the view that move the group to the next place.
import { computed } from 'vue'

import { useEngine } from '@/composables/useEngine'
import { step } from '@/copy'
import type { Direction, Group } from '@/engine'
import { useFlowStore } from '@/stores/flow'

const props = defineProps<{ place: Group }>()

const STEPS: [Direction, string, 'before' | 'after'][] = [
  ['left', '←', 'before'],
  ['forward', '↑', 'before'],
  ['back', '↓', 'before'],
  ['right', '→', 'after'],
]

const flow = useFlowStore()
const engine = useEngine()
const steps = computed(() =>
  STEPS.map(([direction, arrow, side]) => {
    const [text, more] = step[props.place.pit ? 'standing' : 'seats'][direction]!
    const off = !engine.moveGroup(props.place, direction)
    return { direction, arrow, side, text, more, off }
  }),
)
</script>

<template>
  <!-- aria-disabled and not disabled: at the end of a row the button keeps the focus. -->
  <div class="steps">
    <button
      v-for="s in steps"
      :key="s.direction"
      type="button"
      :data-step="s.direction"
      :aria-label="`${s.text}, ${s.more}`"
      :aria-disabled="s.off"
      @click="flow.move(s.direction)"
    >
      {{ s.side === 'before' ? `${s.arrow} ${s.text}` : `${s.text} ${s.arrow}` }}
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
@container app (max-width: 760px) {
  .steps {
    flex-wrap: nowrap;
  }
  button {
    flex: 1 1 auto;
    padding: 0 var(--space-4);
    font-size: 13.5px;
  }
}
@container app (max-width: 370px) {
  .steps {
    gap: var(--space-4);
  }
  button {
    padding: 0 2px;
    font-size: 12px;
  }
}
</style>
