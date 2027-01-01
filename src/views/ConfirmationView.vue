<script setup lang="ts">
// The end of the demo. No ticket is issued and no payment is taken.
import { computed, onBeforeUnmount, shallowRef, useTemplateRef, watch } from 'vue'
import { useRouter } from 'vue-router'

import AppButton from '@/components/AppButton.vue'
import SeatViewCanvas from '@/components/SeatViewCanvas.vue'
import TicketPass from '@/components/TicketPass.vue'
import { useEngine } from '@/composables/useEngine'
import { confirmation as copy, panel, placeTitle } from '@/copy'
import type { Covered } from '@/engine'
import { useFlowStore } from '@/stores/flow'

const flow = useFlowStore()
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

/** The stage stays above the title and the ticket, which stand in front of the view's lower part. */
const view = useTemplateRef('view')
const front = useTemplateRef('front')
const covered = shallowRef<Covered>()
let observer: ResizeObserver | null = null
watch(
  [view, front],
  ([back, element]) => {
    observer?.disconnect()
    if (!back || !element) return
    const measure = () =>
      (covered.value = { bottom: Math.max(0, back.offsetHeight - element.offsetTop) })
    measure()
    observer = new ResizeObserver(measure)
    observer.observe(back)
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
  <!-- The view from the seat, and the ticket in front of it. -->
  <main class="scene">
    <template v-if="flow.selection">
      <div ref="view" class="view">
        <SeatViewCanvas
          v-if="covered"
          :place="flow.selection"
          :label="previewLabel"
          :covered="covered"
          whole-stage
        />
        <div class="shade"></div>
      </div>
      <div ref="front" class="front">
        <h1>{{ copy.title }}</h1>
        <TicketPass class="ticket" :place="flow.selection" />
        <AppButton class="again" @click="restart">{{ copy.restart }}</AppButton>
      </div>
    </template>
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
  inset: 0 0 auto;
  /* As wide as the window, and it reaches a little under the ticket. A higher window gives it more. */
  height: min(max(35.8cqw, 100dvh - 284px), 100dvh - 262px);
}
.shade {
  position: absolute;
  inset: auto 0 0;
  height: 40%;
  background: linear-gradient(rgb(var(--night-rgb) / 0), var(--night) 92%);
}
.front {
  --pass-height: 220px;
  --pass-stub: 124px;

  position: relative;
  display: grid;
  grid-template-rows: 1fr auto;
  grid-template-columns: 580px auto;
  gap: var(--space-20) 48px;
  align-self: center;
  margin-bottom: 36px;
}
h1 {
  align-self: end;
  max-width: 304px;
  margin: 0;
  font-size: 34px;
  font-weight: 750;
  line-height: 1.12;
  letter-spacing: -0.02em;
}
.ticket {
  grid-row: 1 / 3;
  grid-column: 1;
}
.again {
  width: 220px;
  min-height: 54px;
}
/* No room beside the ticket: the title is over it and the button under it, as on a phone. */
@container app (max-width: 1023.98px) {
  .view {
    height: 100%;
  }
  .shade {
    height: 410px;
    background: linear-gradient(rgb(var(--night-rgb) / 0), var(--night) 24%);
  }
  .front {
    display: block;
    width: 580px;
  }
  h1 {
    max-width: none;
    padding: 0 2px var(--space-14);
    font-size: 28px;
    line-height: 1.3;
  }
  .again {
    width: 100%;
    margin-top: var(--space-14);
  }
}
@container app (max-width: 760px) {
  .shade {
    height: 370px;
  }
  .front {
    --pass-height: initial;
    --pass-stub: initial;

    align-self: auto;
    width: auto;
    margin: 0;
    padding: 0 var(--space-14) calc(var(--space-14) + env(safe-area-inset-bottom));
  }
  h1 {
    padding-bottom: var(--space-10);
    font-size: 20px;
    font-weight: 700;
    white-space: nowrap;
  }
  .again {
    min-height: var(--button-height);
  }
}
</style>
