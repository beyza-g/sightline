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
    <!-- On the overview "Tüm mekân" leads nowhere: a phone has only "Bana öner" there, and desktop
         has OverviewCard. VenueView moves the focus when the button goes. -->
    <AppButton
      v-if="flow.sectionId"
      :variant="ui.isMobile ? 'white' : 'glass'"
      class="action"
      @click="$emit('overview')"
    >
      {{ venue.overview }}
    </AppButton>
    <AppButton
      :variant="flow.sectionId ? 'glass' : 'primary'"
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
  display: flex;
  gap: var(--space-12);
  pointer-events: auto;
}
.actions .action {
  padding: 0 var(--space-16);
  font-size: 15px;
  font-weight: 600;
}
@container app (max-width: 760px) {
  .actions {
    position: absolute;
    left: var(--pad-venue);
    right: var(--pad-venue);
    z-index: var(--z-header);
    bottom: calc(16px + env(safe-area-inset-bottom));
    /* Above the seat sheet, when it is open, and moving with it. */
    transform: translateY(calc(-1 * var(--sheet-height, 0px)));
    transition: transform var(--time-sheet) var(--ease-out);
  }
  .actions .action {
    flex: 1;
    min-height: var(--button-height);
    padding: 0;
    border-radius: var(--radius-button);
    font-size: var(--size-button);
    font-weight: 400;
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
