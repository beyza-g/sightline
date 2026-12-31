<script setup lang="ts">
// The last look before the demo ends. The route guard makes sure there is a selection.
import { useRouter } from 'vue-router'

import AppButton from '@/components/AppButton.vue'
import BrandMark from '@/components/BrandMark.vue'
import SummaryCard from '@/components/SummaryCard.vue'
import { summary as copy } from '@/copy'
import { useFlowStore } from '@/stores/flow'

const flow = useFlowStore()
const router = useRouter()
</script>

<template>
  <main class="summary">
    <header>
      <BrandMark />
      <!-- The store keeps the group and the open section, so the map comes back as it was. -->
      <AppButton variant="outline" class="change" to="/mekan">{{ copy.change }}</AppButton>
    </header>
    <div class="content">
      <h1 class="wide">{{ copy.title }}</h1>
      <SummaryCard v-if="flow.selection" :place="flow.selection" @complete="router.push('/onay')" />
    </div>
  </main>
</template>

<style scoped>
.summary {
  display: flex;
  flex: 1;
  flex-direction: column;
  background: var(--summary-bg);
  color: var(--ink);
}
header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  /* Very narrow: the button goes under the mark, at the right. */
  flex-wrap: wrap;
  gap: var(--space-8);
  padding: var(--space-10) var(--space-28);
}
.change {
  margin-left: auto;
  border-color: var(--line-control);
  white-space: nowrap;
}
.content {
  width: 100%;
  max-width: calc(var(--summary-width) + 2 * var(--space-28));
  margin: 0 auto;
  padding: 0 var(--space-28) var(--space-28);
}
h1 {
  margin: 0 0 15px;
  font-size: 36px;
  font-weight: 800;
  line-height: 38px;
}
/* One column, as high as the screen. */
@container app (max-width: 1023.98px) {
  .content {
    display: flex;
    flex: 1;
    flex-direction: column;
    max-width: 776px;
    padding-bottom: calc(var(--space-16) + env(safe-area-inset-bottom));
  }
  h1 {
    margin-bottom: var(--space-10);
    font-size: 28px;
    line-height: 34px;
  }
}
@container app (max-width: 760px) {
  header {
    padding: 6px var(--space-16);
  }
  .change {
    min-height: var(--chip-height);
    padding: 0 var(--space-12);
    border-radius: var(--radius-chip);
    font-size: 14.5px;
  }
  .content {
    padding-right: var(--space-16);
    padding-left: var(--space-16);
  }
  h1 {
    font-size: min(26px, 7.2cqw);
  }
}
</style>
