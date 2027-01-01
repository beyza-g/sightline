<script setup lang="ts">
// A sheet with three heights over the map of a phone. It does not lock what is behind it. The row
// at the bottom is outside the part that moves, so it stays in its place.
import { computed, onMounted, useTemplateRef, watch } from 'vue'

import { useSlideIn } from '@/composables/useSlideIn'
import { FULL_GAP, HEAD, PRICE_ROW, useSheetSnap } from '@/composables/useSheetSnap'
import { panel as copy } from '@/copy'
import type { SheetSize } from '@/stores/flow'

const size = defineModel<SheetSize>({ required: true })
/** The height that the map leaves free. The full sheet does not change it. */
const emit = defineEmits<{ covers: [height: number] }>()

const root = useTemplateRef('root')
const body = useTemplateRef('body')
const scroller = useTemplateRef('scroller')
defineExpose({ root })

const { heights, lower, dragging, handle } = useSheetSnap(body, size)
useSlideIn(root, () => ({ yPercent: 100 }), 0.3)

const covers = computed(() => heights.value[lower.value])
watch(covers, (height) => emit('covers', height))
onMounted(() => emit('covers', covers.value))
// The lower heights show the top of the content.
watch(size, () => scroller.value?.scrollTo(0, 0))
</script>

<template>
  <section
    ref="root"
    class="bottom-sheet"
    tabindex="-1"
    :style="{
      height: `${heights[size]}px`,
      '--sheet-half': `${heights.half}px`,
      '--sheet-gap': `${FULL_GAP}px`,
      '--sheet-head': `${HEAD}px`,
      '--sheet-price': `${PRICE_ROW}px`,
    }"
  >
    <div ref="body" class="body">
      <div class="head">
        <slot name="head" />
        <!-- Over the whole head, so that a thumb finds it. -->
        <button
          type="button"
          class="handle"
          :aria-label="size === 'full' ? copy.shrink : copy.grow"
          v-on="handle"
        ></button>
        <!-- After the handle, and so over it. -->
        <slot name="close" />
      </div>
      <div ref="scroller" class="content" :class="{ scrolls: size === 'full' }">
        <slot :dragging="dragging" />
      </div>
    </div>
    <div class="price-row"><slot name="price" /></div>
  </section>
</template>

<style scoped>
/* The box of the sheet at rest. Its height is not animated: the body hangs on the bottom edge. */
.bottom-sheet {
  position: absolute;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: var(--z-panel);
  border-radius: var(--radius-sheet) var(--radius-sheet) 0 0;
  color: var(--ink);
}
.bottom-sheet:focus-visible {
  outline-offset: -3px;
}
.body {
  position: absolute;
  right: 0;
  bottom: 0;
  left: 0;
  display: flex;
  flex-direction: column;
  /* As .app-root: a lower window scrolls. */
  height: calc(max(100dvh, var(--app-min-height)) - var(--sheet-gap));
  padding-bottom: var(--sheet-price);
  border-radius: inherit;
  background: var(--white);
  transition: transform var(--time-sheet) var(--ease-out);
  will-change: transform;
}
.head {
  position: relative;
  flex: none;
  height: var(--sheet-head);
  border-radius: inherit;
}
.handle {
  position: absolute;
  inset: 0;
  width: 100%;
  padding: 0;
  border: 0;
  border-radius: inherit;
  background: none;
  cursor: grab;
  /* Up and down are the sheet's; the rest stays the browser's. */
  touch-action: pan-x pinch-zoom;
}
.handle:focus-visible {
  outline-offset: -3px;
}
.handle::before {
  position: absolute;
  top: var(--space-8);
  left: 50%;
  width: 40px;
  height: 5px;
  margin-left: -20px;
  border-radius: 3px;
  background: var(--line-button);
  content: '';
}
.content {
  flex: 1;
  min-height: 0;
  overflow: hidden;
  overscroll-behavior: contain;
}
.scrolls {
  overflow-y: auto;
}
.price-row {
  position: absolute;
  right: 0;
  bottom: 0;
  left: 0;
  height: var(--sheet-price);
  background: var(--white);
}
</style>
