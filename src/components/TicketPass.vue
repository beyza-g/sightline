<script setup lang="ts">
// The demo ticket: a white body with the place, and an amber stub. Its size comes from outside, by
// --pass-height and --pass-stub.
import { computed, useTemplateRef } from 'vue'

import { useSlideIn } from '@/composables/useSlideIn'
import { compare, confirmation as copy, seatNumbers, venue } from '@/copy'
import type { Group } from '@/engine'

const props = defineProps<{ place: Group }>()

/** The black bars and the gaps between them, by turns. They mean nothing. */
const BARS = [
  3, 2, 1, 1, 2, 2, 1, 1, 1, 2, 3, 1, 1, 2, 3, 2, 1, 1, 2, 1, 1, 2, 3, 2, 1, 1, 1, 2, 2, 1, 1, 1, 3,
  2, 1, 2, 1, 1, 3, 1, 2, 2, 1, 1, 1, 2, 3, 1, 2, 2, 1, 1, 3, 1, 1, 2, 2, 1, 1, 1, 2,
]
const height = BARS.reduce((sum, bar) => sum + bar, 0)
const bars = BARS.flatMap((bar, i) =>
  i % 2 ? [] : `M0 ${BARS.slice(0, i).reduce((sum, b) => sum + b, 0)}h10v${bar}H0z`,
).join('')

const fields = computed(() => {
  const { place } = props
  const names = copy.place
  return place.pit
    ? [[names.section, compare.standing]]
    : [
        [names.section, place.section.name],
        [names.row, place.row.row],
        [names.seats, seatNumbers(place)],
      ]
})

useSlideIn(useTemplateRef('root'), () => ({ y: window.innerHeight * 0.7 }), 0.7, 'power3.out')
</script>

<template>
  <article ref="root" class="pass" :aria-label="copy.ticket">
    <div class="body">
      <h2 class="wide">{{ copy.event }}</h2>
      <p class="when">{{ copy.when }}</p>
      <dl>
        <div v-for="[name, value] in fields" :key="name">
          <dt>{{ name }}</dt>
          <dd>{{ value }}</dd>
        </div>
      </dl>
      <p class="note">{{ copy.note }}</p>
    </div>
    <div class="stub">
      <svg :viewBox="`0 0 10 ${height}`" preserveAspectRatio="none" aria-hidden="true">
        <path :d="bars" />
      </svg>
      <p>{{ venue.people(place.size) }}</p>
    </div>
  </article>
</template>

<style scoped>
.pass {
  --notch: 11px;
  --hole: transparent var(--notch), var(--ink) calc(var(--notch) + 0.5px);
  display: grid;
  grid-template-columns: minmax(0, 1fr) var(--pass-stub, 82px);
  /* Not auto: the barcode takes what the row leaves, and never makes it taller. */
  grid-template-rows: minmax(0, 1fr);
  height: var(--pass-height, 196px);
  overflow: clip;
  border-radius: 16px;
  color: var(--card-ink);
  /* One half of a notch in each part, above and below. Only the alpha of the mask counts. */
  mask:
    radial-gradient(circle at calc(100% - var(--pass-stub, 82px)) 0, var(--hole)) top / 100% 51%
      no-repeat,
    radial-gradient(circle at calc(100% - var(--pass-stub, 82px)) 100%, var(--hole)) bottom / 100%
      51% no-repeat;
}
.body {
  display: flex;
  flex-direction: column;
  padding: var(--space-14) var(--space-8) var(--space-10) var(--space-18);
  background: var(--white);
  white-space: nowrap;
}
h2,
p,
dl,
dd {
  margin: 0;
}
h2 {
  color: var(--blue);
  font-size: 30px;
  font-weight: 800;
  line-height: 1.1;
}
.when {
  margin-top: 6px;
  font-size: 14px;
  font-weight: 600;
  line-height: 1.3;
}
dl {
  display: flex;
  gap: var(--space-20);
  margin: auto 0;
}
dt,
.note {
  color: var(--mute);
  font-size: 12px;
  line-height: 1.3;
}
dd {
  font-size: 22px;
  font-weight: 750;
  line-height: 1.2;
  letter-spacing: -0.02em;
}
.stub {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-10);
  padding: var(--space-16) var(--space-8) var(--space-10);
  border-left: 1px dashed var(--card-ink);
  background: var(--amber);
  font-size: 14px;
  font-weight: 700;
}
svg {
  flex: 1 1 0;
  width: 46px;
  min-height: 0;
}
/* Desktop: the same ticket, larger. */
@container app (min-width: 760.02px) {
  .body {
    padding: var(--space-20) var(--space-12) var(--space-18) 26px;
  }
  h2 {
    font-size: 42px;
    line-height: 1.05;
  }
  .when {
    font-size: 17px;
  }
  dl {
    gap: var(--space-40);
  }
  dt,
  .note {
    font-size: 13.5px;
  }
  dd {
    font-size: 30px;
  }
  .stub {
    gap: var(--space-14);
    padding: var(--space-20) var(--space-8) var(--space-14);
    font-size: 17px;
  }
  svg {
    width: 74px;
  }
}
@container app (max-width: 365px) {
  h2 {
    font-size: 25px;
  }
  .when {
    font-size: 12px;
  }
  dl {
    gap: var(--space-12);
  }
  dd {
    font-size: 19px;
  }
  .body {
    padding-left: var(--space-14);
  }
}
</style>
