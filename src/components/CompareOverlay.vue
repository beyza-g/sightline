<script setup lang="ts">
// The same moment from up to three places (spec §5). The engine picks them.
import { useTemplateRef } from 'vue'

import { useFocusTrap } from '@/composables/useFocusTrap'
import { useSlideIn } from '@/composables/useSlideIn'
import { compare as copy } from '@/copy'
import type { Group } from '@/engine'
import { useFlowStore } from '@/stores/flow'
import { useUiStore } from '@/stores/ui'
import CompareColumn from './CompareColumn.vue'
import CompareTabs from './CompareTabs.vue'

defineProps<{ groups: Group[] }>()
defineEmits<{ choose: [group: Group] }>()

const flow = useFlowStore()
const ui = useUiStore()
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
      <button
        v-if="ui.isMobile"
        type="button"
        class="back"
        :aria-label="copy.close"
        @click="flow.compare = null"
      >
        <span aria-hidden="true">←</span>
      </button>
      <h2>{{ copy.title }}</h2>
      <button v-if="!ui.isMobile" type="button" class="close" @click="flow.compare = null">
        {{ copy.close }}
      </button>
    </header>
    <div v-if="ui.isMobile" ref="list" class="phone">
      <CompareTabs :groups="groups" @choose="$emit('choose', $event)" />
    </div>
    <ul v-else ref="list">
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
.close {
  min-height: var(--chip-height);
  padding: 0 var(--space-10);
  border: 0;
  background: none;
  color: var(--blue);
  font: 650 15px / var(--leading) var(--font);
  cursor: pointer;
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
/* A phone: tabs, one card, and the button at the bottom (CompareTabs). */
@container app (max-width: 760px) {
  .compare {
    grid-template-rows: auto minmax(0, 1fr);
    gap: var(--space-8);
    padding: var(--space-10) var(--space-16) calc(var(--space-16) + env(safe-area-inset-bottom));
    overflow: hidden;
    background: var(--summary-bg);
  }
  header {
    justify-content: flex-start;
    gap: var(--space-4);
  }
  h2 {
    font-size: 19px;
  }
  .back {
    flex: none;
    width: var(--chip-height);
    height: var(--chip-height);
    margin-left: calc(-1 * var(--space-12));
    padding: 0;
    border: 0;
    background: none;
    color: var(--ink);
    font: 650 22px / 1 var(--font);
    cursor: pointer;
  }
  .phone {
    min-height: 0;
  }
}
</style>
