"use client"

import { useMemo } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { ResponsiveContainer, CartesianGrid, LineChart, Line, Tooltip, XAxis, YAxis } from "recharts"
import { formatToBRL } from "@/lib/currency"
import { Activity } from "lucide-react"
import type { Expense } from "@/app/types/expenses"
import { useIsMobile } from "@/components/ui/use-mobile"

function daysInMonth(year: number, monthIndex: number) {
  return new Date(year, monthIndex + 1, 0).getDate()
}

export function SpendingTrendChart({
  expenses,
  selectedMonth,
  selectedYear,
}: {
  expenses: Expense[]
  selectedMonth: number
  selectedYear: number
}) {
  const isMobile = useIsMobile()
  const data = useMemo(() => {
    const days = daysInMonth(selectedYear, selectedMonth)
    const map = new Map<number, number>()

    for (const item of expenses) {
      if (item.type === "income") continue
      const date = new Date(item.expense_date)
      if (date.getFullYear() !== selectedYear) continue
      if (date.getMonth() !== selectedMonth) continue
      const day = date.getDate()
      map.set(day, (map.get(day) ?? 0) + Number(item.amount || 0))
    }

    return Array.from({ length: days }, (_, i) => {
      const day = i + 1
      return { day, value: map.get(day) ?? 0 }
    })
  }, [expenses, selectedMonth, selectedYear])

  const total = useMemo(() => data.reduce((sum, d) => sum + d.value, 0), [data])

  const chart = (
    <ResponsiveContainer width="100%" height="100%">
      <LineChart data={data} margin={{ top: 8, right: 16, left: 16, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 10" vertical={false} stroke="hsl(var(--border))" />
        <XAxis
          dataKey="day"
          tickLine={false}
          axisLine={false}
          tick={{ fill: "hsl(var(--muted-foreground))", fontSize: isMobile ? 10 : 12 }}
          minTickGap={isMobile ? 6 : 16}
          interval={0}
          tickFormatter={(v) => {
            const day = Number(v)
            if (!Number.isFinite(day)) return ""
            if (!isMobile) return String(day)
            return day % 2 === 1 ? String(day) : ""
          }}
        />
        <YAxis
          tickLine={false}
          axisLine={false}
          tick={{ fill: "hsl(var(--muted-foreground))", fontSize: isMobile ? 10 : 12 }}
          domain={["auto", "auto"]}
          tickFormatter={(v) => {
            const n = Number(v)
            if (!Number.isFinite(n)) return ""
            if (Math.abs(n) < 1000) return `R$ ${Math.round(n)}`
            return `R$ ${Math.round(n / 1000)}k`
          }}
          width={80}
          tickMargin={8}
        />
        <Tooltip
          formatter={(value) => formatToBRL(Number(value))}
          labelFormatter={(label) => `Dia ${label}`}
          contentStyle={{
            borderRadius: 18,
            borderColor: "hsl(var(--border))",
            background: "hsl(var(--card) / 0.9)",
            boxShadow: "0 18px 45px -28px rgb(17 19 17 / 0.12)",
          }}
          cursor={{ stroke: "hsl(var(--primary) / 0.35)", strokeWidth: 2 }}
        />
        <Line
          type="monotone"
          dataKey="value"
          stroke="hsl(var(--primary))"
          strokeWidth={3}
          dot={{
            r: 3,
            strokeWidth: 2,
            stroke: "hsl(var(--primary))",
            fill: "hsl(var(--card))",
            style: { filter: "drop-shadow(0 0 10px hsl(var(--primary) / 0.35))" },
          }}
          activeDot={{
            r: 6,
            strokeWidth: 3,
            stroke: "hsl(var(--primary))",
            fill: "hsl(var(--card))",
            style: { filter: "drop-shadow(0 0 18px hsl(var(--primary) / 0.55))" },
          }}
        />
      </LineChart>
    </ResponsiveContainer>
  )

  return (
    <Card className="group hover:shadow-elevate dark:hover:shadow-elevate-dark transition-shadow">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-[15px] md:text-[18px] font-semibold tracking-[-0.01em]">
          <span className="grid h-9 w-9 place-items-center rounded-[10px] bg-lime text-[#111311]">
            <Activity className="h-4 w-4" />
          </span>
          Tendência de gastos
        </CardTitle>
        <CardDescription className="tabular-nums">
          Total no mês: {formatToBRL(total)}
        </CardDescription>
      </CardHeader>
      <CardContent className="pt-0 pb-4">
        <div className="h-[210px] md:h-[260px] w-full rounded-2xl border border-border/70 bg-card/55 p-2">
          {isMobile ? (
            <div className="-mx-1 overflow-x-auto overscroll-x-contain px-1">
              <div className="h-[190px] w-[560px]">{chart}</div>
            </div>
          ) : (
            chart
          )}
        </div>
      </CardContent>
    </Card>
  )
}
