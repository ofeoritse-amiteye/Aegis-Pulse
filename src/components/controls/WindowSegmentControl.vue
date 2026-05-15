<script setup lang="ts">
import { storeToRefs } from 'pinia'
import { RANGE_OPTIONS } from '../../constants/dashboard'
import { useDashboardStore } from '../../stores/dashboard'

const store = useDashboardStore()
const { timeRange } = storeToRefs(store)
</script>

<template>
  <div class="window-segmented" role="group" aria-label="Time window">
    <div class="segmented-control segmented-control--dense">
      <button
        v-for="range in RANGE_OPTIONS"
        :key="range.id"
        class="segmented-control__button"
        :class="{ 'is-active': timeRange === range.id }"
        type="button"
        @click="store.setTimeRange(range.id)"
      >
        {{ range.label }}
      </button>
    </div>
  </div>
</template>
