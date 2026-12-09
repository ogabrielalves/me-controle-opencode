"use client"

import { useEffect, useMemo, useState, type ReactNode } from "react"
import Link from "next/link"
import { formatToBRL } from "@/lib/currency"
import { useAuth } from "@/lib/auth-context"
import { Expense } from "@/app/types/expenses"
import { fetchExpenses } from "@/lib/services/expense-service"
import { categoryLabels, CategoryKey } from "@/constants/categoryLabels"
import { CategoryIcon, categoryColor } from "@/components/category-icon"
import { TransactionAvatar } from "@/components/transaction-icon"
import { ReportsSkeleton } from "@/components/skeletons"

const MONTH_SHORT = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"]
const MONTH_LONG = [
  "janeiro",
  "fevereiro",
  "março",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
]

/** Arredonda para cima até um passo "redondo" (1, 1,5, 2, 2,5, 3, 4, 5, 6, 8, 10 × 10ⁿ). */
function niceCeil(value: number) {
  if (value <= 0) return 1000
  const pow = Math.pow(10, Math.floor(Math.log10(value)))
  const n = value / pow
  const step = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find((s) => n <= s) ?? 10
  return step * pow
}

function axisLabel(v: number) {
  if (v === 0) return "0"
  const abs = Math.abs(v)
  const text = abs >= 1000 ? `${+(abs / 1000).toFixed(1)}k`.replace(".", ",") : String(Math.round(abs))
  return v < 0 ? `−${text}` : text
}

function joinList(items: string[]) {
  if (items.length <= 1) return items.join("")
  return `${items.slice(0, -1).join(", ")} e ${items[items.length - 1]}`
}

function parseDay(date: string | Date) {
  const [y, m, d] = String(date).split("T")[0].split("-").map(Number)
  return { y, m: m - 1, d }
}

function Legend({ items }: { items: Array<{ label: string; className: string }> }) {
  return (
    <div className="flex gap-3.5 text-xs text-foreground/80">
      {items.map((i) => (
        <span key={i.label} className="inline-flex items-center gap-1.5">
          <span className={`h-2.5 w-2.5 rounded-[3px] ${i.className}`} />
          {i.label}
        </span>
      ))}
    </div>
  )
}

function Section({
  label,
  delay,
  children,
  className = "",
}: {
  label: string
  delay: number
  children: ReactNode
  className?: string
}) {
  return (
    <section
      aria-label={label}
      className={`mc-rise flex flex-col gap-3 rounded-[20px] border bg-card p-3.5 sm:gap-4 sm:p-[22px] ${className}`}
      style={{ animationDelay: `${delay}ms` }}
    >
      {children}
    </section>
  )
}

