import { Expense } from "@/app/types/expenses"
import { toZonedTime } from 'date-fns-tz'
import { getMonth, getYear } from 'date-fns'

const timeZone = 'America/Sao_Paulo'

export function filterByMonth(expenses: Expense[], month: number, year: number): Expense[] {
  return expenses.filter((expense) => {
    const zonedDate = toZonedTime(expense.expense_date, timeZone)
    return getMonth(zonedDate) === month && getYear(zonedDate) === year
  })
}

export function getMonthName(month: number): string {
  const months = [
    "Janeiro",
    "Fevereiro",
    "Março",
    "Abril",
    "Maio",
    "Junho",
    "Julho",
    "Agosto",
    "Setembro",
    "Outubro",
    "Novembro",
    "Dezembro",
  ]
  return months[month] || ""
}

export function formatDate(date: string): string {
  return new Date(date).toLocaleDateString("pt-BR")
}

export function getCurrentMonth(): number {
  return new Date().getMonth()
}

export function getCurrentYear(): number {
  return new Date().getFullYear()
}
