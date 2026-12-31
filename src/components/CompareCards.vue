<script setup lang="ts">
// Compare on a phone: all places at once. The first one is wide, the others are below it.
import { computed } from 'vue'

import { useComparePlaces } from '@/composables/useComparePlaces'
import { compare as copy } from '@/copy'
import type { Group } from '@/engine'
import { useFlowStore } from '@/stores/flow'
import AppButton from './AppButton.vue'
import CompareDifference from './CompareDifference.vue'
import PlaceTag from './PlaceTag.vue'
import RatingChip from './RatingChip.vue'
import SeatViewCanvas from './SeatViewCanvas.vue'

/** The first place is the one the others are compared with. */
const props = defineProps<{ groups: Group[] }>()
defineEmits<{ choose: [group: Group] }>()

const flow = useFlowStore()
const places = useComparePlaces(() => props.groups)
const first = computed(() => places.value[0]!)
const others = computed(() => places.value.slice(1))
</script>

<template>
  <div class="cards">
    <article class="card first" :class="{ current: first.isCurrent }" :aria-label="first.fullName">
      <div class="view">
        <SeatViewCanvas :place="first.group" :label="first.alt" thumb whole-stage centred />
        <PlaceTag v-if="first.tag" class="top-left" :tone="first.isCurrent ? 'you' : 'suggestion'">
          {{ first.tag }}
        </PlaceTag>
        <PlaceTag v-if="first.warning" class="bottom-right" tone="warning">{{
          first.warning
        }}</PlaceTag>
      </div>
      <div class="text">
        <h3>{{ first.title }}</h3>
        <p class="facts">
          <strong>{{ first.price }}</strong>
          <RatingChip :rating="first.rating" />
        </p>
        <AppButton
          class="choose"
          :variant="first.isCurrent ? 'keep' : 'primary'"
          @click="$emit('choose', first.group)"
        >
          {{ first.action }}<span class="sr-only">: {{ first.fullName }}</span>
        </AppButton>
      </div>
    </article>

    <h3 class="others">{{ copy.others(!!flow.selection) }}</h3>

    <div class="pair">
      <article
        v-for="place in others"
        :key="place.group.key"
        class="card"
        :aria-label="place.fullName"
      >
        <div class="view">
          <SeatViewCanvas :place="place.group" :label="place.alt" thumb whole-stage centred />
          <PlaceTag v-if="place.tag" class="top-left" tone="suggestion">{{ place.tag }}</PlaceTag>
          <PlaceTag v-if="place.warning" class="bottom-right" tone="warning">
            {{ place.warning }}
          </PlaceTag>
        </div>
        <div class="text">
          <div class="title">
            <h4>{{ place.name }}</h4>
            <strong>{{ place.price }}</strong>
          </div>
          <p v-if="place.seats" class="seats">{{ place.seats }}</p>
          <CompareDifference v-if="place.lines" :rating="place.rating" :lines="place.lines" />
          <AppButton class="choose" @click="$emit('choose', place.group)">
            {{ place.action }}<span class="sr-only">: {{ place.fullName }}</span>
          </AppButton>
        </div>
      </article>
    </div>
  </div>
</template>

<style scoped>
/* The text and the buttons keep their size; the two rows of views share the height that is left. */
.cards {
  display: flex;
  flex-direction: column;
  height: 100%;
  color: var(--card-ink);
}
.first,
.pair {
  flex: 1 1 auto;
  min-height: 0;
}
.pair {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--space-8);
}
.card {
  display: flex;
  flex-direction: column;
  min-height: 0;
  overflow: clip;
  border-radius: var(--radius-card);
  background: var(--white);
}
.current {
  box-shadow: 0 0 0 3px var(--amber);
}
.view {
  position: relative;
  flex: 1 1 0;
  min-height: 60px;
}
.view > canvas {
  position: absolute;
  inset: 0;
}
.top-left,
.bottom-right {
  position: absolute;
}
.top-left {
  top: var(--space-8);
  left: var(--space-8);
}
.bottom-right {
  right: var(--space-8);
  bottom: var(--space-8);
}
h3,
h4,
p {
  margin: 0;
}
.first .text {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  column-gap: var(--space-8);
  padding: var(--space-8) var(--space-8) var(--space-8) var(--space-12);
}
.first h3 {
  font-size: 15px;
  font-weight: 700;
  line-height: 1.3;
  letter-spacing: -0.015em;
}
.first .choose {
  grid-row: 1 / 3;
  grid-column: 2;
}
.facts {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0 var(--space-8);
  font-size: 15px;
  line-height: 1.4;
}
.facts .rating {
  gap: 5px;
  font-size: 13.5px;
}
.others {
  padding: var(--space-8) 2px 6px;
  font-size: 15px;
  font-weight: 700;
  line-height: 1.3;
}
.pair .text {
  padding: 6px var(--space-8) var(--space-8);
}
.title {
  display: flex;
  justify-content: space-between;
  gap: var(--space-4);
  font-size: 16px;
  line-height: 1.35;
  letter-spacing: -0.02em;
  white-space: nowrap;
}
h4 {
  font-size: inherit;
  font-weight: 700;
}
.seats {
  color: var(--mute);
  font-size: 13px;
  line-height: 1.35;
}
.title,
.seats,
.lines {
  padding: 0 var(--space-4);
}
.choose {
  min-height: var(--chip-height);
  padding: 0 var(--space-14);
  font-size: 15px;
}
.pair .choose {
  width: 100%;
  margin-top: 6px;
  padding: 0;
}
@container app (max-width: 345px) {
  /* The longest warning takes two lines. */
  .pair .bottom-right {
    max-width: calc(100% - 2 * var(--space-8));
    border-radius: 12px;
    text-align: center;
    white-space: normal;
  }
  .title {
    font-size: 14px;
  }
  .title,
  .seats,
  .lines {
    padding: 0;
  }
  .seats {
    font-size: 12px;
  }
}
</style>
