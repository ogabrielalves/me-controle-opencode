import { NextResponse } from "next/server"
import { randomInt } from "crypto"
import { db } from "@/lib/db"
import { requireUser } from "@/lib/session"
import { rateLimit } from "@/lib/rate-limit"

export const runtime = "nodejs"

export async function POST(request: Request) {
  const auth = await requireUser(request)
  if (auth instanceof NextResponse) return auth

  const limited = rateLimit(`tg-code:${auth.id}`, 10, 60 * 60 * 1000)
  if (!limited.ok) {
    return NextResponse.json(
      { error: "Muitas tentativas. Tente novamente mais tarde." },
      { status: 429, headers: { "Retry-After": String(limited.retryAfter) } },
    )
  }

  const userId = auth.id
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0")
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000)

  // Invalida códigos anteriores do mesmo usuário
  await db.query(
    `UPDATE telegram_link_codes SET used = TRUE WHERE user_id = $1 AND used = FALSE`,
    [userId]
  )

  // Cria novo código
  await db.query(
    `INSERT INTO telegram_link_codes (user_id, code, expires_at) VALUES ($1, $2, $3)`,
    [userId, code, expiresAt.toISOString()]
  )

  return NextResponse.json({
    code,
    expiresAt: expiresAt.toISOString(),
  })
}
