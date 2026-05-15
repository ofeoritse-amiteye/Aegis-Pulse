import type { MetricPoint, StreamEnvelope } from '../types'
import { parseStreamMessage } from './schemas'

export type StreamMessageHandler = (envelope: StreamEnvelope) => void

export type StreamStatusHandler = (status: {
  connected: boolean
  attempt: number
  lastError?: string
}) => void

const HEARTBEAT_MS = 15000
const JITTER_MS = 120

/** Mock streaming transport with reconnect backoff and occasional malformed frames. */
export class StreamSimulator {
  private timer: ReturnType<typeof setInterval> | null = null
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null
  private attempt = 0
  private running = false
  private connected = false
  private readonly rngSeed: number
  private readonly onMessage: StreamMessageHandler
  private readonly onStatus: StreamStatusHandler
  private readonly options: {
    getPaused: () => boolean
    getDropRate: () => number
    getNow?: () => number
  }

  private walk = {
    latency: 42,
    throughput: 1200,
    err: 0.02,
    cpu: 38,
    mem: 54,
    fleet: 0.74,
    price: 100,
  }

  constructor(
    onMessage: StreamMessageHandler,
    onStatus: StreamStatusHandler,
    options: {
      getPaused: () => boolean
      getDropRate: () => number
      getNow?: () => number
    },
    seed = 1,
  ) {
    this.onMessage = onMessage
    this.onStatus = onStatus
    this.options = options
    this.rngSeed = seed
  }

  private now() {
    return this.options.getNow?.() ?? Date.now()
  }

  start() {
    if (this.running) return
    this.running = true
    this.scheduleConnect(0)
  }

  stop() {
    this.running = false
    this.clearTimers()
    this.setConnected(false)
  }

  private clearTimers() {
    if (this.timer) clearInterval(this.timer)
    if (this.heartbeatTimer) clearInterval(this.heartbeatTimer)
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer)
    this.timer = null
    this.heartbeatTimer = null
    this.reconnectTimer = null
  }

  private mulberry32(a: number) {
    return () => {
      let t = (a += 0x6d2b79f5)
      t = Math.imul(t ^ (t >>> 15), t | 1)
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
  }

  private scheduleConnect(delayMs: number) {
    if (!this.running) return
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer)
    this.reconnectTimer = setTimeout(() => this.openSocket(), delayMs)
  }

  private setConnected(next: boolean) {
    if (this.connected === next) return
    this.connected = next
    this.onStatus({
      connected: next,
      attempt: this.attempt,
    })
  }

  private openSocket() {
    if (!this.running) return
    this.onStatus({
      connected: false,
      attempt: this.attempt,
    })

    // Simulate handshake failure occasionally (diminishes after few attempts).
    const rand = this.mulberry32(this.rngSeed + this.attempt + 11)
    if (rand() < Math.max(0.09 - this.attempt * 0.012, 0.012)) {
      this.attempt += 1
      const backoff = Math.min(30000, 600 * 2 ** Math.min(this.attempt, 6))
      this.onStatus({
        connected: false,
        attempt: this.attempt,
        lastError: 'handshake_timeout',
      })
      this.scheduleConnect(backoff + Math.floor(rand() * JITTER_MS))
      return
    }

    this.attempt = 0
    this.setConnected(true)
    this.startLoops()
  }

  private startLoops() {
    this.clearTimers()
    const rand = this.mulberry32(this.rngSeed + this.now() % 9973)

    this.timer = setInterval(() => {
      if (!this.running || !this.connected) return
      if (this.options.getPaused()) return

      if (rand() < this.options.getDropRate()) {
        // Simulate flaky transport: skip tick occasionally.
        return
      }

      if (rand() < 0.02) {
        this.onMessageRaw('not-json')
        return
      }

      if (rand() < 0.015) {
        this.onMessageRaw(JSON.stringify({ v: 1, type: 'tick', payload: {} }))
        return
      }

      const tick = this.nextTick(rand)
      this.onMessageRaw(
        JSON.stringify({ v: 1, type: 'tick', payload: tick }),
      )
    }, 420)

    this.heartbeatTimer = setInterval(() => {
      if (!this.running || !this.connected) return
      this.onMessageRaw(
        JSON.stringify({ v: 1, type: 'heartbeat', payload: { t: this.now() } }),
      )
    }, HEARTBEAT_MS)
  }

  private onMessageRaw(raw: string) {
    const parsed = parseStreamMessage(raw)
    if (!parsed.ok) {
      this.onStatus({
        connected: this.connected,
        attempt: this.attempt,
        lastError: parsed.error,
      })
      return
    }
    this.onMessage(parsed.value)
  }

  private nextTick(rand: () => number) {
    const t = this.now()
    this.walk.latency = clamp(
      this.walk.latency + (rand() - 0.48) * 8,
      8,
      220,
    )
    this.walk.throughput = clamp(
      this.walk.throughput + (rand() - 0.5) * 140,
      200,
      9000,
    )
    this.walk.err = clamp(
      this.walk.err + (rand() - 0.52) * 0.006,
      0.0005,
      0.12,
    )
    this.walk.cpu = clamp(this.walk.cpu + (rand() - 0.5) * 6, 5, 98)
    this.walk.mem = clamp(this.walk.mem + (rand() - 0.5) * 4, 20, 96)
    this.walk.fleet = clamp(this.walk.fleet + (rand() - 0.5) * 0.03, 0.2, 1)

    const metrics: MetricPoint = {
      t,
      latency: this.walk.latency,
      throughput: this.walk.throughput,
      errorRate: this.walk.err * 100,
      cpu: this.walk.cpu,
      memory: this.walk.mem,
      fleetLoad: this.walk.fleet,
    }

    const drift = (rand() - 0.5) * 1.2
    this.walk.price = clamp(this.walk.price + drift, 60, 160)
    const o = this.walk.price
    const h = o + rand() * 2.4
    const l = o - rand() * 2.1
    const c = clamp(o + (rand() - 0.5) * 2.8, l, h)

    const candle = {
      t,
      o,
      h,
      l,
      c,
      v: Math.floor(this.walk.throughput * (0.08 + rand() * 0.04)),
    }

    const heatmap: number[][] = []
    for (let r = 0; r < 6; r++) {
      const row: number[] = []
      for (let cIdx = 0; cIdx < 8; cIdx++) {
        const base =
          metrics.cpu * 0.35 +
          metrics.memory * 0.25 +
          metrics.errorRate * 3.2 +
          rand() * 8
        row.push(clamp(base + (r + cIdx) * 1.4, 0, 100))
      }
      heatmap.push(row)
    }

    return { metrics, candle, heatmap }
  }
}

function clamp(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, n))
}
