import type { StreamEnvelope } from '../types'
import { z } from 'zod'

const MetricPointSchema = z.object({
  t: z.number().finite(),
  latency: z.number().finite(),
  throughput: z.number().finite(),
  errorRate: z.number().finite(),
  cpu: z.number().finite(),
  memory: z.number().finite(),
  fleetLoad: z.number().finite(),
})

const CandlePointSchema = z.object({
  t: z.number().finite(),
  o: z.number().finite(),
  h: z.number().finite(),
  l: z.number().finite(),
  c: z.number().finite(),
  v: z.number().finite(),
})

export const StreamEnvelopeSchema = z.object({
  v: z.literal(1),
  type: z.enum(['tick', 'snapshot', 'heartbeat']),
  payload: z.unknown(),
})

const TickPayloadSchema = z.object({
  metrics: MetricPointSchema,
  candle: CandlePointSchema,
  heatmap: z.array(z.array(z.number().finite())),
})

export function parseTickPayload(raw: unknown) {
  return TickPayloadSchema.safeParse(raw)
}

export function parseStreamMessage(raw: string): {
  ok: true
  value: StreamEnvelope
} | { ok: false; error: string } {
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return { ok: false, error: 'invalid_json' }
  }
  const env = StreamEnvelopeSchema.safeParse(parsed)
  if (!env.success) return { ok: false, error: 'schema_envelope' }
  return { ok: true, value: env.data }
}
