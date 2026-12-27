<script setup lang="ts">
// The selected place on desktop: its view, the steps to the next one, its words and its price.
// Phones have SeatSheet.vue.
import { computed, onBeforeUnmount, onMounted, useTemplateRef } from 'vue'

import { useEngine } from '@/composables/useEngine'
import { useSeatPanel, type SeatPanelProps } from '@/composables/useSeatPanel'
import { useSlideIn } from '@/composables/useSlideIn'
import { panel as copy, placeTitle } from '@/copy'
import { useFlowStore } from '@/stores/flow'
import AppButton from './AppButton.vue'
import PlanInset from './PlanInset.vue'
import SeatSteps from './SeatSteps.vue'
import SeatViewCanvas from './SeatViewCanvas.vue'
import ViewChips from './ViewChips.vue'

const props = defineProps<SeatPanelProps>()
const emit = defineEmits<{
  proceed: []
  /** The box, for the map camera and the controls around it; null when it closes. */
  box: [box: { width: number; height: number } | null]
}>()

const flow = useFlowStore()
const engine = useEngine()
const root = useTemplateRef('root')

const { view, label, previewLabel, details, focus } = useSeatPanel(props, () => root.value)
defineExpose({ focus })

const priceNote = computed(() => {
  const { pit, seats, size } = props.place
  const onePrice = new Set(seats.map((seat) => seat.price)).size === 1
  return !pit && size > 1 && onePrice
    ? copy.perPerson(engine.formatPrice(seats[0]!.price))
    : copy.feeIncluded
})

useSlideIn(root, () => ({ xPercent: 12 }), 0.38)

let observer: ResizeObserver | null = null
onMounted(() => {
  const element = root.value!
  // offsetWidth and not the bounding box: the panel is still sliding in.
  const measure = () => emit('box', { width: element.offsetWidth, height: element.offsetHeight })
  observer = new ResizeObserver(measure)
  observer.observe(element)
  measure()
})
onBeforeUnmount(() => {
  observer?.disconnect()
  emit('box', null)
})
</script>

<template>
  <section
    ref="root"
    class="panel"
    :aria-label="copy.region"
    aria-describedby="panel-title"
    tabindex="-1"
  >
    <div class="preview">
      <SeatViewCanvas :place="place" :show-lines="flow.lines" :label="previewLabel" live />
      <PlanInset class="inset" :place="place" />
      <div class="tools">
        <button
          type="button"
          class="tool"
          :aria-pressed="flow.lines"
          @click="flow.lines = !flow.lines"
        >
          {{ copy.lines }}
        </button>
        <button type="button" class="tool" :aria-label="copy.close" @click="flow.closeSelection()">
          <span aria-hidden="true">✕</span>
        </button>
      </div>
      <SeatSteps :place="place" />
    </div>

    <div class="text">
      <h2 id="panel-title">{{ placeTitle(place, label) }}</h2>
      <div class="facts">
        <ViewChips :rating="view.rating" :chips="view.chips" :changed="flow.changed" />
        <button
          type="button"
          class="details"
          :aria-expanded="flow.details"
          @click="flow.details = !flow.details"
        >
          {{ copy.details }}
        </button>
        <p v-if="flow.details" class="detail-text">{{ details }}</p>
      </div>
      <div class="total">
        <strong>{{ engine.formatPrice(place.total) }}</strong>
        <span>{{ priceNote }}</span>
      </div>
      <div class="buttons">
        <AppButton variant="outline" @click="flow.openCompare()">{{ copy.compare }}</AppButton>
        <AppButton class="proceed" @click="$emit('proceed')">{{ copy.proceed(place) }}</AppButton>
      </div>
    </div>
  </section>
</template>

<style scoped>
.panel {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  z-index: var(--z-panel);
  display: flex;
  flex-direction: column;
  width: 58%;
  overflow: auto;
  background: var(--white);
  color: var(--ink);
}
.panel:focus-visible {
  outline-offset: -3px;
}
.preview {
  position: relative;
  flex: 1;
  min-height: 240px;
}
.preview > canvas:first-child {
  position: absolute;
  inset: 0;
}
.inset {
  position: absolute;
  top: var(--pad-preview);
  left: var(--pad-preview);
}
.tools {
  position: absolute;
  top: var(--pad-preview);
  right: var(--pad-preview);
  display: flex;
  gap: var(--space-8);
}
.tool {
  min-width: var(--chip-height);
  min-height: var(--chip-height);
  padding: 0 var(--space-16);
  border: 0;
  border-radius: var(--radius-chip);
  color: var(--white);
  font: 600 15px / var(--leading) var(--font);
  cursor: pointer;
  background: var(--glass-soft);
  box-shadow: inset 0 0 0 1px var(--glass-line);
}
.tool:hover {
  background: var(--glass-hover);
}
.tool[aria-pressed='true'] {
  background: var(--white);
  color: var(--ink);
}
.text {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-12) var(--space-20);
  padding: var(--pad-panel);
}
h2 {
  width: 100%;
  margin: 0;
  font-size: var(--size-panel-title);
  font-weight: 750;
  line-height: 1.12;
  letter-spacing: -0.028em;
}
/* When the panel is too narrow for the chips and the total side by side, the total goes below. */
.facts {
  flex: 1 1 340px;
}
.details {
  margin-top: var(--space-12);
  padding: var(--space-4) 0;
  border: 0;
  background: none;
  color: inherit;
  font: 600 var(--size-small) / var(--leading) var(--font);
  text-decoration: underline;
  text-underline-offset: 5px;
  cursor: pointer;
}
.detail-text {
  margin: var(--space-4) 0 0;
  color: var(--mute);
  font-size: var(--size-small);
}
.total {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  align-self: end;
  margin-left: auto;
}
.total strong {
  font-size: var(--size-total);
  font-weight: 750;
  line-height: 1.1;
  letter-spacing: -0.03em;
}
.total span {
  color: var(--mute);
  font-size: var(--size-small);
}
.buttons {
  display: flex;
  width: 100%;
  gap: var(--space-12);
}
/* Regular weight, as in design/screens. */
.buttons .button {
  font-weight: 400;
}
.proceed {
  flex: 1;
}
</style>
