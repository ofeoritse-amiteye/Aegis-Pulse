import { onMounted, onUnmounted } from 'vue'
import { parseTickPayload } from '../services/schemas'
import { BinanceMarketStream } from '../services/binanceMarketStream'
import { StreamSimulator } from '../services/streamSimulator'
import {
  getPublicSyncedTime,
  getPublicTimeResyncIntervalMs,
  syncPublicTime,
} from '../services/timeSync'
import type { StreamEnvelope } from '../types'
import type { ValidatedTickPayload } from '../types'
import { useDashboardStore } from '../stores/dashboard'

type StreamTransport = {
  start: () => void | Promise<void>
  stop: () => void
}

const useMockStream = import.meta.env.VITE_DATA_SOURCE === 'mock'

function createTransport(
  onEnvelope: (envelope: StreamEnvelope) => void,
  onStatus: (status: { connected: boolean; attempt: number; lastError?: string }) => void,
  getPaused: () => boolean,
): StreamTransport {
  if (useMockStream) {
    return new StreamSimulator(
      onEnvelope,
      onStatus,
      {
        getPaused,
        getDropRate: () => 0.03,
        getNow: getPublicSyncedTime,
      },
      7,
    )
  }

  return new BinanceMarketStream(onEnvelope, onStatus, {
    getPaused,
    getNow: getPublicSyncedTime,
  })
}

export function useStreamController() {
  const store = useDashboardStore()

  let transport: StreamTransport | null = null
  let cancelled = false
  let resyncId: number | undefined
  let frameId: number | undefined
  const pendingTicks: ValidatedTickPayload[] = []

  function flushTicks() {
    frameId = undefined
    if (!pendingTicks.length) return
    store.ingestValidatedTicks(pendingTicks.splice(0, pendingTicks.length))
  }

  function scheduleFlush() {
    if (frameId) return
    frameId = window.requestAnimationFrame(flushTicks)
  }

  function handleEnvelope(envelope: StreamEnvelope) {
    if (envelope.type === 'heartbeat' || envelope.type === 'snapshot') {
      return
    }
    const parsed = parseTickPayload(envelope.payload)
    if (!parsed.success) {
      store.recordMalformed()
      return
    }
    pendingTicks.push(parsed.data)
    scheduleFlush()
  }

  onMounted(() => {
    void (async () => {
      await syncPublicTime()
      if (cancelled) return

      store.setDataSource(useMockStream ? 'mock' : 'binance')

      transport = createTransport(
        handleEnvelope,
        ({ connected, attempt, lastError }) => {
          if (connected) {
            store.setConnection('open', { attempt: 0, lastError: undefined })
            return
          }
          if (lastError) {
            store.setConnection('error', { attempt, lastError })
            return
          }
          if (attempt > 0) {
            store.setConnection('reconnecting', { attempt, lastError: undefined })
            return
          }
          store.setConnection('connecting', { attempt: 0, lastError: undefined })
        },
        () => store.streamPaused,
      )

      store.setConnection('connecting', { attempt: 0 })
      await transport.start()
    })()

    resyncId = window.setInterval(() => {
      void syncPublicTime()
    }, getPublicTimeResyncIntervalMs())
  })

  onUnmounted(() => {
    cancelled = true
    if (frameId) {
      window.cancelAnimationFrame(frameId)
    }
    if (resyncId) {
      window.clearInterval(resyncId)
    }
    transport?.stop()
    transport = null
    store.setConnection('closed', { attempt: 0, lastError: undefined })
  })
}
