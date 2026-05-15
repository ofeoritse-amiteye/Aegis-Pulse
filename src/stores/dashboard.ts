import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import {
  LIVE_WINDOW_MS,
  MAX_ACTIVITY,
  MAX_CANDLES,
  MAX_SERIES,
  METRIC_META,
  TIME_RANGE_MS,
} from '../constants/dashboard'
import { getPublicSyncedTime } from '../services/timeSync'
import { sanitizeText } from '../services/sanitize'
import type {
  ActivityItem,
  CandlePoint,
  ConnectionStatus,
  MainChartVariant,
  MetricPoint,
  MetricKey,
  Severity,
  StreamMeta,
  TimeRangeId,
  ValidatedTickPayload,
} from '../types'
import { METRIC_KEYS } from '../types'

function buildDefaultVisibility(): Record<MetricKey, boolean> {
  return METRIC_KEYS.reduce(
    (acc, key) => {
      acc[key] = true
      return acc
    },
    {} as Record<MetricKey, boolean>,
  )
}

function createHeatmap() {
  return Array.from({ length: 6 }, () => Array.from({ length: 8 }, () => 0))
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value))
}

function severityFromMetrics(point: MetricPoint): Severity {
  if (point.errorRate > 6 || point.latency > 160) return 'critical'
  if (point.errorRate > 3 || point.latency > 110) return 'error'
  if (point.cpu > 86 || point.memory > 90) return 'warn'
  return 'info'
}

function randomId() {
  return `${getPublicSyncedTime().toString(36)}-${Math.random().toString(36).slice(2, 9)}`
}

function nextActivityItem(
  point: MetricPoint,
  dataSource: 'mock' | 'binance',
): ActivityItem {
  const severity = severityFromMetrics(point)
  const templates: Record<Severity, string[]> =
    dataSource === 'binance'
      ? {
          info: [
            'BTC/USDT 1m candle within expected volatility band',
            'Spot trade flow normalized on Binance public stream',
            'Quote volume steady versus 24h baseline',
          ],
          warn: [
            'Intra-candle range widening on BTC/USDT',
            'Trade burst density elevated on public feed',
            '24h change drift approaching watch threshold',
          ],
          error: [
            'Candle body divergence exceeded soft band',
            'Short-term trade lag spike on ingest path',
            'Volume pressure diverging from 24h average',
          ],
          critical: [
            'Volatility envelope breach on live BTC/USDT kline',
            'Trade cadence surge on public market stream',
            '24h move beyond critical monitoring threshold',
          ],
        }
      : {
          info: [
            'Route optimizer refreshed edge dispatch windows',
            'Canary cohort widened into the next availability zone',
            'Telemetry broker completed a clean shard rebalance',
          ],
          warn: [
            'Autoscale queue depth is trending above the comfort band',
            'Replication lag surfaced on a warm standby slice',
            'Cold start pressure crossed the soft SLO guardrail',
          ],
          error: [
            'Payment mesh circuit is operating in half-open mode',
            'Consumer lag spiked on the audit topic',
            'Primary cache stampede signature was detected',
          ],
          critical: [
            'Failover sequence started after control-plane partitioning',
            'Ingress scrubber raised a distributed flood alert',
            'Data-plane divergence passed the isolation threshold',
          ],
        }

  const sourceBySeverity: Record<Severity, string> =
    dataSource === 'binance'
      ? {
          info: 'binance:btcusdt',
          warn: 'binance:flow',
          error: 'binance:volatility',
          critical: 'binance:alert',
        }
      : {
          info: 'mesh-control',
          warn: 'autoscale',
          error: 'payments',
          critical: 'sec-orchestrator',
        }

  const candidates = templates[severity]
  const message = candidates[Math.floor(Math.random() * candidates.length)] ?? candidates[0]

  return {
    id: randomId(),
    ts: point.t,
    severity,
    source: sourceBySeverity[severity],
    message: sanitizeText(message),
  }
}

function selectTailLatency(series: MetricPoint[]) {
  const tail = series.slice(-180)
  const latencies = tail.map((entry) => entry.latency).sort((a, b) => a - b)
  const p99Index = latencies.length
    ? Math.min(latencies.length - 1, Math.floor(latencies.length * 0.99))
    : 0
  const latest = tail[tail.length - 1]

  return {
    p99Latency: latencies[p99Index] ?? 0,
    rps: latest ? latest.throughput / 60 : 0,
    errorBudget: latest ? clamp(100 - latest.errorRate * 6, 0, 100) : 100,
    activeNodes: latest ? Math.round(120 + latest.fleetLoad * 80) : 0,
  }
}

function loadTheme() {
  if (typeof window === 'undefined') return 'dark' as const
  const saved = window.localStorage.getItem('aegis-pulse-theme')
  return saved === 'light' ? 'light' : 'dark'
}

export function selectPointsInRange(series: MetricPoint[], timeRange: TimeRangeId) {
  if (series.length === 0) return []
  const lastTick = series[series.length - 1]?.t ?? getPublicSyncedTime()
  const cutoff =
    timeRange === 'live'
      ? lastTick - LIVE_WINDOW_MS
      : lastTick - TIME_RANGE_MS[timeRange]

  return series.filter((point) => point.t >= cutoff)
}

