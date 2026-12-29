<script setup lang="ts">
// "Almadan önce, koltuğundan bak.": scrolling walks from the top row down to the standing area.
// With reduced motion the three places are three still pictures.
import { computed, defineAsyncComponent, ref, useTemplateRef, watch } from 'vue'

import { useInView } from '@/composables/useInView'
import { useScrollScene } from '@/composables/useScrollScene'
import { event } from '@/copy'
import { loadPart } from '@/missingCode'
import { useUiStore } from '@/stores/ui'
import LoadingNote from './LoadingNote.vue'
import { captionAt } from './timeline'

const JourneyCanvas = defineAsyncComponent({
  loader: () => loadPart('journey', () => import('./JourneyCanvas.vue')),
  loadingComponent: LoadingNote, // the engine comes with it
  delay: 0, // the note waits by itself
  errorComponent: () => null, // MissingCode.vue has the message
})
/** A place in each caption's stretch, for the still pictures. */
const STILLS = [0, 0.42, 1]

const ui = useUiStore()
const section = useTemplateRef('section')
const progress = ref(0)
const caption = computed(() => captionAt(progress.value))
useScrollScene(section, (value) => (progress.value = value))

const visible = useInView(section)
// The engine and its images start to load one screen ahead.
const near = useInView(section, '100% 0px')
const load = ref(false)
watch(near, (value) => (load.value ||= !!value))
</script>

<template>
  <section ref="section" class="preview" aria-labelledby="preview-title">
    <div class="stage">
      <template v-if="!ui.reducedMotion">
        <JourneyCanvas
          v-if="load"
          class="journey"
          :progress="progress"
          :paused="!visible"
          :label="event.previewCanvas"
        />
        <div class="shade"></div>
      </template>
      <h2 id="preview-title" class="wide">{{ event.previewTitle }}</h2>
      <ol class="captions">
        <li
          v-for="([place, text], i) in event.previewCaptions"
          :key="place"
          :class="{ on: i === caption }"
        >
          <div v-if="ui.reducedMotion" class="still">
            <JourneyCanvas v-if="load" :progress="STILLS[i]!" :label="`${place}: ${text}`" />
          </div>
          <p class="caption">
            <strong>{{ place }}</strong>
            <span>{{ text }}</span>
          </p>
        </li>
      </ol>
    </div>
  </section>
</template>

<style scoped>
h2 {
  max-width: 11em;
  margin: 0;
  font-size: var(--size-scene-title);
  font-weight: 800;
  line-height: 1.02;
  text-wrap: balance;
}
.captions {
  margin: 0;
  padding: 0;
  list-style: none;
}
/* The dot says "you", as on the map. */
.caption {
  position: relative;
  display: grid;
  margin: 0;
  padding-left: 26px;
}
.caption::before {
  position: absolute;
  top: 8px;
  left: 0;
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background: var(--amber);
  content: '';
}
strong {
  font-size: 20px;
  font-weight: 700;
  line-height: 1.4;
}
.caption span {
  color: var(--on-dark-secondary);
}

@media (prefers-reduced-motion: no-preference) {
  .preview {
    --stage: calc(100vh - var(--ribbon-height));
    --stage: calc(100lvh - var(--ribbon-height));
    /* The scroll from one place to the next. */
    --scroll-step: 480px;
    height: calc(var(--stage) + 2 * var(--scroll-step));
  }
  .stage {
    position: sticky;
    top: var(--ribbon-height);
    height: var(--stage);
    overflow: clip;
  }
  .journey,
  .shade {
    position: absolute;
    inset: 0;
  }
  .shade {
    background:
      linear-gradient(rgb(var(--night-rgb) / 0.78), rgb(var(--night-rgb) / 0) 38%),
      linear-gradient(transparent 62%, rgb(var(--night-rgb) / 0.86) 88%);
  }
  h2 {
    position: absolute;
    top: var(--space-40);
    left: var(--pad-event);
    right: var(--pad-event);
  }
  .captions li {
    position: absolute;
    /* Beside the bar. */
    bottom: 32px;
    left: var(--pad-event);
    right: var(--pad-event);
    opacity: 0;
    transition: opacity var(--time-scene-out) ease;
  }
  .captions .on {
    opacity: 1;
    transition: opacity var(--time-scene-in) ease var(--time-scene-out);
  }
  @container app (max-width: 1180px) {
    /* Above the bar. */
    .captions li {
      bottom: calc(100lvh - 100svh + 112px);
    }
  }
}
@media (prefers-reduced-motion: reduce) {
  .stage {
    display: grid;
    gap: var(--space-40);
    padding: 112px var(--pad-event);
  }
  .captions {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 340px), 1fr));
    gap: var(--space-24);
  }
  .still {
    position: relative;
    aspect-ratio: 16 / 10;
    margin-bottom: var(--space-14);
    overflow: clip;
    border-radius: var(--radius-card);
  }
}
@container app (max-width: 760px) {
  .preview {
    --scroll-step: 280px;
  }
  strong {
    font-size: 18px;
  }
}
</style>
