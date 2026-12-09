"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { useSearchParams } from "next/navigation"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  McModal,
  McModalClose,
  McModalTitle,
  McPrimaryButton,
  McSecondaryButton,
  checkIcon,
  closeIcon,
} from "@/components/ui/mc-modal"
import { Label } from "@/components/ui/label"
import { formatCurrencyInput, formatToBRL, parseCurrencyInput } from "@/lib/currency"
import { useToast } from "@/hooks/use-toast"
import { Loader2, Pencil, Search, Trash2 } from "lucide-react"
import { Expense } from "@/app/types/expenses"
import { useAuth } from "@/lib/auth-context"
import { categoryLabels, CategoryKey, expenseCategoryLabels, incomeCategoryLabels } from "@/constants/categoryLabels"
import { DeleteExpenseModal, type DeleteTransaction } from "@/components/delete-expense-modal"
import { searchExpenses, updateExpense } from "@/lib/services/expense-service"
import { ClearMonthModal } from "@/components/clear-month-modal"
import { CategoryIcon, categoryColor } from "@/components/category-icon"
import { TransactionAvatar } from "@/components/transaction-icon"
import { PaymentCardArt } from "@/components/payment-card-art"
import { TransactionsListSkeleton } from "@/components/skeletons"
import { PaymentMethodIcon } from "@/components/payment-method-icon"

const paymentTypeLabels = {
  credit: "Crédito",
  debit: "Débito",
  pix: "PIX",
  cash: "Dinheiro",
}

const MONTHS = [
  "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
  "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro",
]

function parseExpenseDate(date: string | Date): Date | null {
  if (!date) return null
  if (date instanceof Date) return Number.isNaN(date.getTime()) ? null : date

  const raw = String(date)
  const match = raw.match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (match) {
    const year = Number.parseInt(match[1], 10)
    const month = Number.parseInt(match[2], 10)
    const day = Number.parseInt(match[3], 10)
    return new Date(Date.UTC(year, month - 1, day))
  }

  const parsed = new Date(raw)
  return Number.isNaN(parsed.getTime()) ? null : parsed
}

function formatExpenseDateInput(date: string | Date): string {
  const parsed = parseExpenseDate(date)
  if (!parsed) return ""
  const year = parsed.getUTCFullYear()
  const month = String(parsed.getUTCMonth() + 1).padStart(2, "0")
  const day = String(parsed.getUTCDate()).padStart(2, "0")
  return `${year}-${month}-${day}`
}

function dayKey(date: string | Date): string {
  const d = parseExpenseDate(date) ?? new Date(date)
  return `${d.getUTCFullYear()}-${d.getUTCMonth()}-${d.getUTCDate()}`
}

function dayLabel(date: string | Date): string {
  const d = parseExpenseDate(date) ?? new Date(date)
  const today = new Date()
  const todayUTC = new Date(Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()))
  const yesterdayUTC = new Date(todayUTC)
  yesterdayUTC.setUTCDate(todayUTC.getUTCDate() - 1)

  if (dayKey(d) === dayKey(todayUTC)) return "Hoje"
  if (dayKey(d) === dayKey(yesterdayUTC)) return "Ontem"

  return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "long", timeZone: "UTC" })
}

