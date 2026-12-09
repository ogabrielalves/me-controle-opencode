import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { requireUser } from "@/lib/session"

export const dynamic = "force-dynamic"

export async function GET(request: NextRequest) {
  const auth = await requireUser(request)
  if (auth instanceof NextResponse) return auth

  const user = await prisma.user.findUnique({
    where: { id: auth.id },
    select: { id: true, email: true, name: true, role: true, salary: true, created_at: true },
  })
  if (!user) return NextResponse.json({ error: "Não autenticado" }, { status: 401 })

  return NextResponse.json({ user })
}
