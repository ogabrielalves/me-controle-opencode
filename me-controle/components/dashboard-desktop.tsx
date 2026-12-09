"use client"

import { useMemo } from "react"
import Link from "next/link"
import { formatToBRL } from "@/lib/currency"
import type { Expense } from "@/app/types/expenses"
import { categoryLabels, type CategoryKey } from "@/constants/categoryLabels"
import { CategoryIcon, categoryColor } from "@/components/category-icon"
import { TransactionAvatar } from "@/components/transaction-icon"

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
const MONTH_SHORT = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"]
const PAY: Record<string, string> = { credit: "Crédito", debit: "Débito", pix: "PIX", cash: "Dinheiro" }

export type Totals = {
  income: number
  expenses: number
  fixed: number
  available: number
  balance: number
  count: number
}

function niceCeil(value: number) {
  if (value <= 0) return 1000
  const pow = Math.pow(10, Math.floor(Math.log10(value)))
  const n = value / pow
  const step = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find((s) => n <= s) ?? 10
  return step * pow
}

function axisLabel(v: number) {
  if (v === 0) return "0"
  return v >= 1000 ? `${+(v / 1000).toFixed(1)}k`.replace(".", ",") : String(Math.round(v))
}

const rs0 = (v: number) => `R$ ${Math.round(v).toLocaleString("pt-BR")}`
const rs = (v: number) => `${v < 0 ? "−" : ""}${formatToBRL(Math.abs(v))}`

function pctDelta(cur: number, prev: number) {
  if (!Number.isFinite(cur) || !Number.isFinite(prev) || prev === 0) return null
  return ((cur - prev) / Math.abs(prev)) * 100
}
const fmtPct = (v: number) => Math.abs(v).toFixed(1).replace(".", ",")

function parseDay(date: string | Date) {
  const [y, m, d] = String(date).split("T")[0].split("-").map(Number)
  return { y, m: m - 1, d }
}

/** Pontos da mini-curva (96×32) a partir de uma série de valores. */
function spark(series: number[]) {
  const n = 10
  const pts = Array.from({ length: n }, (_, i) => series[Math.round((i / (n - 1)) * (series.length - 1))] ?? 0)
  const min = Math.min(...pts)
  const max = Math.max(...pts)
  const range = max - min
  const ys = pts.map((v) => (range === 0 ? 28 : 28 - ((v - min) / range) * 22))
  const line = ys.map((y, i) => `${i ? "L" : "M"}${((i * 96) / (n - 1)).toFixed(1)} ${y.toFixed(1)}`).join(" ")
  return { line, area: `${line} L96 32 L0 32Z` }
}

type KpiArt = "saldo" | "entrada" | "gasto" | "trans"

function KpiArtwork({ art }: { art: KpiArt }) {
  if (art === "saldo") {
    return (
      <svg width="34" height="34" viewBox="0 0 32 32" aria-hidden="true">
        <path d="M7 10l12-4.5 2.5 4.5" fill="#fff" stroke="#111311" strokeWidth="1.5" strokeLinejoin="round" />
        <rect x="3.5" y="9.5" width="24" height="17" rx="4" fill="#111311" />
        <path d="M6.5 13.5h9" stroke="#5D6159" strokeWidth="1.4" strokeLinecap="round" />
        <rect className="mc-clasp" x="19.5" y="14.5" width="10" height="7" rx="3.5" fill="#CCFF00" stroke="#111311" strokeWidth="1.5" />
        <circle cx="23" cy="18" r="1.4" fill="#111311" />
        <circle cx="8" cy="22.5" r="2.6" fill="#E0573A" stroke="#111311" strokeWidth="1" />
        <path d="M6.8 22.5h2.4" stroke="#fff" strokeWidth="1.1" strokeLinecap="round" />
      </svg>
    )
  }
  if (art === "entrada") {
    return (
      <svg width="34" height="34" viewBox="0 0 32 32" aria-hidden="true">
        <g className="mc-coindrop">
          <circle cx="16" cy="11" r="6.5" fill="#CCFF00" stroke="#111311" strokeWidth="1.5" />
          <path d="M16 14.2V8.2M13.6 10.4L16 8l2.4 2.4" fill="none" stroke="#111311" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </g>
        <path d="M4 21h24v4.5a2.5 2.5 0 0 1-2.5 2.5h-19A2.5 2.5 0 0 1 4 25.5z" fill="#1E7A3C" stroke="#111311" strokeWidth="1.5" strokeLinejoin="round" />
        <rect x="10" y="20" width="12" height="2.6" rx="1.3" fill="#111311" />
        <path d="M7 25h3" stroke="#B9F0C9" strokeWidth="1.4" strokeLinecap="round" />
      </svg>
    )
  }
  if (art === "gasto") {
    return (
      <svg width="34" height="34" viewBox="0 0 32 32" aria-hidden="true">
        <rect x="5" y="3" width="22" height="4" rx="2" fill="#111311" />
        <g className="mc-printr">
          <path d="M8 5h16v22l-2.7-1.8-2.6 1.8-2.7-1.8-2.7 1.8-2.6-1.8L8 27z" fill="#fff" stroke="#111311" strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M11.5 10h9M11.5 13.5h9M11.5 17h5" stroke="#111311" strokeWidth="1.4" strokeLinecap="round" />
          <rect x="11.5" y="19.8" width="9" height="2.8" rx="1.4" fill="#E0573A" />
        </g>
      </svg>
    )
  }
  return (
    <svg width="34" height="34" viewBox="0 0 32 32" aria-hidden="true">
      <g className="mc-swap">
        <rect x="3" y="6" width="19" height="13" rx="3" fill="#111311" />
        <rect x="6" y="9.5" width="4.5" height="3.4" rx=".9" fill="#D9BF73" />
        <path d="M6 15.5h8" stroke="#5D6159" strokeWidth="1.3" strokeLinecap="round" strokeDasharray="2 1.2" />
      </g>
      <g className="mc-swap2">
        <rect x="10" y="13" width="19" height="13" rx="3" fill="#CCFF00" stroke="#111311" strokeWidth="1.5" />
        <path d="M14 19.5h7M24 17.5l2 2-2 2" fill="none" stroke="#111311" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    </svg>
  )
}

