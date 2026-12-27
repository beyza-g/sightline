<script setup lang="ts">
// Asked once, before the map. There is no way out without an answer (spec §4), so Esc does nothing.
import { useTemplateRef } from 'vue'

import { useFocusTrap } from '@/composables/useFocusTrap'
import { venue } from '@/copy'
import { MAX_SIZE } from '@/stores/flow'

const props = defineProps<{ returnFocus: () => HTMLElement | null | undefined }>()
defineEmits<{ choose: [size: number] }>()

useFocusTrap(useTemplateRef('dialog'), () => props.returnFocus())
</script>

<template>
  <div class="backdrop">
    <div
      ref="dialog"
      class="dialog"
      role="dialog"
      aria-modal="true"
      aria-labelledby="size-title"
      aria-describedby="size-text"
      tabindex="-1"
    >
      <h2 id="size-title" class="wide">Kaç kişisiniz?</h2>
      <p id="size-text">Yan yana oturacağınız yerleri gösterelim.</p>
      <div class="sizes">
        <button
          v-for="n in MAX_SIZE"
          :key="n"
          type="button"
          :aria-label="venue.people(n)"
          @click="$emit('choose', n)"
        >
          {{ n }}
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.backdrop {
  position: absolute;
  inset: 0;
  z-index: var(--z-dialog);
  display: grid;
  place-items: center;
  padding: var(--pad-venue);
  background: var(--backdrop);
}
.dialog {
  padding: 40px 44px 44px;
  border-radius: var(--radius-dialog);
  background: var(--white);
  color: var(--ink);
  text-align: center;
}
h2 {
  margin: 0;
  font-size: var(--size-group-title);
  font-weight: 800;
  line-height: 1.05;
}
p {
  margin: 10px 0 28px;
  color: var(--mute);
}
.sizes {
  display: grid;
  grid-template-columns: repeat(8, var(--size-button-width));
  gap: var(--space-10);
}
button {
  height: var(--size-button-height);
  padding: 0;
  border: 0;
  border-radius: var(--radius-size);
  background: var(--chip);
  color: var(--ink);
  font: 700 28px / 1 var(--font);
  cursor: pointer;
  transition: background-color var(--time-button) ease;
}
button:hover {
  background: var(--blue);
  color: var(--white);
}
@container app (max-width: 760px) {
  /* A sheet at the bottom, over the map. */
  .backdrop {
    place-items: end stretch;
    padding: 0;
  }
  .dialog {
    padding: 24px 18px calc(28px + env(safe-area-inset-bottom));
    border-radius: var(--radius-sheet) var(--radius-sheet) 0 0;
    text-align: left;
  }
  h2 {
    font-size: 25px;
  }
  p {
    margin-bottom: 18px;
    font-size: 15px;
  }
  .sizes {
    grid-template-columns: repeat(4, 1fr);
  }
  button {
    height: 56px;
    font-size: 20px;
  }
}
</style>
