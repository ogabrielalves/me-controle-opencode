"use client"

import { formatToBRL } from "@/lib/currency"
import type { Expense } from "@/app/types/expenses"
import { categoryLabels, type CategoryKey } from "@/constants/categoryLabels"
import { CategoryIcon, categoryColor } from "@/components/category-icon"

interface TopExpensesListProps {
  expenses: Expense[]
  onCategoryClick?: (category: string) => void
  onGoToReports?: () => void
}

export function TopExpensesList({ expenses, onCategoryClick, onGoToReports }: TopExpensesListProps) {
  const expenseOnly = expenses.filter((item) => item.type === "expense")
  const total = expenseOnly.reduce((sum, item) => sum + Number(item.amount || 0), 0)

  const groupedByCategory = expenseOnly.reduce(
    (acc, item) => {
      acc[item.category] = (acc[item.category] || 0) + Number(item.amount || 0)
      return acc
    },
    {} as Record<string, number>,
  )

  const allCategories = Object.entries(groupedByCategory)
    .map(([category, amount]) => ({
      category,
      label: categoryLabels[category as CategoryKey] || category,
      amount,
      percentage: total > 0 ? (amount / total) * 100 : 0,
    }))
    .sort((a, b) => b.amount - a.amount)

  const top = allCategories.slice(0, 6)
  const topShare = top.reduce((s, c) => s + c.percentage, 0)
  const maxPct = top[0]?.percentage || 1

  return (
    <section
      aria-label="Top gastos"
      className="mc-rise flex flex-col gap-[18px] rounded-[20px] border bg-card p-[22px]"
      style={{ animationDelay: "400ms" }}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="m-0 text-[19px] font-semibold tracking-[-0.025em]">Para onde foi o dinheiro</h2>
          <p className="mt-1 text-[13px] text-muted-foreground">
            {top.length > 0
              ? `${top.length} ${top.length === 1 ? "categoria soma" : "categorias somam"} ${Math.round(topShare)}% do mês`
              : "Principais despesas do período"}
          </p>
        </div>
        {onGoToReports ? (
          <button
            type="button"
            onClick={onGoToReports}
            className="inline-flex min-h-11 items-center whitespace-nowrap text-[13px] font-medium hover:underline"
          >
            Relatório →
          </button>
        ) : null}
      </div>

      {top.length === 0 ? (
        <div className="flex h-[240px] items-center justify-center text-center">
          <div className="space-y-1.5">
            <p className="text-sm font-medium text-muted-foreground">Nenhum gasto no período</p>
            <p className="text-xs text-muted-foreground/70">Adicione despesas para ver o ranking.</p>
          </div>
        </div>
      ) : (
        <>
          <div
            className="flex h-[18px] gap-[3px]"
            role="img"
            aria-label={`Composição dos gastos: ${top
              .map((t) => `${t.label} ${t.percentage.toFixed(1).replace(".", ",")}%`)
              .join(", ")}`}
          >
            {top.map((t, i) => (
              <div
                key={t.category}
                className="mc-grow rounded"
                style={{
                  width: `${t.percentage}%`,
                  background: categoryColor(t.category),
                  animationDelay: `${300 + i * 90}ms`,
                }}
              />
            ))}
            <div className="mc-grow flex-1 rounded bg-border" style={{ animationDelay: "800ms" }} />
          </div>

          <ol className="m-0 flex list-none flex-col p-0">
            {top.map((t, i) => (
              <li key={t.category}>
                <button
                  type="button"
                  onClick={() => onCategoryClick?.(t.category)}
                  className="row-hover -mx-2 grid w-[calc(100%+16px)] grid-cols-[26px_36px_minmax(0,1fr)_auto] items-center gap-x-3 rounded-xl px-2 py-3 text-left"
                >
                  <span className="font-mono-num text-xs text-muted-foreground/80">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <CategoryIcon category={t.category} className="h-9 w-9" />
                  <span className="flex min-w-0 flex-col gap-1.5">
                    <span className="truncate text-sm font-semibold">{t.label}</span>
                    <span className="h-1 overflow-hidden rounded-full bg-muted">
                      <span
                        className="mc-grow block h-full rounded-full"
                        style={{
                          width: `${(t.percentage / maxPct) * 100}%`,
                          background: categoryColor(t.category),
                          animationDelay: `${300 + i * 90}ms`,
                        }}
                      />
                    </span>
                  </span>
                  <span className="flex flex-col items-end gap-1">
                    <span className="font-mono-num text-sm font-semibold">{formatToBRL(t.amount)}</span>
                    <span className="font-mono-num text-[11px] text-muted-foreground">
                      {t.percentage.toFixed(1).replace(".", ",")}% do total
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ol>
        </>
      )}
    </section>
  )
}
