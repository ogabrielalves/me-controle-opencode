import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { requireAdmin } from "@/lib/session"

export async function GET(request: NextRequest) {
  try {
    const auth = await requireAdmin(request)
    if (auth instanceof NextResponse) return auth

    const userId = new URL(request.url).searchParams.get("userId")
    if (!userId) {
      return NextResponse.json({ error: "ID do usuário é obrigatório" }, { status: 400 })
    }

    const transactions = await prisma.userExpense.findMany({
      where: { user_id: userId },
      orderBy: [{ expense_date: "desc" }, { created_at: "desc" }],
      take: 10,
      select: {
        id: true,
        name: true,
        amount: true,
        category: true,
        type: true,
        payment_type: true,
        expense_date: true,
      },
    })

    return NextResponse.json({ transactions })
  } catch (error) {
    console.error("Erro ao buscar transações do usuário:", error instanceof Error ? error.message : "desconhecido")
    return NextResponse.json({ error: "Erro interno do servidor" }, { status: 500 })
  }
}
