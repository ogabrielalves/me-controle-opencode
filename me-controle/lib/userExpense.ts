// /lib/userExpense.ts
import { Expense, ExpenseRequest } from "@/app/types/expenses";
import { escapeLike } from "@/lib/validation"
import { prisma } from "./prisma";
import { Decimal } from "@prisma/client/runtime/library";
import { Prisma } from "@prisma/client";

function monthStart(year: number, month: number, day = 1) {
    return new Date(Date.UTC(year, month - 1, day, 0, 0, 0, 0))
}

function parseDateOnlyUTC(date: string) {
    const [year, month, day] = date.split("-").map(Number)
    return new Date(Date.UTC(year, month - 1, day, 0, 0, 0, 0))
}

function monthRange(year: number, month?: number) {
    if (!month) {
        return { start: monthStart(year, 1, 1), end: monthStart(year + 1, 1, 1) }
    }

    const start = monthStart(year, month, 1)
    const endMonth = month === 12 ? 1 : month + 1
    const endYear = month === 12 ? year + 1 : year
    const end = monthStart(endYear, endMonth, 1)

    return { start, end }
}

export async function addUserExpense(userId: string, expense: ExpenseRequest) {
    try {
        const newExpense = await prisma.userExpense.create({
            data: {
                user_id: userId,
                type: expense.type,
                name: expense.name,
                amount: new Decimal(expense.amount),
                category: expense.category,
                payment_type: expense.payment_type ?? null,
                expense_date: parseDateOnlyUTC(expense.expense_date as string),
            },
        });

        return newExpense;
    } catch (error) {
        console.error("Erro ao adicionar despesa:", error);
        return null;
    }
}

export async function getUserExpenses(userId: string, month?: number, year?: number, limit = 500): Promise<Expense[]> {
    try {
        if (!year) throw new Error("Ano é obrigatório");

        const { start: startDate, end: endDate } = monthRange(year, month);

        const expenses = await prisma.userExpense.findMany({
            where: {
                user_id: userId,
                expense_date: {
                    gte: startDate,
                    lt: endDate,
                },
            },
            orderBy: [
                { expense_date: "desc" },
                { created_at: "desc" },
            ],
            take: limit,
        });

        return expenses as unknown as Expense[];
    } catch (error) {
        console.error("Erro ao buscar despesas:", error);
        return [];
    }
}

const INSTALLMENT_NAME = /^(.*) \((\d+)\/(\d+)\)$/

/**
 * Parcelas são linhas independentes nomeadas "Nome (i/n)". Devolve a parcela
 * pedida e as seguintes (i..n) do mesmo parcelamento, ou null se não for parcelada.
 */
export async function getInstallmentSeries(userId: string, expenseId: string) {
    const current = await prisma.userExpense.findFirst({ where: { id: expenseId, user_id: userId } })
    if (!current) return null

    const match = INSTALLMENT_NAME.exec(current.name)
    if (!match || current.payment_type !== "credit") return null

    const [, base, indexStr, totalStr] = match
    const index = Number(indexStr)
    const total = Number(totalStr)

    const candidates = await prisma.userExpense.findMany({
        where: {
            user_id: userId,
            type: current.type,
            category: current.category,
            payment_type: "credit",
            name: { startsWith: `${base} (` },
            expense_date: { gte: current.expense_date },
        },
        orderBy: { expense_date: "asc" },
    })

    const following = candidates.filter((row) => {
        const m = INSTALLMENT_NAME.exec(row.name)
        return !!m && m[1] === base && Number(m[3]) === total && Number(m[2]) >= index
    })

    return { base, index, total, current, following }
}

export async function deleteUserExpensesByIds(userId: string, ids: string[]) {
    try {
        const rows = await prisma.userExpense.findMany({ where: { user_id: userId, id: { in: ids } } })
        await prisma.userExpense.deleteMany({ where: { user_id: userId, id: { in: ids } } })
        return rows
    } catch (error) {
        console.error("Erro ao deletar despesas por ids:", error)
        return null
    }
}

