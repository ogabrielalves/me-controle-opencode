export interface Expense {
  id: string
  name: string
  amount: number
  category: string
  paymentType: string
  date: string
  createdAt: string
}

const SALARY_KEY = "salary"
const EXPENSES_KEY = "expenses"

export function getSalary(): number {
  if (typeof window === "undefined") return 0

  try {
    const salary = localStorage.getItem(SALARY_KEY)
    return salary ? Number.parseFloat(salary) : 0
  } catch (error) {
    console.error("Error getting salary from localStorage:", error)
    return 0
  }
}

export function setSalary(amount: number): void {
  if (typeof window === "undefined") return

  try {
    localStorage.setItem(SALARY_KEY, amount.toString())
  } catch (error) {
    console.error("Error setting salary in localStorage:", error)
  }
}

export function getExpenses(): Expense[] {
  if (typeof window === "undefined") return []

  try {
    const expenses = localStorage.getItem(EXPENSES_KEY)
    return expenses ? JSON.parse(expenses) : []
  } catch (error) {
    console.error("Error getting expenses from localStorage:", error)
    return []
  }
}

export function addExpense(expense: Expense): void {
  if (typeof window === "undefined") return

  try {
    const expenses = getExpenses()
    expenses.push(expense)
    localStorage.setItem(EXPENSES_KEY, JSON.stringify(expenses))
  } catch (error) {
    console.error("Error adding expense to localStorage:", error)
  }
}

export function updateExpense(id: string, updatedExpense: Partial<Expense>): void {
  if (typeof window === "undefined") return

  try {
    const expenses = getExpenses()
    const index = expenses.findIndex((expense) => expense.id === id)

    if (index !== -1) {
      expenses[index] = { ...expenses[index], ...updatedExpense }
      localStorage.setItem(EXPENSES_KEY, JSON.stringify(expenses))
    }
  } catch (error) {
    console.error("Error updating expense in localStorage:", error)
  }
}

export function deleteExpense(id: string): void {
  if (typeof window === "undefined") return

  try {
    const expenses = getExpenses()
    const filteredExpenses = expenses.filter((expense) => expense.id !== id)
    localStorage.setItem(EXPENSES_KEY, JSON.stringify(filteredExpenses))
  } catch (error) {
    console.error("Error deleting expense from localStorage:", error)
  }
}