export function ReportsPage({ onBack }: { onBack?: () => void }) {
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear())
  const [transactions, setTransactions] = useState<Expense[]>([])
  const [isLoading, setIsLoading] = useState(true)

  const { user } = useAuth()
  const userId = user?.id
  const salary = Number(user?.salary || 0)

  useEffect(() => {
    const loadData = async () => {
      if (!userId) return

      setIsLoading(true)
      try {
        const data = await fetchExpenses(userId, selectedYear)
        setTransactions(data.expenses || [])
      } catch (error) {
        console.error("Erro ao carregar relatórios:", error)
      } finally {
        setIsLoading(false)
      }
    }

    loadData()
  }, [userId, selectedYear])

  const data = useMemo(() => {
    const yearly = transactions.filter((t) => parseDay(t.expense_date).y === selectedYear)
    const incomes = yearly.filter((t) => t.type === "income")
    const expenses = yearly.filter((t) => t.type === "expense")

    const totalIncome = incomes.reduce((s, t) => s + Number(t.amount || 0), 0)
    const totalExpense = expenses.reduce((s, t) => s + Number(t.amount || 0), 0)
    const fixedIncome = salary * 12
    const available = fixedIncome + totalIncome
    const balance = available - totalExpense

    const months = Array.from({ length: 12 }, (_, m) => {
      const inMonth = yearly.filter((t) => parseDay(t.expense_date).m === m)
      const extra = inMonth.filter((t) => t.type === "income").reduce((s, t) => s + Number(t.amount || 0), 0)
      const spent = inMonth.filter((t) => t.type === "expense").reduce((s, t) => s + Number(t.amount || 0), 0)
      const renda = salary + extra
      return { m, label: MONTH_SHORT[m], extra, renda, gasto: spent, saldo: renda - spent }
    })

    const byCat = expenses.reduce(
      (acc, t) => {
        acc[t.category] = (acc[t.category] || 0) + Number(t.amount || 0)
        return acc
      },
      {} as Record<string, number>,
    )
    const cats = Object.entries(byCat)
      .map(([category, amount]) => ({
        category,
        label: categoryLabels[category as CategoryKey] || category,
        amount,
        pct: totalExpense > 0 ? (amount / totalExpense) * 100 : 0,
      }))
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 8)

    const recent = yearly
      .slice()
      .sort((a, b) => new Date(b.expense_date).getTime() - new Date(a.expense_date).getTime())
      .slice(0, 8)

    return { totalIncome, totalExpense, fixedIncome, available, balance, months, cats, recent, count: yearly.length }
  }, [transactions, selectedYear, salary])

  const { months } = data

  // Escalas dos gráficos
  const flowUnit = niceCeil(Math.max(...months.map((m) => Math.max(m.renda, m.gasto)), 1) / 4)
  const flowTop = flowUnit * 4
  const posMax = Math.max(...months.map((m) => Math.max(m.saldo, 0)), 0)
  const negMax = Math.max(...months.map((m) => Math.max(-m.saldo, 0)), 0)
  const balUnit = niceCeil(Math.max(posMax / 3, negMax, 1))
  const balSpan = balUnit * 4

  const redMonths = months.filter((m) => m.gasto > 0 && m.saldo < 0)
  const firstSpend = months.find((m) => m.gasto > 0)
  const best = months.reduce((a, b) => (b.saldo > a.saldo ? b : a), months[0])
  const worst = months.reduce((a, b) => (b.saldo < a.saldo ? b : a), months[0])
  const spentShare = data.available > 0 ? Math.min(100, (data.totalExpense / data.available) * 100) : 0
  const leftShare = data.available > 0 ? Math.max(0, 100 - (data.totalExpense / data.available) * 100) : 0
  const money = (v: number) => `${v < 0 ? "−" : ""}R$ ${formatToBRL(Math.abs(v)).replace(/^R\$\s?/, "")}`

  const years = Array.from({ length: 5 }, (_, i) => new Date().getFullYear() - 2 + i)
  const canPrev = selectedYear > years[0]
  const canNext = selectedYear < years[years.length - 1]

  if (isLoading) {
    return <ReportsSkeleton />
  }

  const yearPill = (
    <div className="flex items-center rounded-full border border-input bg-card">
      <button
        type="button"
        onClick={() => canPrev && setSelectedYear((y) => y - 1)}
        disabled={!canPrev}
        aria-label="Ano anterior"
        className="grid h-9 w-9 place-items-center rounded-full hover:bg-muted disabled:opacity-40 sm:h-11 sm:w-11"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M15 6l-6 6 6 6" />
        </svg>
      </button>
      <span className="font-mono-num px-1.5 text-[13px] font-semibold sm:text-[15px]">{selectedYear}</span>
      <button
        type="button"
        onClick={() => canNext && setSelectedYear((y) => y + 1)}
        disabled={!canNext}
        aria-label="Próximo ano"
        className="grid h-9 w-9 place-items-center rounded-full hover:bg-muted disabled:opacity-40 sm:h-11 sm:w-11"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M9 6l6 6-6 6" />
        </svg>
      </button>
    </div>
  )

  return (
    <div className="mx-auto flex w-full min-w-0 max-w-[1240px] flex-col gap-3.5 sm:gap-5">
      {/* Cabeçalho */}
      <header className="mc-rise flex items-center gap-3 sm:flex-wrap sm:items-end sm:justify-between sm:gap-4">
        {onBack ? (
          <button
            type="button"
            onClick={onBack}
            aria-label="Voltar"
            className="grid h-11 w-11 flex-none place-items-center rounded-full border border-input bg-card hover:bg-muted md:hidden"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M19 12H5M11 6l-6 6 6 6" />
            </svg>
          </button>
        ) : null}
        <div className="min-w-0 flex-1 sm:flex-none">
          <div className="eyebrow text-[10px] sm:text-[11px]">Performance anual</div>
          <h1 className="mt-0.5 text-[26px] font-semibold leading-none tracking-[-0.04em] sm:mt-2 sm:text-[clamp(30px,4vw,44px)] sm:leading-[1.02]">
            Relatórios
          </h1>
          <p className="mt-2 hidden text-sm text-muted-foreground sm:block">
            Entradas, gastos e saldo de <span className="font-mono-num text-foreground">{selectedYear}</span>, mês a mês.
          </p>
        </div>
        {yearPill}
      </header>

      {/* Resumo do ano */}
      <section
        aria-label="Resumo do ano"
        className="mc-rise flex flex-wrap overflow-hidden rounded-[24px] bg-[#111311] text-white"
        style={{ animationDelay: "60ms" }}
      >
        <div className="flex flex-[1_1_360px] items-center gap-6 border-b border-white/10 p-5 sm:border-b-0 sm:border-r sm:px-7 sm:py-[26px]">
          <svg
            width="132"
            height="132"
            viewBox="0 0 132 132"
            role="img"
            aria-label={`${Math.round(spentShare)}% do disponível foi gasto`}
            className="hidden flex-none sm:block"
          >
            <circle cx="66" cy="66" r="54" fill="none" stroke="rgba(255,255,255,.1)" strokeWidth="14" />
            <circle
              className="mc-ring"
              cx="66"
              cy="66"
              r="54"
              fill="none"
              stroke="#FFB09C"
              strokeWidth="14"
              strokeDasharray={`${(spentShare / 100) * 339.3} 339.3`}
              strokeLinecap="round"
              transform="rotate(-90 66 66)"
            />
            <circle cx="66" cy="66" r="38" fill="#CCFF00" />
            <text x="66" y="64" textAnchor="middle" fontFamily="Geist Mono, monospace" fontSize="20" fontWeight="700" fill="#111311">
              {Math.round(leftShare)}%
            </text>
            <text x="66" y="80" textAnchor="middle" fontFamily="Geist, sans-serif" fontSize="10" fontWeight="500" fill="#111311">
              sobrou
            </text>
          </svg>
          <div className="flex min-w-0 flex-col gap-1.5 sm:gap-2.5">
            <span className="eyebrow !text-[#A9AEA4] text-[10px] sm:text-[11px]">Saldo do ano</span>
            <span
              className={`font-mono-num text-[26px] font-semibold leading-none tracking-[-0.05em] sm:text-[40px] ${data.balance >= 0 ? "text-lime" : "text-[#FFB09C]"}`}
            >
              {money(data.balance)}
            </span>
            <span className="text-xs leading-[1.45] text-[#A9AEA4] sm:text-[13px]">
              <span className="sm:hidden">
                <span className="font-mono-num text-[#FFB09C]">{Math.round(spentShare)}%</span> do disponível foi gasto
              </span>
              <span className="hidden sm:inline">
                De <span className="font-mono-num text-white">{money(data.available)}</span> disponíveis,{" "}
                <span className="font-mono-num text-[#FFB09C]">{Math.round(spentShare)}%</span> foi gasto.
              </span>
            </span>
          </div>
        </div>

        <div className="grid flex-[1_1_520px] grid-cols-2 sm:grid-cols-[repeat(auto-fit,minmax(150px,1fr))]">
          {[
            { label: "Renda fixa", value: money(data.fixedIncome), sub: "salário × 12 meses", cls: "" },
            {
              label: "Entradas extras",
              value: money(data.totalIncome),
              sub: data.totalIncome > 0 ? "lançadas no ano" : "nenhuma no ano",
              cls: "text-[#B9F0C9]",
            },
            { label: "Gastos", value: money(data.totalExpense), sub: "total desembolsado", cls: "text-[#FFB09C]" },
            {
              label: "Média / mês",
              value: money(data.totalExpense / 12),
              sub: `${data.count} transações`,
              cls: "",
            },
          ].map((c, i) => (
            <div
              key={c.label}
              className={`flex flex-col gap-1.5 border-b border-white/10 px-[18px] py-3.5 sm:gap-2 sm:px-[22px] sm:py-[22px] ${
                i % 2 === 0 ? "border-r" : ""
              } ${i < 3 ? "sm:border-r" : ""}`}
            >
              <span className="eyebrow !text-[#A9AEA4] !text-[9px] sm:!text-[11px]">{c.label}</span>
              <span className={`font-mono-num whitespace-nowrap text-[15px] font-semibold sm:text-[clamp(15px,1.3vw,20px)] ${c.cls}`}>{c.value}</span>
              <span className="hidden text-xs text-[#A9AEA4] sm:block">{c.sub}</span>
            </div>
          ))}
        </div>
      </section>

      {/* Fluxo e saldo mensal */}
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,520px),1fr))] gap-3.5 sm:gap-5">
        <Section label="Fluxo mensal" delay={120}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="m-0 text-[17px] font-semibold tracking-[-0.02em] sm:text-[19px] sm:tracking-[-0.025em]">
                Fluxo mensal
              </h2>
              <p className="mt-1 hidden text-[13px] text-muted-foreground sm:block">O que entrou contra o que saiu</p>
            </div>
            <Legend
              items={[
                { label: "Entradas", className: "bg-lime shadow-[inset_0_0_0_1px_#111311]" },
                { label: "Gastos", className: "bg-foreground" },
              ]}
            />
          </div>

          <div className="grid grid-cols-[44px_1fr] gap-2 max-sm:grid-cols-1">
            <div className="font-mono-num hidden h-[240px] flex-col justify-between text-right text-[10px] text-muted-foreground sm:flex">
              {[4, 3, 2, 1, 0].map((i) => (
                <span key={i}>{axisLabel(flowUnit * i)}</span>
              ))}
            </div>
            <div
              className="relative h-[180px] border-b border-[#C8C8BE] dark:border-border sm:h-[240px]"
              style={{
                background:
                  "repeating-linear-gradient(to bottom, hsl(var(--border) / .7) 0, hsl(var(--border) / .7) 1px, transparent 1px, transparent 25%)",
              }}
            >
              <div className="absolute inset-0 grid grid-cols-12 gap-0.5 sm:gap-1">
                {months.map((m, i) => (
                  <div
                    key={m.m}
                    className="col-hover relative flex items-end justify-center gap-px rounded-lg px-0.5 sm:gap-[3px]"
                    title={`${m.label}: entrou ${money(m.renda)} · saiu ${money(m.gasto)}`}
                  >
                    <span
                      className="mc-up w-[45%] max-w-[14px] rounded-t bg-lime shadow-[inset_0_0_0_1px_#111311]"
                      style={{ height: `${(m.renda / flowTop) * 100}%`, animationDelay: `${i * 50}ms` }}
                    />
                    <span
                      className="mc-up w-[45%] max-w-[14px] rounded-t bg-foreground"
                      style={{ height: `${(m.gasto / flowTop) * 100}%`, animationDelay: `${i * 50 + 120}ms` }}
                    />
                  </div>
                ))}
              </div>
            </div>
            <span className="max-sm:hidden" />
            <div className="grid grid-cols-12 gap-0.5 sm:gap-1">
              {months.map((m) => (
                <span key={m.m} className="font-mono-num text-center text-[9px] text-muted-foreground sm:text-[10px]">
                  <span className="sm:hidden">{m.label[0]}</span>
                  <span className="hidden sm:inline">{m.label}</span>
                </span>
              ))}
            </div>
          </div>

          <p className="m-0 hidden rounded-xl bg-[#F7F7F2] px-3.5 py-3 text-[13px] leading-normal text-foreground/80 dark:bg-muted sm:block">
            {!firstSpend ? (
              <>Nenhum gasto lançado em {selectedYear} até agora.</>
            ) : (
              <>
                Os gastos começaram em <strong className="font-semibold">{MONTH_LONG[firstSpend.m]}</strong>
                {redMonths.length > 0 ? (
                  <>
                    {" "}
                    e passaram da renda em{" "}
                    <strong className="font-semibold">{joinList(redMonths.map((m) => MONTH_LONG[m.m]))}</strong>.
                  </>
                ) : (
                  <> e nunca passaram da renda.</>
                )}
              </>
            )}
          </p>
        </Section>

        <Section label="Saldo mensal" delay={160}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="m-0 text-[17px] font-semibold tracking-[-0.02em] sm:text-[19px] sm:tracking-[-0.025em]">
                Saldo mensal
              </h2>
              <p className="mt-1 text-xs text-muted-foreground sm:text-[13px]">
                <span className="sm:hidden">Quanto sobrou ou faltou</span>
                <span className="hidden sm:inline">Quanto sobrou ou faltou em cada mês</span>
              </p>
            </div>
            <Legend
              items={[
                { label: "Sobrou", className: "bg-lime shadow-[inset_0_0_0_1px_#111311]" },
                { label: "Faltou", className: "bg-[#E0573A]" },
              ]}
            />
          </div>

          <div className="grid grid-cols-[44px_1fr] gap-2 max-sm:grid-cols-1">
            <div className="font-mono-num hidden h-[240px] flex-col justify-between text-right text-[10px] text-muted-foreground sm:flex">
              {[3, 2, 1, 0, -1].map((i) => (
                <span key={i}>{axisLabel(balUnit * i)}</span>
              ))}
            </div>
            <div
              className="relative h-[180px] sm:h-[240px]"
              style={{
                background:
                  "repeating-linear-gradient(to bottom, hsl(var(--border) / .7) 0, hsl(var(--border) / .7) 1px, transparent 1px, transparent 25%)",
              }}
            >
              <div className="absolute inset-x-0 top-[75%] h-[1.5px] bg-foreground" />
              <div className="absolute inset-0 grid grid-cols-12 gap-0.5 sm:gap-1">
                {months.map((m, i) => {
                  const h = `${(Math.abs(m.saldo) / balSpan) * 100}%`
                  const sign = m.saldo < 0 ? "−" : "+"
                  return (
                    <div
                      key={m.m}
                      className="col-hover relative rounded-lg"
                      title={`${m.label}: ${sign}${money(Math.abs(m.saldo))}`}
                    >
                      {m.saldo >= 0 ? (
                        <span
                          className="mc-up absolute bottom-1/4 left-[15%] right-[15%] rounded-t-[5px] bg-lime shadow-[inset_0_0_0_1px_#111311] sm:left-[22%] sm:right-[22%]"
                          style={{ height: h, animationDelay: `${i * 50}ms` }}
                        />
                      ) : (
                        <span
                          className="mc-down absolute left-[15%] right-[15%] top-[75%] rounded-b-[5px] bg-[#E0573A] sm:left-[22%] sm:right-[22%]"
                          style={{ height: h, animationDelay: `${i * 50}ms` }}
                        />
                      )}
                    </div>
                  )
                })}
              </div>
            </div>
            <span className="max-sm:hidden" />
            <div className="grid grid-cols-12 gap-0.5 sm:gap-1">
              {months.map((m) => (
                <span
                  key={m.m}
                  className={`font-mono-num text-center text-[9px] sm:text-[10px] ${m.saldo < 0 && m.gasto > 0 ? "font-semibold text-[#A3301A] dark:text-destructive" : "text-muted-foreground"}`}
                >
                  <span className="sm:hidden">{m.label[0]}</span>
                  <span className="hidden sm:inline">{m.label}</span>
                </span>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 sm:gap-2">
            <div className="flex flex-col gap-1 rounded-xl bg-[#F1FFC2] p-2.5 text-[#111311] dark:bg-lime/15 dark:text-foreground sm:p-3">
              <span className="eyebrow !text-[9px] !text-[#3A3D37] dark:!text-muted-foreground sm:!text-[10px]">Melhor mês</span>
              <span className="font-mono-num whitespace-nowrap text-[13px] font-semibold sm:text-[clamp(12px,1.05vw,15px)]">
                {best.label} · {best.saldo >= 0 ? "+" : "−"}
                {money(Math.abs(best.saldo))}
              </span>
            </div>
            <div className="flex flex-col gap-1 rounded-xl bg-[#FBE6E0] p-2.5 dark:bg-destructive/15 sm:p-3">
              <span className="eyebrow !text-[9px] !text-[#3A3D37] dark:!text-muted-foreground sm:!text-[10px]">Pior mês</span>
              <span className="font-mono-num whitespace-nowrap text-[13px] font-semibold text-[#A3301A] dark:text-destructive sm:text-[clamp(12px,1.05vw,15px)]">
                {worst.label} · {worst.saldo >= 0 ? "+" : "−"}
                {money(Math.abs(worst.saldo))}
              </span>
            </div>
            <div className="hidden flex-col gap-1 rounded-xl bg-[#F7F7F2] p-3 dark:bg-muted sm:flex">
              <span className="eyebrow !text-[10px] !text-[#3A3D37] dark:!text-muted-foreground">No vermelho</span>
              <span className="font-mono-num text-[15px] font-semibold">
                {redMonths.length} {redMonths.length === 1 ? "mês" : "meses"}
              </span>
            </div>
          </div>
        </Section>
      </div>

      {/* Categorias e últimos lançamentos */}
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,460px),1fr))] items-start gap-3.5 sm:gap-5">
        <Section label="Gastos por categoria" delay={200}>
          <div>
            <h2 className="m-0 text-[17px] font-semibold tracking-[-0.02em] sm:text-[19px] sm:tracking-[-0.025em]">
              Gastos por categoria
            </h2>
            <p className="mt-1 text-xs text-muted-foreground sm:text-[13px]">
              Onde foram os <span className="font-mono-num text-foreground">{money(data.totalExpense)}</span> do ano
            </p>
          </div>

          {data.cats.length === 0 ? (
            <p className="m-0 py-8 text-center text-sm text-muted-foreground">Nenhum gasto lançado neste ano.</p>
          ) : (
            <>
              <div className="flex h-3.5 gap-0.5 sm:h-[18px] sm:gap-[3px]" role="img" aria-label="Composição anual dos gastos por categoria">
                {data.cats.map((c, i) => (
                  <div
                    key={c.category}
                    className="mc-grow rounded"
                    style={{ width: `${c.pct}%`, background: categoryColor(c.category), animationDelay: `${300 + i * 80}ms` }}
                  />
                ))}
                <div className="flex-1 rounded bg-border" />
              </div>
              <ol className="m-0 flex list-none flex-col p-0">
                {data.cats.map((c, i) => (
                  <li
                    key={c.category}
                    className="row-hover -mx-2 grid grid-cols-[34px_minmax(0,1fr)_auto] items-center gap-x-3 rounded-xl px-2 py-2 sm:grid-cols-[26px_36px_minmax(0,1fr)_auto] sm:py-2.5"
                  >
                    <span className="font-mono-num hidden text-xs text-muted-foreground/80 sm:block">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <CategoryIcon category={c.category} className="h-[34px] w-[34px] sm:h-9 sm:w-9" />
                    <span className="flex min-w-0 flex-col gap-1.5">
                      <span className="truncate text-sm font-semibold">{c.label}</span>
                      <span className="h-1 overflow-hidden rounded-full bg-muted">
                        <span
                          className="mc-grow block h-full rounded-full"
                          style={{
                            width: `${(c.pct / data.cats[0].pct) * 100}%`,
                            background: categoryColor(c.category),
                            animationDelay: `${300 + i * 80}ms`,
                          }}
                        />
                      </span>
                    </span>
                    <span className="flex flex-col items-end gap-1">
                      <span className="font-mono-num text-[13px] font-semibold sm:text-sm">{money(c.amount)}</span>
                      <span className="font-mono-num text-[10px] text-muted-foreground sm:text-[11px]">
                        {c.pct.toFixed(1).replace(".", ",")}% do ano
                      </span>
                    </span>
                  </li>
                ))}
              </ol>
            </>
          )}
        </Section>

        <section aria-label="Últimos lançamentos" className="mc-rise" style={{ animationDelay: "240ms" }}>
          <div className="rounded-t-[20px] bg-card px-4 pb-1.5 pt-[18px] sm:px-[22px] sm:pb-2 sm:pt-[22px]">
            <div className="flex items-center justify-between gap-3 pb-2">
              <div>
                <h2 className="m-0 text-[17px] font-semibold tracking-[-0.02em] sm:text-[19px] sm:tracking-[-0.025em]">
                  Últimos lançamentos
                </h2>
                <p className="mt-1 hidden text-[13px] text-muted-foreground sm:block">Mais recentes de {selectedYear}</p>
              </div>
              <Link href="/transacoes" className="inline-flex min-h-11 items-center text-[13px] font-medium hover:underline">
                <span className="sm:hidden">Ver tudo →</span>
                <span className="hidden sm:inline">Ver extrato →</span>
              </Link>
            </div>
            {data.recent.length === 0 ? (
              <p className="m-0 py-8 text-center text-sm text-muted-foreground">Nenhum lançamento neste ano.</p>
            ) : (
              data.recent.map((t) => {
                const p = parseDay(t.expense_date)
                const date = `${String(p.d).padStart(2, "0")}/${String(p.m + 1).padStart(2, "0")}/${p.y}`
                const isIncome = t.type === "income"
                return (
                  <div
                    key={t.id}
                    className="row-hover -mx-2.5 grid grid-cols-[38px_minmax(0,1fr)_auto] items-center gap-3 rounded-xl border-t border-dashed border-border px-2.5 py-2.5 sm:grid-cols-[40px_minmax(0,1fr)_auto] sm:gap-3.5"
                  >
                    <TransactionAvatar name={t.name} category={t.category} className="h-[38px] w-[38px] rounded-[11px] sm:h-10 sm:w-10 sm:rounded-xl" />
                    <span className="flex min-w-0 flex-col gap-1">
                      <span className="truncate text-sm font-semibold">{t.name}</span>
                      <span className="text-[11px] text-muted-foreground sm:text-xs">
                        {categoryLabels[t.category as CategoryKey] || t.category} · {date}
                      </span>
                    </span>
                    <span className={`font-mono-num text-[13px] font-semibold sm:text-sm ${isIncome ? "text-success" : ""}`}>
                      {isIncome ? "+" : "−"}
                      {money(Number(t.amount))}
                    </span>
                  </div>
                )
              })
            )}
          </div>
          <div aria-hidden="true" className="receipt-edge" />
        </section>
      </div>

      {/* Disponível no ano */}
      <section
        aria-label="Disponível anual"
        className="mc-rise flex flex-wrap items-center gap-3 rounded-2xl border border-[#D9F27A] bg-[#F1FFC2] p-3.5 text-[#111311] dark:border-lime/30 dark:bg-lime/10 dark:text-foreground sm:gap-4 sm:rounded-[18px] sm:px-[22px] sm:py-[18px]"
        style={{ animationDelay: "280ms" }}
      >
        <svg width="44" height="44" viewBox="0 0 44 44" aria-hidden="true" className="hidden flex-none sm:block">
          <rect width="44" height="44" rx="13" fill="#111311" />
          <path
            className="mc-draw"
            d="M10 30l8-8 6 5 10-12M28 15h6v6"
            fill="none"
            stroke="#CCFF00"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        <div className="flex flex-[1_1_160px] flex-col gap-0.5 sm:flex-[1_1_260px]">
          <span className="eyebrow !text-[10px] !text-[#3A3D37] dark:!text-muted-foreground sm:!text-[11px]">
            Disponível no ano
          </span>
          <span className="font-mono-num text-lg font-semibold tracking-[-0.03em] sm:mt-1 sm:text-2xl">
            {money(data.available)}
          </span>
        </div>
        <span
          className={`inline-flex items-center gap-2 rounded-full px-3.5 py-2 text-[13px] font-semibold ${
            data.balance >= 0 ? "bg-[#111311] text-lime" : "bg-[#A3301A] text-white"
          }`}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d={data.balance >= 0 ? "M5 12l5 5 9-10" : "M6 6l12 12M18 6L6 18"} />
          </svg>
          {data.balance >= 0 ? "Ano fechando no positivo" : "Ano fechando no negativo"}
        </span>
      </section>
    </div>
  )
}