export async function searchUserExpenses({
    userId,
    month,
    year,
    page = 1,
    limit = 20,
    transactionType = "all",
    category,
    paymentType,
    search,
}: {
    userId: string
    month?: number
    year: number
    page?: number
    limit?: number
    transactionType?: "all" | "expense" | "income"
    category?: string
    paymentType?: string
    search?: string
}): Promise<{
    expenses: Expense[]
    page: number
    limit: number
    total: number
    totals: { income: number; expense: number; balance: number }
}> {
    const safeLimit = Math.min(50, Math.max(1, Math.trunc(limit)))
    const safePage = Math.max(1, Math.trunc(page))
    const skip = (safePage - 1) * safeLimit

    const { start, end } = monthRange(year, month)

    const where: Prisma.UserExpenseWhereInput = {
        user_id: userId,
        expense_date: { gte: start, lt: end },
    }

    if (transactionType === "expense") where.type = "expense"
    if (transactionType === "income") where.type = "income"

    if (category && category !== "all") where.category = category

    if (paymentType && paymentType !== "all") {
        where.payment_type = paymentType
    }

    if (search && search.trim()) {
        where.name = { contains: escapeLike(search.trim()), mode: "insensitive" }
    }

    const { type: _typeFilter, ...whereForTotals } = where as { type?: string } & Prisma.UserExpenseWhereInput

    const [total, expenses, totalsAgg] = await Promise.all([
        prisma.userExpense.count({ where }),
        prisma.userExpense.findMany({
            where,
            orderBy: [{ expense_date: "desc" }, { created_at: "desc" }],
            take: safeLimit,
            skip,
        }),
        prisma.userExpense.groupBy({
            by: ["type"],
            where: whereForTotals,
            _sum: { amount: true },
        }),
    ])

    const income = Number(totalsAgg.find(r => r.type === "income")?._sum.amount ?? 0)
    const expense = Number(totalsAgg.find(r => r.type === "expense")?._sum.amount ?? 0)

    return {
        expenses: expenses as unknown as Expense[],
        page: safePage,
        limit: safeLimit,
        total,
        totals: { income, expense, balance: income - expense },
    }
}

export async function updateUserExpense(
    expenseId: string,
    userId: string,
    expense: {
        type: "income" | "expense"
        name: string
        amount: number
        category: string
        payment_type?: string | null
        expense_date: string | Date
    }
) {
    try {
        const updatedExpense = await prisma.userExpense.update({
            where: {
                id: expenseId,
                user_id: userId,
            },
            data: {
                type: expense.type,
                name: expense.name,
                amount: new Decimal(expense.amount),
                category: expense.category,
                payment_type: expense.payment_type ?? null,
                expense_date: parseDateOnlyUTC(typeof expense.expense_date === "string" ? expense.expense_date : expense.expense_date.toISOString().slice(0, 10)),
            },
        })

        return updatedExpense
    } catch (error) {
        console.error("Erro ao atualizar despesa:", error)
        return null
    }
}

export async function addUserExpenses(userId: string, expenses: ExpenseRequest[]) {
    try {
        const createdExpenses = await prisma.$transaction(
            expenses.map((expense) =>
                prisma.userExpense.create({
                    data: {
                        user_id: userId,
                        type: expense.type,
                        name: expense.name,
                        amount: new Decimal(expense.amount),
                        category: expense.category,
                        payment_type: expense.payment_type ?? null,
                        expense_date: parseDateOnlyUTC(expense.expense_date as string),
                    },
                })
            )
        );

        return createdExpenses;
    } catch (error) {
        console.error("Erro ao adicionar despesas em lote:", error);
        return null;
    }
}

export async function deleteUserExpensesByMonth(
    userId: string,
    month: number,
    year: number,
    transactionType: "expense" | "income" | "all" = "expense"
): Promise<number | null> {
    try {
        const { start: startDate, end: endDate } = monthRange(year, month)

        const typeFilter =
            transactionType === "expense"
                ? "expense"
                : transactionType === "income"
                    ? "income"
                    : undefined;

        const result = await prisma.userExpense.deleteMany({
            where: {
                user_id: userId,
                ...(typeFilter ? { type: typeFilter } : {}),
                expense_date: {
                    gte: startDate,
                    lt: endDate,
                },
            },
        });

        return result.count;
    } catch (error) {
        console.error("Erro ao deletar despesas por mês:", error);
        return null;
    }
}

export interface MonthExpenseSummary {
    count: number
    total: number
    categories: Array<{ category: string; total: number }>
}

/** Despesas do ano agrupadas por mês: quantidade, total e total por categoria (modal de limpar mês). */
export async function getExpenseMonthSummary(userId: string, year: number): Promise<MonthExpenseSummary[]> {
    const { start, end } = monthRange(year)

    const rows = await prisma.userExpense.findMany({
        where: { user_id: userId, type: "expense", expense_date: { gte: start, lt: end } },
        select: { expense_date: true, amount: true, category: true },
    })

    const months = Array.from({ length: 12 }, () => ({
        count: 0,
        total: 0,
        by: {} as Record<string, number>,
    }))

    for (const row of rows) {
        const m = row.expense_date.getUTCMonth()
        const value = Number(row.amount)
        months[m].count += 1
        months[m].total += value
        months[m].by[row.category] = (months[m].by[row.category] ?? 0) + value
    }

    return months.map((m) => ({
        count: m.count,
        total: m.total,
        categories: Object.entries(m.by)
            .map(([category, total]) => ({ category, total }))
            .sort((a, b) => b.total - a.total),
    }))
}
