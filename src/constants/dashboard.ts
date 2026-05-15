import type { MainChartVariant, MetricKey, TimeRangeId } from '../types'

export const MAX_SERIES = 2400
export const MAX_CANDLES = 320
export const MAX_ACTIVITY = 500
export const LIVE_WINDOW_MS = 300_000
export const HEATMAP_ROWS = ['Edge-A', 'Edge-B', 'Core', 'Data', 'Sec', 'IoT']
export const HEATMAP_COLUMNS = ['Q1', 'Q2', 'Q3', 'Q4', 'Q5', 'Q6', 'Q7', 'Q8']

export const TIME_RANGE_MS: Record<Exclude<TimeRangeId, 'live'>, number> = {
  '1m': 60_000,
  '5m': 300_000,
  '1h': 3_600_000,
}

export const RANGE_OPTIONS: Array<{ id: TimeRangeId; label: string }> = [
  { id: 'live', label: 'Live' },
  { id: '1m', label: '1 min' },
  { id: '5m', label: '5 min' },
  { id: '1h', label: '1 hr' },
]

export const CHART_OPTIONS: Array<{
  id: MainChartVariant
  label: string
}> = [
  { id: 'line', label: 'Line' },
  { id: 'area', label: 'Area' },
  { id: 'bar', label: 'Bar' },
]

export const METRIC_META: Record<
  MetricKey,
  {
    label: string
    shortLabel: string
    color: string
    axis: 'left' | 'right'
    formatter: 'ms' | 'compact' | 'percent' | 'percentSmall'
  }
> = {
  latency: {
    label: 'Latency',
    shortLabel: 'LAT',
    color: '#4ecdc4',
    axis: 'left',
    formatter: 'ms',
  },
  throughput: {
    label: 'Throughput',
    shortLabel: 'THR',
    color: '#7dd3fc',
    axis: 'right',
    formatter: 'compact',
  },
  errorRate: {
    label: 'Error rate',
    shortLabel: 'ERR',
    color: '#ff6b6b',
    axis: 'left',
    formatter: 'percentSmall',
  },
  cpu: {
    label: 'CPU',
    shortLabel: 'CPU',
    color: '#f59e0b',
    axis: 'left',
    formatter: 'percent',
  },
  memory: {
    label: 'Memory',
    shortLabel: 'MEM',
    color: '#c4b5fd',
    axis: 'left',
    formatter: 'percent',
  },
  fleetLoad: {
    label: 'Fleet load',
    shortLabel: 'LOAD',
    color: '#22c55e',
    axis: 'right',
    formatter: 'percent',
  },
}
