import { type NextRequest, NextResponse } from "next/server"
import { changePassword } from "@/lib/auth"
import { requireUser, startSession } from "@/lib/session"
import { rateLimit } from "@/lib/rate-limit"

export async function POST(request: NextRequest) {
  try {
    const auth = await requireUser(request)
    if (auth instanceof NextResponse) return auth

    const limited = rateLimit(`chpwd:${auth.id}`, 5, 15 * 60 * 1000)
    if (!limited.ok) {
      return NextResponse.json(
        { error: "Muitas tentativas. Tente novamente em alguns minutos." },
        { status: 429, headers: { "Retry-After": String(limited.retryAfter) } },
      )
    }

    const body = await request.json()
    const currentPassword = typeof body?.currentPassword === "string" ? body.currentPassword : ""
    const newPassword = typeof body?.newPassword === "string" ? body.newPassword : ""

    if (!currentPassword || !newPassword) {
      return NextResponse.json({ error: "Todos os campos são obrigatórios" }, { status: 400 })
    }
    if (newPassword.length < 8 || newPassword.length > 128 || currentPassword.length > 128) {
      return NextResponse.json({ error: "A nova senha deve ter entre 8 e 128 caracteres" }, { status: 400 })
    }

    const result = await changePassword(auth.id, currentPassword, newPassword)
    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 400 })
    }

    const response = NextResponse.json({ success: true })
    await startSession(response, auth.id)
    return response
  } catch (error) {
    console.error("Erro na API de troca de senha:", error instanceof Error ? error.message : "desconhecido")
    return NextResponse.json({ error: "Erro interno do servidor" }, { status: 500 })
  }
}
