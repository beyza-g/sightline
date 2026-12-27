<script setup lang="ts">
import { useEngine } from '@/composables/useEngine'
import { RESTRICTED_SHORT, seatState, venue } from '@/copy'
import { useUiStore } from '@/stores/ui'

const ui = useUiStore()
const { categories } = useEngine().geometry
</script>

<template>
  <!-- One line. On a phone and in a narrow window: the word "Kategori" once. -->
  <div class="key">
    <p :class="{ 'narrow-only': !ui.isMobile }">{{ venue.category }}</p>
    <ul>
      <li v-for="category in categories" :key="category.id">
        <i
          :class="{ pit: category.id === 'P' }"
          :style="{ '--dot': `var(--category-${category.id})` }"
        ></i>
        <template v-if="category.id === 'P'">{{ category.name }}</template>
        <template v-else-if="ui.isMobile">{{ category.id }}</template>
        <template v-else>
          <span class="wide-only">{{ category.name }}</span>
          <span class="narrow-only">{{ category.id }}</span>
        </template>
      </li>
      <li>
        <i class="restricted"></i>
        <template v-if="ui.isMobile">{{ RESTRICTED_SHORT }}</template>
        <template v-else>{{ seatState.restricted }}</template>
      </li>
      <li><i class="sold"></i>{{ seatState.sold }}</li>
    </ul>
  </div>
</template>

<style scoped>
.key {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-4) var(--space-16);
  max-width: 100%;
  min-height: 40px;
  padding: var(--space-8) var(--space-16);
  border-radius: var(--radius-button);
  background: var(--glass-soft);
  font-size: var(--size-small);
}
p {
  margin: 0;
  color: var(--map-key-text);
}
ul {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-4) var(--space-16);
  margin: 0;
  padding: 0;
  list-style: none;
}
li {
  display: flex;
  align-items: center;
  gap: var(--space-8);
}
i {
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background: var(--dot);
}
/* The geometry has another blue for "Ayakta" (ADR-6). */
i.pit {
  background: var(--pit-dot);
}
i.sold {
  border: 1.5px solid var(--sold-seat-edge);
}
i.restricted {
  border: 1.5px solid var(--white);
  background: linear-gradient(90deg, var(--white) 50%, transparent 50%);
}
.narrow-only {
  display: none;
}
@container app (max-width: 1180px) {
  .narrow-only {
    display: revert;
  }
}
@container app (max-width: 760px) {
  .key {
    position: absolute;
    right: var(--pad-venue);
    left: var(--pad-venue);
    z-index: var(--z-legend);
    flex-wrap: nowrap;
    gap: 0;
    min-height: 0;
    pointer-events: none;
    /* Above "Bana öner" and its hint. */
    bottom: calc(108px + env(safe-area-inset-bottom));
    display: flex;
    align-items: center;
    justify-content: space-between;
    height: 32px;
    padding: 0 var(--space-12);
    font-size: 13px;
    white-space: nowrap;
  }
  ul {
    display: contents;
  }
  li {
    gap: 5px;
  }
  /* "Dolu" before "Kısıtlı", as in the handoff of the phone. */
  li:has(.restricted) {
    order: 1;
  }
  i {
    width: 10px;
    height: 10px;
  }
}
@container app (max-width: 370px) {
  .key {
    padding: 0 var(--space-8);
    font-size: 11.5px;
  }
  li {
    gap: 3px;
  }
}
</style>
