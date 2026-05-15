<script setup lang="ts">
import { computed } from 'vue'
import type { EChartsOption } from 'echarts'
import BaseChart from './BaseChart.vue'
import type { MetricPoint } from '../../types'

const props = defineProps<{
  point: MetricPoint | null
  theme: 'dark' | 'light'
}>()

function normalize(value: number, min: number, max: number) {
  if (max === min) return 50
  return ((value - min) / (max - min)) * 100
}

const option = computed<EChartsOption>(() => {
  const axisText = props.theme === 'dark' ? '#d8e5f4' : '#1f2937'
  const grid = props.theme === 'dark' ? 'rgba(151, 172, 195, 0.16)' : 'rgba(81, 96, 112, 0.14)'

  return {
    animation: false,
    radar: {
      radius: '64%',
      splitLine: {
        lineStyle: { color: grid },
      },
      splitArea: {
        areaStyle: {
          color:
            props.theme === 'dark'
              ? ['rgba(255,255,255,0.02)', 'rgba(255,255,255,0.01)']
              : ['rgba(255,255,255,0.35)', 'rgba(255,255,255,0.18)'],
        },
      },
      axisName: {
        color: axisText,
        fontSize: 10,
      },
      indicator: [
        { name: 'Latency', max: 100 },
        { name: 'Throughput', max: 100 },
        { name: 'Errors', max: 100 },
        { name: 'CPU', max: 100 },
        { name: 'Memory', max: 100 },
      ],
    },
    series: [
      {
        type: 'radar',
        data: props.point
          ? [
              {
                value: [
                  normalize(props.point.latency, 8, 220),
                  normalize(props.point.throughput, 200, 9000),
                  normalize(props.point.errorRate, 0, 12),
                  normalize(props.point.cpu, 5, 98),
                  normalize(props.point.memory, 20, 96),
                ],
                name: 'Cluster snapshot',
              },
            ]
          : [],
        lineStyle: {
          width: 2,
          color: '#7dd3fc',
        },
        itemStyle: {
          color: '#7dd3fc',
        },
        areaStyle: {
          color: '#7dd3fc',
          opacity: 0.16,
        },
      },
    ],
  }
})
</script>

<template>
  <BaseChart
    :option="option"
    :empty="!point"
    empty-message="Radar normalization appears once the first cluster snapshot is validated."
    height="320px"
  />
</template>
