import { NextRequest, NextResponse } from "next/server"
import { requireUser } from "@/lib/session"
import { isValidAmount, isValidISODate, isValidPaymentType, isValidText, normalizePaymentType, NAME_MAX, CATEGORY_MAX } from "@/lib/validation"
import { addUserExpenses } from "@/lib/userExpense"

/** Recria lançamentos recém-excluídos (botão "Desfazer"). */
export async function POST(request: NextRequest) {
  try {
    const auth = await requireUser(request)
    if (auth instanceof NextResponse) return auth
    const userId = auth.id

    const { items } = await request.json()

    if (!Array.isArray(items) || items.length === 0 || items.length > 60) {
      return NextResponse.json({ error: "Parametros invalidos" }, { status: 400 })
    }

    const valid = items.every(
      (i: any) =>
        (i?.type === "income" || i?.type === "expense") &&
        isValidText(i?.name, NAME_MAX) &&
        isValidAmount(Number(i?.amount)) &&
        isValidText(i?.category, CATEGORY_MAX) &&
        (i?.type === "income" || i?.paymentType == null || isValidPaymentType(normalizePaymentType(i.paymentType))) &&
        isValidISODate(i?.date),
    )
    if (!valid) return NextResponse.json({ error: "Itens invalidos" }, { status: 400 })

    const created = await addUserExpenses(
      userId,
      items.map((i: any) => ({
        type: i.type,
        name: i.name,
        amount: Number(i.amount),
        category: i.category,
        payment_type: i.type === "income" ? null : ((normalizePaymentType(i.paymentType) as string | null) ?? null),
        expense_date: i.date,
      })),
    )

    if (!created) return NextResponse.json({ error: "Erro ao restaurar" }, { status: 500 })
    return NextResponse.json({ success: true, restoredCount: created.length })
  } catch (error) {
    console.error("Erro na API de restauracao:", error)
    return NextResponse.json({ error: "Erro interno do servidor" }, { status: 500 })
  }
}
