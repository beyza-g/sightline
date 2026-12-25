<script setup lang="ts">
import { event } from '@/copy'
import BrandMark from './BrandMark.vue'
</script>

<template>
  <header class="site-header">
    <BrandMark />
    <p class="live dsk" lang="en">{{ event.liveIn }}</p>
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
.live {
  margin: 0;
}
.live {
  font-weight: 600;
  line-height: 28px;
}
@container app (max-width: 760px) {
  .site-header {
    padding-top: 16px;
  }
}
</style>
