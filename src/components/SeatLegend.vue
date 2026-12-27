<script setup lang="ts">
import { RESTRICTED_SHORT, seatState } from '@/copy'
import { useUiStore } from '@/stores/ui'

const ui = useUiStore()
</script>

<template>
  <ul class="legend">
    <li><i class="free"></i>{{ seatState.available }}</li>
    <li class="wide-item"><i class="group"></i>{{ seatState.selected }}</li>
    <li><i class="sold"></i>{{ seatState.sold }}</li>
    <li><i class="restricted"></i>{{ ui.isMobile ? RESTRICTED_SHORT : seatState.restricted }}</li>
    <li>
      <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
        <rect width="16" height="16" rx="3.5" fill="var(--category-1)" />
        <g fill="none" stroke="var(--wheelchair)" stroke-width="1.5" stroke-linecap="round">
          <path d="M9.6 11.6a3 3 0 1 1-3.4-4.2M7.4 6v3h2.7l1.2 2.8" />
        </g>
        <circle cx="7.3" cy="3.8" r="1.3" fill="var(--wheelchair)" />
      </svg>
      {{ seatState.accessible }}
    </li>
  </ul>
</template>

<style scoped>
.legend {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-4) var(--space-10);
  max-width: 100%;
  min-height: 40px;
  margin: 0;
  padding: var(--space-8) var(--space-10);
  border-radius: var(--radius-button);
  background: var(--glass-soft);
  font-size: 13px;
  font-weight: 500;
  list-style: none;
}
li {
  display: flex;
  align-items: center;
  gap: 5px;
  white-space: nowrap;
}
i {
  width: 14px;
  height: 14px;
  border-radius: 50%;
}
/* The seats as the map draws them: pan and back, and folded when sold. */
.free {
  border-radius: 4px 4px 3px 3px;
  background: linear-gradient(
    var(--category-1) 9px,
    transparent 9px 10.5px,
    var(--category-1) 10.5px
  );
}
.group {
  width: 26px;
  height: 16px;
  border: 2px solid var(--white);
  border-radius: 8px;
  background: var(--amber);
}
.sold {
  height: 7px;
  border: 1.5px solid var(--sold-seat-edge);
  border-radius: 3px;
  background: var(--sold-seat);
}
.restricted {
  border: 1.5px solid var(--category-1);
  background: linear-gradient(90deg, var(--category-1) 50%, transparent 50%);
}
/* Phones show it above the actions, like the map key; without the group, which is not on the map
   while the legend is. */
@container app (max-width: 760px) {
  li {
    gap: 5px;
  }
  .legend {
    padding-inline: var(--space-12);
    position: absolute;
    right: var(--pad-venue);
    left: var(--pad-venue);
    z-index: var(--z-legend);
    flex-wrap: nowrap;
    min-height: 0;
    pointer-events: none;
    bottom: calc(84px + env(safe-area-inset-bottom));
    justify-content: space-between;
    gap: 0;
    height: 32px;
    padding: 0 var(--space-12);
    font-size: 13px;
    white-space: nowrap;
  }
  li {
    gap: 5px;
  }
  .wide-item {
    display: none;
  }
}
@container app (max-width: 370px) {
  .legend {
    padding: 0 var(--space-8);
    font-size: 11.5px;
  }
}
</style>