export const useDashboardStore = defineStore('dashboard', () => {
  const theme = ref<'dark' | 'light'>(loadTheme())
  const timeRange = ref<TimeRangeId>('live')
  const streamPaused = ref(false)
  const mainChart = ref<MainChartVariant>('line')
  const datasetVisibility = ref<Record<MetricKey, boolean>>(buildDefaultVisibility())
  const heatmap = ref<number[][]>(createHeatmap())
  const series = ref<MetricPoint[]>([])
  const candles = ref<CandlePoint[]>([])
  const activity = ref<ActivityItem[]>([])
  const activitySearch = ref('')
  const activitySeverity = ref<Severity | 'all'>('all')
  const connection = ref<ConnectionStatus>('connecting')
  const streamMeta = ref<StreamMeta>({ attempt: 0 })
  const lastTickAt = ref<number | null>(null)
  const malformedCount = ref(0)
  const dataSource = ref<'mock' | 'binance'>('binance')
  const kpis = ref({
    p99Latency: 0,
    rps: 0,
    errorBudget: 100,
    activeNodes: 0,
  })

  const windowedSeries = computed(() => selectPointsInRange(series.value, timeRange.value))
  const latestPoint = computed(() => windowedSeries.value.at(-1) ?? series.value.at(-1) ?? null)
  const radarPoint = computed(() => latestPoint.value)
  const visibleMetricKeys = computed(() =>
    METRIC_KEYS.filter((key) => datasetVisibility.value[key]),
  )
  const liveState = computed(
    () => connection.value === 'open' && !streamPaused.value && lastTickAt.value !== null,
  )
  const streamSourceLabel = computed(() =>
    dataSource.value === 'binance' ? 'Binance · BTC/USDT' : 'Synthetic simulator',
  )

  const connectionLabel = computed(() => {
    if (streamPaused.value) return 'Paused'
    if (connection.value === 'open') {
      return dataSource.value === 'binance' ? 'Live · Binance' : 'Live'
    }
    if (connection.value === 'reconnecting') {
      return `Reconnect #${streamMeta.value.attempt}`
    }
    if (connection.value === 'error') {
      return streamMeta.value.lastError
        ? `Error · ${streamMeta.value.lastError}`
        : 'Transport error'
    }
    if (connection.value === 'closed') return 'Offline'
    return 'Connecting'
  })

  function setTheme(next: 'dark' | 'light') {
    theme.value = next
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('aegis-pulse-theme', next)
    }
  }

  function toggleTheme() {
    setTheme(theme.value === 'dark' ? 'light' : 'dark')
  }

  function setTimeRange(next: TimeRangeId) {
    timeRange.value = next
  }

  function togglePause() {
    streamPaused.value = !streamPaused.value
  }

  function setMainChart(next: MainChartVariant) {
    mainChart.value = next
  }

  function toggleDataset(key: MetricKey) {
    datasetVisibility.value = {
      ...datasetVisibility.value,
      [key]: !datasetVisibility.value[key],
    }
  }

  function setActivitySearch(next: string) {
    activitySearch.value = next
  }

  function setActivitySeverity(next: Severity | 'all') {
    activitySeverity.value = next
  }

  function setConnection(next: ConnectionStatus, meta?: Partial<StreamMeta>) {
    connection.value = next
    streamMeta.value = {
      ...streamMeta.value,
      ...meta,
    }
  }

  function recordMalformed() {
    malformedCount.value += 1
  }

  function setDataSource(next: 'mock' | 'binance') {
    dataSource.value = next
  }

  function upsertPoint<T extends { t: number }>(list: T[], point: T, max: number) {
    const last = list.at(-1)
    if (last && last.t === point.t) {
      const next = list.slice()
      next[next.length - 1] = point
      return next
    }
    const next = [...list, point]
    return next.length > max ? next.slice(next.length - max) : next
  }

  function ingestValidatedTicks(payloads: ValidatedTickPayload[]) {
    if (!payloads.length) return

    let nextSeries = series.value.slice()
    let nextCandles = candles.value.slice()
    let nextActivity = activity.value.slice()
    let nextHeatmap = heatmap.value
    let newestTick: MetricPoint | null = null

    for (const payload of payloads) {
      const sameCandle = nextSeries.at(-1)?.t === payload.metrics.t
      nextSeries = upsertPoint(nextSeries, payload.metrics, MAX_SERIES)
      nextCandles = upsertPoint(nextCandles, payload.candle, MAX_CANDLES)

      if (!sameCandle) {
        nextActivity = [
          nextActivityItem(payload.metrics, dataSource.value),
          ...nextActivity,
        ].slice(0, MAX_ACTIVITY)
      }

      nextHeatmap = payload.heatmap
      newestTick = payload.metrics
    }

    series.value = nextSeries
    candles.value = nextCandles
    activity.value = nextActivity
    heatmap.value = nextHeatmap
    lastTickAt.value = newestTick?.t ?? lastTickAt.value
    kpis.value = selectTailLatency(nextSeries)
  }

  return {
    activity,
    activitySearch,
    activitySeverity,
    candles,
    connection,
    connectionLabel,
    dataSource,
    datasetVisibility,
    heatmap,
    ingestValidatedTicks,
    kpis,
    lastTickAt,
    latestPoint,
    liveState,
    mainChart,
    malformedCount,
    radarPoint,
    recordMalformed,
    series,
    setActivitySearch,
    setActivitySeverity,
    setConnection,
    setDataSource,
    setMainChart,
    setTheme,
    setTimeRange,
    streamMeta,
    streamSourceLabel,
    streamPaused,
    theme,
    timeRange,
    toggleDataset,
    togglePause,
    toggleTheme,
    visibleMetricKeys,
    windowedSeries,
  }
})

export { METRIC_KEYS, METRIC_META }
