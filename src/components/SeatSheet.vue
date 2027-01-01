<script setup lang="ts">
// The selected place on a phone. The small sheet has its name and price, the half one adds the
// view, and only the full one has the rest.
import { computed, onBeforeUnmount, useTemplateRef } from 'vue'

import { useEngine } from '@/composables/useEngine'
import { useSeatSwipe } from '@/composables/useSeatSwipe'
import { useSeatPanel, type SeatPanelProps } from '@/composables/useSeatPanel'
import { panel as copy, placeTitle } from '@/copy'
import { useFlowStore } from '@/stores/flow'
import { useUiStore } from '@/stores/ui'
import AppButton from './AppButton.vue'
import BottomSheet from './BottomSheet.vue'
import PriceSplit from './PriceSplit.vue'
import SeatSteps from './SeatSteps.vue'
import SeatViewCanvas from './SeatViewCanvas.vue'
import ViewChips from './ViewChips.vue'

const props = defineProps<
  SeatPanelProps & {
    /** The whole venue shows: the sheet is small and has a ✕, and opening it goes to the seat. */
    overview?: boolean
  }
>()
const emit = defineEmits<{
  proceed: []
  /** What the map camera and the controls around it leave free; null when it closes. */
  box: [box: { width: number; height: number } | null]
}>()

const flow = useFlowStore()
/** The store keeps the last height in a section, for the way back from the overview (ADR-19). */
const size = computed({
  get: () => (props.overview ? 'small' : flow.sheet),
  set(next) {
    flow.sheet = next
    if (props.overview) flow.openSection(props.place.section.id)
  },
})
// The small sheet hides the view, so nobody would see it.
const flight = flow.takeFlight() && size.value !== 'small' ? 'phone' : undefined
const ui = useUiStore()
const engine = useEngine()
const sheet = useTemplateRef('sheet')

const { view, label, previewLabel, details, focus } = useSeatPanel(props, () => sheet.value?.root)
defineExpose({ focus })

const canvas = useTemplateRef('canvas')
const swipe = useSeatSwipe(() => props.place, canvas)

onBeforeUnmount(() => emit('box', null))

const category = computed(() => props.place.section.categoryInfo)
</script>

<template>
  <BottomSheet
    ref="sheet"
    v-model="size"
    :aria-label="copy.region"
    aria-describedby="panel-title"
    @covers="emit('box', { width: ui.width, height: $event })"
  >
    <template #head>
      <div class="name" :class="{ closable: overview }">
        <h2 id="panel-title">{{ placeTitle(place, label) }}</h2>
        <p>
          <i :style="{ background: `var(--category-${category.id}, var(--pit-dot))` }"></i>
          {{ category.name }} ·
          <span :class="{ low: view.rating === 'Kısıtlı' }">{{ view.rating }} görüş</span>
        </p>
      </div>
    </template>
    <template v-if="overview" #close>
      <button type="button" class="close" :aria-label="copy.close" @click="flow.closeSelection()">
        <span aria-hidden="true">✕</span>
      </button>
    </template>

    <template #default="{ dragging }">
      <!-- Under the edge of a lower sheet nothing can have the focus. -->
      <div class="preview" :class="{ hinted: !place.pit }" :inert="size === 'small'">
        <SeatViewCanvas
          ref="canvas"
          class="swipe-area"
          :place="place"
          :show-lines="flow.lines"
          :label="previewLabel"
          live
          :flight="flight"
          :held="dragging"
          v-on="swipe"
        />
        <SeatSteps :place="place" rows-only />
      </div>
      <!-- The standing area has no seats to name. -->
      <p v-if="!place.pit" class="hint">{{ copy.swipe }}</p>
      <div class="more" :inert="size !== 'full'">
        <ViewChips :chips="view.chips" :changed="flow.changed" />
        <div class="switches">
          <button type="button" :aria-expanded="flow.details" @click="flow.details = !flow.details">
            {{ copy.details }}
          </button>
          <button type="button" :aria-pressed="flow.lines" @click="flow.lines = !flow.lines">
            {{ copy.lines }}
          </button>
        </div>
        <p v-if="flow.details" class="detail-text">{{ details }}</p>
        <PriceSplit class="split" :place="place" parts-only />
        <button type="button" class="compare" @click="flow.openCompare()">
          {{ copy.compareOthers }}<span aria-hidden="true">→</span>
        </button>
      </div>
    </template>

    <template #price>
      <div class="price-line">
        <p class="total">
          <strong>{{ engine.formatPrice(place.total) }}</strong>
          <span>{{ copy.peopleFee(place.size) }}</span>
        </p>
        <AppButton class="proceed" @click="$emit('proceed')">{{ copy.proceedShort }}</AppButton>
      </div>
    </template>
  </BottomSheet>
