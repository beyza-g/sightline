<script setup lang="ts">
// The poster. On desktop the name stands behind the front heads of the crowd, which are a cut-out of
// the photo. On a phone it is in front of them, and the bar has the price and the button.
import { onBeforeUnmount, onMounted, useTemplateRef } from 'vue'
import { gsap } from 'gsap'

import { heroForeground, heroPhoto } from '@/assets/event'
import { event } from '@/copy'
import { useUiStore } from '@/stores/ui'
import EventPhoto from './EventPhoto.vue'
import PickSeatLink from './PickSeatLink.vue'
import SiteHeader from './SiteHeader.vue'

/** The photo has loaded, so other photos no longer compete with it. */
defineEmits<{ settled: [] }>()

const ui = useUiStore()
const hero = useTemplateRef('hero')
let media: gsap.MatchMedia | null = null

// The entrance, 1.2 s, once: the camera settles while the name rises behind the crowd, then the facts.
// The photo is visible from the first frame, so the entrance does not delay the largest paint.
onMounted(() => {
  if (!window.matchMedia) return // jsdom
  media = gsap.matchMedia(hero.value!)
  media.add('(prefers-reduced-motion: no-preference)', () => {
    gsap
      .timeline()
      .from('.zoom', { scale: 1.05, duration: 1.2, ease: 'power2.out', clearProps: 'transform' }, 0)
      .from(
        '.word',
        {
          yPercent: 55,
          autoAlpha: 0,
          duration: 0.8,
          stagger: 0.1,
          ease: 'power3.out',
          clearProps: 'all',
        },
        0.05,
      )
      .from(
        '.arrive',
        {
          y: 18,
          autoAlpha: 0,
          duration: 0.45,
          stagger: 0.08,
          ease: 'power2.out',
          clearProps: 'all',
        },
        0.55,
      )
  })
})
onBeforeUnmount(() => media?.revert())
</script>

<template>
  <section ref="hero" class="hero">
    <div class="scene">
      <EventPhoto
        class="zoom"
        :photo="heroPhoto"
        :alt="event.photo"
        priority
        @settled="$emit('settled')"
      />
    </div>
    <h1 class="wide name">
      <span class="word">{{ event.name[0] }}</span>{{ ' '
      }}<span class="word">{{ event.name[1] }}</span>
    </h1>
    <EventPhoto v-if="!ui.isMobile" class="zoom" :photo="heroForeground" alt="" priority />
    <div class="shade"></div>
    <SiteHeader />
    <div class="bottom">
      <p v-for="[title, text] in event.facts" :key="title" class="fact arrive">
        <strong>{{ title }}</strong>
        <span>{{ text }}</span>
      </p>
      <template v-if="!ui.isMobile">
        <p class="fact arrive">
          <strong>{{ event.bar.from }}</strong>
          <span>{{ event.bar.restrictedFrom }}</span>
        </p>
        <div class="action arrive"><PickSeatLink /></div>
      </template>
    </div>
  </section>
</template>

<style scoped>
.hero {
  position: relative;
  height: calc(100svh - var(--ribbon-height));
  min-height: calc(var(--app-min-height) - var(--ribbon-height));
  overflow: clip;
}
.scene {
  position: absolute;
  inset: 0;
}
.name {
  position: absolute;
  inset: auto 0 29%;
  margin: 0;
  font-size: var(--size-event-name);
  font-weight: 800;
  line-height: 0.8;
  text-align: center;
  white-space: nowrap;
}
.word {
  display: inline-block;
}
.shade {
  position: absolute;
  inset: auto 0 0;
  height: 31%;
  background: linear-gradient(
    rgb(var(--night-rgb) / 0),
    rgb(var(--night-rgb) / 0.62) 55%,
    rgb(var(--night-rgb) / 0.9)
  );
  pointer-events: none;
}
.bottom {
  position: absolute;
  inset: auto var(--pad-event) 36px;
  display: flex;
  align-items: center;
  gap: clamp(20px, 3.9cqw, 56px);
}
.fact {
  display: grid;
  margin: 0;
}
.fact strong {
  font-size: var(--size-fact);
  font-weight: 700;
  line-height: 1.25;
  letter-spacing: -0.015em;
}
.fact span {
  color: var(--event-hero-text);
}
.action {
  display: grid;
  margin-left: auto;
}
@container app (max-width: 760px) {
  .hero {
    --name-bottom: 192px;
    --name-leading: 0.84;
  }
  .name {
    right: auto;
    bottom: var(--name-bottom);
    left: var(--pad-event);
    line-height: var(--name-leading);
    text-align: left;
  }
  .word {
    display: block;
  }
  .shade {
    height: 45%;
  }
  /* Above the bar. */
  .bottom {
    bottom: 104px;
    display: grid;
    grid-template-columns: 1.2fr 1fr;
    align-items: start;
    gap: var(--space-16);
  }
  .fact strong {
    font-size: 17px;
  }
  .fact span {
    font-size: 13.5px;
    line-height: 1.35;
  }
}
/* On a short phone the photo shrinks, so that the name stays under its bright stage screen. The
   stage ends at 53% of the portrait crop. */
@media (orientation: portrait) {
  @container app (max-width: 760px) {
    .scene {
      --photo-position: 50% 100%;
      --name-height: calc(2 * var(--name-leading) * var(--size-event-name));
      bottom: auto;
      height: min(100%, (100% - var(--name-bottom) - var(--name-height) - 8px) / 0.53);
      overflow: clip;
    }
    .scene::after {
      position: absolute;
      inset: 60% 0 0;
      background: linear-gradient(rgb(var(--night-rgb) / 0), var(--night));
      content: '';
    }
  }
}
</style>
