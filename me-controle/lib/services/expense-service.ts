import axios from "axios"

const EXPENSES_CACHE_TTL_MS = 120_000
const expensesCache = new Map<string, { data: any; expiresAt: number }>()
const inFlightRequests = new Map<string, Promise<any>>()

function getCacheKey(userId: string, year: number, month?: number) {
    return `${userId}:${year}:${month ?? "all"}`
}

function invalidateUserCache(userId: string) {
    const searchMarker = `"userId":"${userId}"`
    for (const key of expensesCache.keys()) {
        if (key.startsWith(`${userId}:`) || (key.startsWith("search:") && key.includes(searchMarker))) {
            expensesCache.delete(key)
        }
    }
}

export async function fetchExpenses(userId: string, year: number, month?: number) {
    const cacheKey = getCacheKey(userId, year, month)
    const cached = expensesCache.get(cacheKey)

    if (cached && cached.expiresAt > Date.now()) {
        return cached.data
    }

    const inFlight = inFlightRequests.get(cacheKey)
    if (inFlight) {
        return inFlight
    }

    const requestPromise = axios
        .get("/api/expenses", {
            params: { userId, month, year },
        })
        .then((response) => {
            const data = response.data
            expensesCache.set(cacheKey, {
                data,
                expiresAt: Date.now() + EXPENSES_CACHE_TTL_MS,
            })
            return data
        })
        .finally(() => {
            inFlightRequests.delete(cacheKey)
        })

    inFlightRequests.set(cacheKey, requestPromise)
    return requestPromise
}

function getSearchCacheKey(params: Record<string, any>) {
    return "search:" + JSON.stringify(params, Object.keys(params).sort())
}

export async function searchExpenses(params: {
    userId: string
    year: number
    month: number
    page: number
    limit: number
    transactionType?: "all" | "expense" | "income"
    category?: string
    paymentType?: string
    search?: string
}) {
    const cacheKey = getSearchCacheKey(params)
    const cached = expensesCache.get(cacheKey)
    if (cached && cached.expiresAt > Date.now()) return cached.data

    const inFlight = inFlightRequests.get(cacheKey)
    if (inFlight) return inFlight

    const requestPromise = axios
        .get("/api/expenses", { params })
        .then((response) => {
            expensesCache.set(cacheKey, { data: response.data, expiresAt: Date.now() + EXPENSES_CACHE_TTL_MS })
            return response.data as {
                expenses: any[]
                page: number
                limit: number
                total: number
                totals: { income: number; expense: number; balance: number }
            }
        })
        .finally(() => inFlightRequests.delete(cacheKey))

    inFlightRequests.set(cacheKey, requestPromise)
    return requestPromise
}

export async function createExpense(data: {
    userId: string
    type: "income" | "expense"
    name: string
    amount: number
    paymentType?: string | null
    category: string
    date: string
    installments?: number
}) {
    const response = await axios.post("/api/expenses", data)
    invalidateUserCache(data.userId)
    return response.data
}

export async function deleteExpensesByMonth(
    userId: string,
    year: number,
    month: number,
    transactionType: "expense" | "income" | "all" = "expense"
) {
    const response = await axios.delete("/api/expenses", {
        params: { userId, year, month, transactionType },
    })

    invalidateUserCache(userId)
    return response.data as { success: boolean; deletedCount: number }
}

export async function updateExpense(data: {
    expenseId: string
    userId: string
    type: "income" | "expense"
    name: string
    amount: number
    paymentType?: string | null
    category: string
    date: string
}) {
    const response = await axios.patch("/api/expenses", data)
    invalidateUserCache(data.userId)
    return response.data
}


export interface InstallmentSeries {
    isInstallment: boolean
    base?: string
    index?: number
    total?: number
    following?: Array<{ id: string; amount: number; date: string }>
}

export interface DeletedExpense {
    type: "income" | "expense"
    name: string
    amount: number
    category: string
    paymentType: string | null
    date: string
}

export async function fetchInstallmentSeries(userId: string, expenseId: string) {
    const response = await axios.get("/api/expenses/installments", { params: { userId, expenseId } })
    return response.data as InstallmentSeries
}

export async function deleteExpense(userId: string, expenseId: string, scope: "one" | "following" = "one") {
    const response = await axios.delete("/api/expenses", {
        params: { userId, expenseId, ...(scope === "following" ? { scope } : {}) },
    })
    invalidateUserCache(userId)
    return response.data as { success: boolean; deletedCount: number; deleted: DeletedExpense[] }
}