function Kpi({
  label,
  value,
  valueClass,
  art,
  tileClass,
  delta,
  deltaClass,
  series,
  delay,
}: {
  label: string
  value: string
  valueClass?: string
  art: KpiArt
  tileClass: string
  delta: string
  deltaClass: string
  series: number[]
  delay: number
}) {
  const sp = spark(series)
  return (
    <article
      className="card-soft kpi mc-rise grid grid-cols-[48px_minmax(0,1fr)] gap-3.5 rounded-[20px] border bg-card p-[18px]"
      style={{ animationDelay: `${delay}ms` }}
    >
      <span className={`grid h-12 w-12 place-items-center rounded-[14px] ${tileClass}`}>
        <KpiArtwork art={art} />
      </span>
      <div className="flex min-w-0 flex-col gap-1.5">
        <span className="text-[13px] font-medium text-foreground/80">{label}</span>
        <span className={`font-mono-num whitespace-nowrap text-2xl font-semibold tracking-[-0.045em] ${valueClass ?? ""}`}>{value}</span>
        <div className="mt-0.5 flex items-end justify-between gap-2">
          <span className={`font-mono-num inline-flex items-center gap-1 whitespace-nowrap rounded-full px-[7px] py-[3px] text-[11px] font-semibold ${deltaClass}`}>
            {delta}
          </span>
          <svg width="96" height="32" viewBox="0 0 96 32" aria-hidden="true" className="flex-none">
            <path d={sp.area} fill="#CCFF00" opacity=".35" />
            <path className="mc-draw-xl stroke-foreground" d={sp.line} fill="none" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
      </div>
    </article>
  )
}

