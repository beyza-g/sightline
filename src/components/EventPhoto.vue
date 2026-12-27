<script setup lang="ts">
// A photo that covers its box. Phones held upright get the portrait crop.
import type { Photo } from '@/assets/event'

defineProps<{ photo: Photo; alt: string; priority?: boolean }>()
/** The photo is there, or it failed. */
defineEmits<{ settled: [] }>()
</script>

<template>
  <picture class="photo">
    <source
      v-if="photo.portrait"
      media="(max-width: 760px) and (orientation: portrait)"
      :srcset="photo.portrait"
    />
    <img
      :srcset="photo.srcset"
      sizes="100vw"
      :src="photo.src"
      :alt="alt"
      :loading="priority ? 'eager' : 'lazy'"
      :fetchpriority="priority ? 'high' : 'low'"
      decoding="async"
      @load="$emit('settled')"
      @error="$emit('settled')"
    />
  </picture>
</template>

<style scoped>
.photo {
  position: absolute;
  inset: 0;
}
img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: var(--photo-position, 50% 78%);
}
@container app (max-width: 760px) {
  img {
    object-position: var(--photo-position, 50% 50%);
  }
}
</style>