export async function restoreExpenses(userId: string, items: DeletedExpense[]) {
    const response = await axios.post("/api/expenses/restore", { userId, items })
    invalidateUserCache(userId)
    return response.data as { success: boolean; restoredCount: number }
}

/** Saldo do mês da data informada: salário + entradas − despesas (mesma conta do dashboard). */
export async function fetchMonthBalance(userId: string, iso: string): Promise<number | undefined> {
    try {
        const [y, m] = iso.split("-").map(Number)
        const [data, salaryRes] = await Promise.all([
            fetchExpenses(userId, y, m),
            fetch(`/api/salary?userId=${userId}`).then((r) => r.json()),
        ])
        const items = (data?.expenses || []) as Array<{ type: string; amount: number }>
        const income = items.filter((t) => t.type === "income").reduce((s, t) => s + Number(t.amount || 0), 0)
        const expenses = items.filter((t) => t.type === "expense").reduce((s, t) => s + Number(t.amount || 0), 0)
        return Number(salaryRes?.salary || 0) + income - expenses
    } catch {
        return undefined
    }
}


export async function createRecurringExpense(data: {
    userId: string
    type: "income" | "expense"
    name: string
    amount: number
    paymentType?: string | null
    category: string
    /** Data do passo 1: a recorrência começa na primeira data igual ou posterior a ela. */
    date: string
    frequency: "weekly" | "monthly" | "yearly"
    day: number
    month?: number
    endAfter: number | null
}) {
    const response = await axios.post("/api/expenses/recurring", data)
    invalidateUserCache(data.userId)
    return response.data as { success: boolean; recurringId: string; firstDate: string }
}

export type RecurringStatus = "ativa" | "pausada" | "encerrando" | "cancelada"

export interface RecurringItem {
    id: string
    type: "income" | "expense"
    name: string
    amount: number
    category: string
    paymentType: string | null
    frequency: "weekly" | "monthly" | "yearly"
    day: number
    month: number | null
    nextDate: string
    endAfter: number | null
    generatedCount: number
    active: boolean
    since: string
    status: RecurringStatus
}

export interface RecurringPrevious {
    active: boolean
    endAfter: number | null
    nextDate: string
}

export async function fetchRecurring(userId: string) {
    const response = await axios.get("/api/expenses/recurring", { params: { userId } })
    return (response.data.items ?? []) as RecurringItem[]
}

export async function patchRecurringExpense(
    userId: string,
    id: string,
    body:
        | { action: "pause" | "resume" }
        | { action: "cancel"; mode: "now" | "next" }
        | { action: "restore"; active: boolean; endAfter: number | null; nextDate: string }
        | {
              action: "edit"
              name: string
              amount: number
              frequency: "weekly" | "monthly" | "yearly"
              day: number
              month?: number
              endAfter: number | null
          },
) {
    const response = await axios.patch("/api/expenses/recurring", { userId, id, ...body })
    invalidateUserCache(userId)
    return response.data as { success: boolean; previous: RecurringPrevious }
}

export interface RecurringSnapshot {
    type: "income" | "expense"
    name: string
    amount: number
    category: string
    paymentType: string | null
    frequency: "weekly" | "monthly" | "yearly"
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

export async function fetchRecurringHistory(userId: string, id: string) {
    const response = await axios.get("/api/expenses/recurring/history", { params: { userId, id } })
    return response.data as { count: number; total: number }
}

export async function deleteRecurringExpense(userId: string, id: string, wipe = false) {
    const response = await axios.delete("/api/expenses/recurring", { params: { userId, id, ...(wipe ? { wipe: true } : {}) } })
    invalidateUserCache(userId)
    return response.data as { success: boolean; rule: RecurringSnapshot; wiped: WipedTransaction[] }
}

export async function restoreRecurringExpense(userId: string, rule: RecurringSnapshot, wiped: WipedTransaction[]) {
    const response = await axios.post("/api/expenses/recurring/restore", { userId, rule, wiped })
    invalidateUserCache(userId)
    return response.data as { success: boolean }
}

export interface MonthExpenseSummary {
    count: number
    total: number
    categories: Array<{ category: string; total: number }>
}

export async function fetchExpenseMonthSummary(userId: string, year: number) {
    const response = await axios.get("/api/expenses/summary", { params: { userId, year } })
    return (response.data.months ?? []) as MonthExpenseSummary[]
}
