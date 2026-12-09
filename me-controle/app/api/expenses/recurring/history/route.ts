import { NextRequest, NextResponse } from "next/server"
import { requireUser } from "@/lib/session"
import { recurringHistory } from "@/lib/userRecurring"

export const dynamic = "force-dynamic"

/** Quantos lançamentos a recorrência já gerou e o total (usado ao excluir). */
export async function GET(request: NextRequest) {
  try {
    const auth = await requireUser(request)
    if (auth instanceof NextResponse) return auth
    const userId = auth.id

    const id = new URL(request.url).searchParams.get("id")

    if (!id) {
      return NextResponse.json({ error: "Parametro obrigatorio: id" }, { status: 400 })
    }

    const history = await recurringHistory(userId, id)
    if (!history) return NextResponse.json({ error: "Recorrencia nao encontrada" }, { status: 404 })

    return NextResponse.json(history)
  } catch (error) {
    console.error("Erro ao consultar historico da recorrencia:", error)
    return NextResponse.json({ error: "Erro interno do servidor" }, { status: 500 })
  }
}
