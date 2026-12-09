// Textos e cálculos de exibição das recorrências, compartilhados pela página e pelos modais.
import { firstOccurrence, nextOccurrence, parseISODate, toISODate, type RecurrenceRule } from "@/lib/recurrence"
import type { RecurringItem } from "@/lib/services/expense-service"

export const MONTHS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"]
export const WEEKDAYS = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"]
export const PAYMENT_LABELS: Record<string, string> = { pix: "PIX", credit: "Crédito", debit: "Débito", cash: "Dinheiro" }

export function brl(value: number) {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(value)
}

/** "09 nov" */
export function dm(iso: string) {
  const [, m, d] = iso.split("-").map(Number)
  return `${String(d).padStart(2, "0")} ${MONTHS[m - 1]}`
}

export function monthOf(iso: string) {
  return MONTHS[Number(iso.split("-")[1]) - 1]
}

export function ruleOf(r: RecurringItem): RecurrenceRule {
  return { frequency: r.frequency, day: r.day, month: r.month ?? undefined }
}

/** "Mensal · dia 09" */
export function freqShort(r: RecurringItem) {
  if (r.frequency === "weekly") return `Semanal · ${WEEKDAYS[r.day]}`
  if (r.frequency === "yearly") return `Anual · ${String(r.day).padStart(2, "0")}/${MONTHS[(r.month ?? 1) - 1]}`
  return `Mensal · dia ${String(r.day).padStart(2, "0")}`
}

export function periodUnit(r: RecurringItem) {
  return r.frequency === "weekly" ? "por semana" : r.frequency === "yearly" ? "por ano" : "por mês"
}

/** Quanto a recorrência pesa por mês (semanal ≈ 4,33 vezes; anual ÷ 12). */
export function monthlyWeight(r: RecurringItem) {
  return r.frequency === "weekly" ? r.amount * 4.33 : r.frequency === "yearly" ? r.amount / 12 : r.amount
}

/** Datas mostradas em "Próximas cobranças" de uma recorrência. */
export function timelineDatesFor(r: RecurringItem, today: string) {
  const rule = ruleOf(r)
  const remaining = r.endAfter === null ? 4 : Math.max(0, Math.min(4, r.endAfter - r.generatedCount))
  const count = r.status === "ativa" || r.status === "pausada" ? Math.max(1, remaining) : 4
  let d = r.status === "cancelada" ? firstOccurrence(rule, parseISODate(today)) : parseISODate(r.nextDate)
  const dates: string[] = []
  for (let i = 0; i < count; i++) {
    dates.push(toISODate(d))
    d = nextOccurrence(rule, d)
  }
  return dates
}
