export const MAX_AMOUNT = 99_999_999.99

export function isValidAmount(value: unknown, { allowZero = false } = {}): value is number {
  if (typeof value === "string" ? value.trim() === "" : typeof value !== "number") return false
  const n = Number(value)
  return Number.isFinite(n) && (allowZero ? n >= 0 : n > 0) && n <= MAX_AMOUNT
}

export function isValidText(value: unknown, max: number): value is string {
  return typeof value === "string" && value.trim().length > 0 && value.length <= max
}

export const NAME_MAX = 255
export const CATEGORY_MAX = 100

export const PAYMENT_TYPES = ["credit", "debit", "pix", "cash"] as const

export function isValidPaymentType(value: unknown): value is (typeof PAYMENT_TYPES)[number] {
  return typeof value === "string" && (PAYMENT_TYPES as readonly string[]).includes(value)
}

export function normalizePaymentType(value: unknown): unknown {
  return value === "credito" ? "credit" : value
}

export const MIN_YEAR = 2000
export const MAX_YEAR = 2100

export function isValidISODate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const [y, m, d] = value.split("-").map(Number)
  if (y < MIN_YEAR || y > MAX_YEAR) return false
  const date = new Date(Date.UTC(y, m - 1, d))
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d
}

export function isValidRecurrenceDate(value: unknown): value is string {
  if (!isValidISODate(value)) return false
  const t = Date.parse(value)
  const now = Date.now()
  return t >= now - 5 * 365 * 86_400_000 && t <= now + 10 * 365 * 86_400_000
}

export function isValidRuleDay(frequency: unknown, day: unknown): boolean {
  if (!Number.isInteger(day)) return false
  const n = day as number
  return frequency === "weekly" ? n >= 0 && n <= 6 : n >= 1 && n <= 28
}

export function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (c) => `\\${c}`)
}

export function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  if (value === null || value === undefined || (typeof value === "string" && value.trim() === "")) return fallback
  const n = Number(value)
  if (!Number.isFinite(n)) return fallback
  return Math.min(max, Math.max(min, Math.trunc(n)))
}
