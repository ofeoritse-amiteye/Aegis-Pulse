<script setup lang="ts">
import { computed } from 'vue'
import type { EChartsOption } from 'echarts'
import BaseChart from './BaseChart.vue'
import { METRIC_META } from '../../constants/dashboard'
import type { MainChartVariant, MetricKey, MetricPoint } from '../../types'
import { METRIC_KEYS } from '../../types'
import { formatChartTime, formatMetricValue } from '../../utils/format'

const props = defineProps<{
  data: MetricPoint[]
  theme: 'dark' | 'light'
  variant: MainChartVariant
  visibility: Record<MetricKey, boolean>
}>()

const visibleKeys = computed(() =>
  METRIC_KEYS.filter((key) => props.visibility[key]),
)

const option = computed<EChartsOption>(() => {
  const axisText = props.theme === 'dark' ? '#97acc3' : '#516070'
  const grid = props.theme === 'dark' ? 'rgba(151, 172, 195, 0.12)' : 'rgba(81, 96, 112, 0.12)'
  const border = props.theme === 'dark' ? 'rgba(157, 196, 255, 0.14)' : 'rgba(17, 24, 39, 0.1)'
  const background =
    props.theme === 'dark' ? 'rgba(6, 14, 24, 0.96)' : 'rgba(248, 250, 252, 0.96)'
  const text = props.theme === 'dark' ? '#ecf5ff' : '#0f172a'

  return {
    animation: false,
    legend: {
      top: 2,
      itemGap: 12,
      textStyle: {
        color: axisText,
        fontSize: 10,
      },
    },
    grid: {
      left: 10,
      right: 10,
      top: 36,
      bottom: 40,
      containLabel: true,
    },
    tooltip: {
      trigger: 'axis',
      backgroundColor: background,
      borderColor: border,
      borderWidth: 1,
      textStyle: {
        color: text,
        fontSize: 12,
      },
      formatter: (params: unknown) => {
        const points = Array.isArray(params) ? params : [params]
        const index =
          typeof points[0] === 'object' && points[0] && 'dataIndex' in points[0]
            ? Number((points[0] as { dataIndex?: number }).dataIndex ?? 0)
            : 0
        const point = props.data[index]
        if (!point) return ''

        const rows = visibleKeys.value
          .map((key) => {
            const meta = METRIC_META[key]
            const marker = `<span style="display:inline-block;width:9px;height:9px;border-radius:999px;background:${meta.color};margin-right:8px;"></span>`
            return `${marker}${meta.label}: ${formatMetricValue(key, point[key])}`
          })
          .join('<br/>')

        return `<strong>${formatChartTime(point.t)}</strong><br/>${rows}`
      },
    },
    xAxis: {
      type: 'category',
      boundaryGap: props.variant === 'bar',
      data: props.data.map((point) => formatChartTime(point.t)),
      axisLine: {
        lineStyle: { color: grid },
      },
      axisTick: { show: false },
      axisLabel: {
        color: axisText,
        fontSize: 10,
        margin: 14,
        hideOverlap: true,
        interval: 'auto',
      },
    },
    yAxis: [
      {
        type: 'value',
        splitLine: {
          lineStyle: { color: grid },
        },
        axisLine: {
          lineStyle: { color: grid },
        },
        axisLabel: {
          color: axisText,
          fontSize: 10,
        },
      },
      {
        type: 'value',
        position: 'right',
        splitLine: { show: false },
        axisLine: {
          lineStyle: { color: grid },
        },
        axisLabel: {
          color: axisText,
          fontSize: 10,
        },
      },
    ],
    series: visibleKeys.value.map((key) => {
      const meta = METRIC_META[key]
      const lineMode = props.variant !== 'bar'

      return {
        name: meta.label,
        type: props.variant === 'bar' ? 'bar' : 'line',
        data: props.data.map((point) => Number(point[key].toFixed(2))),
        yAxisIndex: meta.axis === 'right' ? 1 : 0,
        smooth: lineMode,
        showSymbol: false,
        sampling: lineMode ? 'lttb' : undefined,
        progressive: lineMode ? 240 : 120,
        lineStyle: {
          width: 2,
          color: meta.color,
        },
        itemStyle: {
          color: meta.color,
        },
        areaStyle:
          props.variant === 'area'
            ? {
                opacity: 0.18,
                color: meta.color,
              }
            : undefined,
        barMaxWidth: props.variant === 'bar' ? 14 : undefined,
        emphasis: {
          focus: 'series',
        },
      }
    }),
  }
})
</script>

<template>
  <BaseChart
    :option="option"
    :empty="!data.length || !visibleKeys.length"
    :empty-message="
      visibleKeys.length ? 'Waiting for telemetry samples...' : 'Enable at least one dataset to render the chart.'
    "
    height="380px"
  />
</template>
