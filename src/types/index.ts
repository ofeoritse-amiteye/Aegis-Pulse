export const METRIC_KEYS = [
  'latency',
  'throughput',
  'errorRate',
  'cpu',
  'memory',
  'fleetLoad',
] as const

export type MetricKey = (typeof METRIC_KEYS)[number]

export type TimeRangeId = '1m' | '5m' | '1h' | 'live'

export type MainChartVariant = 'line' | 'area' | 'bar'

export type Severity = 'info' | 'warn' | 'error' | 'critical'

export type ConnectionStatus =
  | 'connecting'
  | 'open'
  | 'reconnecting'
  | 'closed'
  | 'error'

export interface MetricPoint {
  t: number
  latency: number
  throughput: number
  errorRate: number
  cpu: number
  memory: number
  fleetLoad: number
}

export interface CandlePoint {
  t: number
  o: number
  h: number
  l: number
  c: number
  v: number
}

export interface ActivityItem {
  id: string
  ts: number
  severity: Severity
  source: string
  message: string
}

export interface StreamTickPayload {
  t: number
  metrics: MetricPoint
  candle: CandlePoint
  heatmap: number[][]
}

export interface ValidatedTickPayload {
  metrics: MetricPoint
  candle: CandlePoint
  heatmap: number[][]
}

export interface StreamEnvelope {
  v: 1
  type: 'tick' | 'snapshot' | 'heartbeat'
  payload: unknown
}

export interface DashboardSnapshot {
  kpis: {
    p99Latency: number
    rps: number
    errorBudget: number
    activeNodes: number
  }
}

export interface StreamMeta {
  attempt: number
  lastError?: string
}

export type TimeSyncSource = 'pending' | 'public' | 'local'
