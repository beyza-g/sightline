<script setup lang="ts">
import { useEngine } from '@/composables/useEngine'
import { RESTRICTED_SHORT, seatState, venue } from '@/copy'
import { useUiStore } from '@/stores/ui'

const ui = useUiStore()
const { categories } = useEngine().geometry
</script>

<template>
  <!-- On a phone one line: the word "Kategori" once, and the two signs of the map after it. -->
  <div class="key">
    <p>{{ ui.isMobile ? venue.category : venue.hint }}</p>
    <ul>
      <li v-for="category in categories" :key="category.id">
        <i
          :class="{ pit: category.id === 'P' }"
          :style="{ '--dot': `var(--category-${category.id})` }"
        ></i>
        {{ ui.isMobile && category.id !== 'P' ? category.id : category.name }}
      </li>
      <template v-if="ui.isMobile">
        <li><i class="sold"></i>{{ seatState.sold }}</li>
        <li><i class="restricted"></i>{{ RESTRICTED_SHORT }}</li>
      </template>
    </ul>
  </div>
</template>

<style scoped>
.key {
  position: absolute;
  right: var(--pad-venue);
  bottom: 24px;
  z-index: var(--z-legend);
  padding: 13px 20px 14px;
  border-radius: var(--radius-button);
  background: var(--glass-soft);
  font-size: 15px;
  pointer-events: none;
}
p {
  margin: 0;
  font-weight: 650;
}
ul {
  display: flex;
  gap: var(--space-20);
  margin: 7px 0 0;
  padding: 0;
  color: var(--map-key-text);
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
/* Only the hint between the two layouts (spec §1). */
@container app (min-width: 761px) and (max-width: 1180px) {
  ul {
    display: none;
  }
}
@container app (max-width: 760px) {
  .key {
    left: var(--pad-venue);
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
  p {
    color: var(--map-key-text);
    font-weight: 400;
  }
  ul {
    display: contents;
  }
  li {
    gap: 5px;
    color: var(--white);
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