export function DashboardDesktop({
  userName,
  transactions,
  prevTransactions,
  current,
  previous,
  salary,
  selectedMonth,
  selectedYear,
  onMonthChange,
  onYearChange,
  onAddExpense,
  onConfigureSalary,
  onGoToReports,
  onCategoryClick,
}: {
  userName?: string
  transactions: Expense[]
  prevTransactions: Expense[]
  current: Totals
  previous: Totals
  salary: number
  selectedMonth: number
  selectedYear: number
  onMonthChange?: (m: number) => void
  onYearChange?: (y: number) => void
  onAddExpense?: () => void
  onConfigureSalary?: () => void
  onGoToReports?: () => void
  onCategoryClick?: (category: string) => void
}) {
  void prevTransactions
  const now = new Date()
  const isCurrent = now.getFullYear() === selectedYear && now.getMonth() === selectedMonth
  const isFutureMonth =
    selectedYear > now.getFullYear() || (selectedYear === now.getFullYear() && selectedMonth > now.getMonth())
  const todayDay = isCurrent ? now.getDate() : isFutureMonth ? 0 : new Date(selectedYear, selectedMonth + 1, 0).getDate()
  const days = new Date(selectedYear, selectedMonth + 1, 0).getDate()

  const firstName = (userName || "").trim().split(/\s+/)[0]
  const hour = now.getHours()
  const greeting = hour < 12 ? "Bom dia" : hour < 18 ? "Boa tarde" : "Boa noite"

  const years = Array.from({ length: 5 }, (_, i) => now.getFullYear() - 2 + i)

  const d = useMemo(() => {
    const exp = Array.from({ length: days }, () => 0)
    const inc = Array.from({ length: days }, () => 0)
    const cnt = Array.from({ length: days }, () => 0)
    for (const t of transactions) {
      const p = parseDay(t.expense_date)
      if (p.y !== selectedYear || p.m !== selectedMonth || p.d < 1 || p.d > days) continue
      cnt[p.d - 1] += 1
      if (t.type === "expense") exp[p.d - 1] += Number(t.amount || 0)
      else inc[p.d - 1] += Number(t.amount || 0)
    }
    const cum = (arr: number[]) => arr.reduce<number[]>((a, v, i) => (a.push((a[i - 1] ?? 0) + v), a), [])
    return { exp, inc, cnt, cumExp: cum(exp), cumInc: cum(inc), cumCnt: cum(cnt) }
  }, [transactions, days, selectedMonth, selectedYear])

  // ----- KPIs -----
  const balanceSeries = d.cumExp.map((v, i) => salary + d.cumInc[i] - v)
  const expDelta = pctDelta(current.expenses, previous.expenses)
  const cntDelta = pctDelta(current.count, previous.count)
  const incDelta = pctDelta(current.income, previous.income)

  const pill = {
    red: "bg-[#FBE6E0] text-[#A3301A] dark:bg-destructive/15 dark:text-destructive",
    green: "bg-[#E3F3E8] text-[#17612F] dark:bg-success/15 dark:text-success",
    gray: "bg-muted text-foreground/80",
  }

  // ----- Gasto acumulado -----
  const cumAll = d.cumExp
  const maxCum = Math.max(...cumAll, 0)
  const unit = niceCeil(maxCum / 4)
  const top = unit * 4
  const X = (day: number) => (days === 1 ? 0 : ((day - 1) / (days - 1)) * 600)
  const Y = (v: number) => 230 - (v / top) * 220
  const lastReal = todayDay
  const realPts = Array.from({ length: lastReal }, (_, i) => [X(i + 1), Y(cumAll[i])] as const)
  const progPts = Array.from({ length: Math.max(0, days - lastReal + 1) }, (_, i) => {
    const day = lastReal + i
    return [X(Math.max(day, 1)), Y(cumAll[Math.max(day, 1) - 1])] as const
  })
  const line = (pts: ReadonlyArray<readonly [number, number]>) =>
    pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ")
  const realLine = realPts.length ? line(realPts) : ""
  const realArea = realPts.length
    ? `${realLine} L${realPts[realPts.length - 1][0].toFixed(1)} 230 L${realPts[0][0].toFixed(1)} 230Z`
    : ""
  const hasProg = lastReal < days && cumAll[days - 1] > (cumAll[Math.max(lastReal, 1) - 1] ?? 0)
  const progLine = progPts.length > 1 ? line(progPts) : ""
  const todayPt = realPts.length ? realPts[realPts.length - 1] : null
  const endValue = cumAll[days - 1] ?? 0
  const endY = Y(endValue)
  const lastProgDay = (() => {
    for (let day = days; day > lastReal; day--) if (d.exp[day - 1] > 0) return day
    return days
  })()
  const xTicks = [1, 5, 10, 15, 20, 25, 30].filter((t) => t <= days)
  if (xTicks[xTicks.length - 1] !== days) xTicks.push(days)

  // ----- Por categoria -----
  const totalExp = current.expenses
  const byCat = transactions
    .filter((t) => t.type === "expense")
    .reduce(
      (acc, t) => {
        acc[t.category] = (acc[t.category] || 0) + Number(t.amount || 0)
        return acc
      },
      {} as Record<string, number>,
    )
  const cats = Object.entries(byCat)
    .map(([key, amount]) => ({
      key,
      amount,
      name: categoryLabels[key as CategoryKey] || key,
      pct: totalExp > 0 ? (amount / totalExp) * 100 : 0,
    }))
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 6)

  // ----- Atividade recente -----
  const todayKey = now.getFullYear() * 10000 + (now.getMonth() + 1) * 100 + now.getDate()
  const keyOf = (t: Expense) => {
    const p = parseDay(t.expense_date)
    return p.y * 10000 + (p.m + 1) * 100 + p.d
  }
  const past = transactions
    .filter((t) => keyOf(t) <= todayKey)
    .sort((a, b) => keyOf(b) - keyOf(a) || new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    .slice(0, 4)
  const upcoming = transactions
    .filter((t) => keyOf(t) > todayKey)
    .sort((a, b) => keyOf(a) - keyOf(b))
    .slice(0, 2)

  const whenLabel = (t: Expense) => {
    const p = parseDay(t.expense_date)
    const k = keyOf(t)
    const yest = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1)
    const yk = yest.getFullYear() * 10000 + (yest.getMonth() + 1) * 100 + yest.getDate()
    const day = k === todayKey ? "Hoje" : k === yk ? "Ontem" : `${p.d} ${MONTH_SHORT[p.m]}`
    const pay = t.payment_type ? PAY[t.payment_type] || t.payment_type : ""
    return pay ? `${day} · ${pay}` : day
  }

  const activity = [...past, ...upcoming].map((t) => {
    const inst = String(t.name).match(/\(?\b(\d+)\s*\/\s*(\d+)\b\)?/)
    const base = inst ? String(t.name).replace(inst[0], "").trim() : String(t.name)
    const k = keyOf(t)
    const isFuture = k > todayKey
    const isIncome = t.type === "income"
    let title = base
    let status = "Pago"
    let cls = pill.green
    let border = "border-transparent"
    if (inst) {
      title = `${base} · parcela ${inst[1]} de ${inst[2]}`
      status = "Parcela"
      cls = "bg-[#F1FFC2] text-[#111311] dark:bg-lime/15 dark:text-foreground"
      border = "border-[#D9F27A] dark:border-lime/30"
    } else if (isFuture) {
      title = `${base} agendado`
      status = "Programado"
      cls = "bg-card text-foreground"
      border = "border-dashed border-foreground"
    } else if (k === todayKey) {
      title = isIncome ? `${base} recebido` : `${base} lançado`
      status = isIncome ? "Recebido" : "Pago"
    } else {
      title = isIncome ? `${base} recebido` : `${base} pago`
      status = isIncome ? "Recebido" : "Pago"
    }
    return {
      id: t.id,
      t,
      title,
      status,
      cls,
      border,
      when: whenLabel(t),
      amount: `${isIncome ? "+" : "−"}${formatToBRL(Number(t.amount))}`,
      isIncome,
    }
  })

  // ----- Fixo × variável -----
  const fixed = current.fixed
  const variable = Math.max(0, current.expenses - fixed)
  const fixedShare = current.expenses > 0 ? (fixed / current.expenses) * 100 : 0

  const dateLine = isCurrent ? (
    <>
      {MONTH_LONG[selectedMonth].replace(/^./, (c) => c.toUpperCase())} de {selectedYear} · dia{" "}
      <span className="font-mono-num text-foreground">{now.getDate()}</span> de{" "}
      <span className="font-mono-num text-foreground">{days}</span>
    </>
  ) : (
    <>
      {MONTH_LONG[selectedMonth].replace(/^./, (c) => c.toUpperCase())} de {selectedYear}
    </>
  )

  return (
    <div className="flex w-full min-w-0 flex-col gap-5">
      {/* Saudação */}
      <header className="mc-rise flex flex-wrap items-end justify-between gap-[18px] pt-1.5">
        <div>
          <p className="m-0 text-[15px] text-foreground/80">
            {greeting}
            {firstName ? `, ${firstName},` : ","}
          </p>
          <h1 className="mt-1 text-[clamp(28px,3.4vw,38px)] font-bold leading-[1.08] tracking-[-0.04em]">
            Controle o mês.{" "}
            <span className="bg-[linear-gradient(transparent_58%,#CCFF00_58%,#CCFF00_92%,transparent_92%)] text-foreground dark:text-foreground">
              Feche no positivo.
            </span>
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">{dateLine}</p>
        </div>
        <button
          type="button"
          onClick={onAddExpense}
          className="inline-flex min-h-12 items-center justify-center gap-2.5 whitespace-nowrap rounded-[14px] border border-[#111311] bg-[#CCFF00] pl-[18px] pr-[22px] text-sm font-semibold text-[#111311] shadow-[0_3px_0_#111311] transition-[transform,box-shadow,background-color] hover:translate-y-px hover:bg-[#BFF000] hover:shadow-[0_2px_0_#111311]"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true">
            <path d="M12 5v14M5 12h14" />
          </svg>
          Nova transação
        </button>
      </header>

      {/* Indicadores */}
      <section aria-label="Indicadores do mês" className="grid grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-4">
        <Kpi
          label="Saldo do mês"
          value={`${current.balance < 0 ? "−" : ""}${formatToBRL(Math.abs(current.balance))}`}
          valueClass={current.balance < 0 ? "text-[#A3301A] dark:text-destructive" : ""}
          art="saldo"
          tileClass={current.balance < 0 ? "bg-[#FBE6E0]" : "bg-[#E3F3E8]"}
          delta={current.balance < 0 ? "▼ déficit" : "▲ sobrou"}
          deltaClass={current.balance < 0 ? pill.red : pill.green}
          series={balanceSeries}
          delay={60}
        />
        <Kpi
          label="Entradas"
          value={formatToBRL(current.income)}
          art="entrada"
          tileClass="bg-[#E3F3E8]"
          delta={current.income === 0 ? "— sem renda" : incDelta === null ? "▲ nova" : `${incDelta >= 0 ? "▲" : "▼"} ${fmtPct(incDelta)}%`}
          deltaClass={current.income === 0 ? pill.gray : incDelta !== null && incDelta < 0 ? pill.red : pill.green}
          series={d.cumInc}
          delay={110}
        />
        <Kpi
          label="Gastos"
          value={formatToBRL(current.expenses)}
          art="gasto"
          tileClass="bg-[#F1FFC2]"
          delta={expDelta === null ? "— sem base" : `${expDelta >= 0 ? "▲" : "▼"} ${fmtPct(expDelta)}%`}
          deltaClass={expDelta === null ? pill.gray : expDelta >= 0 ? pill.red : pill.green}
          series={d.cumExp}
          delay={160}
        />
        <Kpi
          label="Transações"
          value={String(current.count)}
          art="trans"
          tileClass="bg-[#F2F2EC]"
          delta={cntDelta === null ? "— sem base" : `${cntDelta >= 0 ? "▲" : "▼"} ${fmtPct(cntDelta)}%`}
          deltaClass={cntDelta === null ? pill.gray : cntDelta >= 0 ? pill.red : pill.green}
          series={d.cumCnt}
          delay={210}
        />
      </section>

      {/* Gasto acumulado + Por categoria */}
      <div className="flex flex-wrap items-stretch gap-4">
        <section
          aria-label="Gasto acumulado"
          className="card-soft mc-rise flex min-w-0 flex-[1.75_1_520px] flex-col gap-3.5 rounded-[20px] border bg-card px-[22px] pb-[18px] pt-[22px]"
          style={{ animationDelay: "220ms" }}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="m-0 text-[17px] font-semibold tracking-[-0.02em]">Gasto acumulado</h2>
              <p className="mt-[3px] text-xs text-muted-foreground">
                Quanto já saiu até cada dia de {MONTH_LONG[selectedMonth]}
              </p>
            </div>
            <div className="flex items-center gap-3.5">
              <span className="flex gap-3 text-xs text-foreground/80">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-[3px] w-3.5 rounded-sm bg-foreground" />
                  Realizado
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-0 w-3.5 border-t-2 border-dashed border-muted-foreground/70" />
                  Programado
                </span>
              </span>
              <span className="flex gap-1.5">
                <select
                  aria-label="Mês"
                  value={selectedMonth}
                  onChange={(e) => onMonthChange?.(Number(e.target.value))}
                  className="h-10 cursor-pointer rounded-[10px] border border-input bg-card px-3 text-[13px] font-medium capitalize text-foreground"
                >
                  {MONTH_LONG.map((m, i) => (
                    <option key={m} value={i}>
                      {m.replace(/^./, (c) => c.toUpperCase())}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Ano"
                  value={selectedYear}
                  onChange={(e) => onYearChange?.(Number(e.target.value))}
                  className="font-mono-num h-10 cursor-pointer rounded-[10px] border border-input bg-card px-3 text-[13px] font-medium text-foreground"
                >
                  {years.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </span>
            </div>
          </div>

          {maxCum === 0 ? (
            <div className="grid h-[250px] place-items-center text-center text-sm text-muted-foreground">
              Nenhum gasto lançado em {MONTH_LONG[selectedMonth]} ainda.
            </div>
          ) : (
            <div className="grid grid-cols-[40px_minmax(0,1fr)] gap-2">
              <div className="font-mono-num flex h-[250px] flex-col justify-between py-[4px] pb-2.5 text-right text-[10px] text-muted-foreground">
                {[4, 3, 2, 1, 0].map((i) => (
                  <span key={i}>{axisLabel(unit * i)}</span>
                ))}
              </div>
              <div className="relative h-[250px]">
                <svg
                  width="100%"
                  height="250"
                  viewBox="0 0 600 250"
                  preserveAspectRatio="none"
                  role="img"
                  aria-label={`Gasto acumulado: ${rs0(cumAll[Math.max(lastReal, 1) - 1] ?? 0)} até hoje${hasProg ? `, chegando a ${rs0(endValue)} com os programados` : ""}`}
                  className="block overflow-visible"
                >
                  <g strokeWidth="1" vectorEffect="non-scaling-stroke" className="stroke-border">
                    <path d="M0 10H600M0 65H600M0 120H600M0 175H600" strokeDasharray="3 4" />
                    <path d="M0 230H600" stroke="#C8C8BE" />
                  </g>
                  {realArea ? <path className="mc-fade" d={`${realArea}`} fill="#CCFF00" opacity=".45" /> : null}
                  {realLine ? (
                    <path
                      className="mc-draw-xl stroke-foreground"
                      d={realLine}
                      fill="none"
                      strokeWidth="2.4"
                      strokeLinejoin="round"
                      vectorEffect="non-scaling-stroke"
                    />
                  ) : null}
                  {hasProg && progLine ? (
                    <path
                      className="mc-fade"
                      d={progLine}
                      fill="none"
                      stroke="#8A8E85"
                      strokeWidth="2"
                      strokeDasharray="6 6"
                      vectorEffect="non-scaling-stroke"
                    />
                  ) : null}
                  {todayPt && isCurrent ? (
                    <path
                      d={`M${todayPt[0].toFixed(1)} ${todayPt[1].toFixed(1)}V230`}
                      className="stroke-foreground"
                      strokeWidth="1"
                      strokeDasharray="2 3"
                      vectorEffect="non-scaling-stroke"
                    />
                  ) : null}
                </svg>
                {todayPt ? (
                  <span
                    className="mc-fade absolute box-border h-3 w-3 rounded-full border-[2.5px] border-foreground bg-[#CCFF00]"
                    style={{ left: `${(todayPt[0] / 600) * 100}%`, top: `${todayPt[1]}px`, margin: "-6px 0 0 -6px" }}
                    aria-hidden="true"
                  />
                ) : null}
                {hasProg ? (
                  <span
                    className="mc-fade absolute box-border h-2.5 w-2.5 rounded-full border-2 border-dashed border-muted-foreground bg-card"
                    style={{ left: `${(X(lastProgDay) / 600) * 100}%`, top: `${Y(cumAll[lastProgDay - 1])}px`, margin: "-5px 0 0 -5px" }}
                    aria-hidden="true"
                  />
                ) : null}
                {todayPt && isCurrent ? (
                  <div
                    className="mc-fade absolute whitespace-nowrap rounded-[10px] bg-[#111311] px-2.5 py-1.5 text-center text-white"
                    style={{
                      left: `${(todayPt[0] / 600) * 100}%`,
                      top: `${Math.max(2, todayPt[1] - 50)}px`,
                      transform: "translate(-50%, 0)",
                    }}
                  >
                    <div className="font-mono-num text-[13px] font-semibold text-[#CCFF00]">
                      {rs0(cumAll[Math.max(lastReal, 1) - 1] ?? 0)}
                    </div>
                    <div className="text-[10px] text-[#A9AEA4]">
                      hoje · {now.getDate()} {MONTH_SHORT[selectedMonth]}
                    </div>
                  </div>
                ) : null}
                {hasProg ? (
                  <div
                    className="mc-fade absolute right-0 text-right text-[11px] text-muted-foreground"
                    style={{ top: `${Math.min(endY + 8, 190)}px` }}
                  >
                    <span className="font-mono-num font-semibold text-foreground">{rs0(endValue)}</span>
                    <br />
                    previsto em {days} {MONTH_SHORT[selectedMonth]}
                  </div>
                ) : null}
              </div>
              <span />
              <div className="font-mono-num flex justify-between text-[10px] text-muted-foreground">
                {xTicks.map((t) => (
                  <span key={t}>{t}</span>
                ))}
              </div>
            </div>
          )}
        </section>

        <section
          aria-label="Para onde foi o dinheiro"
          className="card-soft mc-rise flex min-w-0 flex-[1_1_300px] flex-col gap-1.5 rounded-[20px] border bg-card p-[22px]"
          style={{ animationDelay: "260ms" }}
        >
          <div className="mb-1.5 flex items-center justify-between gap-3">
            <h2 className="m-0 text-[17px] font-semibold tracking-[-0.02em]">Por categoria</h2>
            <button type="button" onClick={onGoToReports} className="mc-link">
              Ver tudo
            </button>
          </div>
          {cats.length === 0 ? (
            <p className="m-0 py-10 text-center text-sm text-muted-foreground">Nenhum gasto no período.</p>
          ) : (
            cats.map((c, i) => (
              <button
                key={c.key}
                type="button"
                onClick={() => onCategoryClick?.(c.key)}
                className="row-hover -mx-2 grid w-[calc(100%+16px)] grid-cols-[40px_minmax(0,1fr)_110px] items-center gap-3 rounded-xl px-2 py-[9px] text-left"
              >
                <CategoryIcon category={c.key} className="h-10 w-10 rounded-xl" />
                <span className="flex min-w-0 flex-col gap-[3px]">
                  <span className="truncate text-sm font-semibold">{c.name}</span>
                  <span className="font-mono-num text-[11px] text-muted-foreground">{formatToBRL(c.amount)}</span>
                </span>
                <span className="flex flex-col gap-[7px]">
                  <span className="font-mono-num text-[13px] font-semibold">
                    {c.pct >= 10 ? Math.round(c.pct) : c.pct.toFixed(1).replace(".", ",")}%
                  </span>
                  <span className="h-1.5 overflow-hidden rounded-full bg-muted">
                    <span
                      className="mc-grow block h-full rounded-full"
                      style={{
                        width: `${Math.max((c.pct / (cats[0].pct || 1)) * 100, 3)}%`,
                        background: categoryColor(c.key),
                        animationDelay: `${400 + i * 90}ms`,
                      }}
                    />
                  </span>
                </span>
              </button>
            ))
          )}
        </section>
      </div>

      {/* Atividade recente + Fixo × variável */}
      <div className="flex flex-wrap items-stretch gap-4">
        <section
          aria-label="Atividade recente"
          className="card-soft mc-rise flex min-w-0 flex-[1.75_1_520px] flex-col gap-1 rounded-[20px] border bg-card p-[22px]"
          style={{ animationDelay: "300ms" }}
        >
          <div className="mb-1.5 flex items-center justify-between gap-3">
            <h2 className="m-0 text-[17px] font-semibold tracking-[-0.02em]">Atividade recente</h2>
            <Link href="/transacoes" className="mc-link">
              Ver extrato
            </Link>
          </div>
          {activity.length === 0 && salary > 0 ? (
            <p className="m-0 py-10 text-center text-sm text-muted-foreground">Nenhuma atividade neste mês.</p>
          ) : null}
          {activity.map((a) => (
            <Link
              key={a.id}
              href="/transacoes"
              className="row-hover -mx-2 grid grid-cols-[38px_minmax(0,1fr)_auto_auto] items-center gap-3.5 rounded-xl px-2 py-2.5 text-foreground no-underline"
            >
              <TransactionAvatar name={a.t.name} category={a.t.category} className="h-[38px] w-[38px] rounded-[11px]" />
              <span className="flex min-w-0 flex-col gap-[3px]">
                <span className="truncate text-sm font-semibold">{a.title}</span>
                <span className="text-xs text-muted-foreground">{a.when}</span>
              </span>
              <span className={`font-mono-num text-right text-[13px] font-semibold ${a.isIncome ? "text-success" : ""}`}>
                {a.amount}
              </span>
              <span
                className={`box-border min-w-24 rounded-full border px-2.5 py-[5px] text-center text-xs font-semibold ${a.cls} ${a.border}`}
              >
                {a.status}
              </span>
            </Link>
          ))}
          {salary <= 0 ? (
            <button
              type="button"
              onClick={onConfigureSalary}
              className="row-hover -mx-2 grid w-[calc(100%+16px)] grid-cols-[38px_minmax(0,1fr)_auto_auto] items-center gap-3.5 rounded-xl px-2 py-2.5 text-left"
            >
              <span className="grid h-[38px] w-[38px] place-items-center rounded-[11px] bg-[#CCFF00] text-[#111311]">
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M3 8h15a3 3 0 0 1 3 3v6a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3zM3 8l11-4 2 4M16 14h2" />
                </svg>
              </span>
              <span className="flex min-w-0 flex-col gap-[3px]">
                <span className="truncate text-sm font-semibold">
                  Salário de {MONTH_LONG[selectedMonth]} não lançado
                </span>
                <span className="text-xs text-muted-foreground">Configure para calcular o saldo</span>
              </span>
              <span className="font-mono-num text-right text-[13px] font-semibold">—</span>
              <span className="box-border min-w-24 rounded-full bg-[#FBE6E0] px-2.5 py-[5px] text-center text-xs font-semibold text-[#A3301A] dark:bg-destructive/15 dark:text-destructive">
                Pendente
              </span>
            </button>
          ) : null}
        </section>

        <section
          aria-label="Saúde do mês"
          className="card-soft mc-rise flex min-w-0 flex-[1_1_300px] flex-col gap-4 rounded-[20px] border bg-card p-[22px]"
          style={{ animationDelay: "340ms" }}
        >
          <div className="flex items-center justify-between gap-3">
            <h2 className="m-0 text-[17px] font-semibold tracking-[-0.02em]">Fixo × variável</h2>
            <button type="button" onClick={onGoToReports} className="mc-link">
              Relatório
            </button>
          </div>
          <div className="flex items-center gap-5">
            <svg
              width="128"
              height="128"
              viewBox="0 0 120 120"
              role="img"
              aria-label={`${Math.round(fixedShare)}% gastos fixos, ${Math.round(100 - fixedShare)}% variáveis`}
              className="flex-none"
            >
              <circle cx="60" cy="60" r="50" fill="none" stroke="#CCFF00" strokeWidth="14" />
              <circle
                className="mc-ring2 stroke-foreground"
                cx="60"
                cy="60"
                r="50"
                fill="none"
                strokeWidth="14"
                strokeDasharray={`${(fixedShare / 100) * 314.2} 314.2`}
                transform="rotate(-90 60 60)"
              />
              <text x="60" y="60" textAnchor="middle" fontFamily="Geist Mono, monospace" fontSize="22" fontWeight="700" className="fill-foreground">
                {Math.round(fixedShare)}%
              </text>
              <text x="60" y="76" textAnchor="middle" fontFamily="Geist, sans-serif" fontSize="10" className="fill-muted-foreground">
                fixo
              </text>
            </svg>
            <ul className="m-0 flex flex-1 list-none flex-col gap-3 p-0 text-[13px]">
              <li className="grid grid-cols-[10px_1fr_auto] items-center gap-2.5">
                <span className="h-2.5 w-2.5 rounded-full bg-foreground" />
                Fixos
                <span className="font-mono-num font-semibold">{formatToBRL(fixed)}</span>
              </li>
              <li className="grid grid-cols-[10px_1fr_auto] items-center gap-2.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[#CCFF00] shadow-[inset_0_0_0_1px_#111311]" />
                Variáveis
                <span className="font-mono-num font-semibold">{formatToBRL(variable)}</span>
              </li>
              <li className="grid grid-cols-[10px_1fr_auto] items-center gap-2.5 border-t border-dashed border-input pt-2.5">
                <span />
                Total
                <span className="font-mono-num font-semibold">{formatToBRL(current.expenses)}</span>
              </li>
            </ul>
          </div>
          <button
            type="button"
            onClick={onConfigureSalary}
            className="mt-auto flex items-center gap-3 rounded-[14px] border border-[#D9F27A] bg-[#F1FFC2] px-3.5 py-3 text-left text-[#111311] no-underline dark:border-lime/30 dark:bg-lime/10 dark:text-foreground"
          >
            <svg width="30" height="30" viewBox="0 0 40 40" aria-hidden="true" className="flex-none">
              <circle cx="20" cy="22" r="13" fill="#CCFF00" stroke="#111311" strokeWidth="1.6" />
              <circle cx="20" cy="18" r="13" fill="#fff" stroke="#111311" strokeWidth="1.6" />
              <text x="20" y="22.5" textAnchor="middle" fontFamily="Geist Mono, monospace" fontSize="10" fontWeight="600" fill="#111311">
                R$
              </text>
            </svg>
            {salary > 0 ? (
              <span className="text-xs leading-[1.45]">
                <strong className="font-semibold">Disponível no mês: {rs(current.available)}</strong>{" "}
                {current.balance >= 0 ? "e o mês está fechando no positivo." : "e os gastos já passaram da renda."}
              </span>
            ) : (
              <span className="text-xs leading-[1.45]">
                <strong className="font-semibold">Configure seu salário</strong> para saber se o mês fecha no positivo.
              </span>
            )}
          </button>
        </section>
      </div>
    </div>
  )
}
