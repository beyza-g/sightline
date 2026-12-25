<script setup lang="ts">
// The view on the way from the top row to the stage. Loaded on demand: it brings the engine with it.
import { shallowRef, watch } from 'vue'

import { useEngine } from '@/composables/useEngine'
import SeatViewCanvas from './SeatViewCanvas.vue'

const props = defineProps<{
  /** 0 = the top row, 1 = the standing area. */
  progress: number
  /** Keeps the last picture; nothing is drawn. */
  paused?: boolean
  label: string
}>()

const { journeyCamera } = useEngine()
const place = shallowRef(journeyCamera(props.progress))
watch(
  () => (props.paused ? null : props.progress),
  (progress) => {
    if (progress !== null) place.value = journeyCamera(progress)
  },
)
</script>

<template>
  <SeatViewCanvas :place="place" :duration="0" :label="label" />
</template>
