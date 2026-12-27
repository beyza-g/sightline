<script setup lang="ts">
// The night in four steps (spec §2 "Scroll story"). Scrolling chooses the hour. The change is a short
// timed fade, the old text out before the new one comes in, so it cannot stop halfway (ADR-11).
// With reduced motion the steps are four plain blocks, one under the other.
import { ref, useTemplateRef } from 'vue'

import { timelinePhotos } from '@/assets/event'
import { useScrollScene } from '@/composables/useScrollScene'
import { event } from '@/copy'
import EventPhoto from './EventPhoto.vue'
import { activeStep, TRACK } from './timeline'

/** The photos wait for the hero's. */
defineProps<{ load: boolean }>()

const section = useTemplateRef('section')
const active = ref(0)
useScrollScene(section, (progress) => (active.value = activeStep(progress)))
</script>

<template>
  <section ref="section" class="story" aria-labelledby="timeline-title">
    <div class="stage">
      <h2 id="timeline-title" class="sr-only">{{ event.timelineTitle }}</h2>
      <ol class="steps">
        <li v-for="(step, i) in event.timeline" :key="step.hour" class="step" data-testid="step">
          <div class="shot" :class="{ first: i === 0, on: i <= active }">
            <EventPhoto v-if="load" :photo="timelinePhotos[i]!" :alt="step.photo" />
          </div>
          <div class="text" :class="{ on: i === active }">
            <p class="hour wide">{{ step.hour }}</p>
            <h3>{{ step.title }}</h3>
            <p class="lead">{{ step.text }}</p>
          </div>
        </li>
      </ol>
      <div class="track" aria-hidden="true">
        <div class="rail">
          <div class="line" :style="{ transform: `scaleX(${TRACK[active]})` }"></div>
        </div>
        <span
          v-for="(step, i) in event.timeline"
          :key="step.hour"
          class="mark"
          :class="{ passed: i <= active, now: i === active }"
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
/* Not "photo": that is the root of EventPhoto, which would get these rules too. */
.shot {
  position: absolute;
  inset: 0;
}
.first {
  --photo-position: 60% 40%;
}
.shot::after {
  position: absolute;
  inset: 0;
  background: linear-gradient(
    rgb(var(--night-rgb) / 0),
    rgb(var(--night-rgb) / 0.23) 45%,
    rgb(var(--night-rgb) / 0.88) 78%,
    rgb(var(--night-rgb) / 0.99)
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
  transform-origin: left;
  transition: transform var(--time-scene-photo) var(--ease-out);
}
.mark {
  position: absolute;
  top: 0;
  /* The dot is 12 px wide, so the last one ends at the end of the line. */
  left: calc(var(--at) * (100% - 12px));
  padding-top: 21px;
  color: var(--event-timeline-text);
  font-size: 15px;
}
.now {
  color: var(--white);
  font-weight: 700;
}
.mark::before {
  position: absolute;
  top: 0;
  left: 0;
  width: 12px;
  height: 12px;
  border: 2px solid var(--white);
  border-radius: 50%;
  background: var(--night);
  content: '';
}
.passed::before {
  background: var(--white);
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
    --stage: calc(100vh - var(--ribbon-height));
    --stage: calc(100lvh - var(--ribbon-height));
    /* The scroll from one hour to the next. */
    --scroll-step: 480px;
    height: calc(var(--stage) + 3 * var(--scroll-step));
  }
  .stage {
    position: sticky;
    top: var(--ribbon-height);
    height: var(--stage);
    overflow: clip;
  }
  .shot,
  .text {
    opacity: 0;
    will-change: opacity;
  }
  .shot {
    transition: opacity var(--time-scene-photo) ease;
  }
  .text {
    transition: opacity var(--time-scene-out) ease;
  }
  .on {
    opacity: 1;
  }
  /* The wait is as long as the old text needs to go. */
  .text.on {
    transition: opacity var(--time-scene-in) ease var(--time-scene-out);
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
  .story {
    --scroll-step: 260px;
  }
}
</style>
