<script setup lang="ts">
// The night in four steps (spec §2 "Scroll story"). Scrolling drives one value, c, from 0 to 3.
// Only opacity and transform change, straight on the elements, so a scroll does not re-render.
// With reduced motion the steps are four plain blocks, one under the other.
import { useTemplateRef } from 'vue'

import { timelinePhotos } from '@/assets/event'
import { useScrollScene } from '@/composables/useScrollScene'
import { event } from '@/copy'
import EventPhoto from './EventPhoto.vue'
import { trackPosition, TRACK, photoOpacity, storyValue, textOpacity } from './timeline'

/** The photos wait for the hero's. */
defineProps<{ load: boolean }>()

const section = useTemplateRef('section')
const photos = useTemplateRef<HTMLElement[]>('photos')
const texts = useTemplateRef<HTMLElement[]>('texts')
const line = useTemplateRef('line')

useScrollScene(section, (progress) => {
  const c = storyValue(progress)
  photos.value?.forEach((element, i) => {
    element.style.setProperty('--opacity', String(photoOpacity(c, i)))
  })
  texts.value?.forEach((element, i) => {
    element.style.setProperty('--opacity', String(textOpacity(c, i)))
  })
  line.value?.style.setProperty('transform', `scaleX(${trackPosition(c)})`)
})
</script>

<template>
  <section ref="section" class="story" aria-labelledby="timeline-title">
    <div class="stage">
      <h2 id="timeline-title" class="sr-only">{{ event.timelineTitle }}</h2>
      <ol class="steps">
        <li v-for="(step, i) in event.timeline" :key="step.hour" class="step" data-testid="step">
          <div ref="photos" class="photo" :class="{ first: i === 0 }">
            <EventPhoto v-if="load" :photo="timelinePhotos[i]!" :alt="step.photo" />
          </div>
          <div ref="texts" class="text" :class="{ first: i === 0 }">
            <p class="hour wide">{{ step.hour }}</p>
            <h3>{{ step.title }}</h3>
            <p class="lead">{{ step.text }}</p>
          </div>
        </li>
      </ol>
      <div class="track" aria-hidden="true">
        <div class="rail"><div ref="line" class="line"></div></div>
        <span
          v-for="(step, i) in event.timeline"
          :key="step.hour"
          class="mark"
          :style="{ '--at': TRACK[i] }"
          >{{ step.hour }}</span
        >
      </div>
    </div>
  </section>
</template>

<style scoped>
.steps {
  margin: 0;
  padding: 0;
  list-style: none;
}
.photo {
  position: absolute;
  inset: 0;
}
.first {
  --photo-position: 60% 40%;
}
.photo::after {
  position: absolute;
  inset: 0;
  background: linear-gradient(
    rgb(var(--night-rgb) / 0),
    rgb(var(--night-rgb) / 0.12) 45%,
    rgb(var(--night-rgb) / 0.66) 78%,
    rgb(var(--night-rgb) / 0.9)
  );
  content: '';
}
.hour {
  margin: 0 0 var(--space-24);
  font-size: min(var(--size-timeline-hour), 34svh);
  font-weight: 800;
  line-height: 0.82;
}
h3 {
  margin: 0 0 var(--space-8);
  font-size: var(--size-step-title);
  font-weight: 700;
  line-height: 1.15;
  letter-spacing: -0.02em;
}
.lead {
  max-width: 34em;
  margin: 0;
  color: var(--event-timeline-text);
  font-size: var(--size-lead);
  text-wrap: pretty;
}
.track {
  position: absolute;
  /* On phones the stage reaches behind the browser's bottom bar; the text stays above it. */
  top: calc(100svh - var(--ribbon-height) - 158px);
  right: var(--pad-event);
  left: var(--pad-event);
  height: 12px;
}
.rail {
  position: absolute;
  inset: 5px 6px;
  background: var(--rail);
}
.line {
  height: 100%;
  background: var(--white);
  transform: scaleX(0);
  transform-origin: left;
}
.mark {
  position: absolute;
  top: 0;
  left: calc(var(--at) * 100%);
  padding-top: 21px;
  font-size: 15px;
  font-weight: 650;
}
.mark::before {
  position: absolute;
  top: 0;
  left: 0;
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background: var(--white);
  content: '';
}
.mark:last-child {
  right: 0;
  left: auto;
}
.mark:last-child::before {
  right: 0;
  left: auto;
}

@media (prefers-reduced-motion: no-preference) {
  .story {
    height: 440vh;
  }
  .stage {
    position: sticky;
    top: var(--ribbon-height);
    height: calc(100vh - var(--ribbon-height));
    height: calc(100lvh - var(--ribbon-height));
    overflow: clip;
  }
  .photo,
  .text {
    opacity: var(--opacity, 0);
    will-change: opacity;
  }
  .first {
    opacity: var(--opacity, 1);
  }
  .text {
    position: absolute;
    /* Above the photos of the later steps. */
    z-index: 1;
    right: var(--pad-event);
    bottom: calc(100lvh - 100svh + 200px);
    left: var(--pad-event);
  }
}
@media (prefers-reduced-motion: reduce) {
  .step {
    position: relative;
    display: flex;
    align-items: flex-end;
    min-height: 80svh;
    padding: var(--space-40) var(--pad-event);
  }
  .text {
    position: relative;
  }
  .track {
    display: none;
  }
}
@container app (max-width: 760px) {
  .mark {
    font-size: 13.5px;
  }
}
</style>
