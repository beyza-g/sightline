<script setup lang="ts">
import { venue } from '@/copy'
import type { Group, SeatGroup } from '@/engine'
import { useUiStore } from '@/stores/ui'
import GroupSizeStepper from './GroupSizeStepper.vue'
import PeopleMenu from './PeopleMenu.vue'
import SeatSelectors from './SeatSelectors.vue'

defineProps<{
  /** The name of the open section. */
  section: string | null
  sectionId: string | null
  /** The selected place in the open section. */
  place: Group | null
  size: number
}>()
defineEmits<{
  overview: []
  back: []
  size: [size: number]
  /** From the selectors, on a phone. */
  section: [id: string]
  pick: [group: SeatGroup]
}>()

const ui = useUiStore()
</script>

<template>
  <header class="header" :class="{ seated: place && !place.pit }">
    <!-- On a phone ← goes back one layer first, as the Back button does (ADR-19). -->
    <button
      v-if="ui.isMobile && section"
      type="button"
      class="back"
      :aria-label="venue.overview"
      @click="$emit('back')"
    >
      ←
    </button>
    <RouterLink v-else to="/" class="back" :aria-label="venue.back">
      ←<span class="event">&nbsp;NOVA ECHO</span>
    </RouterLink>
    <template v-if="ui.isMobile">
      <SeatSelectors
        class="plate selectors"
        :section-id="sectionId"
        :place="place"
        :size="size"
        @section="$emit('section', $event)"
        @pick="$emit('pick', $event)"
      />
      <PeopleMenu class="plate" :size="size" @change="$emit('size', $event)" />
    </template>
    <template v-else>
      <nav class="crumbs" :aria-label="venue.breadcrumb">
        <button
          type="button"
          :aria-current="section ? undefined : 'true'"
          @click="$emit('overview')"
        >
          {{ venue.title }}
        </button>
        <template v-if="section">
          <span aria-hidden="true">›</span>
          <span class="section" aria-current="true">{{ section }}</span>
        </template>
      </nav>
      <GroupSizeStepper :size="size" @change="$emit('size', $event)" />
    </template>
  </header>
</template>

<style scoped>
/* The box lets clicks through to the map; its controls do not. */
.header {
  position: absolute;
  /* Left of the seat panel; the controls wrap when the map is narrow. */
  inset: 0 var(--panel-width, 0px) auto 0;
  z-index: var(--z-header);
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 22px;
  padding: 12px var(--pad-venue) 20px;
  background: linear-gradient(rgb(var(--night-rgb) / 0.85), rgb(var(--night-rgb) / 0));
  pointer-events: none;
}
.header > * {
  pointer-events: auto;
}
.back {
  display: flex;
  flex: none;
  align-items: center;
  justify-content: center;
  min-width: var(--chip-height);
  height: var(--chip-height);
  padding: 0 var(--space-16);
  border: 0;
  border-radius: var(--radius-chip);
  background: var(--glass);
  color: var(--white);
  font-family: inherit;
  font-size: 15px;
  font-weight: 600;
  text-decoration: none;
  cursor: pointer;
}
.back:hover {
  background: var(--glass-hover);
}
.crumbs {
  display: flex;
  align-items: center;
  gap: var(--space-8);
  min-width: 0;
  padding: 0 var(--space-12);
  border-radius: var(--radius-chip);
  /* As its neighbours: seats and map labels pass under it. */
  background: var(--glass);
  font-size: 17px;
  font-weight: 600;
  white-space: nowrap;
}
.crumbs button {
  min-height: var(--chip-height);
  padding: 0 var(--space-4);
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  text-decoration: underline 2px;
  text-underline-offset: 6px;
  cursor: pointer;
}
.section {
  overflow: hidden;
  text-overflow: ellipsis;
}
/* The top bar of the handoff: one line, and the selectors take the room that is left. */
@container app (max-width: 760px) {
  .header {
    flex-wrap: nowrap;
    gap: 6px;
    padding-top: 6px;
  }
  /* Over the seat panel and the toast while a list is open. */
  .header:has([aria-expanded='true']) {
    z-index: calc(var(--z-toast) + 1);
  }
  .back,
  .plate {
    box-shadow: inset 0 0 0 1px var(--glass-line);
  }
  .back {
    padding: 0 var(--space-8);
    font-size: 16px;
  }
  .event {
    font-size: 14px;
    font-weight: 750;
  }
  .plate {
    flex: none;
    border-radius: var(--radius-chip);
    background: var(--glass);
  }
  .selectors {
    flex: 1;
  }
}
/* Three selectors and the people just fit at 320 px. */
@container app (max-width: 370px) {
  .header {
    gap: var(--space-4);
    --pad-venue: 8px;
  }
  .seated :deep(.trigger) {
    gap: 3px;
    padding: 0 5px;
    font-size: 13px;
  }
  .seated :deep(.caret) {
    width: 7px;
  }
}
</style>