export function TransactionsPage({ onAddTransaction }: { onAddTransaction?: () => void }) {
  const ITEMS_PER_PAGE = 20
  const searchParams = useSearchParams()
  const [transactions, setTransactions] = useState<Expense[]>([])
  const [currentPage, setCurrentPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [totals, setTotals] = useState<{ income: number; expense: number; balance: number }>({
    income: 0,
    expense: 0,
    balance: 0,
  })
  const [searchTerm, setSearchTerm] = useState(searchParams.get("search") ?? "")
  const [selectedCategory, setSelectedCategory] = useState(searchParams.get("category") ?? "all")
  const [selectedPaymentType, setSelectedPaymentType] = useState("all")
  const [selectedTransactionType, setSelectedTransactionType] = useState("all")
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth())
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear())
  const [isLoading, setIsLoading] = useState(true)
  const [filtersOpen, setFiltersOpen] = useState(false)

  const [deleteModalOpen, setDeleteModalOpen] = useState(false)
  const [selectedTransaction, setSelectedTransaction] = useState<DeleteTransaction | null>(null)

  const [editModalOpen, setEditModalOpen] = useState(false)
  const [isEditing, setIsEditing] = useState(false)
  const [editingTransaction, setEditingTransaction] = useState<Expense | null>(null)
  const [editForm, setEditForm] = useState({
    name: "",
    amount: "",
    category: "",
    paymentType: "",
    date: "",
  })

  const [clearMonthModalOpen, setClearMonthModalOpen] = useState(false)

  const { toast } = useToast()
  const { user } = useAuth()
  const userId = user?.id

  const years = Array.from({ length: 5 }, (_, i) => new Date().getFullYear() - 2 + i)

  const loadData = useCallback(async () => {
    if (!userId) return
    setIsLoading(true)
    try {
      const data = await searchExpenses({
        userId,
        year: selectedYear,
        month: selectedMonth + 1,
        page: currentPage,
        limit: ITEMS_PER_PAGE,
        transactionType:
          selectedTransactionType === "expense" || selectedTransactionType === "income"
            ? (selectedTransactionType as any)
            : "all",
        category: selectedCategory,
        paymentType: selectedPaymentType,
        search: searchTerm,
      })
      setTransactions((data.expenses || []) as any)
      setTotal(Number(data.total || 0))
      setTotals(data.totals || { income: 0, expense: 0, balance: 0 })
    } catch (error) {
      console.error("Erro ao carregar transações:", error)
    } finally {
      setIsLoading(false)
    }
  }, [
    ITEMS_PER_PAGE,
    currentPage,
    searchTerm,
    selectedCategory,
    selectedMonth,
    selectedPaymentType,
    selectedTransactionType,
    selectedYear,
    userId,
  ])

  useEffect(() => {
    loadData()
  }, [loadData])

  useEffect(() => {
    const onUpdated = () => {
      loadData()
    }
    window.addEventListener("localStorageUpdate", onUpdated)
    return () => window.removeEventListener("localStorageUpdate", onUpdated)
  }, [loadData])

  const categoryOptions = useMemo(() => {
    const expenseOptions = Object.entries(expenseCategoryLabels)
    const incomeOptions = Object.entries(incomeCategoryLabels)

    if (selectedTransactionType === "expense") {
      return { expenseOptions, incomeOptions: [] }
    }
    if (selectedTransactionType === "income") {
      return { expenseOptions: [], incomeOptions }
    }
    return { expenseOptions, incomeOptions }
  }, [selectedTransactionType])

  useEffect(() => {
    setCurrentPage(1)
  }, [selectedTransactionType, selectedCategory, selectedPaymentType, searchTerm, selectedMonth, selectedYear])

  const totalPages = Math.max(1, Math.ceil(total / ITEMS_PER_PAGE))

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages)
    }
  }, [currentPage, totalPages])

  const activeFilterCount = [
    selectedCategory !== "all",
    selectedPaymentType !== "all",
  ].filter(Boolean).length

  const groupedTransactions = useMemo(() => {
    const groups: Array<{ label: string; items: Expense[] }> = []
    for (const item of transactions) {
      const label = dayLabel(item.expense_date)
      const group = groups.find((g) => g.label === label)
      if (group) group.items.push(item)
      else groups.push({ label, items: [item] })
    }
    return groups
  }, [transactions])

  const handleOpenClearMonthModal = () => setClearMonthModalOpen(true)

  // Depois de limpar: o extrato passa a mostrar o período que foi limpo
  const handleMonthCleared = async (year: number, month: number) => {
    setSelectedMonth(month)
    setSelectedYear(year)
    await loadData()
  }

  const openEditModal = (transaction: Expense) => {
    const dateStr = formatExpenseDateInput(transaction.expense_date)

    setEditingTransaction(transaction)
    setEditForm({
      name: transaction.name,
      amount: formatToBRL(Number(transaction.amount)),
      category: transaction.category,
      paymentType: transaction.payment_type ?? "",
      date: dateStr,
    })
    setEditModalOpen(true)
  }

  const handleEditTransaction = async () => {
    if (!editingTransaction || !userId || isEditing) return

    const amount = parseCurrencyInput(editForm.amount)
    const isIncome = editingTransaction.type === "income"
    if (!editForm.name || !editForm.category || (!isIncome && !editForm.paymentType) || !editForm.date || amount <= 0) {
      toast({
        title: "Dados inválidos",
        description: "Preencha todos os campos corretamente.",
        variant: "destructive",
      })
      return
    }

    setIsEditing(true)
    try {
      const response = await updateExpense({
        expenseId: editingTransaction.id,
        userId,
        type: editingTransaction.type,
        name: editForm.name,
        amount,
        paymentType: isIncome ? null : editForm.paymentType,
        category: editForm.category,
        date: editForm.date,
      })

      if (!response?.success) {
        throw new Error(response?.error || "Não foi possível atualizar.")
      }

      toast({
        title: "Transação atualizada",
        description: "As alterações foram salvas com sucesso.",
        className: "bg-emerald-50 border-emerald-200 text-emerald-900",
      })

      setEditModalOpen(false)
      setEditingTransaction(null)
      await loadData()
    } catch (error: any) {
      toast({
        title: "Erro ao editar",
        description: error?.response?.data?.error || error?.message || "Não foi possível editar a transação.",
        variant: "destructive",
      })
    } finally {
      setIsEditing(false)
    }
  }

  const now = new Date()
  const todayUTCms = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())
  const WEEK_FULL = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"]
  const MONTH_SHORT = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"]

  const groups = useMemo(() => {
    const map: Array<{ key: string; date: Date; items: Expense[] }> = []
    for (const item of transactions) {
      const d = parseExpenseDate(item.expense_date) ?? new Date(item.expense_date)
      const key = dayKey(item.expense_date)
      const group = map.find((g) => g.key === key)
      if (group) group.items.push(item)
      else map.push({ key, date: d, items: [item] })
    }
    return map.map((g) => {
      const dayNum = String(g.date.getUTCDate()).padStart(2, "0")
      const isToday = Date.UTC(g.date.getUTCFullYear(), g.date.getUTCMonth(), g.date.getUTCDate()) === todayUTCms
      const sum = g.items.reduce(
        (s, t) => s + (t.type === "income" ? Number(t.amount) : -Number(t.amount)),
        0,
      )
      return {
        key: g.key,
        day: `${dayNum} ${MONTH_SHORT[g.date.getUTCMonth()]}`,
        week: isToday ? "hoje" : WEEK_FULL[g.date.getUTCDay()],
        weekShort: isToday ? "hoje" : WEEK_FULL[g.date.getUTCDay()].slice(0, 3),
        total: `${sum < 0 ? "−" : "+"}${formatToBRL(Math.abs(sum))}`,
        items: g.items,
      }
    })
  }, [transactions, todayUTCms]) // eslint-disable-line react-hooks/exhaustive-deps

  const tabs = [
    { value: "all", label: "Todas" },
    { value: "expense", label: "Despesas" },
    { value: "income", label: "Entradas" },
  ]

  const emptyIncome = selectedTransactionType === "income"
  const periodLabel = `${MONTHS[selectedMonth]}`
  const gridCols = "grid-cols-[minmax(240px,1fr)_190px_130px_140px_96px]"

  const openDelete = (transaction: Expense) => {
    setSelectedTransaction({
      id: transaction.id,
      name: transaction.name,
      type: transaction.type === "income" ? "income" : "expense",
      amount: Number(transaction.amount),
      category: transaction.category,
      paymentType: transaction.payment_type ?? null,
      date: String(transaction.expense_date).slice(0, 10),
    })
    setDeleteModalOpen(true)
  }

  const payLabel = (t: Expense) =>
    t.payment_type ? paymentTypeLabels[t.payment_type as keyof typeof paymentTypeLabels] || t.payment_type : "—"

  const signedAmount = (t: Expense) =>
    `${t.type === "income" ? "+" : "−"}${formatToBRL(Number(t.amount))}`

  const selectClass =
    "h-11 rounded-xl border border-input bg-card px-3.5 text-sm font-medium focus:border-foreground"

  return (
    <div className="flex w-full min-w-0 flex-col gap-4 md:gap-5">
      {/* Cabeçalho */}
      <header className="mc-rise flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="eyebrow text-[10px] md:text-[11px]">
            {periodLabel} · {selectedYear}
          </div>
          <h1 className="mt-1 text-[32px] font-semibold leading-none tracking-[-0.045em] md:mt-2 md:text-[clamp(30px,4vw,44px)] md:leading-[1.02] md:tracking-[-0.04em]">
            Extrato
          </h1>
          <p className="mt-1.5 text-[13px] text-muted-foreground md:mt-2 md:text-sm">
            <span className="font-mono-num text-foreground">{total}</span>{" "}
            <span className="md:hidden">lançamentos</span>
            <span className="hidden md:inline">lançamentos encontrados</span>
          </p>
        </div>
        <button
          type="button"
          onClick={() => onAddTransaction?.()}
          className="hidden min-h-12 items-center justify-center gap-2.5 whitespace-nowrap rounded-[14px] border border-[#111311] bg-[#CCFF00] pl-[18px] pr-[22px] text-sm font-semibold text-[#111311] shadow-[0_3px_0_#111311] transition-[transform,box-shadow,background-color] hover:translate-y-px hover:bg-[#BFF000] hover:shadow-[0_2px_0_#111311] md:inline-flex"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true">
            <path d="M12 5v14M5 12h14" />
          </svg>
          Nova transação
        </button>
        <button
          type="button"
          onClick={handleOpenClearMonthModal}
          disabled={isLoading || !userId}
          aria-label="Limpar despesas do mês"
          className="grid h-11 w-11 place-items-center rounded-full border border-input bg-card text-foreground hover:bg-muted md:hidden"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <circle cx="5" cy="12" r="1.8" />
            <circle cx="12" cy="12" r="1.8" />
            <circle cx="19" cy="12" r="1.8" />
          </svg>
        </button>
      </header>

      {/* Totais */}
      <section
        aria-label="Totais do mês"
        className="mc-rise grid grid-cols-2 gap-2 md:gap-0 md:overflow-hidden md:rounded-[20px] md:border md:bg-card md:[grid-template-columns:repeat(auto-fit,minmax(220px,1fr))]"
        style={{ animationDelay: "60ms" }}
      >
        <div className="flex flex-col gap-1.5 rounded-2xl border bg-card px-3.5 py-3 md:gap-2.5 md:rounded-none md:border-0 md:border-b md:border-r md:px-[22px] md:py-5">
          <span className="eyebrow flex items-center gap-2 text-[10px] md:text-[11px]">
            <span className="hidden h-2 w-2 rounded-full bg-[#1E7A3C] md:inline-block" />
            Entradas
          </span>
          <span className="font-mono-num text-[17px] font-semibold text-[#1E7A3C] dark:text-success md:text-[28px] md:tracking-[-0.04em]">
            {formatToBRL(totals.income)}
          </span>
        </div>
        <div className="flex flex-col gap-1.5 rounded-2xl border bg-card px-3.5 py-3 md:gap-2.5 md:rounded-none md:border-0 md:border-b md:border-r md:px-[22px] md:py-5">
          <span className="eyebrow flex items-center gap-2 text-[10px] md:text-[11px]">
            <span className="hidden h-2 w-2 rounded-full bg-foreground md:inline-block" />
            Gastos
          </span>
          <span className="font-mono-num text-[17px] font-semibold md:text-[28px] md:tracking-[-0.04em]">
            {formatToBRL(totals.expense)}
          </span>
        </div>
        <div className="col-span-2 flex items-center justify-between rounded-2xl bg-[#111311] p-3.5 text-white md:col-span-1 md:flex-col md:items-stretch md:justify-start md:gap-2.5 md:rounded-none md:px-[22px] md:py-5">
          <span className="eyebrow flex items-center gap-2 !text-[#A9AEA4] text-[10px] md:text-[11px]">
            <span className="hidden h-2 w-2 rounded-full bg-[#FFB09C] md:inline-block" />
            Saldo do mês
          </span>
          <span
            className={`font-mono-num text-xl font-semibold tracking-[-0.03em] md:text-[28px] md:tracking-[-0.04em] ${totals.balance >= 0 ? "text-lime" : "text-[#FFB09C]"}`}
          >
            {totals.balance < 0 ? "−" : ""}
            {formatToBRL(Math.abs(totals.balance))}
          </span>
        </div>
      </section>

      {/* Filtros */}
      <section
        aria-label="Filtros"
        className="mc-rise flex flex-col gap-2.5 md:rounded-[20px] md:border md:bg-card md:p-3.5"
        style={{ animationDelay: "120ms" }}
      >
        <div className="flex flex-wrap items-center gap-2.5">
          <label className="flex h-12 min-w-0 flex-1 basis-[280px] items-center gap-2.5 rounded-[14px] border bg-card px-3.5 text-muted-foreground md:h-11 md:rounded-xl md:bg-[#F7F7F2] md:dark:bg-muted">
            <Search className="h-4 w-4 flex-none" strokeWidth={2} />
            <input
              type="search"
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
              placeholder="Buscar por descrição ou categoria"
              aria-label="Buscar por descrição ou categoria"
              className="min-w-0 flex-1 border-0 bg-transparent text-[15px] text-foreground outline-none placeholder:text-muted-foreground md:text-sm"
            />
          </label>

          <div className="hidden items-center gap-2.5 md:flex">
            <Select value={selectedMonth.toString()} onValueChange={(value) => setSelectedMonth(Number.parseInt(value, 10))}>
              <SelectTrigger className={`${selectClass} w-[140px]`} aria-label="Mês">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {MONTHS.map((month, index) => (
                  <SelectItem key={month} value={index.toString()}>
                    {month}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={selectedYear.toString()} onValueChange={(value) => setSelectedYear(Number.parseInt(value, 10))}>
              <SelectTrigger className={`${selectClass} font-mono-num w-[100px]`} aria-label="Ano">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {years.map((year) => (
                  <SelectItem key={year} value={year.toString()}>
                    {year}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div
            role="group"
            aria-label="Tipo de lançamento"
            className="flex flex-none gap-0.5 overflow-x-auto rounded-full bg-[#E7E7DF] p-[3px] dark:bg-muted md:rounded-xl md:bg-muted md:p-1"
          >
            {tabs.map((option) => {
              const active = selectedTransactionType === option.value
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => {
                    setSelectedTransactionType(option.value)
                    setSelectedCategory("all")
                    setSelectedPaymentType("all")
                  }}
                  aria-pressed={active}
                  className={[
                    "min-h-9 rounded-full px-3.5 text-[13px] font-medium transition-colors md:rounded-[9px]",
                    active
                      ? "bg-foreground text-background md:shadow-[0_1px_2px_rgba(0,0,0,0.2)]"
                      : "text-foreground/70 hover:text-foreground",
                  ].join(" ")}
                >
                  {option.label}
                </button>
              )
            })}
          </div>

          <button
            type="button"
            onClick={() => setFiltersOpen((prev) => !prev)}
            aria-expanded={filtersOpen}
            className="inline-flex min-h-10 flex-none items-center gap-1.5 rounded-full border border-input bg-card px-3.5 text-[13px] font-medium hover:bg-muted md:min-h-11 md:rounded-xl md:text-sm"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
              <path d="M4 6h16M7 12h10M10 18h4" />
            </svg>
            Filtros
            {activeFilterCount > 0 ? (
              <span className="font-mono-num ml-0.5 grid h-5 w-5 place-items-center rounded-full bg-foreground text-[11px] font-semibold text-background">
                {activeFilterCount}
              </span>
            ) : null}
          </button>

          <button
            type="button"
            onClick={handleOpenClearMonthModal}
            disabled={isLoading || !userId}
            className="ml-auto hidden min-h-11 items-center gap-2.5 whitespace-nowrap rounded-xl px-3 text-sm font-medium text-[#A3301A] hover:bg-[#FBEAE5] disabled:opacity-50 dark:text-destructive dark:hover:bg-destructive/10 md:inline-flex"
          >
            <Trash2 className="h-4 w-4" strokeWidth={1.8} />
            Limpar mês
          </button>
        </div>

        {filtersOpen ? (
          <div className="grid grid-cols-1 gap-3 rounded-2xl border bg-card p-3 sm:grid-cols-2 md:rounded-none md:border-0 md:border-t md:bg-transparent md:p-0 md:pt-3">
            <Select value={selectedCategory} onValueChange={setSelectedCategory}>
              <SelectTrigger>
                <SelectValue placeholder="Categoria" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas categorias</SelectItem>
                {categoryOptions.expenseOptions.length > 0 ? (
                  <SelectGroup>
                    <SelectLabel className="eyebrow">Despesa</SelectLabel>
                    {categoryOptions.expenseOptions.map(([value, label]) => (
                      <SelectItem key={value} value={value}>
                        <span className="inline-flex items-center gap-2">
                          <CategoryIcon category={value} className="h-6 w-6" iconClassName="h-3.5 w-3.5" />
                          {label}
                        </span>
                      </SelectItem>
                    ))}
                  </SelectGroup>
                ) : null}

                {categoryOptions.expenseOptions.length > 0 && categoryOptions.incomeOptions.length > 0 ? (
                  <SelectSeparator />
                ) : null}

                {categoryOptions.incomeOptions.map(([value, label]) => (
                  <SelectItem key={value} value={value}>
                    <span className="inline-flex items-center gap-2">
                      <CategoryIcon category={value} className="h-6 w-6" iconClassName="h-3.5 w-3.5" />
                      {label}
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={selectedPaymentType} onValueChange={setSelectedPaymentType}>
              <SelectTrigger>
                <SelectValue placeholder="Pagamento" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos tipos</SelectItem>
                {Object.entries(paymentTypeLabels).map(([value, label]) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <div className="grid grid-cols-2 gap-3 sm:col-span-2 md:hidden">
              <Select value={selectedMonth.toString()} onValueChange={(value) => setSelectedMonth(Number.parseInt(value, 10))}>
                <SelectTrigger aria-label="Mês">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {MONTHS.map((month, index) => (
                    <SelectItem key={month} value={index.toString()}>
                      {month}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={selectedYear.toString()} onValueChange={(value) => setSelectedYear(Number.parseInt(value, 10))}>
                <SelectTrigger aria-label="Ano">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {years.map((year) => (
                    <SelectItem key={year} value={year.toString()}>
                      {year}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        ) : null}
      </section>

      {/* Lançamentos */}
      <section
        aria-label="Lançamentos"
        className="mc-rise overflow-hidden rounded-[20px] border bg-card"
        style={{ animationDelay: "180ms" }}
      >
        {isLoading && transactions.length === 0 ? (
          <TransactionsListSkeleton />
        ) : total === 0 ? (
          <div className="flex flex-col items-center gap-3.5 px-6 pb-14 pt-12 text-center">
            <svg width="160" height="130" viewBox="0 0 160 130" aria-hidden="true">
              <ellipse cx="80" cy="118" rx="46" ry="6" className="fill-muted" />
              <g className="mc-bob">
                <path
                  d="M34 72c0-22 20-38 46-38 8 0 15 1.5 21 4.3L113 30l1 15c8 7 12 16 12 27 0 13-7 24-18 31v10H96v-6c-5 1-10 1.5-16 1.5s-11-.5-16-1.5v6H52v-10C41 96 34 85 34 72z"
                  className="fill-card stroke-foreground"
                  strokeWidth="2"
                  strokeLinejoin="round"
                />
                <rect x="68" y="40" width="24" height="5" rx="2.5" className="fill-foreground" />
                <circle cx="104" cy="62" r="3" className="fill-foreground" />
                <path d="M126 70h6" className="stroke-foreground" strokeWidth="2" strokeLinecap="round" />
              </g>
              <g className="mc-drop">
                <circle cx="80" cy="22" r="11" fill="#CCFF00" stroke="#111311" strokeWidth="2" />
                <text x="80" y="26" textAnchor="middle" fontFamily="Geist Mono, monospace" fontSize="10" fontWeight="700" fill="#111311">
                  R$
                </text>
              </g>
            </svg>
            <h2 className="m-0 text-xl font-semibold tracking-[-0.02em]">
              {emptyIncome ? `Nenhuma entrada em ${periodLabel.toLowerCase()}` : "Nada encontrado"}
            </h2>
            <p className="m-0 max-w-[380px] text-sm leading-normal text-muted-foreground">
              {emptyIncome
                ? "Quando o salário ou um pix cair, lance aqui ou mande uma mensagem pro bot no Telegram."
                : "Nenhum lançamento bate com essa busca. Tente outro termo ou ajuste os filtros."}
            </p>
            <button
              type="button"
              onClick={() => onAddTransaction?.()}
              className="inline-flex min-h-11 items-center justify-center rounded-full bg-foreground px-[18px] text-sm font-medium text-background hover:bg-foreground/85"
            >
              Lançar {emptyIncome ? "receita" : "transação"}
            </button>
          </div>
        ) : (
          <>
            {/* Desktop: tabela */}
            <div className="hidden overflow-x-auto md:block">
              <div className="min-w-[760px]">
                <div className={`grid ${gridCols} gap-3 border-b bg-sidebar px-[22px] py-3.5`}>
                  <span className="eyebrow">Descrição</span>
                  <span className="eyebrow">Categoria</span>
                  <span className="eyebrow">Pagamento</span>
                  <span className="eyebrow text-right">Valor</span>
                  <span className="eyebrow text-right">Ações</span>
                </div>
                {groups.map((group) => (
                  <div key={group.key}>
                    <div className="flex items-baseline justify-between px-[22px] pb-1.5 pt-[18px]">
                      <span className="flex items-baseline gap-2.5">
                        <span className="font-mono-num text-[13px] font-semibold">{group.day}</span>
                        <span className="eyebrow">{group.week}</span>
                      </span>
                      <span className="font-mono-num text-xs text-muted-foreground">{group.total}</span>
                    </div>
                    {group.items.map((transaction) => {
                      const isIncome = transaction.type === "income"
                      return (
                        <div
                          key={transaction.id}
                          className={`row-hover grid ${gridCols} min-h-14 items-center gap-3 px-[22px] py-2`}
                        >
                          <span className="flex min-w-0 items-center gap-3">
                            <TransactionAvatar name={transaction.name} category={transaction.category} className="h-[38px] w-[38px] rounded-[11px]" />
                            <span className="truncate text-sm font-semibold">{transaction.name}</span>
                          </span>
                          <span className="inline-flex items-center gap-2 text-[13px]">
                            <span
                              className="h-2 w-2 flex-none rounded-full"
                              style={{ background: categoryColor(transaction.category) }}
                            />
                            <span className="truncate">
                              {categoryLabels[transaction.category as CategoryKey] || transaction.category}
                            </span>
                          </span>
                          <span className="inline-flex items-center gap-2 text-[13px] text-foreground/80">
                            {transaction.payment_type ? <PaymentMethodIcon paymentType={transaction.payment_type} className="h-[15px] w-[15px]" /> : null}
                            {payLabel(transaction)}
                          </span>
                          <span
                            className={`font-mono-num text-right text-sm font-semibold ${isIncome ? "text-success" : ""}`}
                          >
                            {signedAmount(transaction)}
                          </span>
                          <span className="flex justify-end gap-0.5">
                            <button
                              type="button"
                              onClick={() => openEditModal(transaction)}
                              aria-label={`Editar ${transaction.name}`}
                              className="grid h-10 w-10 place-items-center rounded-[10px] text-muted-foreground hover:bg-muted hover:text-foreground"
                            >
                              <Pencil className="h-4 w-4" strokeWidth={1.8} />
                            </button>
                            <button
                              type="button"
                              onClick={() => openDelete(transaction)}
                              aria-label={`Excluir ${transaction.name}`}
                              className="grid h-10 w-10 place-items-center rounded-[10px] text-muted-foreground hover:bg-[#FBEAE5] hover:text-[#A3301A] dark:hover:bg-destructive/15 dark:hover:text-destructive"
                            >
                              <Trash2 className="h-4 w-4" strokeWidth={1.8} />
                            </button>
                          </span>
                        </div>
                      )
                    })}
                  </div>
                ))}
              </div>
            </div>

            {/* Celular: lista compacta */}
            <div className="px-3.5 pb-2.5 pt-1.5 md:hidden">
              {groups.map((group) => (
                <div key={group.key}>
                  <div className="flex items-baseline justify-between pb-1 pt-3.5">
                    <span className="flex items-baseline gap-2">
                      <span className="font-mono-num text-[13px] font-semibold">{group.day}</span>
                      <span className="eyebrow text-[10px]">{group.weekShort}</span>
                    </span>
                    <span className="font-mono-num text-[11px] text-muted-foreground">{group.total}</span>
                  </div>
                  {group.items.map((transaction) => {
                    const isIncome = transaction.type === "income"
                    return (
                      <button
                        key={transaction.id}
                        type="button"
                        onClick={() => openEditModal(transaction)}
                        className="row-hover -mx-1.5 grid w-[calc(100%+12px)] grid-cols-[40px_minmax(0,1fr)_auto] items-center gap-3 rounded-xl px-1.5 py-2.5 text-left"
                      >
                        <TransactionAvatar name={transaction.name} category={transaction.category} className="h-10 w-10 rounded-xl" />
                        <span className="flex min-w-0 flex-col gap-1">
                          <span className="truncate text-sm font-semibold">{transaction.name}</span>
                          <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                            {transaction.payment_type ? (
                              <PaymentMethodIcon paymentType={transaction.payment_type} className="h-3 w-3" />
                            ) : null}
                            <span className="truncate">
                              {categoryLabels[transaction.category as CategoryKey] || transaction.category}
                              {transaction.payment_type ? ` · ${payLabel(transaction)}` : ""}
                            </span>
                          </span>
                        </span>
                        <span className={`font-mono-num text-sm font-semibold ${isIncome ? "text-success" : ""}`}>
                          {signedAmount(transaction)}
                        </span>
                      </button>
                    )
                  })}
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t px-[22px] py-4">
              <span className="text-[13px] text-muted-foreground">
                Mostrando <span className="font-mono-num text-foreground">{transactions.length}</span> de{" "}
                <span className="font-mono-num text-foreground">{total}</span>
                {totalPages > 1 ? (
                  <>
                    {" "}
                    · página <span className="font-mono-num text-foreground">{currentPage}</span>/
                    <span className="font-mono-num text-foreground">{totalPages}</span>
                  </>
                ) : null}
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
                  disabled={currentPage === 1}
                  className="inline-flex min-h-11 items-center justify-center rounded-full border border-input bg-card px-[18px] text-sm font-medium hover:bg-muted disabled:cursor-default disabled:opacity-50 disabled:hover:bg-card"
                >
                  Anterior
                </button>
                <button
                  type="button"
                  onClick={() => setCurrentPage((page) => Math.min(totalPages, page + 1))}
                  disabled={currentPage === totalPages}
                  className="inline-flex min-h-11 items-center justify-center rounded-full border border-input bg-card px-[18px] text-sm font-medium hover:bg-muted disabled:cursor-default disabled:opacity-50 disabled:hover:bg-card"
                >
                  Próxima
                </button>
              </div>
            </div>
          </>
        )}
      </section>

      {/* Limpar despesas do mês */}
      {userId && (
        <ClearMonthModal
          open={clearMonthModalOpen}
          onOpenChange={setClearMonthModalOpen}
          userId={userId}
          defaultMonth={selectedMonth}
          defaultYear={selectedYear}
          onCleared={handleMonthCleared}
        />
      )}

      {/* Editar transação */}
      <McModal open={editModalOpen} onOpenChange={setEditModalOpen}>
        <div className="flex items-start gap-3.5 border-b border-border/70 p-[18px] sm:p-6">
          <svg width="48" height="48" viewBox="0 0 48 48" aria-hidden="true" className="flex-none">
            <rect width="48" height="48" rx="15" fill="#CCFF00" />
            <path className="mc-scribble" d="M12 35c4-3 7 1 10-1s5-4 8-2" fill="none" stroke="#111311" strokeWidth="1.8" strokeLinecap="round" />
            <g className="mc-pen">
              <path d="M17 31l3-8 13-13 5 5-13 13z" fill="#111311" />
              <path d="M30 13l5 5" stroke="#CCFF00" strokeWidth="1.6" />
            </g>
          </svg>
          <div className="flex-1">
            <McModalTitle className="m-0 text-[22px] font-semibold tracking-[-0.03em]">Editar transação</McModalTitle>
            <p className="mt-1 text-[13px] text-muted-foreground">Atualize os campos e salve.</p>
          </div>
          <McModalClose />
        </div>

        <div className="flex flex-col gap-4 px-[18px] pb-2 pt-5 sm:px-6">
          <div className="flex flex-col gap-2">
            <Label htmlFor="edit-desc" className="text-[13px] font-semibold">
              Descrição
            </Label>
            <Input
              id="edit-desc"
              value={editForm.name}
              onChange={(event) => setEditForm((prev) => ({ ...prev, name: event.target.value }))}
              placeholder="Nome da transação"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-2">
              <Label htmlFor="edit-val" className="text-[13px] font-semibold">
                Valor
              </Label>
              <Input
                id="edit-val"
                value={editForm.amount}
                onChange={(event) => setEditForm((prev) => ({ ...prev, amount: formatCurrencyInput(event.target.value) }))}
                placeholder="R$ 0,00"
                inputMode="decimal"
                className="font-mono-num font-semibold"
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="edit-date" className="text-[13px] font-semibold">
                Data
              </Label>
              <Input
                id="edit-date"
                type="date"
                value={editForm.date}
                onChange={(event) => setEditForm((prev) => ({ ...prev, date: event.target.value }))}
                className="font-mono-num"
              />
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <Label className="text-[13px] font-semibold">Categoria</Label>
            <Select value={editForm.category} onValueChange={(value) => setEditForm((prev) => ({ ...prev, category: value }))}>
              <SelectTrigger className="!h-[52px] rounded-[14px] pl-2">
                <SelectValue placeholder="Categoria" />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(editingTransaction?.type === "income" ? incomeCategoryLabels : expenseCategoryLabels).map(
                  ([value, label]) => (
                    <SelectItem key={value} value={value}>
                      <span className="inline-flex items-center gap-2">
                        <CategoryIcon category={value} className="h-6 w-6" iconClassName="h-3.5 w-3.5" />
                        {label}
                      </span>
                    </SelectItem>
                  ),
                )}
              </SelectContent>
            </Select>
          </div>

          {editingTransaction?.type !== "income" && (
            <fieldset className="m-0 border-0 p-0">
              <legend className="mb-2 p-0 text-[13px] font-semibold">Pagamento</legend>
              <div className="grid grid-cols-4 gap-1 rounded-[14px] bg-muted p-1">
                {(
                  [
                    ["pix", "PIX"],
                    ["credit", "Crédito"],
                    ["debit", "Débito"],
                    ["cash", "Dinheiro"],
                  ] as const
                ).map(([value, label]) => {
                  const on = editForm.paymentType === value
                  return (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setEditForm((prev) => ({ ...prev, paymentType: value }))}
                      aria-pressed={on}
                      className={[
                        "flex min-h-20 flex-col items-center justify-center gap-2 rounded-[10px] border px-1 py-2 text-[13px] font-medium transition-colors",
                        on
                          ? "border-foreground bg-card text-foreground shadow-[0_2px_6px_rgba(17,19,17,0.12)]"
                          : "border-transparent text-foreground/70",
                      ].join(" ")}
                    >
                      <PaymentCardArt type={value} />
                      {label}
                    </button>
                  )
                })}
              </div>
            </fieldset>
          )}

          {editingTransaction && parseExpenseDate(editingTransaction.expense_date) &&
          Date.UTC(
            parseExpenseDate(editingTransaction.expense_date)!.getUTCFullYear(),
            parseExpenseDate(editingTransaction.expense_date)!.getUTCMonth(),
            parseExpenseDate(editingTransaction.expense_date)!.getUTCDate(),
          ) > todayUTCms ? (
            <div className="flex items-center gap-2.5 rounded-[14px] bg-[#F7F7F2] px-3.5 py-3 text-xs text-muted-foreground dark:bg-muted">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
                <circle cx="12" cy="12" r="9" />
                <path d="M12 7v5l3 2" />
              </svg>
              <span>
                Lançamento programado · faltam{" "}
                <span className="font-mono-num text-foreground">
                  {Math.round(
                    (Date.UTC(
                      parseExpenseDate(editingTransaction.expense_date)!.getUTCFullYear(),
                      parseExpenseDate(editingTransaction.expense_date)!.getUTCMonth(),
                      parseExpenseDate(editingTransaction.expense_date)!.getUTCDate(),
                    ) -
                      todayUTCms) /
                      86400000,
                  )}
                </span>{" "}
                dias
              </span>
            </div>
          ) : null}
        </div>

        <div className="flex items-center gap-2 px-[18px] pb-[calc(24px+env(safe-area-inset-bottom))] pt-4 sm:px-6 sm:pb-6">
          <button
            type="button"
            onClick={() => {
              if (!editingTransaction) return
              setEditModalOpen(false)
              openDelete(editingTransaction)
            }}
            disabled={isEditing}
            className="inline-flex min-h-12 items-center gap-2 whitespace-nowrap rounded-full px-4 text-[15px] font-medium text-[#A3301A] hover:bg-[#FBEAE5] dark:text-destructive dark:hover:bg-destructive/10"
          >
            <Trash2 className="h-4 w-4" strokeWidth={1.8} />
            Excluir
          </button>
          <span className="flex-1" />
          <McSecondaryButton
            type="button"
            icon={closeIcon}
            onClick={() => setEditModalOpen(false)}
            disabled={isEditing}
            className="hidden sm:inline-flex"
          >
            Cancelar
          </McSecondaryButton>
          <McPrimaryButton
            type="button"
            onClick={handleEditTransaction}
            disabled={isEditing}
            icon={isEditing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : checkIcon}
          >
            {isEditing ? "Salvando…" : "Salvar alterações"}
          </McPrimaryButton>
        </div>
      </McModal>

      {selectedTransaction && (
        <DeleteExpenseModal
          open={deleteModalOpen}
          onOpenChange={setDeleteModalOpen}
          userId={userId!}
          transaction={selectedTransaction}
        />
      )}
    </div>
  )
}
