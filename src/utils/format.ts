import { LIVE_WINDOW_MS } from '../constants/dashboard'
import type { MetricKey } from '../types'
import { METRIC_META } from '../constants/dashboard'

const compactFormatter = new Intl.NumberFormat(undefined, {
  notation: 'compact',
  maximumFractionDigits: 1,
})

const wholeFormatter = new Intl.NumberFormat(undefined, {
  maximumFractionDigits: 0,
})

export function formatCompactNumber(value: number) {
  return compactFormatter.format(value)
}

export function formatInteger(value: number) {
  return wholeFormatter.format(value)
}

export function formatLatency(value: number) {
  return `${formatInteger(value)} ms`
}

export function formatPercent(value: number, fractionDigits = 0) {
  return `${value.toFixed(fractionDigits)}%`
}

export function formatMetricValue(key: MetricKey, value: number) {
  switch (METRIC_META[key].formatter) {
    case 'ms':
      return formatLatency(value)
    case 'compact':
      return formatCompactNumber(value)
    case 'percentSmall':
      return formatPercent(value, 2)
    default:
      return formatPercent(value)
  }
}

export function formatChartTime(ts: number) {
  return new Intl.DateTimeFormat(undefined, {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(new Date(ts))
}

export function formatFeedTimestamp(ts: number) {
  try {
    return new Intl.DateTimeFormat(undefined, {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      fractionalSecondDigits: 3,
    }).format(new Date(ts))
  } catch {
    return new Date(ts).toISOString()
  }
}

export function formatClockDate(ts: number) {
  return new Intl.DateTimeFormat(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(ts))
}

export function formatClockTime(ts: number) {
  return new Intl.DateTimeFormat(undefined, {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(new Date(ts))
}

export function formatTimeRangeLabel(range: 'live' | '1m' | '5m' | '1h') {
  if (range === 'live') {
    return `Rolling ${Math.floor(LIVE_WINDOW_MS / 60_000)} minute window`
  }
  return range === '1h'
    ? 'Last 1 hour'
    : range === '5m'
      ? 'Last 5 minutes'
      : 'Last 1 minute'
}

export function formatRelativeTick(ts: number | null, now = Date.now()) {
  if (!ts) return 'Awaiting first frame'
  const delta = Math.max(0, now - ts)
  if (delta < 1_000) return 'Moments ago'
  if (delta < 60_000) return `${Math.round(delta / 1_000)}s ago`
  return `${Math.round(delta / 60_000)}m ago`
}
