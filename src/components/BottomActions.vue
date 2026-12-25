<script setup lang="ts">
import { venue } from '@/copy'
import AppButton from './AppButton.vue'

defineEmits<{ overview: [] }>()
</script>

<template>
  <div class="actions">
    <AppButton variant="white" class="action" @click="$emit('overview')">
      {{ venue.overview }}
    </AppButton>
    <!-- The suggestions sheet comes in session 6. -->
    <AppButton variant="glass" class="action" aria-disabled="true">{{ venue.suggest }}</AppButton>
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
.action[aria-disabled] {
  cursor: default;
}
@container app (max-width: 760px) {
  .actions {
    right: var(--pad-venue);
    bottom: calc(16px + env(safe-area-inset-bottom));
  }
  .actions .action {
    flex: 1;
    padding: 0;
  }
}
</style>
