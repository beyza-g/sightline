<script setup lang="ts">
import { seatState } from '@/copy'
</script>

<template>
  <ul class="legend">
    <li><i class="free"></i>{{ seatState.available }}</li>
    <li><i class="group"></i>{{ seatState.selected }}</li>
    <li><i class="sold"></i>{{ seatState.sold }}</li>
    <li><i class="restricted"></i>{{ seatState.restricted }}</li>
    <li>
      <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
        <rect width="16" height="16" rx="3.5" fill="#fff" />
        <g fill="none" stroke="#0a1a4a" stroke-width="1.5" stroke-linecap="round">
          <path d="M9.6 11.6a3 3 0 1 1-3.4-4.2M7.4 6v3h2.7l1.2 2.8" />
        </g>
        <circle cx="7.3" cy="3.8" r="1.3" fill="#0a1a4a" />
      </svg>
      {{ seatState.accessible }}
    </li>
  </ul>
</template>

<style scoped>
.legend {
  position: absolute;
  right: var(--pad-venue);
  bottom: 24px;
  z-index: var(--z-legend);
  display: flex;
  align-items: center;
  gap: var(--space-18);
  height: 48px;
  margin: 0;
  padding: 0 var(--space-18);
  border-radius: var(--radius-button);
  background: var(--glass-soft);
  font-size: var(--size-small);
  font-weight: 500;
  list-style: none;
  pointer-events: none;
}
@container app (max-width: 1180px) {
  .legend {
    display: none;
  }
}
li {
  display: flex;
  align-items: center;
  gap: var(--space-8);
}
i {
  width: 14px;
  height: 14px;
  border-radius: 50%;
}
.free {
  background: var(--white);
}
.group {
  width: 26px;
  height: 16px;
  border: 2px solid var(--white);
  border-radius: 8px;
  background: var(--amber);
}
.sold {
  width: 8px;
  height: 8px;
  margin: 0 3px;
  background: #56628c;
}
.restricted {
  border: 1.5px solid var(--white);
  background: linear-gradient(90deg, var(--white) 50%, transparent 50%);
}
</style>
