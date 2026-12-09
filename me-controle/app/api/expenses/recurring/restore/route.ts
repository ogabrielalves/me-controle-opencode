import { NextRequest, NextResponse } from "next/server"
import { requireUser } from "@/lib/session"
import {
  isValidAmount,
  isValidISODate,
  isValidRecurrenceDate,
  isValidRuleDay,
  isValidText,
  NAME_MAX,
  CATEGORY_MAX,
} from "@/lib/validation"
import { restoreRecurring, type RecurringSnapshot, type WipedTransaction } from "@/lib/userRecurring"

const MAX_GENERATED = 5000
const MAX_END_AFTER = 1000

/** Recria uma recorrência excluída e os lançamentos apagados junto (botão "Desfazer"). */
export async function POST(request: NextRequest) {
  try {
    const auth = await requireUser(request)
    if (auth instanceof NextResponse) return auth
    const userId = auth.id

    const { rule, wiped } = await request.json()

    const validRule =
      rule &&
      (rule.type === "income" || rule.type === "expense") &&
      isValidText(rule.name, NAME_MAX) &&
      isValidAmount(Number(rule.amount)) &&
      isValidText(rule.category, CATEGORY_MAX) &&
      ["weekly", "monthly", "yearly"].includes(rule.frequency) &&
      isValidRuleDay(rule.frequency, rule.day) &&
      (rule.frequency !== "yearly" || (Number.isInteger(rule.month) && rule.month >= 1 && rule.month <= 12)) &&
      isValidRecurrenceDate(rule.nextDate) &&
      Number.isInteger(rule.generatedCount) &&
      rule.generatedCount >= 0 &&
      rule.generatedCount <= MAX_GENERATED &&
      (rule.endAfter === null ||
        (Number.isInteger(rule.endAfter) && rule.endAfter >= 1 && rule.endAfter <= MAX_END_AFTER && rule.generatedCount <= rule.endAfter)) &&
      typeof rule.active === "boolean"

    const validWiped =
      Array.isArray(wiped) &&
      wiped.length <= 1000 &&
      wiped.every(
        (w: any) =>
          (w?.type === "income" || w?.type === "expense") &&
          isValidText(w?.name, NAME_MAX) &&
          isValidAmount(Number(w?.amount)) &&
          isValidText(w?.category, CATEGORY_MAX) &&
          isValidISODate(w?.date),
      )

    if (!validRule || !validWiped) {
      return NextResponse.json({ error: "Dados de restauracao invalidos" }, { status: 400 })
    }

    const ok = await restoreRecurring(userId, rule as RecurringSnapshot, wiped as WipedTransaction[])
    if (!ok) return NextResponse.json({ error: "Nao foi possivel restaurar" }, { status: 500 })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Erro ao restaurar recorrencia:", error)
    return NextResponse.json({ error: "Erro interno do servidor" }, { status: 500 })
  }
}
