import { onMounted, onUnmounted } from 'vue'
import { parseTickPayload } from '../services/schemas'
import { StreamSimulator } from '../services/streamSimulator'
import {
  getPublicSyncedTime,
  getPublicTimeResyncIntervalMs,
  syncPublicTime,
} from '../services/timeSync'
import type { ValidatedTickPayload } from '../types'
import { useDashboardStore } from '../stores/dashboard'

export function useStreamController() {
  const store = useDashboardStore()

  let simulator: StreamSimulator | null = null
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

  onMounted(() => {
    void (async () => {
      await syncPublicTime()
      if (cancelled) return

      simulator = new StreamSimulator(
        (envelope) => {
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
        },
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
        {
          getPaused: () => store.streamPaused,
          getDropRate: () => 0.03,
          getNow: getPublicSyncedTime,
        },
        7,
      )

      store.setConnection('connecting', { attempt: 0 })
      simulator.start()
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
    simulator?.stop()
    simulator = null
    store.setConnection('closed', { attempt: 0, lastError: undefined })
  })
}
