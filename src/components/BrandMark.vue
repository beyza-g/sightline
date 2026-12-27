<script setup lang="ts">
// Plain-text wordmark and tag, then the product's own mark and name.
import { PRODUCT, TAG, WORDMARK } from '@/brand'
import SightlineMark from './SightlineMark.vue'
</script>

<template>
  <p class="brand">
    <span class="wordmark">{{ WORDMARK }}</span>
    <span class="tag">{{ TAG }}</span>
    <span class="divider" aria-hidden="true"></span>
    <SightlineMark class="mark" />
    <span class="product">{{ PRODUCT }}</span>
  </p>
</template>

<style scoped>
.brand {
  display: flex;
  align-items: center;
  gap: var(--space-8);
  margin: 0;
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
.divider {
  width: 1px;
  height: 22px;
  margin: 0 var(--space-4);
  background: currentcolor;
  opacity: 0.35;
}
.mark {
  flex: none;
}
.product {
  font-size: 19px;
  font-weight: 700;
  letter-spacing: -0.02em;
}
/* Smaller on phones, so the summary's button stays beside the mark. */
@container app (max-width: 760px) {
  .brand {
    gap: 6px;
  }
  .wordmark {
    font-size: 20px;
  }
  .tag {
    padding: 0 5px;
    font-size: 11px;
  }
  .divider {
    margin: 0;
  }
  .product {
    font-size: 16px;
  }
}
</style>
