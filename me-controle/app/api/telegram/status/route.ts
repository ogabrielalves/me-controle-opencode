import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { requireUser } from "@/lib/session"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export async function GET(request: Request) {
  const auth = await requireUser(request)
  if (auth instanceof NextResponse) return auth

  const result = await db.query(
    `SELECT telegram_id FROM telegram_bindings WHERE user_id = $1 LIMIT 1`,
    [auth.id]
  )

  return NextResponse.json({ linked: Boolean(result.rows[0]?.telegram_id) })
}
