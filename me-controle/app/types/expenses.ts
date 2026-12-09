import { Decimal } from "@prisma/client/runtime/library"

export interface Expense {
    id: string
    user_id: string
    type: "income" | "expense"
    name: string
    amount: Decimal
    category: string
    payment_type?: string | null
    expense_date: string | Date
    created_at: string | Date
    updated_at: string | Date
}

export interface ExpenseRequest {
    type: "income" | "expense"
    name: string
    amount: Decimal | number
    category: string
    payment_type?: string | null
    expense_date: string | Date
}
