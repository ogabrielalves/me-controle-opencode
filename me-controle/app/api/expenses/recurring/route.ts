import { NextRequest, NextResponse } from "next/server"
import { requireUser } from "@/lib/session"
import { isValidAmount, isValidPaymentType, isValidRecurrenceDate, isValidText, NAME_MAX, CATEGORY_MAX } from "@/lib/validation"
import { createRecurring, deleteRecurring, listRecurring, patchRecurring, type RecurringPatch } from "@/lib/userRecurring"
import { upcomingDates } from "@/lib/recurrence"

/** Cria uma regra recorrente e já lança as ocorrências vencidas. */
export async function POST(request: NextRequest) {
  try {
    const auth = await requireUser(request)
    if (auth instanceof NextResponse) return auth
    const userId = auth.id

    const body = await request.json()
    const { type, name, amount, category, paymentType, date, frequency, day, month, endAfter } = body

    if (!name || !category || !date) {
      return NextResponse.json({ error: "Campos obrigatorios: name, category, date" }, { status: 400 })
    }
    if (type !== "income" && type !== "expense") {
      return NextResponse.json({ error: "Campo type deve ser 'income' ou 'expense'" }, { status: 400 })
    }
    if (type === "expense" && !isValidPaymentType(paymentType)) {
      return NextResponse.json({ error: "Forma de pagamento invalida (credit, debit, pix ou cash)" }, { status: 400 })
    }

    const amountNumber = Number(amount)
    if (!isValidAmount(amountNumber)) {
      return NextResponse.json({ error: "Valor invalido" }, { status: 400 })
    }
    if (!isValidText(name, NAME_MAX) || !isValidText(category, CATEGORY_MAX)) {
      return NextResponse.json({ error: "Descricao ou categoria invalida" }, { status: 400 })
    }
    if (!isValidRecurrenceDate(date)) {
      return NextResponse.json({ error: "Data invalida" }, { status: 400 })
    }
    if (frequency !== "weekly" && frequency !== "monthly" && frequency !== "yearly") {
      return NextResponse.json({ error: "Frequencia invalida" }, { status: 400 })
    }

    const dayNumber = Number(day)
    const maxDay = frequency === "weekly" ? 6 : 28
    const minDay = frequency === "weekly" ? 0 : 1
    if (!Number.isInteger(dayNumber) || dayNumber < minDay || dayNumber > maxDay) {
      return NextResponse.json({ error: "Dia invalido" }, { status: 400 })
    }

    const monthNumber = frequency === "yearly" ? Number(month) : undefined
    if (frequency === "yearly" && (!Number.isInteger(monthNumber) || monthNumber! < 1 || monthNumber! > 12)) {
      return NextResponse.json({ error: "Mes invalido" }, { status: 400 })
    }

    const end = endAfter === null || endAfter === undefined ? null : Number(endAfter)
    if (end !== null && (!Number.isInteger(end) || end < 1 || end > 120)) {
      return NextResponse.json({ error: "Numero de repeticoes invalido" }, { status: 400 })
    }

    const rule = { frequency, day: dayNumber, month: monthNumber }
    const created = await createRecurring(userId, {
      type,
      name: String(name).trim(),
      amount: amountNumber,
      category,
      paymentType: type === "income" ? null : paymentType,
      startDate: date,
      rule,
      endAfter: end,
    })

    if (!created) {
      return NextResponse.json({ error: "Nao foi possivel criar a recorrencia" }, { status: 500 })
    }

    return NextResponse.json({
      success: true,
      recurringId: created.id,
      firstDate: upcomingDates(rule, date, 1)[0],
    })
  } catch (error) {
    console.error("Erro critico na API de recorrencias:", error)
    return NextResponse.json({ error: "Erro interno do servidor" }, { status: 500 })
  }
}

export const dynamic = "force-dynamic"

/** Lista as recorrências do usuário. */
export async function GET(request: NextRequest) {
  try {
    const auth = await requireUser(request)
    if (auth instanceof NextResponse) return auth
    const userId = auth.id

    const items = await listRecurring(userId)
    return NextResponse.json({ items })
  } catch (error) {
    console.error("Erro ao listar recorrencias:", error)
    return NextResponse.json({ error: "Erro interno do servidor" }, { status: 500 })
  }
}

