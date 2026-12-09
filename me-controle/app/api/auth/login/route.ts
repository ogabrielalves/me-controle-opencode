import { type NextRequest, NextResponse } from "next/server"
import { loginUser } from "@/lib/auth"
import { csrfGuard, startSession } from "@/lib/session"
import { clearKey, clientIp, release, reserve } from "@/lib/rate-limit"

const WINDOW = 15 * 60 * 1000
const MAX_PAIR = 8
const MAX_EMAIL = 60
const MAX_IP = 30

function tooMany(retryAfter: number) {
  return NextResponse.json(
    { error: "Muitas tentativas. Tente novamente em alguns minutos." },
    { status: 429, headers: { "Retry-After": String(retryAfter) } },
  )
}

export async function POST(request: NextRequest) {
  try {
    const blocked = csrfGuard(request)
    if (blocked) return blocked

    const body = await request.json()
    const email = typeof body?.email === "string" ? body.email.trim() : ""
    const password = typeof body?.password === "string" ? body.password : ""

    if (!email || !password || email.length > 254 || password.length > 128) {
      return NextResponse.json({ error: "Email e senha são obrigatórios" }, { status: 400 })
    }

    const ip = clientIp(request)
    const pairKey = `login:pair:${email.toLowerCase()}|${ip}`
    const emailKey = `login:email:${email.toLowerCase()}`
    const ipKey = `login:ip:${ip}`

    const pair = reserve(pairKey, MAX_PAIR, WINDOW)
    if (!pair.ok) return tooMany(pair.retryAfter)
    const byEmail = reserve(emailKey, MAX_EMAIL, WINDOW)
    if (!byEmail.ok) {
      release(pairKey)
      return tooMany(byEmail.retryAfter)
    }
    const byIp = reserve(ipKey, MAX_IP, WINDOW)
    if (!byIp.ok) {
      release(pairKey)
      release(emailKey)
      return tooMany(byIp.retryAfter)
    }

    const result = await loginUser(email, password)
    if (!result.success || !result.user) {
      return NextResponse.json({ error: result.error }, { status: 401 })
    }

    clearKey(pairKey)
    release(emailKey)
    release(ipKey)
    const response = NextResponse.json({ user: result.user }, { status: 200 })
    await startSession(response, result.user.id)
    return response
  } catch (error) {
    console.error("Erro na API de login:", error instanceof Error ? error.message : "desconhecido")
    return NextResponse.json({ error: "Erro interno do servidor" }, { status: 500 })
  }
}
