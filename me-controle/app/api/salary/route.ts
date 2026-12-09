import { type NextRequest, NextResponse } from "next/server"
import { getUserSalary, setUserSalary } from "@/lib/salary"
import { requireUser } from "@/lib/session"
import { isValidAmount } from "@/lib/validation"

export const dynamic = "force-dynamic"

export async function GET(request: NextRequest) {
  try {
    const auth = await requireUser(request)
    if (auth instanceof NextResponse) return auth

    const salary = await getUserSalary(auth.id)
    return NextResponse.json({ salary })
  } catch (error) {
    console.error("Erro na API de salary:", error instanceof Error ? error.message : "desconhecido")
    return NextResponse.json({ error: "Erro interno do servidor" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireUser(request)
    if (auth instanceof NextResponse) return auth

    const body = await request.json()
    const amount = Number(body?.amount)

    if (!isValidAmount(body?.amount, { allowZero: true })) {
      return NextResponse.json({ error: "Valor inválido" }, { status: 400 })
    }

    const success = await setUserSalary(auth.id, amount)
    if (!success) {
      return NextResponse.json({ error: "Erro ao salvar salário" }, { status: 500 })
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Erro na API de salary POST:", error instanceof Error ? error.message : "desconhecido")
    return NextResponse.json({ error: "Erro interno do servidor" }, { status: 500 })
  }
}