/** Pausa, retoma, cancela, restaura ou edita uma recorrência. */
export async function PATCH(request: NextRequest) {
  try {
    const auth = await requireUser(request)
    if (auth instanceof NextResponse) return auth
    const userId = auth.id

    const body = await request.json()
    const { id, action } = body

    if (!id) {
      return NextResponse.json({ error: "Campo obrigatorio: id" }, { status: 400 })
    }

    let patch: RecurringPatch
    if (action === "pause" || action === "resume") {
      patch = { action }
    } else if (action === "cancel") {
      if (body.mode !== "now" && body.mode !== "next") {
        return NextResponse.json({ error: "Modo de cancelamento invalido" }, { status: 400 })
      }
      patch = { action, mode: body.mode }
    } else if (action === "restore") {
      const endAfter = body.endAfter === null ? null : Number(body.endAfter)
      const validDate = isValidRecurrenceDate(body.nextDate)
      if (
        typeof body.active !== "boolean" ||
        (endAfter !== null && (!Number.isInteger(endAfter) || endAfter < 1 || endAfter > 1000)) ||
        !validDate
      ) {
        return NextResponse.json({ error: "Dados de restauracao invalidos" }, { status: 400 })
      }
      patch = { action, active: body.active, endAfter, nextDate: String(body.nextDate) }
    } else if (action === "edit") {
      const amount = Number(body.amount)
      const frequency = body.frequency
      const day = Number(body.day)
      const endAfter = body.endAfter === null || body.endAfter === undefined ? null : Number(body.endAfter)
      const maxDay = frequency === "weekly" ? 6 : 28
      const minDay = frequency === "weekly" ? 0 : 1

      if (!isValidText(body.name, NAME_MAX) || !isValidAmount(amount)) {
        return NextResponse.json({ error: "Descricao e valor sao obrigatorios" }, { status: 400 })
      }
      if (frequency !== "weekly" && frequency !== "monthly" && frequency !== "yearly") {
        return NextResponse.json({ error: "Frequencia invalida" }, { status: 400 })
      }
      if (!Number.isInteger(day) || day < minDay || day > maxDay) {
        return NextResponse.json({ error: "Dia invalido" }, { status: 400 })
      }
      if (endAfter !== null && (!Number.isInteger(endAfter) || endAfter < 1 || endAfter > 1000)) {
        return NextResponse.json({ error: "Numero de repeticoes invalido" }, { status: 400 })
      }
      const month = body.month === undefined || body.month === null ? undefined : Number(body.month)
      if (frequency === "yearly" && month !== undefined && (!Number.isInteger(month) || month < 1 || month > 12)) {
        return NextResponse.json({ error: "Mes invalido" }, { status: 400 })
      }

      patch = { action, name: String(body.name).trim(), amount, frequency, day, month, endAfter }
    } else {
      return NextResponse.json({ error: "Acao invalida" }, { status: 400 })
    }

    const previous = await patchRecurring(userId, id, patch)
    if (!previous) return NextResponse.json({ error: "Recorrencia nao encontrada" }, { status: 404 })

    return NextResponse.json({ success: true, previous })
  } catch (error) {
    console.error("Erro ao atualizar recorrencia:", error)
    return NextResponse.json({ error: "Erro interno do servidor" }, { status: 500 })
  }
}

/** Exclui a regra de uma recorrência. Com wipe=true apaga também os lançamentos que ela gerou. */
export async function DELETE(request: NextRequest) {
  try {
    const auth = await requireUser(request)
    if (auth instanceof NextResponse) return auth
    const userId = auth.id

    const { searchParams } = new URL(request.url)
    const id = searchParams.get("id")

    if (!id) {
      return NextResponse.json({ error: "Parametro obrigatorio: id" }, { status: 400 })
    }

    const wipe = searchParams.get("wipe") === "true"
    const result = await deleteRecurring(userId, id, wipe)
    if (!result) return NextResponse.json({ error: "Recorrencia nao encontrada" }, { status: 404 })

    return NextResponse.json({ success: true, rule: result.rule, wiped: result.wiped })
  } catch (error) {
    console.error("Erro ao excluir recorrencia:", error)
    return NextResponse.json({ error: "Erro interno do servidor" }, { status: 500 })
  }
}
