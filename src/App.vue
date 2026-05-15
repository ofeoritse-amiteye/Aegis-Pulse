<script setup lang="ts">
import { watch } from 'vue'
import DashboardView from './components/dashboard/DashboardView.vue'
import { useDashboardStore } from './stores/dashboard'

const store = useDashboardStore()

watch(
  () => store.theme,
  (theme) => {
    document.documentElement.dataset.theme = theme
  },
  { immediate: true },
)
</script>

<template>
  <DashboardView />
</template>
