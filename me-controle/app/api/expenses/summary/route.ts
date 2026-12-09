import { NextRequest, NextResponse } from "next/server"
import { requireUser } from "@/lib/session"
import { getExpenseMonthSummary } from "@/lib/userExpense"
import { materializeRecurring } from "@/lib/userRecurring"

export const dynamic = "force-dynamic"

/** Resumo das despesas de cada mês do ano (quantidade, total e categorias). */
export async function GET(request: NextRequest) {
  try {
    const auth = await requireUser(request)
    if (auth instanceof NextResponse) return auth
    const userId = auth.id

    const { searchParams } = new URL(request.url)
    const year = Number(searchParams.get("year"))

    if (!Number.isInteger(year) || year < 2000 || year > 2100) {
      return NextResponse.json({ error: "Parametro obrigatorio: year" }, { status: 400 })
    }

    await materializeRecurring(userId)
    const months = await getExpenseMonthSummary(userId, year)
    return NextResponse.json({ months })
  } catch (error) {
    console.error("Erro ao resumir despesas por mes:", error)
    return NextResponse.json({ error: "Erro interno do servidor" }, { status: 500 })
  }
}