</template>

<style scoped>
.name {
  padding: 21px var(--space-20) 0;
}
h2,
.name p {
  margin: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
h2 {
  font-size: 18px;
  font-weight: 700;
  line-height: 1.3;
  letter-spacing: -0.01em;
}
.name p {
  color: var(--mute);
  font-size: 14px;
}
.name i {
  display: inline-block;
  width: 10px;
  height: 10px;
  margin-right: var(--space-4);
  border: 1px solid var(--sold-seat-edge);
  border-radius: 50%;
}
.low {
  color: var(--low-text);
  font-weight: 650;
}
.name.closable {
  padding-right: 64px;
}
.close {
  position: absolute;
  top: var(--space-16);
  right: var(--space-12);
  width: var(--chip-height);
  height: var(--chip-height);
  padding: 0;
  border: 0;
  border-radius: var(--radius-chip);
  background: var(--chip);
  color: var(--ink);
  font: 600 15px / 1 var(--font);
  cursor: pointer;
}
/* With what is under it, it fills the half sheet. */
.preview {
  --below: var(--space-12);
  position: relative;
  height: calc(var(--sheet-half) - var(--sheet-head) - var(--sheet-price) - var(--below));
  margin: 0 var(--space-16) var(--below);
  overflow: clip;
  border-radius: var(--radius-card);
}
.preview > canvas:first-child {
  position: absolute;
  inset: 0;
}
.hinted {
  --below: 40px;
}
.hint {
  height: 40px;
  margin: -40px var(--space-16) 0;
  color: var(--mute);
  font-size: 14px;
  line-height: 40px;
  text-align: center;
}
.more {
  padding: var(--space-4) var(--space-16) var(--space-16);
}
.switches {
  display: flex;
  gap: var(--space-24);
  margin-top: var(--space-4);
}
.switches button {
  min-height: var(--chip-height);
  padding: 0;
  border: 0;
  background: none;
  color: var(--blue);
  font: 650 15px / var(--leading) var(--font);
  cursor: pointer;
}
.switches [aria-pressed='true'],
.switches [aria-expanded='true'] {
  text-decoration: underline 2px;
  text-underline-offset: 6px;
}
.detail-text {
  margin: 0;
  color: var(--mute);
  font-size: 14px;
}
.split {
  margin-top: var(--space-8);
  padding-top: var(--space-14);
  border-top: 1px solid var(--line);
  font-size: 15px;
}
.compare {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  min-height: var(--button-height);
  margin-top: var(--space-16);
  padding: 0 var(--space-16);
  border: 0;
  border-radius: var(--radius-button);
  background: var(--chip);
  color: var(--blue);
  font: 650 16px / var(--leading) var(--font);
  text-align: left;
  cursor: pointer;
}
.price-line {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-12);
  padding: var(--space-10) var(--space-20) 0;
}
.total {
  display: flex;
  flex-direction: column;
  margin: 0;
  white-space: nowrap;
}
.total strong {
  font-size: 21px;
  font-weight: 750;
  line-height: 1.2;
  letter-spacing: -0.02em;
}
.total span {
  color: var(--mute);
  font-size: 13px;
}
.proceed {
  flex: 0 1 176px;
}
@container app (max-width: 370px) {
  .name,
  .price-line {
    padding-right: var(--space-16);
    padding-left: var(--space-16);
  }
  .name.closable {
    padding-right: 60px;
  }
  h2 {
    font-size: 17px;
  }
}
</style>
