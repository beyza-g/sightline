<script setup lang="ts">
import { useEngine } from '@/composables/useEngine'
import { venue } from '@/copy'
import { useUiStore } from '@/stores/ui'

const ui = useUiStore()
const { categories } = useEngine().geometry
</script>

<template>
  <div class="key">
    <p>{{ venue.hint(ui.isMobile) }}</p>
    <ul>
      <li v-for="category in categories" :key="category.id">
        <i
          :class="{ pit: category.id === 'P' }"
          :style="{ '--dot': `var(--category-${category.id})` }"
        ></i>
        {{ category.name }}
      </li>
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
/* Only the hint between the two layouts (spec §1); mobile shows the list again (artboard 5). */
@container app (min-width: 761px) and (max-width: 1180px) {
  ul {
    display: none;
  }
}
@container app (max-width: 760px) {
  .key {
    left: var(--pad-venue);
    bottom: calc(84px + env(safe-area-inset-bottom));
    padding: 14px 16px;
  }
  ul {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px 0;
    margin-top: 10px;
  }
}
</style>
