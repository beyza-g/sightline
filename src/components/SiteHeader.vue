<script setup lang="ts">
import { event } from '@/copy'
</script>

<template>
  <header class="site-header">
    <p class="brand">
      <span class="wordmark">{{ event.wordmark }}</span>
      <span class="tag">{{ event.tag }}</span>
    </p>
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
.brand,
.live {
  margin: 0;
}
.brand {
  display: flex;
  align-items: center;
  gap: var(--space-8);
}
.wordmark {
  font-size: 22.5px;
  font-weight: 800;
  line-height: 36px;
  letter-spacing: -0.03em;
}
.tag {
  padding: 0 7px;
  border: 1px solid currentcolor;
  border-radius: var(--radius-tag);
  font-size: 12px;
  font-weight: 600;
  line-height: 18px;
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
