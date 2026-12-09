// Regras de datas das recorrências. Sem dependências: usado no navegador (prévia) e no servidor.

export type Frequency = "weekly" | "monthly" | "yearly"

export interface RecurrenceRule {
  frequency: Frequency
  /** Dia do mês (monthly/yearly, 1-28) ou dia da semana (weekly, 0 = domingo). */
  day: number
  /** Mês 1-12, só para yearly. */
  month?: number
}

const DAY_MS = 86_400_000

function utc(y: number, m: number, d: number) {
  return new Date(Date.UTC(y, m, d))
}

export function toISODate(d: Date) {
  return d.toISOString().slice(0, 10)
}

export function parseISODate(iso: string) {
  const [y, m, d] = iso.split("-").map(Number)
  return utc(y, m - 1, d)
}

/** Primeira data da regra igual ou posterior a `from`. */
export function firstOccurrence(rule: RecurrenceRule, from: Date): Date {
  const y = from.getUTCFullYear()
  const m = from.getUTCMonth()

  if (rule.frequency === "weekly") {
    const diff = (rule.day - from.getUTCDay() + 7) % 7
    return new Date(from.getTime() + diff * DAY_MS)
  }

  if (rule.frequency === "yearly") {
    const month = (rule.month ?? 1) - 1
    const candidate = utc(y, month, rule.day)
    return candidate >= from ? candidate : utc(y + 1, month, rule.day)
  }

  const candidate = utc(y, m, rule.day)
  return candidate >= from ? candidate : utc(y, m + 1, rule.day)
}

/** Próxima data depois de `date`. */
export function nextOccurrence(rule: RecurrenceRule, date: Date): Date {
  if (rule.frequency === "weekly") return new Date(date.getTime() + 7 * DAY_MS)
  if (rule.frequency === "yearly") return utc(date.getUTCFullYear() + 1, date.getUTCMonth(), rule.day)
  return utc(date.getUTCFullYear(), date.getUTCMonth() + 1, rule.day)
}

/** Data anterior a `date` (inverso de nextOccurrence). */
export function previousOccurrence(rule: RecurrenceRule, date: Date): Date {
  if (rule.frequency === "weekly") return new Date(date.getTime() - 7 * DAY_MS)
  if (rule.frequency === "yearly") return utc(date.getUTCFullYear() - 1, date.getUTCMonth(), rule.day)
  return utc(date.getUTCFullYear(), date.getUTCMonth() - 1, rule.day)
}

/** Próximas `count` datas (ISO) a partir de `fromISO`, respeitando um limite de ocorrências. */
export function upcomingDates(rule: RecurrenceRule, fromISO: string, count: number, endAfter?: number | null) {
  const limit = endAfter ? Math.min(count, endAfter) : count
  const dates: string[] = []
  let d = firstOccurrence(rule, parseISODate(fromISO))
  for (let i = 0; i < limit; i++) {
    dates.push(toISODate(d))
    d = nextOccurrence(rule, d)
  }
  return dates
}
