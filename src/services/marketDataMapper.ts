import type { CandlePoint, MetricPoint, ValidatedTickPayload } from '../types'

export const BINANCE_SYMBOL = 'BTCUSDT'
export const BINANCE_REST = 'https://api.binance.com/api/v3'
export const BINANCE_WS =
  'wss://stream.binance.com:9443/stream?streams=btcusdt@kline_1m/btcusdt@trade'

export interface Ticker24h {
  volume: number
  quoteVolume: number
  priceChangePercent: number
  high: number
  low: number
  lastPrice: number
}

export interface MarketContext {
  ticker24h: Ticker24h | null
  tradesInLastSecond: number
  lastTradeAt: number | null
  now: () => number
  recentMetrics: MetricPoint[]
}

function clamp(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, n))
}

export function buildHeatmapFromMetrics(recent: MetricPoint[]): number[][] {
  const keys: Array<keyof Pick<MetricPoint, 'latency' | 'throughput' | 'errorRate' | 'cpu' | 'memory' | 'fleetLoad'>> = [
    'latency',
    'throughput',
    'errorRate',
    'cpu',
    'memory',
    'fleetLoad',
  ]
  const cols = 8
  const slice = recent.slice(-cols)

  return keys.map((key) => {
    const values = slice.map((p) => p[key])
    const max = Math.max(...values, 1)
    const row = Array.from({ length: cols }, (_, i) => {
      const idx = i - (cols - values.length)
      if (idx < 0) return 0
      return clamp((values[idx]! / max) * 100, 0, 100)
    })
    return row
  })
}

export function mapOhlcvToMetrics(
  t: number,
  o: number,
  h: number,
  l: number,
  c: number,
  quoteVolume: number,
  tradeCount: number,
  ctx: MarketContext,
): MetricPoint {
  void tradeCount
  const open = o || c || 1
  const rangePct = ((h - l) / open) * 100
  const bodyPct = (Math.abs(c - o) / open) * 100

  const latency =
    ctx.lastTradeAt === null
      ? clamp(rangePct * 4, 12, 180)
      : clamp(ctx.now() - ctx.lastTradeAt, 8, 220)

  const throughput = clamp(quoteVolume / 1000, 200, 9000)

  const errorRate = clamp(
    ctx.ticker24h
      ? Math.abs(ctx.ticker24h.priceChangePercent)
      : bodyPct,
    0.05,
    12,
  )

  const cpu = clamp(rangePct * 2.2, 5, 98)
  const memBase = ctx.ticker24h?.quoteVolume ?? quoteVolume * 60
  const memory = clamp((quoteVolume / Math.max(memBase / 1440, 1)) * 100, 20, 96)
  const fleetLoad = clamp(ctx.tradesInLastSecond / 45, 0.2, 1)

  return {
    t,
    latency,
    throughput,
    errorRate,
    cpu,
    memory: memory,
    fleetLoad,
  }
}

export function mapKlineRowToTick(
  row: unknown[],
  ctx: MarketContext,
): ValidatedTickPayload | null {
  if (!Array.isArray(row) || row.length < 8) return null

  const t = Number(row[0])
  const o = Number(row[1])
  const h = Number(row[2])
  const l = Number(row[3])
  const c = Number(row[4])
  const v = Number(row[5])
  const quoteVolume = Number(row[7] ?? 0)
  const tradeCount = Number(row[8] ?? 0)

  if (![t, o, h, l, c].every(Number.isFinite)) return null

  const metrics = mapOhlcvToMetrics(t, o, h, l, c, quoteVolume, tradeCount, ctx)
  const candle: CandlePoint = { t, o, h, l, c, v }
  const recent = [...ctx.recentMetrics, metrics]
  const heatmap = buildHeatmapFromMetrics(recent)

  return { metrics, candle, heatmap }
}

export function mapLiveKlineToTick(
  k: {
    t: number
    o: string
    h: string
    l: string
    c: string
    v: string
    q: string
    n: number
  },
  ctx: MarketContext,
): ValidatedTickPayload {
  const o = Number(k.o)
  const h = Number(k.h)
  const l = Number(k.l)
  const c = Number(k.c)
  const v = Number(k.v)
  const quoteVolume = Number(k.q)
  const t = k.t

  const metrics = mapOhlcvToMetrics(t, o, h, l, c, quoteVolume, k.n, ctx)
  const candle: CandlePoint = { t, o, h, l, c, v }
  const recent = [...ctx.recentMetrics, metrics]
  const heatmap = buildHeatmapFromMetrics(recent)

  return { metrics, candle, heatmap }
}

export function parseTicker24h(raw: Record<string, unknown>): Ticker24h | null {
  const volume = Number(raw.volume)
  const quoteVolume = Number(raw.quoteVolume)
  const priceChangePercent = Number(raw.priceChangePercent)
  const high = Number(raw.highPrice)
  const low = Number(raw.lowPrice)
  const lastPrice = Number(raw.lastPrice)

  if (![volume, quoteVolume, priceChangePercent, high, low, lastPrice].every(Number.isFinite)) {
    return null
  }

  return { volume, quoteVolume, priceChangePercent, high, low, lastPrice }
}
