import { type NextRequest, NextResponse } from "next/server"
import { registerUser } from "@/lib/auth"
import { csrfGuard, startSession } from "@/lib/session"
import { clientIp, rateLimit } from "@/lib/rate-limit"

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export async function POST(request: NextRequest) {
  try {
    const blocked = csrfGuard(request)
    if (blocked) return blocked

    const limited = rateLimit(`register:ip:${clientIp(request)}`, 5, 60 * 60 * 1000)
    if (!limited.ok) {
      return NextResponse.json(
        { error: "Muitas tentativas. Tente novamente mais tarde." },
        { status: 429, headers: { "Retry-After": String(limited.retryAfter) } },
      )
    }

    const body = await request.json()
    const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : ""
    const name = typeof body?.name === "string" ? body.name.trim() : ""
    const password = typeof body?.password === "string" ? body.password : ""

    if (!email || !name || !password) {
      return NextResponse.json({ error: "Todos os campos são obrigatórios" }, { status: 400 })
    }
    if (!EMAIL_RE.test(email) || email.length > 254 || name.length > 120) {
      return NextResponse.json({ error: "Dados inválidos" }, { status: 400 })
    }
    if (password.length < 8 || password.length > 128) {
      return NextResponse.json({ error: "A senha deve ter entre 8 e 128 caracteres" }, { status: 400 })
    }

    const result = await registerUser(email, name, password)
    if (!result.success || !result.user) {
      return NextResponse.json({ error: result.error }, { status: 400 })
    }

    const response = NextResponse.json({ user: result.user }, { status: 200 })
    await startSession(response, result.user.id)
    return response
  } catch (error) {
    console.error("Erro na API de registro:", error instanceof Error ? error.message : "desconhecido")
    return NextResponse.json({ error: "Erro interno do servidor" }, { status: 500 })
  }
}
