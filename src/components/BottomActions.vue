<script setup lang="ts">
import { useTemplateRef } from 'vue'

import { venue } from '@/copy'
import { useFlowStore } from '@/stores/flow'
import AppButton from './AppButton.vue'

defineEmits<{ overview: [] }>()

const flow = useFlowStore()
const root = useTemplateRef('root')
defineExpose({ suggestButton: () => root.value?.querySelector<HTMLElement>('[aria-haspopup]') })
</script>

<template>
  <div ref="root" class="actions" :class="{ over: flow.sectionId && flow.selection }">
    <!-- On the overview "Tüm mekân" leads nowhere, so the bright button is "Bana öner". aria-disabled
         and not disabled: the button keeps the focus when it brings the overview back. -->
    <AppButton
      :variant="flow.sectionId ? 'white' : 'glass'"
      class="action"
      :aria-disabled="!flow.sectionId"
      @click="$emit('overview')"
    >
      {{ venue.overview }}
    </AppButton>
    <AppButton
      :variant="flow.sectionId ? 'glass' : 'white'"
      class="action"
      aria-haspopup="dialog"
      :aria-expanded="flow.suggestions"
      @click="flow.suggestions = true"
    >
      {{ venue.suggest }}
    </AppButton>
  </div>
</template>

<style scoped>
.actions {
  position: absolute;
  bottom: 24px;
  left: var(--pad-venue);
  z-index: var(--z-header);
  display: flex;
  gap: var(--space-12);
}
.actions .action {
  min-height: var(--button-height);
  padding: 0 26px;
  border-radius: var(--radius-button);
  font-weight: 400;
}
.actions .action[aria-disabled='true'] {
  background: var(--glass);
  color: var(--step-off-text);
  cursor: default;
}
@container app (max-width: 760px) {
  .actions {
    right: var(--pad-venue);
    /* Above the seat sheet, when it is open. */
    bottom: calc(var(--sheet-height, 0px) + 16px + env(safe-area-inset-bottom));
    transition: bottom var(--time-actions) ease;
  }
  .actions .action {
    flex: 1;
    padding: 0;
  }
  /* Spec §1: smaller over the open seat sheet. */
  .over .action {
    font-size: 15px;
  }
}
</style>
