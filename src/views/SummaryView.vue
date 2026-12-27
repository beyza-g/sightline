<script setup lang="ts">
// The last look before the demo ends. The route guard makes sure there is a selection.
import { useRouter } from 'vue-router'

import AppButton from '@/components/AppButton.vue'
import BrandMark from '@/components/BrandMark.vue'
import TicketCard from '@/components/TicketCard.vue'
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
      <TicketCard v-if="flow.selection" :place="flow.selection" @complete="router.push('/onay')" />
    </div>
  </main>
</template>

<style scoped>
.summary {
  flex: 1;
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
  padding: var(--space-20) var(--pad-event) 0;
}
.change {
  margin-left: auto;
  font-weight: 400;
  white-space: nowrap;
}
.content {
  max-width: var(--summary-width);
  margin: 0 auto;
  padding: var(--space-24) var(--pad-event) var(--space-40);
}
h1 {
  margin: 0 0 var(--space-24);
  font-size: var(--size-summary-title);
  font-weight: 800;
  line-height: 1.05;
}
@container app (max-width: 760px) {
  header {
    padding: var(--space-14) var(--space-16) 0;
  }
  /* The price row of the ticket stays at the bottom of the screen. */
  .summary {
    display: flex;
    flex-direction: column;
  }
  .content {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: var(--space-16);
    width: 100%;
    padding: var(--space-14) var(--space-16) 0;
  }
  h1 {
    margin-bottom: 0;
    font-size: 30px;
  }
  .change {
    border: 0;
    padding: 0;
    color: var(--blue);
    font-weight: 650;
  }
}
</style>
