<script setup lang="ts">
// The same moment from up to three places (spec §5). The engine picks them.
import { useTemplateRef } from 'vue'

import { useFocusTrap } from '@/composables/useFocusTrap'
import { useSlideIn } from '@/composables/useSlideIn'
import { compare as copy } from '@/copy'
import type { Group } from '@/engine'
import { useFlowStore } from '@/stores/flow'
import AppButton from './AppButton.vue'
import CompareColumn from './CompareColumn.vue'

defineProps<{ groups: Group[] }>()
defineEmits<{ choose: [group: Group] }>()

const flow = useFlowStore()
const overlay = useTemplateRef('overlay')
useFocusTrap(overlay)
// ADR-17: the screen in 550 ms and its cards in 350 ms, starting together.
useSlideIn(overlay, () => ({ opacity: 0 }), 0.55, 'power2.out')
useSlideIn(useTemplateRef('list'), () => ({ x: 48 }), 0.55, 'power2.out')
</script>

<template>
  <div
    ref="overlay"
    class="compare"
    role="dialog"
    aria-modal="true"
    :aria-label="copy.screen"
    tabindex="-1"
  >
    <header>
      <h2>{{ copy.title }}</h2>
      <AppButton variant="outline" @click="flow.compare = null">{{ copy.close }}</AppButton>
    </header>
    <ul ref="list">
      <CompareColumn
        v-for="(group, i) in groups"
        :key="group.key"
        :group="group"
        :base="i ? groups[0]! : null"
        :current="group.key === flow.selection?.key"
        @choose="$emit('choose', group)"
      />
    </ul>
  </div>
</template>

<style scoped>
.compare {
  position: absolute;
  inset: 0;
  z-index: var(--z-compare);
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
  grid-template-columns: minmax(0, 1fr);
  gap: var(--space-18);
  padding: var(--pad-compare);
  overflow: auto;
  background: var(--white);
  color: var(--ink);
}
header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-12);
}
header .button {
  font-weight: 400;
}
h2 {
  margin: 0;
  font-size: var(--size-panel-title);
  font-weight: 750;
  line-height: 1.12;
  letter-spacing: -0.028em;
}
/* The rows of the columns are shared (subgrid in CompareColumn), so their parts line up.
   The previews take the height that the info rows leave. */
ul {
  display: grid;
  grid-template-rows: minmax(0, 1fr) repeat(4, auto);
  min-height: 0;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  column-gap: var(--space-18);
  margin: 0;
  padding: 0;
  list-style: none;
}
/* A low window: the previews keep a usable height and the overlay scrolls. */
@media (max-height: 799.98px) {
  .compare {
    grid-template-rows: auto auto;
    align-content: start;
  }
  ul {
    grid-template-rows: clamp(200px, 40vh, 320px) repeat(4, auto);
  }
}
/* One column: each place has its own rows, and the overlay scrolls. */
@container app (max-width: 760px) {
  .compare {
    grid-template-rows: auto auto;
    align-content: start;
  }
  ul {
    grid-template-rows: none;
    grid-template-columns: minmax(0, 1fr);
    row-gap: var(--space-28);
  }
}
</style>
