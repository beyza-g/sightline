<script setup lang="ts">
import { event } from '@/copy'
import PickSeatLink from './PickSeatLink.vue'

defineProps<{ shown: boolean }>()
</script>

<template>
  <aside class="bar" :class="{ shown }" :inert="!shown" data-testid="sticky-bar">
    <p class="date">
      <strong>{{ event.bar.date }}</strong><span class="dsk">{{ event.bar.dateRest }}</span>
    </p>
    <p class="price">
      <strong>{{ event.bar.from }}</strong>
      <span>{{ event.bar.restrictedFrom }}</span>
    </p>
    <PickSeatLink class="pick" />
  </aside>
</template>

<style scoped>
/* Sticky, not fixed: the app container can be the containing block of fixed elements. */
.bar {
  position: sticky;
  bottom: 20px;
  z-index: var(--z-header);
  display: flex;
  align-items: center;
  gap: var(--space-28);
  width: fit-content;
  height: 72px;
  margin: -92px auto 20px;
  padding: 0 10px 0 var(--space-24);
  border-radius: var(--radius-sticky);
  background: var(--white);
  box-shadow: var(--shadow-sticky);
  color: var(--mute);
  white-space: nowrap;
  visibility: hidden;
  opacity: 0;
  transform: translateY(24px);
  transition:
    opacity var(--time-sticky) ease,
    transform var(--time-sticky) ease,
    visibility var(--time-sticky);
}
.shown {
  visibility: visible;
  opacity: 1;
  transform: none;
}
p {
  margin: 0;
}
strong {
  color: var(--ink);
  font-weight: 700;
}
.price {
  display: grid;
  line-height: 1.25;
}
.price span {
  font-size: 14px;
}
@container app (max-width: 760px) {
  .bar {
    bottom: var(--space-12);
    gap: var(--space-14);
    width: auto;
    margin: -84px var(--space-12) var(--space-12);
    padding-left: var(--space-16);
  }
  .date {
    width: min-content;
    padding-right: var(--space-12);
    border-right: 1px solid var(--line);
    font-size: 15px;
    line-height: 1.25;
    white-space: normal;
  }
  .price {
    margin-right: auto;
  }
  .price span {
    font-size: 13px;
  }
}
/* The long restricted line needs the room on narrow phones. */
@container app (max-width: 420px) {
  .bar {
    gap: var(--space-8);
    padding-left: var(--space-12);
  }
  .bar .pick {
    padding: 0 14px;
  }
}
/* Narrower still, the restricted line takes two lines. */
@container app (max-width: 360px) {
  .bar {
    margin-inline: var(--space-8);
  }
  .price span {
    max-width: 7em;
    white-space: normal;
  }
}
</style>
