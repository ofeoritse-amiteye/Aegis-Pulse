<script setup lang="ts">
import { computed } from 'vue'
import type { EChartsOption } from 'echarts'
import BaseChart from './BaseChart.vue'
import type { MetricPoint } from '../../types'

const props = defineProps<{
  data: MetricPoint[]
  theme: 'dark' | 'light'
}>()

const histogram = computed(() => {
  if (!props.data.length) return []

  const sample = props.data.slice(-48)
  const minimum = Math.min(...sample.map((point) => point.throughput))
  const maximum = Math.max(...sample.map((point) => point.throughput))
  const range = Math.max(1, maximum - minimum)
  const bins = Array.from({ length: 12 }, (_, index) => ({
    label: `${index + 1}`,
    count: 0,
  }))

  for (const point of sample) {
    const ratio = (point.throughput - minimum) / range
    const bucket = Math.min(bins.length - 1, Math.floor(ratio * bins.length))
    bins[bucket].count += 1
  }

  return bins
})

const option = computed<EChartsOption>(() => {
  const axisText = props.theme === 'dark' ? '#97acc3' : '#516070'
  const grid = props.theme === 'dark' ? 'rgba(151, 172, 195, 0.12)' : 'rgba(81, 96, 112, 0.12)'
  const background =
    props.theme === 'dark' ? 'rgba(6, 14, 24, 0.96)' : 'rgba(248, 250, 252, 0.96)'
  const text = props.theme === 'dark' ? '#ecf5ff' : '#0f172a'

  return {
    animation: false,
    grid: {
      left: 8,
      right: 8,
      top: 18,
      bottom: 12,
      containLabel: true,
    },
    tooltip: {
      trigger: 'axis',
      backgroundColor: background,
      borderColor: grid,
      textStyle: { color: text },
      formatter: (params: unknown) => {
        const bar = Array.isArray(params) ? params[0] : params
        if (!bar || typeof bar !== 'object' || !('axisValue' in bar) || !('data' in bar)) {
          return ''
        }
        return `Bucket ${(bar as { axisValue: string }).axisValue}<br/>Frames: ${
          (bar as { data: number }).data
        }`
      },
    },
    xAxis: {
      type: 'category',
      data: histogram.value.map((entry) => entry.label),
      axisTick: { show: false },
      axisLine: {
        lineStyle: { color: grid },
      },
      axisLabel: {
        color: axisText,
        fontSize: 10,
      },
    },
    yAxis: {
      type: 'value',
      splitLine: {
        lineStyle: { color: grid },
      },
      axisLabel: {
        color: axisText,
        fontSize: 10,
      },
    },
    series: [
      {
        type: 'bar',
        data: histogram.value.map((entry) => entry.count),
        barMaxWidth: 20,
        itemStyle: {
          color: '#7dd3fc',
          borderRadius: [8, 8, 0, 0],
        },
      },
    ],
  }
})
</script>

<template>
  <BaseChart
    :option="option"
    :empty="!histogram.length"
    empty-message="Throughput distribution appears after the first burst of live samples."
    height="280px"
  />
</template>
