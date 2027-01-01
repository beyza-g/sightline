<script setup lang="ts">
// One message at a time, for 7 seconds. The timer waits while the pointer or the focus is on it.
import { computed, onBeforeUnmount, ref, useTemplateRef, watch } from 'vue'

import { toast } from '@/copy'
import { useFlowStore } from '@/stores/flow'
import { useUiStore } from '@/stores/ui'
import AppButton from './AppButton.vue'

const STAY = 7000

/** After the button, which disappears with the toast: the focus needs a new place. */
const emit = defineEmits<{ acted: [placed: boolean] }>()

const flow = useFlowStore()
const ui = useUiStore()
/** On a phone the hint of the standing area is under it: at the top it would cover the stage. */
const low = computed(() => ui.isMobile && flow.sectionId === 'P' && !flow.selection?.pit)
const card = useTemplateRef('card')
const id = ref(0)
let timer = 0

const hold = () => clearTimeout(timer)
function release() {
  hold()
  timer = window.setTimeout(() => (flow.message = null), STAY)
}

watch(
  () => flow.message,
  (message) => {
    hold()
    if (!message) return
    id.value++ // a new element, so the same text is announced again
    release()
  },
  { immediate: true },
)
onBeforeUnmount(hold)

function act() {
  const { group, section } = flow.message!
  if (group) flow.pick(group)
  else if (section) flow.openSection(section.id)
  emit('acted', !!group)
}
function onLeave() {
  if (!card.value?.contains(document.activeElement)) release()
}
</script>

<template>
  <!-- Always in the page: a live region must exist before its text does. -->
  <div class="place" :class="{ low }" role="status" data-testid="toast">
    <div
      v-if="flow.message"
      :key="id"
      ref="card"
      class="toast"
      @pointerenter="hold"
      @pointerleave="onLeave"
      @focusin="hold"
      @focusout="release"
    >
      <span>{{ flow.message.text }}</span>
      <AppButton v-if="flow.message.group || flow.message.section" class="act" @click="act">
        {{ flow.message.group ? toast.place : toast.goTo(flow.message.section!.name) }}
      </AppButton>
    </div>
  </div>
</template>

<style scoped>
.place {
  position: absolute;
  inset: 84px calc(var(--panel-width, 0px) + var(--pad-venue)) auto var(--pad-venue);
  z-index: var(--z-toast);
  display: flex;
  justify-content: center;
  pointer-events: none;
}
.toast {
  display: flex;
  align-items: center;
  gap: var(--space-18);
  min-height: 52px;
  padding: var(--space-14) var(--space-14) var(--space-14) var(--space-20);
  border-radius: var(--radius-size);
  background: var(--white);
  box-shadow: var(--shadow-toast);
  color: var(--ink);
  font-weight: 550;
  pointer-events: auto;
}
.toast .act {
  flex: none;
  min-height: var(--chip-height);
  padding: 0 var(--space-16);
  border-radius: var(--radius-chip);
  font-size: 15px;
  font-weight: 600;
}
@container app (max-width: 760px) {
  .toast {
    width: 100%;
    font-size: 15px;
  }
  /* Right above the price line (SectionPrice.vue). */
  .low {
    top: auto;
    /* Left of the zoom buttons (ZoomControls.vue). */
    right: calc(var(--pad-venue) + 56px);
    bottom: calc(128px + env(safe-area-inset-bottom));
    transform: translateY(calc(-1 * var(--sheet-height, 0px)));
  }
}
</style>
