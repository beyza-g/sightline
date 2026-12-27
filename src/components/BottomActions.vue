<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'

import { venue } from '@/copy'
import { useFlowStore } from '@/stores/flow'
import { useUiStore } from '@/stores/ui'
import AppButton from './AppButton.vue'

defineEmits<{ overview: [] }>()

const flow = useFlowStore()
const ui = useUiStore()
/** The seat panel is open: only for a seat in the open section, as in VenueView. */
const isOver = computed(() => !!flow.sectionId && flow.selection?.section.id === flow.sectionId)
const root = useTemplateRef('root')
defineExpose({ suggestButton: () => root.value?.querySelector<HTMLElement>('[aria-haspopup]') })
</script>

<template>
  <div ref="root" class="actions" :class="{ over: isOver }">
    <!-- On the overview "Tüm mekân" leads nowhere, so the bright button is "Bana öner". aria-disabled
         and not disabled: the button keeps the focus when it brings the overview back. A phone has
         no room for it there, and VenueView moves the focus. -->
    <AppButton
      v-if="flow.sectionId || !ui.isMobile"
      :variant="flow.sectionId ? 'white' : 'glass'"
      class="action"
      :aria-disabled="!flow.sectionId"
      @click="$emit('overview')"
    >
      {{ venue.overview }}
    </AppButton>
    <AppButton
      :variant="flow.sectionId ? 'glass' : ui.isMobile ? 'primary' : 'white'"
      class="action"
      aria-haspopup="dialog"
      :aria-expanded="flow.suggestions"
      @click="flow.suggestions = true"
    >
      {{ venue.suggest }}
    </AppButton>
    <p v-if="ui.isMobile && !flow.sectionId" class="hint">{{ venue.suggestHint }}</p>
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
    bottom: calc(16px + env(safe-area-inset-bottom));
    /* Above the seat sheet, when it is open, and moving with it. */
    transform: translateY(calc(-1 * var(--sheet-height, 0px)));
    transition: transform var(--time-sheet) var(--ease-out);
  }
  .actions .action {
    flex: 1;
    padding: 0;
  }
  .actions .primary {
    font-weight: 650;
  }
  /* The hint takes a line of its own under the button. */
  .actions:has(.hint) {
    flex-wrap: wrap;
    row-gap: 6px;
    bottom: calc(14px + env(safe-area-inset-bottom));
  }
  .hint {
    flex: 0 0 100%;
    margin: 0;
    padding: 0 var(--space-12);
    border-radius: var(--radius-tag);
    /* The zoomed map passes under it. */
    background: var(--glass-soft);
    color: var(--map-key-text);
    font-size: 14px;
    text-align: center;
  }
  /* Beside the zoom buttons (ZoomControls.vue), as in the handoff. */
  .over {
    right: calc(var(--pad-venue) + 56px);
  }
  /* Spec §1: smaller over the open seat sheet. */
  .over .action {
    font-size: 15px;
  }
}
</style>
