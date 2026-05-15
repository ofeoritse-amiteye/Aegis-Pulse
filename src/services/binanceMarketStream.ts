import type { StreamEnvelope } from '../types'
import {
  BINANCE_REST,
  BINANCE_WS,
  BINANCE_SYMBOL,
  buildHeatmapFromMetrics,
  mapKlineRowToTick,
  mapLiveKlineToTick,
  parseTicker24h,
  type MarketContext,
  type Ticker24h,
} from './marketDataMapper'
import type { MetricPoint } from '../types'

export type StreamMessageHandler = (envelope: StreamEnvelope) => void

export type StreamStatusHandler = (status: {
  connected: boolean
  attempt: number
  lastError?: string
}) => void

const HEARTBEAT_MS = 15_000
const TICKER_POLL_MS = 60_000
const MAX_BACKOFF_MS = 30_000

interface BinanceCombinedMessage {
  stream?: string
  data?: {
    e?: string
    k?: {
      t: number
      o: string
      h: string
      l: string
      c: string
      v: string
      q: string
      n: number
      x: boolean
    }
    T?: number
    p?: string
    q?: string
  }
}

/** Live market stream via Binance public REST + WebSocket (no API key). */
export class BinanceMarketStream {
  private ws: WebSocket | null = null
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null
  private tickerTimer: ReturnType<typeof setInterval> | null = null
  private tradePruneTimer: ReturnType<typeof setInterval> | null = null
  private attempt = 0
  private running = false
  private connected = false

  private readonly onMessage: StreamMessageHandler
  private readonly onStatus: StreamStatusHandler
  private readonly options: {
    getPaused: () => boolean
    getNow: () => number
  }

  private ticker24h: Ticker24h | null = null
  private recentMetrics: MetricPoint[] = []
  private tradeTimestamps: number[] = []
  private lastTradeAt: number | null = null
  private lastEmittedKlineStart: number | null = null

  constructor(
    onMessage: StreamMessageHandler,
    onStatus: StreamStatusHandler,
    options: {
      getPaused: () => boolean
      getNow: () => number
    },
  ) {
    this.onMessage = onMessage
    this.onStatus = onStatus
    this.options = options
  }

  async start() {
    if (this.running) return
    this.running = true
    this.onStatus({ connected: false, attempt: 0 })

    try {
      await this.bootstrapHistory()
      await this.fetch24hTicker()
    } catch (error) {
      const message = error instanceof Error ? error.message : 'bootstrap_failed'
      this.onStatus({ connected: false, attempt: 0, lastError: message })
    }

    this.tradePruneTimer = setInterval(() => this.pruneTrades(), 500)
    this.tickerTimer = setInterval(() => {
      void this.fetch24hTicker()
    }, TICKER_POLL_MS)
    this.heartbeatTimer = setInterval(() => {
      if (!this.connected) return
      this.onMessage({
        v: 1,
        type: 'heartbeat',
        payload: { t: this.options.getNow(), source: 'binance' },
      })
    }, HEARTBEAT_MS)

    this.connect()
  }

  stop() {
    this.running = false
    this.clearTimers()
    if (this.ws) {
      this.ws.onclose = null
      this.ws.close()
      this.ws = null
    }
    this.setConnected(false)
  }

