<script setup lang="ts">
import { computed, ref, useTemplateRef } from 'vue'

import EventHero from '@/components/EventHero.vue'
import PracticalAnswers from '@/components/PracticalAnswers.vue'
import PreviewScene from '@/components/PreviewScene.vue'
import StickyBar from '@/components/StickyBar.vue'
import TimelineStory from '@/components/TimelineStory.vue'
import { useInView } from '@/composables/useInView'
import { useUiStore } from '@/stores/ui'

// The bar has the only "Yerini seç" of a phone. On desktop it takes over once the hero is gone.
const ui = useUiStore()
const opening = useTemplateRef('opening')
const heroSettled = ref(false)
const atTop = useInView(opening)
const barShown = computed(() => ui.isMobile || atTop.value === false)
</script>

<template>
  <main class="event">
    <div ref="opening" class="opening"></div>
    <EventHero @settled="heroSettled = true" />
    <TimelineStory :load="heroSettled" />
    <PreviewScene />
    <PracticalAnswers />
    <StickyBar :shown="barShown" />
  </main>
</template>

<style scoped>
.event {
  position: relative;
}
/* Its bottom edge leaves the screen when the hero is under the ribbon. */
.opening {
  position: absolute;
  inset: calc(-1 * var(--ribbon-height)) 0 auto;
  height: calc(max(100svh, var(--app-min-height)) - var(--ribbon-height));
  visibility: hidden;
}
</style>
