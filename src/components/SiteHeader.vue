<script setup lang="ts">
// The header of the event page, and on desktop of the venue and Compare.
import { event, summary, venue } from '@/copy'
import BrandMark from './BrandMark.vue'

/** The venue's bar on desktop, with the way back to the event. */
defineProps<{ bar?: boolean }>()
</script>

<template>
  <header class="site-header" :class="{ bar }">
    <BrandMark />
    <div v-if="bar" class="where">
      <RouterLink to="/">
        <span class="to"><span aria-hidden="true">← </span>{{ venue.toEvent }}</span>
        <span class="name wide">{{ venue.event }}</span>
      </RouterLink>
      <p>{{ summary.when }}</p>
    </div>
    <p v-else class="live dsk" lang="en">{{ event.liveIn }}</p>
  </header>
</template>

<style scoped>
.site-header {
  position: absolute;
  inset: 0 0 auto;
  display: flex;
  justify-content: space-between;
  padding: 24px var(--pad-event);
}
.bar {
  position: static;
  flex: none;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-4) var(--space-20);
  padding: 14px 32px;
  border-bottom: 1px solid var(--divider);
}
.live {
  margin: 0;
}
.live {
  font-weight: 600;
  line-height: 28px;
}
.where,
.where a {
  display: flex;
  align-items: center;
  gap: var(--space-20);
}
.where p {
  margin: 0;
  color: var(--on-dark-secondary);
  font-size: 15px;
}
a {
  color: inherit;
  text-decoration: none;
}
.to {
  color: var(--on-dark-secondary);
  font-size: 15px;
  font-weight: 600;
}
a:hover .to {
  color: var(--white);
}
.name {
  font-size: 17px;
  font-weight: 800;
}
@container app (max-width: 760px) {
  .site-header {
    padding-top: 16px;
  }
}
</style>