  private clearTimers() {
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer)
    if (this.heartbeatTimer) clearInterval(this.heartbeatTimer)
    if (this.tickerTimer) clearInterval(this.tickerTimer)
    if (this.tradePruneTimer) clearInterval(this.tradePruneTimer)
    this.reconnectTimer = null
    this.heartbeatTimer = null
    this.tickerTimer = null
    this.tradePruneTimer = null
  }

  private context(): MarketContext {
    return {
      ticker24h: this.ticker24h,
      tradesInLastSecond: this.tradeTimestamps.length,
      lastTradeAt: this.lastTradeAt,
      now: this.options.getNow,
      recentMetrics: this.recentMetrics,
    }
  }

  private setConnected(next: boolean) {
    if (this.connected === next) return
    this.connected = next
    this.onStatus({
      connected: next,
      attempt: this.attempt,
    })
  }

  private pruneTrades() {
    const cutoff = this.options.getNow() - 1000
    this.tradeTimestamps = this.tradeTimestamps.filter((t) => t >= cutoff)
  }

  private async bootstrapHistory() {
    const url = `${BINANCE_REST}/klines?symbol=${BINANCE_SYMBOL}&interval=1m&limit=120`
    const res = await fetch(url)
    if (!res.ok) throw new Error(`klines_${res.status}`)

    const rows = (await res.json()) as unknown[][]
    const ticks: ReturnType<typeof mapKlineRowToTick>[] = []

    for (const row of rows) {
      const tick = mapKlineRowToTick(row, this.context())
      if (!tick) continue
      this.recentMetrics.push(tick.metrics)
      ticks.push(tick)
    }

    if (this.recentMetrics.length > 240) {
      this.recentMetrics = this.recentMetrics.slice(-240)
    }

    for (const tick of ticks) {
      if (this.options.getPaused()) break
      this.onMessage({ v: 1, type: 'tick', payload: tick })
    }
  }

  private async fetch24hTicker() {
    const url = `${BINANCE_REST}/ticker/24hr?symbol=${BINANCE_SYMBOL}`
    const res = await fetch(url)
    if (!res.ok) return
    const raw = (await res.json()) as Record<string, unknown>
    this.ticker24h = parseTicker24h(raw)
  }

  private scheduleReconnect() {
    if (!this.running) return
    this.setConnected(false)
    this.attempt += 1
    const backoff = Math.min(MAX_BACKOFF_MS, 600 * 2 ** Math.min(this.attempt, 6))
    this.onStatus({
      connected: false,
      attempt: this.attempt,
      lastError: 'ws_disconnected',
    })
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer)
    this.reconnectTimer = setTimeout(() => this.connect(), backoff)
  }

  private connect() {
    if (!this.running) return

    if (this.ws) {
      this.ws.onclose = null
      this.ws.close()
    }

    this.onStatus({
      connected: false,
      attempt: this.attempt,
    })

    try {
      this.ws = new WebSocket(BINANCE_WS)
    } catch {
      this.scheduleReconnect()
      return
    }

    this.ws.onopen = () => {
      this.attempt = 0
      this.setConnected(true)
    }

    this.ws.onmessage = (event) => {
      if (!this.running || this.options.getPaused()) return
      this.handleMessage(event.data)
    }

    this.ws.onerror = () => {
      this.onStatus({
        connected: this.connected,
        attempt: this.attempt,
        lastError: 'ws_error',
      })
    }

    this.ws.onclose = () => {
      this.ws = null
      if (this.running) this.scheduleReconnect()
    }
  }

  private handleMessage(raw: string) {
    let parsed: BinanceCombinedMessage
    try {
      parsed = JSON.parse(raw) as BinanceCombinedMessage
    } catch {
      this.onStatus({
        connected: this.connected,
        attempt: this.attempt,
        lastError: 'invalid_json',
      })
      return
    }

    const data = parsed.data
    if (!data?.e) return

    if (data.e === 'trade' && typeof data.T === 'number') {
      this.lastTradeAt = data.T
      this.tradeTimestamps.push(data.T)
      return
    }

    if (data.e !== 'kline' || !data.k) return

    const k = data.k
    const isSameCandle = this.lastEmittedKlineStart === k.t
    const metricsForHeatmap = isSameCandle
      ? this.recentMetrics.slice(0, -1)
      : this.recentMetrics

    const tick = mapLiveKlineToTick(
      {
        t: k.t,
        o: k.o,
        h: k.h,
        l: k.l,
        c: k.c,
        v: k.v,
        q: k.q,
        n: k.n,
      },
      {
        ...this.context(),
        recentMetrics: metricsForHeatmap,
      },
    )

    if (isSameCandle && this.recentMetrics.length > 0) {
      this.recentMetrics[this.recentMetrics.length - 1] = tick.metrics
    } else {
      this.lastEmittedKlineStart = k.t
      this.recentMetrics.push(tick.metrics)
      if (this.recentMetrics.length > 240) {
        this.recentMetrics = this.recentMetrics.slice(-240)
      }
    }

    this.onMessage({
      v: 1,
      type: 'tick',
      payload: {
        metrics: tick.metrics,
        candle: tick.candle,
        heatmap: buildHeatmapFromMetrics(this.recentMetrics),
      },
    })
  }
}
