<script setup lang="ts">
import { venue } from '@/copy'
import { useUiStore } from '@/stores/ui'
import GroupSizeStepper from './GroupSizeStepper.vue'

defineProps<{ section: string | null; size: number }>()
defineEmits<{ overview: []; back: []; size: [size: number] }>()

const ui = useUiStore()
</script>

<template>
  <header class="header">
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
      ←<span class="dsk">&nbsp;NOVA ECHO</span>
    </RouterLink>
    <nav class="crumbs" :class="{ open: section }" :aria-label="venue.breadcrumb">
      <button type="button" :aria-current="section ? undefined : 'true'" @click="$emit('overview')">
        {{ venue.title }}
      </button>
      <template v-if="section">
        <span aria-hidden="true">›</span>
        <span class="section" aria-current="true">{{ section }}</span>
      </template>
    </nav>
    <GroupSizeStepper :size="size" @change="$emit('size', $event)" />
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
@container app (max-width: 760px) {
  .header {
    justify-content: space-between;
    gap: var(--space-4);
    padding-top: 6px;
  }
  .back {
    padding: 0;
    font-size: 16px;
  }
  .crumbs {
    /* Tight: with "Ayakta alan" the three controls just fit in one line at 390 px. */
    gap: 2px;
    padding: 0 var(--space-4) 0 0;
    font-size: 15px;
  }
}
/* No room for both: the name stays, and "Tüm mekân" is at the bottom. */
@container app (max-width: 370px) {
  .open button,
  .open button + span {
    display: none;
  }
}
</style>
