<script setup lang="ts">
// The demo ticket. It lands once (spec §2); with reduced motion it is simply there.
import { computed, useTemplateRef } from 'vue'

import { useEngine } from '@/composables/useEngine'
import { LAND_EASE, useSlideIn } from '@/composables/useSlideIn'
import { confirmation as copy, panel, placeTitle } from '@/copy'
import type { Group } from '@/engine'
import SeatViewCanvas from './SeatViewCanvas.vue'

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

useSlideIn(root, () => ({ y: window.innerHeight * 0.7, rotation: 9 }), 0.95, LAND_EASE)
</script>

<template>
  <article ref="root" class="ticket" :aria-label="copy.ticket">
    <div class="preview">
      <SeatViewCanvas :place="place" :label="previewLabel" />
    </div>
    <div class="text">
      <h2 class="wide">{{ copy.event }}</h2>
      <dl>
        <div v-for="[name, value] in copy.fields(place)" :key="name">
          <dt>{{ name }}</dt>
          <dd>{{ value }}</dd>
        </div>
      </dl>
      <p>{{ copy.note }}</p>
    </div>
  </article>
</template>

<style scoped>
.ticket {
  width: var(--demo-ticket-width);
  max-width: 100%;
  overflow: clip;
  border-radius: var(--radius-sheet);
  background: var(--white);
  box-shadow: var(--shadow-demo-ticket);
  color: var(--ink);
  transform: rotate(-3deg);
}
.preview {
  height: 250px;
  border-bottom: 2px dashed var(--ticket-dash);
}
.text {
  padding: var(--pad-ticket);
}
h2 {
  margin: 0;
  font-size: var(--size-ticket-event);
  font-weight: 800;
  line-height: 1;
}
dl {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: var(--space-14) var(--space-16);
  margin: var(--space-18) 0;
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
p {
  margin: 0;
  color: var(--blue);
  font-size: var(--size-small);
  font-weight: 700;
}
@container app (max-width: 760px) {
  .preview {
    height: 200px;
  }
}
</style>
