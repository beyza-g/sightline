<script setup lang="ts">
import { useTemplateRef } from 'vue'

import { venue } from '@/copy'
import { useFlowStore } from '@/stores/flow'
import { useUiStore } from '@/stores/ui'
import AppButton from './AppButton.vue'

defineProps<{
  /** A place is selected. Its "devam et" is then the only blue button. */
  seated?: boolean
  /** On a phone: the zoom buttons are not beside them, but above. */
  alone?: boolean
}>()
defineEmits<{ overview: [] }>()

const flow = useFlowStore()
const ui = useUiStore()
const root = useTemplateRef('root')
defineExpose({ suggestButton: () => root.value?.querySelector<HTMLElement>('[aria-haspopup]') })
</script>

<template>
  <div ref="root" class="actions" :class="{ over: seated && !alone, whole: !flow.sectionId }">
    <!-- On the overview "Tüm mekân" leads nowhere: a phone has only "Bana öner" there, and desktop
         has it with a selected seat, else OverviewCard. VenueView moves the focus when the button goes. -->
    <AppButton v-if="flow.sectionId" variant="glass" class="action" @click="$emit('overview')">
      {{ venue.overview }}
    </AppButton>
    <AppButton
      :variant="seated ? 'white' : 'primary'"
      class="action suggest"
      aria-haspopup="dialog"
      :aria-expanded="flow.suggestions"
      @click="flow.suggestions = true"
    >
      <svg viewBox="0 0 16 16" aria-hidden="true">
        <path
          d="M8 1.5C8.6 5.4 10.6 7.4 14.5 8 10.6 8.6 8.6 10.6 8 14.5 7.4 10.6 5.4 8.6 1.5 8 5.4 7.4 7.4 5.4 8 1.5Z"
        />
      </svg>
      {{ venue.suggest }}
    </AppButton>
    <p v-if="ui.isMobile && !flow.sectionId && !seated" class="hint">{{ venue.suggestHint }}</p>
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
.suggest {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--space-8);
  min-height: var(--chip-height);
  border-radius: var(--radius-chip);
}
svg {
  flex: none;
  width: 16px;
  height: 16px;
  fill: none;
  stroke: currentcolor;
  stroke-width: 1.8;
  stroke-linejoin: round;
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
  .actions .suggest {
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
  /* On the overview they are side by side. */
  .over.whole {
    right: calc(var(--pad-venue) + 102px);
  }
  /* Spec §1: smaller over the open seat sheet. */
  .over .action {
    font-size: 15px;
  }
}
</style>
