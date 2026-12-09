import { type NextRequest, NextResponse } from "next/server"
import { deleteUser, getUsersPage } from "@/lib/auth"
import { requireAdmin } from "@/lib/session"

export async function GET(request: NextRequest) {
  try {
    const auth = await requireAdmin(request)
    if (auth instanceof NextResponse) return auth

    const { searchParams } = new URL(request.url)
    const page = Number(searchParams.get("page") ?? "1")
    const limit = Number(searchParams.get("limit") ?? "20")

    const result = await getUsersPage({
      page: Number.isFinite(page) ? page : 1,
      limit: Number.isFinite(limit) ? limit : 20,
    })
    return NextResponse.json(result)
  } catch (error) {
    console.error("Erro na API de admin/users:", error instanceof Error ? error.message : "desconhecido")
    return NextResponse.json({ error: "Erro interno do servidor" }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const auth = await requireAdmin(request)
    if (auth instanceof NextResponse) return auth

    const userId = new URL(request.url).searchParams.get("userId")
    if (!userId) {
      return NextResponse.json({ error: "ID do usuário é obrigatório" }, { status: 400 })
    }
    if (userId === auth.id) {
      return NextResponse.json({ error: "Você não pode excluir a própria conta por aqui" }, { status: 400 })
    }

    const success = await deleteUser(userId)
    if (!success) {
      return NextResponse.json({ error: "Erro ao deletar usuário" }, { status: 500 })
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Erro na API de admin/users DELETE:", error instanceof Error ? error.message : "desconhecido")
    return NextResponse.json({ error: "Erro interno do servidor" }, { status: 500 })
  }
}
