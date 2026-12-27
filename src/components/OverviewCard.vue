<script setup lang="ts">
// "Nereden izlemek istersin?": the way in on the overview of desktop.
import { useTemplateRef } from 'vue'

import { venue } from '@/copy'
import { useFlowStore } from '@/stores/flow'
import AppButton from './AppButton.vue'

const flow = useFlowStore()
const root = useTemplateRef('root')
defineExpose({ suggestButton: () => root.value?.querySelector<HTMLElement>('[aria-haspopup]') })
</script>

<template>
  <div ref="root" class="card">
    <h2>{{ venue.askTitle }}</h2>
    <p>{{ venue.askText }}</p>
    <AppButton
      aria-haspopup="dialog"
      :aria-expanded="flow.suggestions"
      @click="flow.suggestions = true"
    >
      {{ venue.suggest }}
    </AppButton>
  </div>
</template>

<style scoped>
.card {
  position: absolute;
  right: var(--pad-venue);
  bottom: 24px;
  z-index: var(--z-header);
  display: flex;
  flex-direction: column;
  width: 335px;
  padding: var(--space-20);
  border-radius: var(--radius-card);
  background: var(--white);
  color: var(--ink);
  box-shadow: var(--shadow-toast);
}
h2 {
  margin: 0;
  font-size: var(--size-fact);
  font-weight: 750;
  line-height: 1.2;
  letter-spacing: -0.02em;
}
p {
  margin: var(--space-8) 0 var(--space-16);
  color: var(--mute);
  font-size: 15px;
}
/* A narrow window: the legend has the bottom line. */
@container app (max-width: 1180px) {
  .card {
    bottom: 80px;
    width: 280px;
  }
  h2 {
    font-size: 19px;
  }
}
</style>
