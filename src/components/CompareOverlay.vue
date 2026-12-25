<script setup lang="ts">
// The same moment from up to three places (spec §5). The engine picks them.
import { useTemplateRef } from 'vue'

import { useFocusTrap } from '@/composables/useFocusTrap'
import { compare as copy } from '@/copy'
import type { Group } from '@/engine'
import { useFlowStore } from '@/stores/flow'
import AppButton from './AppButton.vue'
import CompareColumn from './CompareColumn.vue'

defineProps<{ groups: Group[] }>()
defineEmits<{ choose: [group: Group] }>()

const flow = useFlowStore()
useFocusTrap(useTemplateRef('overlay'))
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
    <ul>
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
  display: flex;
  flex-direction: column;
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
/* The rows of the columns are shared (subgrid in CompareColumn), so their parts line up. */
ul {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  column-gap: var(--space-18);
  margin: 0;
  padding: 0;
  list-style: none;
}
@container app (max-width: 760px) {
  ul {
    grid-template-columns: minmax(0, 1fr);
  }
  ul > * + * {
    margin-top: var(--space-28);
  }
}
</style>
