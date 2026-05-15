/** Strip angle brackets to avoid accidental HTML injection in feeds. */
export function sanitizeText(input: unknown, maxLen = 400): string {
  const raw = typeof input === 'string' ? input : String(input ?? '')
  return raw.replace(/[<>]/g, '').slice(0, maxLen)
}

export function safeNumber(input: unknown, fallback = 0): number {
  const n = typeof input === 'number' ? input : Number(input)
  return Number.isFinite(n) ? n : fallback
}
