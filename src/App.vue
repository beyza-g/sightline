<script setup lang="ts">
import { onBeforeUnmount, onMounted, useTemplateRef } from 'vue'
import { useRoute } from 'vue-router'

import AppRibbon from '@/components/AppRibbon.vue'
import MissingCode from '@/components/MissingCode.vue'
import { useUiStore } from '@/stores/ui'

const route = useRoute()
const ui = useUiStore()
const container = useTemplateRef('container')
let stop: (() => void) | null = null

onMounted(() => (stop = ui.observe(container.value!)))
onBeforeUnmount(() => stop?.())
</script>

<template>
  <div
    ref="container"
    class="app"
    :data-layout="ui.isMobile ? 'mobile' : ui.isNarrow ? 'narrow' : 'wide'"
  >
    <RouterView v-if="route.meta.bare" />
    <div v-else class="app-root">
      <AppRibbon />
      <MissingCode />
      <RouterView />
    </div>
  </div>
</template>
