<script setup lang="ts">
// The demo ticket. It lands once (spec §2); with reduced motion it is simply there.
import { computed, useTemplateRef } from 'vue'

import { useEngine } from '@/composables/useEngine'
import { useSlideIn } from '@/composables/useSlideIn'
import { confirmation as copy, panel, placeTitle } from '@/copy'
import type { Group } from '@/engine'
import SeatViewCanvas from './SeatViewCanvas.vue'
import TicketPaper from './TicketPaper.vue'
import TicketPlace from './TicketPlace.vue'

const props = defineProps<{ place: Group }>()

const engine = useEngine()
const root = useTemplateRef('root')
const previewLabel = computed(() => {
  const view = engine.describeView(props.place)
  return panel.preview(placeTitle(props.place, engine.placeLabel(props.place)), [
    `${view.rating} görüş`,
    ...view.chips.map((chip) => chip.text),
  ])
})

useSlideIn(root, () => ({ y: window.innerHeight * 0.7, rotation: 9 }), 0.7, 'power3.out')
</script>

<template>
  <article ref="root" class="ticket" :aria-label="copy.ticket">
    <TicketPaper>
      <template #view><SeatViewCanvas :place="place" :label="previewLabel" /></template>
      <h2><TicketPlace :place="place" /></h2>
      <p class="event wide">{{ copy.event }}</p>
      <dl>
        <div v-for="[name, value] in copy.fields" :key="name">
          <dt>{{ name }}</dt>
          <dd>{{ value }}</dd>
        </div>
      </dl>
      <p class="note">{{ copy.note }}</p>
    </TicketPaper>
  </article>
</template>

<style scoped>
.ticket {
  --view-height: 250px;
  --paper-shadow: var(--shadow-demo-ticket);
  width: var(--demo-ticket-width);
  max-width: 100%;
  color: var(--ink);
  transform: rotate(-3deg);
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
dl {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: var(--space-16);
  margin: var(--space-12) 0 var(--space-18);
}
dt {
  color: var(--mute);
  font-size: var(--size-small);
}
dd {
  margin: 0;
  font-size: 17px;
  font-weight: 700;
}
.note {
  padding: var(--space-10) var(--space-12);
  border-radius: var(--radius-view-chip);
  background: var(--chip);
  font-size: 15px;
  font-weight: 700;
  line-height: 1.3;
}
@container app (max-width: 760px) {
  .ticket {
    --view-height: 200px;
  }
}
</style>
