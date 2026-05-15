<script setup lang="ts">
import { init, type EChartsType } from 'echarts/core'
import type { EChartsOption } from 'echarts'
import { nextTick, onMounted, onUnmounted, ref, watch } from 'vue'

const props = withDefaults(
  defineProps<{
    option: EChartsOption
    empty?: boolean
    emptyMessage?: string
    height?: string
    loading?: boolean
  }>(),
  {
    empty: false,
    emptyMessage: 'Waiting for live data...',
    height: '320px',
    loading: false,
  },
)

const rootRef = ref<HTMLDivElement | null>(null)
let chart: EChartsType | null = null
let resizeObserver: ResizeObserver | null = null

function ensureChart() {
  if (!rootRef.value) return null
  if (!chart) {
    chart = init(rootRef.value, undefined, { renderer: 'canvas' })
  }
  return chart
}

function renderChart() {
  const instance = ensureChart()
  if (!instance) return
  instance.setOption(props.option, {
    notMerge: false,
    lazyUpdate: true,
    replaceMerge: ['series'],
  })
  instance.resize()
}

watch(
  () => props.option,
  () => {
    renderChart()
  },
  { deep: true },
)

onMounted(async () => {
  await nextTick()
  renderChart()

  if (typeof ResizeObserver !== 'undefined' && rootRef.value) {
    resizeObserver = new ResizeObserver(() => {
      chart?.resize()
    })
    resizeObserver.observe(rootRef.value)
  }
})

onUnmounted(() => {
  resizeObserver?.disconnect()
  chart?.dispose()
  chart = null
})
</script>

<template>
  <div class="chart-shell" :style="{ height }">
    <div ref="rootRef" class="chart-shell__canvas" />
    <div v-if="loading || empty" class="chart-shell__overlay">
      {{ loading ? 'Calibrating live transport...' : emptyMessage }}
    </div>
  </div>
</template>
