<script setup lang="ts">
import { computed } from 'vue'
import type { EChartsOption } from 'echarts'
import BaseChart from './BaseChart.vue'
import type { CandlePoint } from '../../types'
import { formatChartTime } from '../../utils/format'

const props = defineProps<{
  candles: CandlePoint[]
  theme: 'dark' | 'light'
}>()

const slice = computed(() => props.candles.slice(-80))

const option = computed<EChartsOption>(() => {
  const axisText = props.theme === 'dark' ? '#97acc3' : '#516070'
  const grid = props.theme === 'dark' ? 'rgba(151, 172, 195, 0.12)' : 'rgba(81, 96, 112, 0.12)'
  const background =
    props.theme === 'dark' ? 'rgba(6, 14, 24, 0.96)' : 'rgba(248, 250, 252, 0.96)'
  const text = props.theme === 'dark' ? '#ecf5ff' : '#0f172a'

  return {
    animation: false,
    grid: {
      left: 18,
      right: 16,
      top: 16,
      bottom: 20,
      containLabel: true,
    },
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'cross' },
      backgroundColor: background,
      borderColor: grid,
      textStyle: { color: text },
    },
    xAxis: {
      type: 'category',
      data: slice.value.map((point) => formatChartTime(point.t)),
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
      scale: true,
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
        type: 'candlestick',
        data: slice.value.map((point) => [point.o, point.c, point.l, point.h]),
        itemStyle: {
          color: '#22c55e',
          color0: '#ff6b6b',
          borderColor: '#22c55e',
          borderColor0: '#ff6b6b',
        },
      },
    ],
  }
})
</script>

<template>
  <BaseChart
    :option="option"
    :empty="!slice.length"
    empty-message="Candle bars will assemble as the latency stream matures."
    height="320px"
  />
</template>
