<script setup lang="ts">
// The end of the demo. No ticket is issued and no payment is taken.
import { useRouter } from 'vue-router'

import AppButton from '@/components/AppButton.vue'
import DemoTicket from '@/components/DemoTicket.vue'
import { confirmation as copy } from '@/copy'
import { useFlowStore } from '@/stores/flow'

const flow = useFlowStore()
const router = useRouter()

async function restart() {
  // First away from here: without a selection this screen has nothing to show.
  await router.push('/')
  flow.reset()
}
</script>

<template>
  <main class="confirmation">
    <DemoTicket v-if="flow.selection" :place="flow.selection" />
    <div class="words">
      <h1 class="wide">{{ copy.title }}</h1>
      <p>{{ copy.text }}</p>
      <AppButton variant="white" class="restart" @click="restart">{{ copy.restart }}</AppButton>
    </div>
  </main>
</template>

<style scoped>
.confirmation {
  display: flex;
  flex: 1;
  flex-wrap: wrap;
  place-content: center;
  align-items: center;
  gap: 84px;
  padding: var(--pad-event);
  /* The ticket comes in from below the screen. */
  overflow: clip;
  background: var(--blue);
}
.words {
  /* Over the shadow of the ticket. */
  position: relative;
  max-width: 500px;
}
h1 {
  margin: 0;
  font-size: var(--size-confirmation-title);
  font-weight: 800;
  line-height: 0.98;
}
p {
  margin: var(--space-24) 0 var(--space-28);
  font-size: 20px;
}
.restart {
  font-weight: 400;
}
@container app (max-width: 760px) {
  .confirmation {
    flex-direction: column;
    flex-wrap: nowrap;
    align-items: center;
    gap: var(--space-40);
  }
  p {
    font-size: var(--size-lead);
  }
}
</style>
