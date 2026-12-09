import { NextRequest, NextResponse } from "next/server"
import { requireUser } from "@/lib/session"
import { getInstallmentSeries } from "@/lib/userExpense"

export const dynamic = "force-dynamic"

/** Informa se a transação é uma parcela e quais parcelas (esta + próximas) existem. */
export async function GET(request: NextRequest) {
  try {
    const auth = await requireUser(request)
    if (auth instanceof NextResponse) return auth
    const userId = auth.id

    const expenseId = new URL(request.url).searchParams.get("expenseId")

    if (!expenseId) {
      return NextResponse.json({ error: "Parametro obrigatorio: expenseId" }, { status: 400 })
    }

    const series = await getInstallmentSeries(userId, expenseId)
    if (!series) return NextResponse.json({ isInstallment: false })

    return NextResponse.json({
      isInstallment: true,
      base: series.base,
      index: series.index,
      total: series.total,
      following: series.following.map((row) => ({
        id: row.id,
        amount: Number(row.amount),
        date: row.expense_date.toISOString().slice(0, 10),
      })),
    })
  } catch (error) {
    console.error("Erro na API de parcelas:", error)
    return NextResponse.json({ error: "Erro interno do servidor" }, { status: 500 })
  }
}
