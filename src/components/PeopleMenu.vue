<script setup lang="ts">
// "2 kişi ▾": how many people, from 1 to 8.
import { venue } from '@/copy'
import { MAX_SIZE } from '@/stores/flow'
import SelectMenu from './SelectMenu.vue'

defineProps<{ size: number }>()
defineEmits<{ change: [size: number] }>()

const options = Array.from({ length: MAX_SIZE }, (_, i) => ({
  value: i + 1,
  label: venue.people(i + 1),
}))
</script>

<template>
  <SelectMenu
    :name="venue.size"
    :text="venue.people(size)"
    :options="options"
    :current="size"
    @choose="$emit('change', $event)"
  />
</template>
