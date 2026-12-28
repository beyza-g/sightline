<script setup lang="ts">
// The end of the demo. No ticket is issued and no payment is taken.
import { computed, onBeforeUnmount, shallowRef, useTemplateRef, watch } from 'vue'
import { useRouter } from 'vue-router'

import AppButton from '@/components/AppButton.vue'
import DemoTicket from '@/components/DemoTicket.vue'
import SeatViewCanvas from '@/components/SeatViewCanvas.vue'
import TicketPass from '@/components/TicketPass.vue'
import { useEngine } from '@/composables/useEngine'
import { confirmation as copy, panel, placeTitle } from '@/copy'
import type { Covered } from '@/engine'
import { useFlowStore } from '@/stores/flow'
import { useUiStore } from '@/stores/ui'

const flow = useFlowStore()
const ui = useUiStore()
const router = useRouter()
const engine = useEngine()

const previewLabel = computed(() => {
  const place = flow.selection
  if (!place) return ''
  const view = engine.describeView(place)
  return panel.preview(placeTitle(place, engine.placeLabel(place)), [
    `${view.rating} görüş`,
    ...view.chips.map((chip) => chip.text),
  ])
})

/** The stage stays above the title and the ticket. */
const front = useTemplateRef('front')
const covered = shallowRef<Covered>()
let observer: ResizeObserver | null = null
watch(
  front,
  (element) => {
    observer?.disconnect()
    if (!element) return
    const measure = () => (covered.value = { bottom: element.offsetHeight })
    measure()
    observer = new ResizeObserver(measure)
    observer.observe(element)
  },
  { flush: 'post' },
)
onBeforeUnmount(() => observer?.disconnect())

async function restart() {
  // First away from here: without a selection this screen has nothing to show.
  await router.push('/')
  flow.reset()
}
</script>

<template>
  <!-- A phone: the view from the seat, and the ticket in front of it. -->
  <main v-if="ui.isMobile" class="scene">
    <template v-if="flow.selection">
      <div class="view">
        <SeatViewCanvas
          v-if="covered"
          :place="flow.selection"
          :label="previewLabel"
          :covered="covered"
          whole-stage
        />
      </div>
      <div class="shade"></div>
      <div ref="front" class="front">
        <h1>{{ copy.title }}</h1>
        <TicketPass :place="flow.selection" />
        <AppButton class="again" @click="restart">{{ copy.restart }}</AppButton>
      </div>
    </template>
  </main>
  <main v-else class="confirmation">
    <DemoTicket v-if="flow.selection" :place="flow.selection" />
    <div class="words">
      <h1 class="wide">{{ copy.title }}</h1>
      <p>{{ copy.text }}</p>
      <AppButton variant="white" class="restart" @click="restart">{{ copy.restart }}</AppButton>
    </div>
  </main>
</template>

<style scoped>
.scene {
  position: relative;
  display: flex;
  flex: 1;
  flex-direction: column;
  justify-content: flex-end;
  /* The ticket comes in from below the screen. */
  overflow: clip;
  background: var(--night);
}
.view {
  position: absolute;
  inset: 0;
}
.shade {
  position: absolute;
  inset: auto 0 0;
  height: 370px;
  background: linear-gradient(rgb(var(--night-rgb) / 0), var(--night) 24%);
}
.front {
  position: relative;
  padding: 0 var(--space-14) calc(var(--space-14) + env(safe-area-inset-bottom));
}
.scene h1 {
  padding: 0 2px var(--space-10);
  font-size: 20px;
  font-weight: 700;
  line-height: 1.3;
  letter-spacing: -0.02em;
  white-space: nowrap;
}
.again {
  width: 100%;
  margin-top: var(--space-14);
}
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
</style>
