<script setup lang="ts">
// Compare on a phone: one place at a time. The view stays where it is, and its camera moves to the
// place of the chosen tab.
import { computed, ref, useTemplateRef } from 'vue'

import { useEngine } from '@/composables/useEngine'
import { compare as copy, panel, placeTitle, suggestions } from '@/copy'
import type { Group } from '@/engine'
import { useFlowStore } from '@/stores/flow'
import AppButton from './AppButton.vue'
import SeatViewCanvas from './SeatViewCanvas.vue'
import ViewChips from './ViewChips.vue'

/** The first place is the one the others are compared with. */
const props = defineProps<{ groups: Group[] }>()
defineEmits<{ choose: [group: Group] }>()

const flow = useFlowStore()
const { describeView, placeLabel, formatPrice, compareDifferences } = useEngine()

const index = ref(0)
const group = computed(() => props.groups[index.value]!)
const view = computed(() => describeView(group.value))
const title = computed(() => placeTitle(group.value, placeLabel(group.value)))
const current = computed(() => group.value.key === flow.selection?.key)
const alt = computed(() =>
  panel.preview(placeLabel(group.value), [
    `${view.value.rating} görüş`,
    ...view.value.chips.map((chip) => chip.text),
  ]),
)
const lead = computed(() => {
  if (index.value) return compareDifferences(props.groups[0]!, group.value).join(' · ')
  return current.value ? copy.current : copy.base
})
/** Two places in one side block would have the same name, so those get their row. */
const names = computed(() => {
  const short = props.groups.map(copy.tab)
  return props.groups.map((g, i) =>
    !g.pit && short.indexOf(short[i]!) !== short.lastIndexOf(short[i]!)
      ? `${short[i]} · ${g.row.row}`
      : short[i]!,
  )
})

const tabs = useTemplateRef('tabs')
function onKeydown(e: KeyboardEvent) {
  const last = props.groups.length - 1
  const next = {
    ArrowLeft: index.value ? index.value - 1 : last,
    ArrowRight: index.value < last ? index.value + 1 : 0,
    Home: 0,
    End: last,
  }[e.key]
  if (next === undefined) return
  e.preventDefault()
  index.value = next
  tabs.value![next]!.focus()
}
</script>

<template>
  <div class="tabbed">
    <div class="tabs" role="tablist" :aria-label="copy.places" @keydown="onKeydown">
      <button
        v-for="(place, i) in groups"
        :id="`compare-tab-${i}`"
        :key="place.key"
        ref="tabs"
        type="button"
        role="tab"
        :aria-selected="i === index"
        aria-controls="compare-panel"
        :tabindex="i === index ? 0 : -1"
        @click="index = i"
      >
        {{ names[i] }}
      </button>
    </div>
    <div
      id="compare-panel"
      class="card"
      role="tabpanel"
      :aria-labelledby="`compare-tab-${index}`"
      tabindex="0"
    >
      <div class="preview">
        <SeatViewCanvas :place="group" :label="alt" />
      </div>
      <div class="text">
        <p class="lead">{{ lead }}</p>
        <h3>{{ title }}</h3>
        <p class="price">{{ formatPrice(group.total) }}</p>
        <p class="each">{{ panel.perPerson(formatPrice(group.total / group.size)) }}</p>
        <ViewChips class="chips" :rating="view.rating" :chips="view.chips" />
        <p v-if="!index" class="against">{{ copy.against }}</p>
      </div>
    </div>
    <AppButton class="choose" @click="$emit('choose', group)">
      {{ current ? copy.keep : flow.selection ? copy.move : suggestions.choose
      }}<span class="sr-only">: {{ title }}</span>
    </AppButton>
  </div>
</template>

<style scoped>
.tabbed {
  display: flex;
  flex-direction: column;
  gap: var(--space-12);
  height: 100%;
}
.tabs {
  display: flex;
  gap: var(--space-8);
}
.tabs button {
  flex: 1;
  min-width: 0;
  min-height: var(--chip-height);
  padding: 0 var(--space-4);
  border: 0;
  border-radius: var(--radius-chip);
  background: var(--white);
  color: var(--ink);
  font: 700 15px / var(--leading) var(--font);
  cursor: pointer;
}
.tabs [aria-selected='true'] {
  background: var(--ink);
  color: var(--white);
}
.card {
  min-height: 0;
  overflow-y: auto;
  border-radius: var(--radius-card);
}
.preview {
  height: 210px;
  overflow: clip;
  border-radius: var(--radius-card) var(--radius-card) 0 0;
}
.text {
  padding: var(--space-14) var(--space-16) var(--space-16);
  border-radius: 0 0 var(--radius-card) var(--radius-card);
  background: var(--white);
}
h3,
p {
  margin: 0;
}
.lead {
  color: var(--blue);
  font-size: 14px;
  font-weight: 700;
}
h3 {
  margin-top: var(--space-4);
  font-size: 18px;
  font-weight: 700;
  line-height: 1.3;
}
.price {
  margin-top: var(--space-8);
  font-size: 26px;
  font-weight: 750;
  letter-spacing: -0.02em;
}
.each,
.against {
  color: var(--mute);
  font-size: 14px;
}
.chips {
  margin-top: var(--space-12);
}
.against {
  margin-top: var(--space-12);
  padding-top: var(--space-12);
  border-top: 1px solid var(--line);
}
.choose {
  flex: none;
  margin-top: auto;
}
</style>
