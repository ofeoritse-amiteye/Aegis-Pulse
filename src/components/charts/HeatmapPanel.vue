<script setup lang="ts">
import { computed } from 'vue'
import type { EChartsOption } from 'echarts'
import BaseChart from './BaseChart.vue'
import { HEATMAP_COLUMNS, HEATMAP_ROWS } from '../../constants/dashboard'

const props = defineProps<{
  matrix: number[][]
  theme: 'dark' | 'light'
}>()

const points = computed(() => {
  const values: [number, number, number][] = []
  for (let row = 0; row < props.matrix.length; row += 1) {
    for (let column = 0; column < (props.matrix[row]?.length ?? 0); column += 1) {
      values.push([column, row, Number((props.matrix[row]?.[column] ?? 0).toFixed(1))])
    }
  }
  return values
})

const option = computed<EChartsOption>(() => {
  const axisText = props.theme === 'dark' ? '#d8e5f4' : '#1f2937'

  return {
    animation: false,
    grid: {
      top: 28,
      left: 74,
      right: 12,
      bottom: 56,
    },
    tooltip: {
      formatter: (params: unknown) => {
        if (!params || typeof params !== 'object' || !('value' in params)) {
          return ''
        }
        const [column, row, value] = (params as { value: [number, number, number] }).value
        return `${HEATMAP_ROWS[row]} / ${HEATMAP_COLUMNS[column]}<br/>Stress index: ${value}`
      },
    },
    xAxis: {
      type: 'category',
      data: HEATMAP_COLUMNS,
      splitArea: { show: true },
      axisLabel: {
        color: axisText,
        fontSize: 10,
      },
    },
    yAxis: {
      type: 'category',
      data: HEATMAP_ROWS,
      splitArea: { show: true },
      axisLabel: {
        color: axisText,
        fontSize: 10,
      },
    },
    visualMap: {
      min: 0,
      max: 100,
      calculable: true,
      orient: 'horizontal',
      left: 'center',
      bottom: 4,
      textStyle: {
        color: axisText,
        fontSize: 10,
      },
      inRange: {
        color: ['#0b1b2f', '#1f9d8b', '#f59e0b', '#ff6b6b'],
      },
    },
    series: [
      {
        type: 'heatmap',
        data: points.value,
        emphasis: {
          itemStyle: {
            shadowBlur: 12,
            shadowColor: 'rgba(11, 27, 47, 0.35)',
          },
        },
      },
    ],
  }
})
</script>

<template>
  <BaseChart :option="option" height="320px" />
</template>
