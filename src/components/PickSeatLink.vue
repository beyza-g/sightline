<script setup lang="ts">
// "Yerini seç". The venue's code starts to load when the pointer or the focus reaches the link.
import { event } from '@/copy'
import AppButton from './AppButton.vue'

const preload = () => void import('@/views/VenueView.vue').catch(() => {})
</script>

<template>
  <AppButton class="pick" to="/mekan" @pointerenter="preload" @focus="preload">
    {{ event.pickSeat }}
  </AppButton>
</template>

<style scoped>
.pick {
  flex: none;
  padding: 0 26px;
  font-weight: 400;
}
</style>
