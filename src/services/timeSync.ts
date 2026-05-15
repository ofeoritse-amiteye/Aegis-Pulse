import type { TimeSyncSource } from '../types'

/** Wall clock aligned to World Time API (public JSON, CORS-enabled). */

const WORLD_TIME_UTC =
  'https://worldtimeapi.org/api/timezone/Etc/UTC' as const

const RESYNC_MS = 5 * 60 * 1000

let offsetMs = 0
let source: TimeSyncSource = 'pending'
let hadSuccessfulPublicSync = false

const listeners = new Set<() => void>()

function emit() {
  for (const fn of listeners) fn()
}

export function subscribePublicTimeSync(callback: () => void): () => void {
  listeners.add(callback)
  return () => {
    listeners.delete(callback)
  }
}

export function getPublicSyncedTime(): number {
  return Date.now() + offsetMs
}

export function getTimeSyncSource(): TimeSyncSource {
  return source
}

/**
 * Sets `offsetMs` so local monotonic clock matches Unix time from the API.
 * Falls back to local clock if the request fails (network/CORS/rate limit).
 */
export async function syncPublicTime(): Promise<void> {
  const t0 = Date.now()
  try {
    const ctrl = new AbortController()
    const t = setTimeout(() => ctrl.abort(), 10_000)
    const res = await fetch(WORLD_TIME_UTC, { signal: ctrl.signal })
    clearTimeout(t)
    if (!res.ok) throw new Error(String(res.status))

    const data = (await res.json()) as { unixtime?: number }
    if (typeof data.unixtime !== 'number') throw new Error('bad_payload')

    const t1 = Date.now()
    const serverMs = data.unixtime * 1000
    const midpoint = t0 + (t1 - t0) / 2
    offsetMs = serverMs - midpoint
    hadSuccessfulPublicSync = true
    source = 'public'
  } catch {
    if (!hadSuccessfulPublicSync) {
      offsetMs = 0
      source = 'local'
    }
  }
  emit()
}

export function getPublicTimeResyncIntervalMs(): number {
  return RESYNC_MS
}
