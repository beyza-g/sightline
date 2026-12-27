<script setup lang="ts">
// The choice as a ticket: the view from the place, and what comes with it.
import { computed } from 'vue'

import { useEngine } from '@/composables/useEngine'
import { panel, summary as copy } from '@/copy'
import type { Group } from '@/engine'
import { useUiStore } from '@/stores/ui'
import AppButton from './AppButton.vue'
import HoursRow from './HoursRow.vue'
import PlanInset from './PlanInset.vue'
import PriceSplit from './PriceSplit.vue'
import SeatViewCanvas from './SeatViewCanvas.vue'
import TicketPaper from './TicketPaper.vue'
import TicketPlace from './TicketPlace.vue'
import ViewChips from './ViewChips.vue'

const props = defineProps<{ place: Group }>()
defineEmits<{ complete: [] }>()

const ui = useUiStore()
const engine = useEngine()
const view = computed(() => engine.describeView(props.place))
const label = computed(() => engine.placeLabel(props.place))
const previewLabel = computed(() =>
  panel.preview(label.value, [
    `${view.value.rating} görüş`,
    ...view.value.chips.map((chip) => chip.text),
  ]),
)
</script>

<template>
  <article class="ticket">
    <TicketPaper>
      <template #view>
        <SeatViewCanvas :place="place" :label="previewLabel" />
        <PlanInset v-if="!ui.isMobile" class="inset" :place="place" />
      </template>
      <div class="columns">
        <div>
          <h2><TicketPlace :place="place" /></h2>
          <p class="event wide">{{ copy.event }}</p>
          <p class="when">{{ copy.when }}</p>
          <ViewChips class="chips" :rating="view.rating" :chips="view.chips" />
        </div>
        <div class="side">
          <HoursRow />
          <PriceSplit class="price" :place="place" :parts-only="ui.isMobile" />
          <template v-if="!ui.isMobile">
            <AppButton class="complete" @click="$emit('complete')">{{ copy.complete }}</AppButton>
            <p class="note">{{ copy.note }}</p>
          </template>
        </div>
      </div>
    </TicketPaper>
  </article>
  <!-- A phone: the total and the button stay on the screen. -->
  <div v-if="ui.isMobile" class="bar">
    <p class="total">
      <span>{{ copy.total }}</span>
      <strong>{{ engine.formatPrice(place.total) }}</strong>
    </p>
    <AppButton @click="$emit('complete')">{{ copy.complete }}</AppButton>
    <p class="note">{{ copy.note }}</p>
  </div>
</template>

<style scoped>
.ticket {
  --paper-shadow: var(--shadow-ticket);
  /* What the header, the title and the text take is left out, so the button is on the first screen. */
  --view-height: clamp(180px, 100dvh - var(--summary-rest), 420px);
}
.inset {
  position: absolute;
  top: var(--pad-preview);
  left: var(--pad-preview);
}
.columns {
  display: grid;
  grid-template-columns: minmax(0, 1.18fr) minmax(0, 1fr);
  gap: var(--space-40);
}
h2,
p {
  margin: 0;
}
.event {
  margin-top: var(--space-14);
  font-size: 21px;
  font-weight: 800;
  line-height: 1.2;
}
.when {
  margin-top: var(--space-4);
  color: var(--mute);
}
.chips {
  margin-top: var(--space-14);
}
.price {
  margin-top: var(--space-14);
  padding-top: var(--space-14);
  border-top: 1px solid var(--line);
}
.complete {
  width: 100%;
  margin-top: var(--space-14);
  font-weight: 400;
}
.note {
  margin-top: var(--space-10);
  color: var(--mute);
  font-size: var(--size-small);
  text-align: center;
}
@container app (max-width: 760px) {
  .ticket {
    --view-height: 240px;
  }
  .columns {
    grid-template-columns: minmax(0, 1fr);
    gap: 0;
  }
  .side {
    margin-top: var(--space-18);
    padding-top: var(--space-18);
    border-top: 1px solid var(--line);
  }
  .when {
    font-size: 14.5px;
  }
  .bar {
    position: sticky;
    bottom: 0;
    z-index: 1;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-8) var(--space-12);
    margin: auto calc(-1 * var(--space-16)) 0;
    padding: var(--space-12) var(--space-20) calc(var(--space-12) + env(safe-area-inset-bottom));
    background: var(--white);
    box-shadow: var(--shadow-ticket);
  }
  .total {
    display: flex;
    flex-direction: column;
  }
  .total span {
    color: var(--mute);
    font-size: 13px;
  }
  .total strong {
    font-size: 21px;
    font-weight: 750;
    line-height: 1.2;
  }
  .bar .note {
    flex: 0 0 100%;
    margin: 0;
    font-size: 13px;
  }
}
</style>
