import { type NextRequest, NextResponse } from "next/server"
import { clearSessionCookie, csrfGuard, getSessionUser, revokeSessions } from "@/lib/session"

export async function POST(request: NextRequest) {
  const blocked = csrfGuard(request, { allowEmptyBody: true })
  if (blocked) return blocked

  const user = await getSessionUser(request)
  if (user) await revokeSessions(user.id)

  const response = NextResponse.json({ success: true })
  clearSessionCookie(response)
  return response
}
