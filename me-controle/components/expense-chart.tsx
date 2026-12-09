"use client"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { formatToBRL } from "@/lib/currency"
import { BarChart3, TrendingUp } from "lucide-react"
import { Expense } from "@/app/types/expenses"
import { categoryLabels, CategoryKey } from "@/constants/categoryLabels"

interface ExpenseChartProps {
  expenses: Expense[]
}

export const categoryColors: Record<string, string> = {
  food: "#ef4444",
  transport: "#f97316",
  uber: "#fb923c",
  gasoline: "#f59e0b",
  health: "#22c55e",
  personalCare: "#10b981",
  education: "#3b82f6",
  entertainment: "#eab308",
  shopping: "#8b5cf6",
  subscriptions: "#7c3aed",
  travel: "#0ea5e9",
  home: "#6366f1",
  pets: "#ec4899",
  gifts: "#d946ef",
  charity: "#f43f5e",
  work: "#64748b",
  investments: "#16a34a",
  taxes: "#b91c1c",
  bills: "#dc2626",
  other: "#6b7280",
  salaryExtra: "#0f766e",
  freelance: "#0d9488",
  sales: "#14b8a6",
  refund: "#10b981",
  bonus: "#22c55e",
  investmentIncome: "#15803d",
  giftIncome: "#4ade80",
  otherIncome: "#065f46",
}

export function ExpenseChart({ expenses }: ExpenseChartProps) {
  const categoryData = expenses.reduce(
    (acc, expense) => {
      const category = expense.category
      const amount = Number(expense.amount)

      if (!acc[category]) acc[category] = 0
      acc[category] += Number.isFinite(amount) ? amount : 0
      return acc
    },
    {} as Record<string, number>,
  )

  const chartData = Object.entries(categoryData)
    .map(([category, amount]) => {
      const typedCategory = category as CategoryKey
      return {
        category,
        amount,
        label: categoryLabels[typedCategory] || category,
        color: categoryColors[typedCategory] || "#6b7280",
      }
    })
    .sort((a, b) => b.amount - a.amount)

  const total = chartData.reduce((sum, item) => sum + item.amount, 0)
  const topCategory = chartData[0]
  const topCategories = chartData.slice(0, 6)

  if (chartData.length === 0) {
    return (
      <Card className="border-border/70 bg-card/55">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-foreground">
            <div className="p-2 bg-muted rounded-lg">
              <BarChart3 className="h-5 w-5 text-muted-foreground" />
            </div>
            Gastos por Categoria
          </CardTitle>
          <CardDescription>Distribuição mensal dos gastos</CardDescription>
        </CardHeader>
        <CardContent className="flex items-center justify-center h-72">
          <div className="text-center space-y-2">
            <p className="text-sm font-medium text-muted-foreground">Nenhum gasto no período</p>
            <p className="text-xs text-muted-foreground/70">Adicione despesas para visualizar o gráfico.</p>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className="border-border/70 bg-card/55">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-foreground">
          <div className="p-2 bg-muted rounded-lg">
            <BarChart3 className="h-5 w-5 text-muted-foreground" />
          </div>
          Gastos por Categoria
        </CardTitle>
        <CardDescription className="flex items-center gap-2 text-muted-foreground">
          <TrendingUp className="h-4 w-4" />
          Total: {formatToBRL(total)}
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-5">
        <div className="rounded-2xl border border-border/70 bg-muted/40 p-4">
          <p className="text-xs uppercase tracking-wide text-muted-foreground">Maior categoria</p>
          <p className="mt-1 font-semibold text-foreground">{topCategory.label}</p>
          <p className="text-sm text-muted-foreground">{formatToBRL(topCategory.amount)}</p>
        </div>

        <div className="h-72 w-full rounded-2xl border border-border/70 bg-card/55 p-3">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={topCategories} layout="vertical" margin={{ top: 4, right: 8, left: 8, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" horizontal={false} />
              <XAxis type="number" tickFormatter={(value) => formatToBRL(Number(value)).replace("R$", "R$ ")} />
              <YAxis dataKey="label" type="category" width={96} tick={{ fontSize: 12 }} />
              <Tooltip
                formatter={(value) => formatToBRL(Number(value))}
                contentStyle={{
                  borderRadius: 12,
                  borderColor: "hsl(var(--border))",
                  background: "hsl(var(--popover))",
                  color: "hsl(var(--popover-foreground))",
                }}
                cursor={{ fill: "hsl(var(--muted))" }}
              />
              <Bar dataKey="amount" radius={[8, 8, 8, 8]}>
                {topCategories.map((entry) => (
                  <Cell key={entry.category} fill={entry.color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  )
}
