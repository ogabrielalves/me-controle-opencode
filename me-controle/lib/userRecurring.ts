// /lib/userRecurring.ts
import { Decimal } from "@prisma/client/runtime/library"
import { prisma } from "./prisma"
import {
  firstOccurrence,
  nextOccurrence,
  parseISODate,
  previousOccurrence,
  toISODate,
  type Frequency,
  type RecurrenceRule,
} from "./recurrence"

const MAX_PER_RUN = 400

/** Data de hoje no Brasil, para decidir o que já venceu. */
function todayBR() {
  return parseISODate(new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" }))
}

export async function createRecurring(
  userId: string,
  input: {
    type: "income" | "expense"
    name: string
    amount: number
    category: string
    paymentType: string | null
    startDate: string
    rule: RecurrenceRule
    endAfter: number | null
  },
) {
  try {
    const rule = await prisma.recurringExpense.create({
      data: {
        user_id: userId,
        type: input.type,
        name: input.name,
        amount: new Decimal(input.amount),
        category: input.category,
        payment_type: input.paymentType,
        frequency: input.rule.frequency,
        day: input.rule.day,
        month: input.rule.frequency === "yearly" ? input.rule.month ?? null : null,
        next_date: firstOccurrence(input.rule, parseISODate(input.startDate)),
        end_after: input.endAfter,
      },
    })

    await materializeRecurring(userId)
    return rule
  } catch (error) {
    console.error("Erro ao criar recorrência:", error)
    return null
  }
}

/**
 * Transforma em lançamentos as ocorrências já vencidas das recorrências do usuário.
 * Idempotente: a regra só avança se ninguém a avançou antes (trava otimista em next_date).
 * Nunca lança erro: se a tabela ainda não existir, a listagem segue normal.
 */
export async function materializeRecurring(userId: string) {
  try {
    const today = todayBR()
    const rules = await prisma.recurringExpense.findMany({
      where: { user_id: userId, active: true, next_date: { lte: today } },
    })

    for (const rule of rules) {
      const spec: RecurrenceRule = {
        frequency: rule.frequency as Frequency,
        day: rule.day,
        month: rule.month ?? undefined,
      }

      const dates: Date[] = []
      let cursor = rule.next_date
      let count = rule.generated_count
      while (cursor <= today && (rule.end_after === null || count < rule.end_after) && dates.length < MAX_PER_RUN) {
        dates.push(cursor)
        cursor = nextOccurrence(spec, cursor)
        count++
      }
      if (dates.length === 0) continue

      const finished = rule.end_after !== null && count >= rule.end_after

      await prisma.$transaction(async (tx) => {
        const claimed = await tx.recurringExpense.updateMany({
          where: { id: rule.id, next_date: rule.next_date },
          data: { next_date: cursor, generated_count: count, active: !finished },
        })
        if (claimed.count === 0) return

        await tx.userExpense.createMany({
          data: dates.map((date) => ({
            user_id: userId,
            type: rule.type,
            name: rule.name,
            amount: rule.amount,
            category: rule.category,
            payment_type: rule.payment_type,
            expense_date: date,
          })),
        })
      })
    }
  } catch (error) {
    console.error("Erro ao gerar recorrências:", error)
  }
}

export type RecurringStatus = "ativa" | "pausada" | "encerrando" | "cancelada"

export interface RecurringItem {
  id: string
  type: "income" | "expense"
  name: string
  amount: number
  category: string
  paymentType: string | null
  frequency: Frequency
  day: number
  month: number | null
  nextDate: string
  endAfter: number | null
  generatedCount: number
  active: boolean
  /** Data da primeira cobrança, calculada de trás para frente a partir da próxima. */
  since: string
  status: RecurringStatus
}

function ruleOf(row: { frequency: string; day: number; month: number | null }): RecurrenceRule {
  return { frequency: row.frequency as Frequency, day: row.day, month: row.month ?? undefined }
}

function statusOf(row: { active: boolean; end_after: number | null; generated_count: number }): RecurringStatus {
  const finished = row.end_after !== null && row.generated_count >= row.end_after
  if (finished) return "cancelada"
  if (!row.active) return "pausada"
  // Falta uma cobrança antes de encerrar: o usuário cancelou "depois da próxima" (ou o limite está no fim)
  if (row.end_after !== null && row.generated_count === row.end_after - 1) return "encerrando"
  return "ativa"
}

/** Lista as recorrências do usuário já com as cobranças vencidas lançadas. */
export async function listRecurring(userId: string): Promise<RecurringItem[]> {
  await materializeRecurring(userId)

  const rows = await prisma.recurringExpense.findMany({
    where: { user_id: userId },
    orderBy: [{ created_at: "asc" }],
  })

  return rows.map((row) => {
    const rule = ruleOf(row)
    let first = row.next_date
    for (let i = 0; i < row.generated_count; i++) first = previousOccurrence(rule, first)

    return {
      id: row.id,
      type: row.type as "income" | "expense",
      name: row.name,
      amount: Number(row.amount),
      category: row.category,
      paymentType: row.payment_type,
      frequency: rule.frequency,
      day: row.day,
      month: row.month,
      nextDate: toISODate(row.next_date),
      endAfter: row.end_after,
      generatedCount: row.generated_count,
      active: row.active,
      since: toISODate(first),
      status: statusOf(row),
    }
  })
}

export type RecurringPatch =
  | { action: "pause" }
  | { action: "resume" }
  | { action: "cancel"; mode: "now" | "next" }
  | { action: "restore"; active: boolean; endAfter: number | null; nextDate: string }
  | {
      action: "edit"
      name: string
      amount: number
      frequency: Frequency
      day: number
      month?: number
      endAfter: number | null
    }

/** Aplica uma ação do usuário a uma recorrência dele. Devolve o estado anterior (para desfazer) ou null. */
export async function patchRecurring(userId: string, id: string, patch: RecurringPatch) {
  try {
    const current = await prisma.recurringExpense.findFirst({ where: { id, user_id: userId } })
    if (!current) return null

    const previous = { active: current.active, endAfter: current.end_after, nextDate: toISODate(current.next_date) }
    const today = todayBR()

    if (patch.action === "pause") {
      await prisma.recurringExpense.update({ where: { id }, data: { active: false } })
    } else if (patch.action === "resume") {
      // Cobranças que venceram durante a pausa não são lançadas retroativamente
      const next = current.next_date < today ? firstOccurrence(ruleOf(current), today) : current.next_date
      await prisma.recurringExpense.update({ where: { id }, data: { active: true, next_date: next } })
    } else if (patch.action === "cancel") {
      if (patch.mode === "now") {
        await prisma.recurringExpense.update({
          where: { id },
          data: { active: false, end_after: current.generated_count },
        })
      } else {
        await prisma.recurringExpense.update({
          where: { id },
          data: { active: true, end_after: current.generated_count + 1 },
        })
      }
    } else if (patch.action === "restore") {
      await prisma.recurringExpense.update({
        where: { id },
        data: { active: patch.active, end_after: patch.endAfter, next_date: parseISODate(patch.nextDate) },
      })
    } else {
      const scheduleChanged =
        patch.frequency !== current.frequency ||
        patch.day !== current.day ||
        (patch.frequency === "yearly" && (patch.month ?? null) !== current.month)

      const rule: RecurrenceRule = {
        frequency: patch.frequency,
        day: patch.day,
        month: patch.frequency === "yearly" ? patch.month ?? current.month ?? undefined : undefined,
      }

      await prisma.recurringExpense.update({
        where: { id },
        data: {
          name: patch.name,
          amount: new Decimal(patch.amount),
          frequency: rule.frequency,
          day: rule.day,
          month: rule.frequency === "yearly" ? rule.month ?? null : null,
          end_after: patch.endAfter,
          ...(scheduleChanged ? { next_date: firstOccurrence(rule, today) } : {}),
        },
      })
    }

    return previous
  } catch (error) {
    console.error("Erro ao atualizar recorrência:", error)
    return null
  }
}

/** Datas em que a regra já gerou lançamentos: da primeira cobrança até a última já lançada. */
function generatedDates(rule: RecurrenceRule, nextDate: Date, count: number): Date[] {
  let first = nextDate
  for (let i = 0; i < count; i++) first = previousOccurrence(rule, first)

  const dates: Date[] = []
  let d = first
  for (let i = 0; i < count; i++) {
    dates.push(d)
    d = nextOccurrence(rule, d)
  }
  return dates
}

type RuleRow = NonNullable<Awaited<ReturnType<typeof prisma.recurringExpense.findFirst>>>

/**
 * Lançamentos que esta regra gerou. Não há vínculo no banco, então só contam os que batem exatamente
 * com a regra (nome, tipo, categoria, pagamento, valor) e caem nas datas de cobrança dela.
 */
async function findGenerated(row: RuleRow) {
  if (row.generated_count === 0) return []
  const dates = generatedDates(ruleOf(row), row.next_date, row.generated_count)

  return prisma.userExpense.findMany({
    where: {
      user_id: row.user_id,
      type: row.type,
      name: row.name,
      category: row.category,
      payment_type: row.payment_type,
      amount: row.amount,
      expense_date: { in: dates },
    },
  })
}

/** Quantos lançamentos e quanto dinheiro a recorrência já gerou (para o modal de exclusão). */
export async function recurringHistory(userId: string, id: string) {
  try {
    const row = await prisma.recurringExpense.findFirst({ where: { id, user_id: userId } })
    if (!row) return null

    const generated = await findGenerated(row)
    return {
      count: generated.length,
      total: generated.reduce((sum, g) => sum + Number(g.amount), 0),
    }
  } catch (error) {
    console.error("Erro ao calcular histórico da recorrência:", error)
    return null
  }
}

export interface RecurringSnapshot {
  type: "income" | "expense"
  name: string
  amount: number
  category: string
  paymentType: string | null
  frequency: Frequency
  day: number
  month: number | null
  nextDate: string
  endAfter: number | null
  generatedCount: number
  active: boolean
}

export interface WipedTransaction {
  type: "income" | "expense"
  name: string
  amount: number
  category: string
  paymentType: string | null
  date: string
}

/**
 * Exclui a regra. Com `wipe`, apaga também os lançamentos que ela gerou.
 * Devolve o que foi removido, para o "Desfazer" poder recriar tudo.
 */
export async function deleteRecurring(userId: string, id: string, wipe = false) {
  try {
    const row = await prisma.recurringExpense.findFirst({ where: { id, user_id: userId } })
    if (!row) return null

    const generated = wipe ? await findGenerated(row) : []

    await prisma.$transaction([
      ...(generated.length > 0
        ? [prisma.userExpense.deleteMany({ where: { id: { in: generated.map((g) => g.id) }, user_id: userId } })]
        : []),
      prisma.recurringExpense.delete({ where: { id } }),
    ])

    const rule: RecurringSnapshot = {
      type: row.type as "income" | "expense",
      name: row.name,
      amount: Number(row.amount),
      category: row.category,
      paymentType: row.payment_type,
      frequency: row.frequency as Frequency,
      day: row.day,
      month: row.month,
      nextDate: toISODate(row.next_date),
      endAfter: row.end_after,
      generatedCount: row.generated_count,
      active: row.active,
    }

    const wiped: WipedTransaction[] = generated.map((g) => ({
      type: g.type as "income" | "expense",
      name: g.name,
      amount: Number(g.amount),
      category: g.category,
      paymentType: g.payment_type,
      date: toISODate(g.expense_date),
    }))

    return { rule, wiped }
  } catch (error) {
    console.error("Erro ao excluir recorrência:", error)
    return null
  }
}

/** Recria uma recorrência excluída (e os lançamentos apagados junto), para o "Desfazer". */
export async function restoreRecurring(userId: string, rule: RecurringSnapshot, wiped: WipedTransaction[]) {
  try {
    await prisma.$transaction(async (tx) => {
      await tx.recurringExpense.create({
        data: {
          user_id: userId,
          type: rule.type,
          name: rule.name,
          amount: new Decimal(rule.amount),
          category: rule.category,
          payment_type: rule.paymentType,
          frequency: rule.frequency,
          day: rule.day,
          month: rule.month,
          next_date: parseISODate(rule.nextDate),
          end_after: rule.endAfter,
          generated_count: rule.generatedCount,
          active: rule.active,
        },
      })

      if (wiped.length > 0) {
        await tx.userExpense.createMany({
          data: wiped.map((w) => ({
            user_id: userId,
            type: w.type,
            name: w.name,
            amount: new Decimal(w.amount),
            category: w.category,
            payment_type: w.paymentType,
            expense_date: parseISODate(w.date),
          })),
        })
      }
    })
    return true
  } catch (error) {
    console.error("Erro ao restaurar recorrência:", error)
    return false
  }
}
