"use client"

import { useMemo, useState } from "react"
import { formatToBRL } from "@/lib/currency"
import type { Expense } from "@/app/types/expenses"
import { categoryLabels, type CategoryKey } from "@/constants/categoryLabels"

const WEEK_LABELS = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"]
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
const MONTH_SHORT = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"]

function daysInMonth(year: number, monthIndex: number) {
  return new Date(year, monthIndex + 1, 0).getDate()
}

function firstDayOfMonth(year: number, monthIndex: number) {
  return new Date(year, monthIndex, 1).getDay()
}

function formatCompact(value: number): string {
  if (value >= 1000) return `R$${(value / 1000).toFixed(1).replace(".", ",")}k`
  return `R$${Math.round(value)}`
}

function formatMil(value: number): string {
  if (value >= 1000) return `R$ ${(value / 1000).toFixed(1).replace(".", ",")} mil`
  return `R$ ${Math.round(value)}`
}

function categoryLabel(key: string): string {
  return categoryLabels[key as CategoryKey] ?? key
}

function level(v: number) {
  return v === 0 ? 0 : v < 100 ? 1 : v < 400 ? 2 : v < 1000 ? 3 : 4
}

export function SpendingHeatmap({
  expenses,
  selectedMonth,
  selectedYear,
}: {
  expenses: Expense[]
  selectedMonth: number
  selectedYear: number
}) {
  const [activeDay, setActiveDay] = useState<number | null>(null)

  const { dayMap, topCategoryMap } = useMemo(() => {
    const dayMap = new Map<number, number>()
    const dayCats = new Map<number, Map<string, number>>()

    for (const item of expenses) {
      if (item.type === "income") continue
      // expense_date é uma data simples: lemos a string direto para não sofrer com fuso
      const [yearStr, monthStr, dayStr] = String(item.expense_date).split("T")[0].split("-")
      const year = Number(yearStr)
      const month = Number(monthStr) - 1
      const day = Number(dayStr)
      if (year !== selectedYear || month !== selectedMonth) continue
      dayMap.set(day, (dayMap.get(day) ?? 0) + Number(item.amount || 0))
      if (!dayCats.has(day)) dayCats.set(day, new Map())
      const cm = dayCats.get(day)!
      cm.set(item.category, (cm.get(item.category) ?? 0) + Number(item.amount || 0))
    }

    const topCategoryMap = new Map<number, string>()
    for (const [day, cats] of dayCats) {
      let topCat = ""
      let topVal = 0
      for (const [cat, val] of cats) {
        if (val > topVal) {
          topVal = val
          topCat = cat
        }
      }
      topCategoryMap.set(day, topCat)
    }

    return { dayMap, topCategoryMap }
  }, [expenses, selectedMonth, selectedYear])

  const now = new Date()
  const isCurrentMonth = now.getFullYear() === selectedYear && now.getMonth() === selectedMonth
  const isFutureMonth =
    selectedYear > now.getFullYear() || (selectedYear === now.getFullYear() && selectedMonth > now.getMonth())
  const today = isCurrentMonth ? now.getDate() : 0

  const totalDays = daysInMonth(selectedYear, selectedMonth)
  const firstDay = firstDayOfMonth(selectedYear, selectedMonth)

  const cells: Array<number | null> = [
    ...Array.from({ length: firstDay }, () => null),
    ...Array.from({ length: totalDays }, (_, i) => i + 1),
  ]
  while (cells.length % 7 !== 0) cells.push(null)

  const spentEntries = Array.from(dayMap.entries()).filter(([, v]) => v > 0)
  const emptyDays = Math.max(0, totalDays - spentEntries.length)
  const avgPerDay = spentEntries.length > 0 ? spentEntries.reduce((s, [, v]) => s + v, 0) / spentEntries.length : 0

  let peakDay = 0
  let peakValue = 0
  for (const [day, val] of dayMap) {
    if (val > peakValue) {
      peakValue = val
      peakDay = day
    }
  }
  const peakCat = peakDay > 0 ? (topCategoryMap.get(peakDay) ?? "") : ""

  const activeDayValue = activeDay !== null ? (dayMap.get(activeDay) ?? 0) : 0
  const activeDayCat = activeDay !== null ? (topCategoryMap.get(activeDay) ?? "") : ""

  const isFuture = (day: number) => isFutureMonth || (isCurrentMonth && day > today)

  return (
    <section
      aria-label="Mapa de gastos"
      className="mc-rise flex flex-col gap-[18px] rounded-[20px] border bg-card p-[22px]"
      style={{ animationDelay: "340ms" }}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="m-0 text-[19px] font-semibold tracking-[-0.025em]">Mapa de gastos</h2>
          <p className="mt-1 text-[13px] text-muted-foreground">
            Quanto saiu em cada dia de {MONTH_NAMES[selectedMonth]}
          </p>
        </div>
        <div className="flex items-center gap-1 text-[11px] text-muted-foreground" aria-hidden="true">
          <span className="font-mono-num mr-1">menos</span>
          {[0, 1, 2, 3, 4].map((lv) => (
            <span key={lv} data-lv={lv} className="hm-cell h-3 w-3 rounded-[3px]" />
          ))}
          <span className="font-mono-num ml-1">mais</span>
        </div>
      </div>

      <div className="grid grid-cols-3 border-y">
        <div className="flex min-w-0 flex-col gap-1 px-1 py-3.5">
          <span className="eyebrow">Dia mais caro</span>
          {peakDay > 0 ? (
            <>
              <span className="font-mono-num text-[20px] font-semibold tracking-[-0.03em]">
                {peakDay} {MONTH_SHORT[selectedMonth]}
              </span>
              <span className="truncate text-xs text-muted-foreground">
                {formatMil(peakValue)} · {categoryLabel(peakCat)}
              </span>
            </>
          ) : (
            <span className="font-mono-num text-[20px] font-semibold text-muted-foreground">—</span>
          )}
        </div>
        <div className="flex min-w-0 flex-col gap-1 border-l px-3.5 py-3.5">
          <span className="eyebrow">Média / dia</span>
          <span className="font-mono-num truncate text-[20px] font-semibold tracking-[-0.03em]">
            {formatToBRL(avgPerDay).replace(/,\d\d$/, "")}
          </span>
          <span className="text-xs text-muted-foreground">nos dias com gasto</span>
        </div>
        <div className="flex min-w-0 flex-col gap-1 border-l px-3.5 py-3.5">
          <span className="eyebrow">Dias sem gasto</span>
          <span className="font-mono-num text-[20px] font-semibold tracking-[-0.03em]">
            {emptyDays}
            <span className="text-sm text-muted-foreground/80"> / {totalDays}</span>
          </span>
          <span className="text-xs text-muted-foreground">até agora no mês</span>
        </div>
      </div>

      <div>
        <div className="mb-2 grid grid-cols-7 gap-1.5">
          {WEEK_LABELS.map((label) => (
            <span key={label} className="eyebrow text-center">
              {label}
            </span>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1.5">
          {cells.map((day, i) => {
            if (day === null) return <div key={`e${i}`} />
            const value = dayMap.get(day) ?? 0
            const lv = level(value)
            const future = isFuture(day)
            const isToday = day === today
            const label = value === 0 ? "—" : formatCompact(value)
            const emptyFuture = future && value === 0
            return (
              <button
                key={day}
                type="button"
                data-lv={emptyFuture ? undefined : lv}
                onMouseEnter={() => setActiveDay(day)}
                onMouseLeave={() => setActiveDay(null)}
                onFocus={() => setActiveDay(day)}
                onBlur={() => setActiveDay(null)}
                onClick={() => setActiveDay(activeDay === day ? null : day)}
                aria-label={`${day} de ${MONTH_NAMES[selectedMonth]}: ${value ? formatToBRL(value) : "sem gasto"}`}
                title={`${day} de ${MONTH_NAMES[selectedMonth]}: ${value ? formatToBRL(value) : "sem gasto"}`}
                className={[
                  "hm-cell mc-pop flex aspect-[1/0.84] flex-col justify-between rounded-[10px] px-2 py-[7px] text-left outline-none",
                  future ? "border border-dashed" : "border border-transparent",
                  emptyFuture ? "border-border bg-transparent text-foreground" : future ? "border-foreground" : "",
                  isToday ? "shadow-[0_0_0_2px_hsl(var(--foreground))]" : "",
                ].join(" ")}
                style={{ animationDelay: `${i * 22}ms` }}
              >
                <span className="font-mono-num text-xs font-semibold">{day}</span>
                <span className="font-mono-num text-[10.5px] opacity-90">{label}</span>
              </button>
            )
          })}
        </div>

        <div
          className={[
            "overflow-hidden transition-all duration-200",
            activeDay !== null ? "mt-3 max-h-12 opacity-100" : "max-h-0 opacity-0",
          ].join(" ")}
        >
          <div className="flex items-center gap-2 rounded-xl bg-muted px-3 py-2 text-xs">
            <span className="shrink-0 font-semibold">Dia {activeDay}</span>
            {activeDayValue > 0 ? (
              <>
                <span className="truncate text-muted-foreground">{categoryLabel(activeDayCat)}</span>
                <span className="font-mono-num ml-auto shrink-0 font-semibold">{formatToBRL(activeDayValue)}</span>
              </>
            ) : (
              <span className="text-muted-foreground">Sem gastos</span>
            )}
          </div>
        </div>

        <div className="mt-3.5 flex flex-wrap gap-4 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-[3px] shadow-[0_0_0_2px_hsl(var(--foreground))]" />
            Hoje
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="box-border h-3 w-3 rounded-[3px] border border-dashed border-foreground" />
            Lançamento programado
          </span>
        </div>
      </div>
    </section>
  )
}
