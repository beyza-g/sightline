<script setup lang="ts">
import { computed, ref, useTemplateRef } from 'vue'

import EventHero from '@/components/EventHero.vue'
import PracticalAnswers from '@/components/PracticalAnswers.vue'
import PreviewScene from '@/components/PreviewScene.vue'
import StickyBar from '@/components/StickyBar.vue'
import TimelineStory from '@/components/TimelineStory.vue'
import { useInView } from '@/composables/useInView'

// The bar shows once the first 70% of the first screen has scrolled away.
const opening = useTemplateRef('opening')
const heroSettled = ref(false)
const atTop = useInView(opening)
const barShown = computed(() => atTop.value === false)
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
/* Its bottom edge leaves the screen at a scroll of 70% of the screen. */
.opening {
  position: absolute;
  inset: calc(-1 * var(--ribbon-height)) 0 auto;
  height: 70vh;
  height: 70svh;
  visibility: hidden;
}
</style>
