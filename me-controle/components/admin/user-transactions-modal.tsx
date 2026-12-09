"use client"

import { useEffect, useState } from "react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { formatToBRL } from "@/lib/currency"
import { categoryLabels, type CategoryKey } from "@/constants/categoryLabels"
import { History } from "lucide-react"
import { TransactionIcon } from "@/components/transaction-icon"

interface Transaction {
  id: string
  name: string
  amount: string | number
  category: string
  type: "income" | "expense"
  payment_type?: string | null
  expense_date: string | Date
}

interface UserTransactionsModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  userId: string | null
  userName: string
  userRole: string
}

function formatExpenseDate(date: string | Date): string {
  const [yearStr, monthStr, dayStr] = String(date).split("T")[0].split("-")
  return `${dayStr}/${monthStr}/${yearStr}`
}

const PAYMENT_LABELS: Record<string, string> = {
  pix: "Pix",
  credit: "Crédito",
  debit: "Débito",
  cash: "Dinheiro",
  transfer: "Transferência",
}

export function UserTransactionsModal({
  open,
  onOpenChange,
  userId,
  userName,
  userRole,
}: UserTransactionsModalProps) {
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open || !userId) return
    setIsLoading(true)
    setError(null)
    fetch(`/api/admin/users/transactions?userId=${encodeURIComponent(userId)}`, { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => {
        if (data.error) throw new Error(data.error)
        setTransactions(data.transactions ?? [])
      })
      .catch((err) => setError(err.message ?? "Erro ao carregar transações"))
      .finally(() => setIsLoading(false))
  }, [open, userId, userRole])

  useEffect(() => {
    if (!open) {
      setTransactions([])
      setError(null)
    }
  }, [open])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[520px] border border-border/70 bg-card/95 backdrop-blur-xl shadow-elevate dark:shadow-elevate-dark">
        <DialogHeader className="space-y-2">
          <DialogTitle className="text-xl font-semibold text-foreground flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-muted">
              <History className="h-5 w-5 text-foreground" />
            </span>
            Últimas transações
          </DialogTitle>
          <DialogDescription className="text-muted-foreground">
            Últimas 10 transações de <span className="font-medium text-foreground">{userName}</span>
          </DialogDescription>
        </DialogHeader>

        <div className="mt-1 space-y-2 max-h-[400px] overflow-y-auto pr-1">
          {isLoading && (
            <div className="space-y-2">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="h-14 rounded-xl bg-muted/60 animate-pulse" />
              ))}
            </div>
          )}

          {!isLoading && error && (
            <p className="text-sm text-red-600 text-center py-4">{error}</p>
          )}

          {!isLoading && !error && transactions.length === 0 && (
            <p className="text-sm text-muted-foreground text-center py-6">Nenhuma transação encontrada.</p>
          )}

          {!isLoading && !error && transactions.map((tx) => {
            const isIncome = tx.type === "income"
            const label = categoryLabels[tx.category as CategoryKey] ?? tx.category
            const paymentLabel = tx.payment_type ? (PAYMENT_LABELS[tx.payment_type] ?? tx.payment_type) : "Entrada"

            return (
              <div
                key={tx.id}
                className="flex items-center gap-3 rounded-xl border border-border/70 bg-card/55 px-3 py-2.5"
              >
                <TransactionIcon name={tx.name} className="h-9 w-9 shrink-0" imgClassName="h-[18px] w-[18px]" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-foreground truncate">{tx.name}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {label} · {paymentLabel} · {formatExpenseDate(tx.expense_date)}
                  </p>
                </div>
                <span
                  className={[
                    "text-sm font-semibold tabular-nums shrink-0",
                    isIncome ? "text-success" : "text-foreground",
                  ].join(" ")}
                >
                  {isIncome ? "+" : "-"}{formatToBRL(Number(tx.amount))}
                </span>
              </div>
            )
          })}
        </div>
      </DialogContent>
    </Dialog>
  )
}
