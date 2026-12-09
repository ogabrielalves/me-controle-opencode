"use client"

import Link from "next/link"
import { formatToBRL } from "@/lib/currency"
import type { Expense } from "@/app/types/expenses"
import { categoryLabels, type CategoryKey } from "@/constants/categoryLabels"
import { TransactionAvatar } from "@/components/transaction-icon"

interface RecentTransactionsProps {
  expenses: Expense[]
}

const paymentTypeLabels: Record<string, string> = {
  credit: "Crédito",
  debit: "Débito",
  pix: "PIX",
  cash: "Dinheiro",
}

const WEEK = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"]
const MONTH_SHORT = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"]

function parts(date: string | Date) {
  const [y, m, d] = String(date).split("T")[0].split("-").map(Number)
  return { y, m: m - 1, d }
}

function dayKey(date: string | Date): string {
  const { y, m, d } = parts(date)
  return `${y}-${m}-${d}`
}

function startOfToday() {
  const t = new Date()
  return new Date(t.getFullYear(), t.getMonth(), t.getDate())
}

function dayLabel(date: string | Date): string {
  const { y, m, d } = parts(date)
  const dt = new Date(y, m, d)
  const today = startOfToday()
  const short = `${String(d).padStart(2, "0")} ${MONTH_SHORT[m]}`
  if (dt.getTime() === today.getTime()) return `Hoje · ${short}`
  return `${WEEK[dt.getDay()]} · ${short}`
}

function isFuture(date: string | Date) {
  const { y, m, d } = parts(date)
  return new Date(y, m, d).getTime() > startOfToday().getTime()
}

function signed(expense: Expense) {
  const amount = Number(expense.amount)
  return expense.type === "income" ? `+${formatToBRL(amount)}` : `−${formatToBRL(amount)}`
}

export function RecentTransactions({ expenses }: RecentTransactionsProps) {
  const recent = expenses
    .slice()
    .sort((a, b) => {
      const byDate = new Date(b.expense_date).getTime() - new Date(a.expense_date).getTime()
      return byDate !== 0 ? byDate : new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    })
    .slice(0, 10)

  const groups: Array<{ key: string; label: string; items: Expense[] }> = []
  for (const item of recent) {
    const key = dayKey(item.expense_date)
    const group = groups.find((g) => g.key === key)
    if (group) group.items.push(item)
    else groups.push({ key, label: dayLabel(item.expense_date), items: [item] })
  }

  return (
    <section aria-label="Extrato recente" className="mc-rise" style={{ animationDelay: "460ms" }}>
      <div className="rounded-t-[20px] bg-card px-[22px] pb-2 pt-[22px]">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3">
          <div className="flex items-center gap-3.5">
            <svg width="44" height="44" viewBox="0 0 44 44" aria-hidden="true" className="shrink-0">
              <rect width="44" height="44" rx="13" className="fill-foreground" />
              <path
                d="M14 10h16v24l-2.7-1.8-2.6 1.8-2.7-1.8-2.7 1.8-2.6-1.8L14 34z"
                fill="none"
                stroke="#CCFF00"
                strokeWidth="1.8"
                strokeLinejoin="round"
              />
              <path className="mc-draw" d="M18 16h8M18 20h8M18 24h5" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
            <div>
              <h2 className="m-0 text-[19px] font-semibold tracking-[-0.025em]">Extrato recente</h2>
              <p className="mt-[3px] text-[13px] text-muted-foreground">
                {recent.length > 0 ? `${recent.length} lançamentos mais recentes` : "Últimos lançamentos do período"}
              </p>
            </div>
          </div>
          <Link
            href="/transacoes"
            className="inline-flex min-h-11 items-center justify-center whitespace-nowrap rounded-full border border-input bg-card px-[18px] text-sm font-medium hover:bg-muted"
          >
            Ver extrato completo
          </Link>
        </div>

        {recent.length === 0 ? (
          <div className="flex h-[240px] items-center justify-center text-center">
            <div className="space-y-1.5">
              <p className="text-sm font-medium text-muted-foreground">Nenhuma transação encontrada</p>
              <p className="text-xs text-muted-foreground/70">Seus próximos lançamentos aparecerão aqui.</p>
            </div>
          </div>
        ) : (
          groups.map((group) => {
            const total = group.items.reduce(
              (sum, t) => sum + (t.type === "income" ? Number(t.amount) : -Number(t.amount)),
              0,
            )
            return (
              <div key={group.key}>
                <div className="flex items-baseline justify-between border-t border-dashed border-input pb-2 pt-4">
                  <span className="eyebrow text-foreground">{group.label}</span>
                  <span className="font-mono-num text-xs text-muted-foreground">
                    {total < 0 ? "−" : "+"}
                    {formatToBRL(Math.abs(total))}
                  </span>
                </div>
                {group.items.map((expense) => {
                  const isIncome = expense.type === "income"
                  const cat = categoryLabels[expense.category as CategoryKey] || expense.category
                  const pay = expense.payment_type
                    ? paymentTypeLabels[expense.payment_type] || expense.payment_type
                    : ""
                  return (
                    <div
                      key={expense.id}
                      className="row-hover -mx-2.5 grid grid-cols-[40px_minmax(0,1fr)_auto] items-center gap-3.5 rounded-xl px-2.5 py-2.5"
                    >
                      <TransactionAvatar name={expense.name} category={expense.category} className="h-10 w-10 rounded-xl" />
                      <span className="flex min-w-0 flex-col gap-1">
                        <span className="flex flex-wrap items-center gap-2">
                          <span className="truncate text-sm font-semibold">{expense.name}</span>
                          {isFuture(expense.expense_date) ? (
                            <span className="font-mono-num rounded-full border border-dashed border-foreground px-[7px] py-0.5 text-[11px]">
                              programado
                            </span>
                          ) : null}
                        </span>
                        <span className="truncate text-xs text-muted-foreground">
                          {cat}
                          {pay ? ` · ${pay}` : ""}
                        </span>
                      </span>
                      <span
                        className={`font-mono-num text-sm font-semibold ${isIncome ? "text-success" : "text-foreground"}`}
                      >
                        {signed(expense)}
                      </span>
                    </div>
                  )
                })}
              </div>
            )
          })
        )}
      </div>
      <div aria-hidden="true" className="receipt-edge" />
    </section>
  )
}
