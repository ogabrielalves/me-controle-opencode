"use client"

import { useEffect, useMemo, useState, type ReactNode } from "react"
import { formatToBRL } from "@/lib/currency"
import { useAuth } from "@/lib/auth-context"
import type { Expense } from "@/app/types/expenses"
import { fetchExpenses } from "@/lib/services/expense-service"
import { TopExpensesList } from "@/components/top-expenses-list"
import { RecentTransactions } from "@/components/recent-transactions"
import { SpendingHeatmap } from "@/components/spending-heatmap"
import { MoneyText } from "@/components/money-text"
import { DashboardDesktop } from "@/components/dashboard-desktop"
import { DashboardSkeleton } from "@/components/skeletons"

const MONTH_NAMES = [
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

// Categorias tratadas como "gastos fixos" (contas recorrentes do mês)
const FIXED_CATEGORIES = new Set(["bills", "home", "subscriptions", "taxes"])

function prevMonthYear(monthIndex: number, year: number) {
  if (monthIndex === 0) return { month: 11, year: year - 1 }
  return { month: monthIndex - 1, year }
}

function pctDelta(current: number, previous: number) {
  if (!Number.isFinite(current) || !Number.isFinite(previous)) return null
  if (previous === 0) return null
  return ((current - previous) / Math.abs(previous)) * 100
}

function fmtPct(value: number) {
  return Math.abs(value).toFixed(1).replace(".", ",")
}

function daysInMonth(year: number, monthIndex: number) {
  return new Date(year, monthIndex + 1, 0).getDate()
}

function buildDailyExpenses(items: Expense[], selectedMonth: number, selectedYear: number) {
  const days = daysInMonth(selectedYear, selectedMonth)
  const series = Array.from({ length: days }, () => 0)
  for (const item of items) {
    if (item.type !== "expense") continue
    const [y, m, d] = String(item.expense_date).split("T")[0].split("-").map(Number)
    if (y !== selectedYear || m - 1 !== selectedMonth) continue
    if (d < 1 || d > days) continue
    series[d - 1] += Number(item.amount || 0)
  }
  return series
}

function SummaryCell({
  label,
  children,
  last,
  action,
}: {
  label: string
  children: ReactNode
  last?: boolean
  action?: ReactNode
}) {
  return (
    <div
      className={[
        "flex flex-col gap-3 border-b border-white/10 px-6 pb-6 pt-[22px]",
        last ? "" : "border-r",
      ].join(" ")}
    >
      <div className="flex items-center justify-between">
        <span className="eyebrow !text-[#A9AEA4]">{label}</span>
        {action}
      </div>
      {children}
    </div>
  )
}

const bigNumber = "font-mono-num text-[30px] font-semibold leading-none tracking-[-0.04em]"

export function Dashboard({
  selectedMonth,
  selectedYear,
  refreshTrigger,
  onCategoryClick,
  onAddExpense,
  onAddIncome,
  onConfigureSalary,
  onGoToReports,
  onMonthChange,
  onYearChange,
}: {
  selectedMonth: number
  selectedYear: number
  refreshTrigger?: number
  onCategoryClick?: (category: string) => void
  onAddExpense?: () => void
  onAddIncome?: () => void
  onConfigureSalary?: () => void
  onGoToReports?: () => void
  onMonthChange?: (month: number) => void
  onYearChange?: (year: number) => void
}) {
  const { user } = useAuth()
  const userId = user?.id

  const [salary, setSalary] = useState(0)
  const [transactions, setTransactions] = useState<Expense[]>([])
  const [prevTransactions, setPrevTransactions] = useState<Expense[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isMoneyVisible, setIsMoneyVisible] = useState(false)

  useEffect(() => {
    const load = async () => {
      if (!userId) return
      setIsLoading(true)

      const prev = prevMonthYear(selectedMonth, selectedYear)

      try {
        const [currentData, prevData, salaryRes] = await Promise.all([
          fetchExpenses(userId, selectedYear, selectedMonth + 1),
          fetchExpenses(userId, prev.year, prev.month + 1),
          fetch(`/api/salary?userId=${userId}`).then((r) => r.json()),
        ])

        setTransactions(currentData.expenses || [])
        setPrevTransactions(prevData.expenses || [])
        setSalary(Number(salaryRes?.salary || 0))
      } catch (error) {
        console.error("Erro ao carregar dashboard:", error)
      } finally {
        setIsLoading(false)
      }
    }

    load()
  }, [userId, selectedMonth, selectedYear, refreshTrigger])

  const totals = (items: Expense[]) => {
    const income = items.filter((t) => t.type === "income").reduce((sum, t) => sum + Number(t.amount || 0), 0)
    const expenses = items.filter((t) => t.type === "expense").reduce((sum, t) => sum + Number(t.amount || 0), 0)
    const fixed = items
      .filter((t) => t.type === "expense" && FIXED_CATEGORIES.has(t.category))
      .reduce((sum, t) => sum + Number(t.amount || 0), 0)
    const available = salary + income
    return { income, expenses, fixed, available, balance: available - expenses, count: items.length }
  }

  const current = useMemo(() => totals(transactions), [transactions, salary]) // eslint-disable-line react-hooks/exhaustive-deps
  const previous = useMemo(() => totals(prevTransactions), [prevTransactions, salary]) // eslint-disable-line react-hooks/exhaustive-deps

  const monthDays = useMemo(() => daysInMonth(selectedYear, selectedMonth), [selectedYear, selectedMonth])
  const dailyExpenses = useMemo(
    () => buildDailyExpenses(transactions, selectedMonth, selectedYear),
    [transactions, selectedMonth, selectedYear],
  )

  const lastTransaction = useMemo(
    () =>
      transactions
        .slice()
        .sort((a, b) => new Date(b.expense_date).getTime() - new Date(a.expense_date).getTime())[0] || null,
    [transactions],
  )

  const monthName = MONTH_NAMES[selectedMonth]
  const prevName = MONTH_NAMES[prevMonthYear(selectedMonth, selectedYear).month]
  const fixedShare = current.expenses > 0 ? (current.fixed / current.expenses) * 100 : 0
  const expenseDelta = pctDelta(current.expenses, previous.expenses)
  const countDelta = pctDelta(current.count, previous.count)

  const sparkValues = dailyExpenses.length ? dailyExpenses : [0]
  const sparkMax = Math.max(...sparkValues, 1)
  const sparkPoints = sparkValues.map((v, i) => {
    const x = sparkValues.length === 1 ? 0 : (i / (sparkValues.length - 1)) * 200
    const y = 40 - (v / sparkMax) * 36
    return { x, y, v }
  })
  const peak = sparkPoints.reduce((a, b) => (b.v > a.v ? b : a), sparkPoints[0])

  if (isLoading) {
    return <DashboardSkeleton />
  }

  const quickActions = [
    {
      label: "Despesa",
      sub: "Lançar uma saída",
      onClick: onAddExpense,
      icon: <path d="M7 7l10 10M17 9v8H9" />,
    },
    {
      label: "Receita",
      sub: "Lançar uma entrada",
      onClick: onAddIncome,
      icon: <path d="M17 17L7 7M7 15V7h8" />,
    },
    {
      label: "Salário",
      sub: "Definir renda mensal",
      onClick: onConfigureSalary,
      icon: <path d="M3 8h15a3 3 0 0 1 3 3v6a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3zM3 8l11-4 2 4M16 14h2" />,
    },
    {
      label: "Relatórios",
      sub: "Análise do mês",
      onClick: onGoToReports,
      icon: <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />,
    },
  ]

  return (
    <>
      <div className="mx-auto hidden w-full max-w-[1200px] md:block">
        <DashboardDesktop
          userName={user?.name}
          transactions={transactions}
          prevTransactions={prevTransactions}
          current={current}
          previous={previous}
          salary={salary}
          selectedMonth={selectedMonth}
          selectedYear={selectedYear}
          onMonthChange={onMonthChange}
          onYearChange={onYearChange}
          onAddExpense={onAddExpense}
          onConfigureSalary={onConfigureSalary}
          onGoToReports={onGoToReports}
          onCategoryClick={onCategoryClick}
        />
      </div>
      <div className="flex w-full min-w-0 flex-col gap-5 md:hidden">
      <section
        aria-label="Resumo do mês"
        className="mc-rise grid grid-cols-[repeat(auto-fit,minmax(210px,1fr))] overflow-hidden rounded-[22px] bg-[#111311] text-white"
        style={{ animationDelay: "80ms" }}
      >
        <SummaryCell
          label="Saldo do mês"
          action={
            <button
              type="button"
              onClick={() => setIsMoneyVisible((prev) => !prev)}
              aria-label={isMoneyVisible ? "Ocultar saldo" : "Mostrar saldo"}
              className="-m-2.5 mr-[-10px] grid h-11 w-11 place-items-center rounded-full text-lime"
            >
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
                <circle cx="12" cy="12" r="3" />
                {!isMoneyVisible ? <path d="M3 3l18 18" /> : null}
              </svg>
            </button>
          }
        >
          <div className={bigNumber}>
            <MoneyText
              value={`${current.balance < 0 ? "−" : ""}${formatToBRL(Math.abs(current.balance))}`}
              visible={isMoneyVisible}
            />
          </div>
          <span
            className={[
              "inline-flex items-center gap-1.5 self-start rounded-full py-1 pl-2 pr-2.5 text-xs font-medium text-[#111311]",
              current.balance >= 0 ? "bg-lime" : "bg-[#FFB09C]",
            ].join(" ")}
          >
            <svg
              width="12"
              height="12"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d={current.balance >= 0 ? "M17 17L7 7M7 15V7h8" : "M7 7l10 10M17 9v8H9"} />
            </svg>
            {current.balance >= 0 ? "Sobrou no mês" : "Déficit no mês"}
          </span>
        </SummaryCell>

        <SummaryCell label="Gastos">
          <div className={`${bigNumber} text-lime`}>{formatToBRL(current.expenses)}</div>
          <svg
            viewBox="0 0 200 44"
            width="100%"
            height="34"
            preserveAspectRatio="none"
            role="img"
            aria-label={`Gasto diário de 1 a ${monthDays} de ${monthName}`}
          >
            <path
              className="mc-draw"
              d={sparkPoints.map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ")}
              fill="none"
              stroke="#CCFF00"
              strokeWidth="1.6"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
            {peak.v > 0 ? <circle cx={peak.x} cy={peak.y} r="3" fill="#CCFF00" /> : null}
          </svg>
          <span className="text-xs text-[#A9AEA4]">
            {expenseDelta === null ? (
              <span>sem base de comparação</span>
            ) : (
              <>
                <span className={`font-mono-num ${expenseDelta >= 0 ? "text-[#FFB09C]" : "text-lime"}`}>
                  {expenseDelta >= 0 ? "↑" : "↓"} {fmtPct(expenseDelta)}%
                </span>{" "}
                vs {prevName} · <span className="font-mono-num">{formatToBRL(previous.expenses)}</span>
              </>
            )}
          </span>
        </SummaryCell>

        <SummaryCell label="Gastos fixos">
          <div className={bigNumber}>{formatToBRL(current.fixed)}</div>
          <div className="h-2 overflow-hidden rounded-full bg-white/10">
            <div
              className="mc-grow h-full rounded-full bg-white"
              style={{ width: `${Math.min(100, fixedShare)}%`, animationDelay: "300ms" }}
            />
          </div>
          <span className="text-xs text-[#A9AEA4]">
            <span className="font-mono-num text-white">{Math.round(fixedShare)}%</span> de tudo que saiu no mês
          </span>
        </SummaryCell>

        <SummaryCell label="Entradas">
          <div className={bigNumber}>{formatToBRL(current.income)}</div>
          <span className="text-xs text-[#A9AEA4]">
            {current.income > 0
              ? `${transactions.filter((t) => t.type === "income").length} entrada(s) em ${monthName}`
              : `Nenhuma entrada lançada em ${monthName}`}
          </span>
        </SummaryCell>

        <SummaryCell label="Transações" last>
          <div className="flex items-baseline gap-2.5">
            <span className={bigNumber}>{current.count}</span>
            {countDelta !== null ? (
              <span className="font-mono-num text-xs text-lime">
                {countDelta >= 0 ? "↑" : "↓"} {fmtPct(countDelta)}%
              </span>
            ) : null}
          </div>
          <span className="text-xs text-[#A9AEA4]">
            {previous.count} em {prevName} ·{" "}
            <span className="font-mono-num">{(current.count / Math.max(1, monthDays)).toFixed(1).replace(".", ",")}</span>{" "}
            por dia
          </span>
          <span className="text-xs text-[#A9AEA4]">
            Última: <span className="text-white">{lastTransaction ? lastTransaction.name : "—"}</span>
          </span>
        </SummaryCell>
      </section>

      {salary <= 0 ? (
        <div
          className="mc-rise flex flex-wrap items-center gap-3.5 rounded-2xl border border-[#D9F27A] bg-[#F1FFC2] py-3 pl-3.5 pr-3 text-[#111311] dark:border-lime/30 dark:bg-lime/10 dark:text-foreground"
          style={{ animationDelay: "140ms" }}
        >
          <svg width="40" height="40" viewBox="0 0 40 40" aria-hidden="true" className="shrink-0">
            <circle cx="20" cy="22" r="13" fill="#CCFF00" stroke="#111311" strokeWidth="1.6" />
            <circle cx="20" cy="18" r="13" fill="#fff" stroke="#111311" strokeWidth="1.6" />
            <text
              x="20"
              y="22.5"
              textAnchor="middle"
              fontFamily="Geist Mono, monospace"
              fontSize="10"
              fontWeight="600"
              fill="#111311"
            >
              R$
            </text>
          </svg>
          <p className="m-0 min-w-[240px] flex-1 text-sm leading-[1.45]">
            <strong className="font-semibold">Seu salário ainda não está configurado.</strong> Sem ele, o “disponível no
            mês” aparece como 100% mesmo com {formatToBRL(current.expenses).replace(/,\d\d$/, "")} em gastos.
          </p>
          <button
            type="button"
            onClick={onConfigureSalary}
            className="inline-flex min-h-11 items-center justify-center whitespace-nowrap rounded-full bg-[#111311] px-[18px] text-sm font-medium text-white hover:bg-[#2A2D28] dark:bg-lime dark:text-[#111311]"
          >
            Configurar salário
          </button>
        </div>
      ) : null}

      <section aria-label="Ações rápidas" className="grid grid-cols-[repeat(auto-fit,minmax(210px,1fr))] gap-3">
        {quickActions.map((action, i) => (
          <button
            key={action.label}
            type="button"
            onClick={action.onClick}
            disabled={!action.onClick}
            className="tile mc-rise group flex items-center gap-3.5 rounded-[20px] border bg-card px-4 py-3.5 text-left text-foreground transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#111311] hover:text-white disabled:pointer-events-none disabled:opacity-40 dark:hover:bg-[#F2F2EC] dark:hover:text-[#111311]"
            style={{ animationDelay: `${180 + i * 40}ms` }}
          >
            <span className="grid h-11 w-11 place-items-center rounded-[14px] bg-muted transition-colors group-hover:bg-lime group-hover:text-[#111311]">
              <svg
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                {action.icon}
              </svg>
            </span>
            <span className="flex flex-col gap-[3px]">
              <span className="text-[15px] font-semibold">{action.label}</span>
              <span className="text-xs text-muted-foreground transition-colors group-hover:text-[#B5B9AF] dark:group-hover:text-[#5D6159]">
                {action.sub}
              </span>
            </span>
          </button>
        ))}
      </section>

      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,460px),1fr))] items-start gap-5">
        <SpendingHeatmap expenses={transactions} selectedMonth={selectedMonth} selectedYear={selectedYear} />
        <TopExpensesList expenses={transactions} onCategoryClick={onCategoryClick} onGoToReports={onGoToReports} />
      </div>

      <RecentTransactions expenses={transactions} />
      </div>
    </>
  )
}
