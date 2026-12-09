"use client"

import { useEffect, useState } from "react"
import { usePathname, useRouter } from "next/navigation"
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar"
import { AppSidebar } from "@/components/app-sidebar"
import { AppHeader, type PageType } from "@/components/app-header"
import { Dashboard } from "@/components/dashboard"
import { TransactionsPage } from "@/components/transactions-page"
import { RecurrencesPage } from "@/components/recurrences-page"
import { ReportsPage } from "@/components/reports-page"
import { IntegrationsPage } from "@/components/integrations-page"
import { BottomNav } from "@/components/bottom-nav"
import { ExpenseModal } from "@/components/expense-modal"
import { SalaryModal } from "@/components/salary-modal"
import { ChangePasswordModal } from "@/components/change-password-modal"
import { AdminPage } from "@/components/admin/admin-page"
import { MorePage } from "@/components/more-page"
import { useAuth } from "@/lib/auth-context"

function pageFromPathname(pathname: string): PageType {
  if (pathname.startsWith("/transacoes")) return "transactions"
  if (pathname.startsWith("/recorrencias")) return "recurrences"
  if (pathname.startsWith("/relatorios")) return "reports"
  if (pathname.startsWith("/integracoes")) return "integrations"
  if (pathname.startsWith("/admin")) return "admin"
  if (pathname.startsWith("/mais")) return "more"
  if (pathname.startsWith("/dashboard")) return "dashboard"
  return "dashboard"
}

function pathForPage(page: PageType): string {
  switch (page) {
    case "transactions":
      return "/transacoes"
    case "recurrences":
      return "/recorrencias"
    case "reports":
      return "/relatorios"
    case "integrations":
      return "/integracoes"
    case "admin":
      return "/admin"
    case "more":
      return "/mais"
    case "dashboard":
    default:
      return "/"
  }
}

export function FinanceApp({ initialPage }: { initialPage?: PageType }) {
  const router = useRouter()
  const pathname = usePathname()

  const [currentPage, setCurrentPage] = useState<PageType>(initialPage ?? pageFromPathname(pathname))
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth())
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear())

  const [isExpenseModalOpen, setIsExpenseModalOpen] = useState(false)
  const [expenseModalDefaultType, setExpenseModalDefaultType] = useState<"expense" | "income">("expense")
  const [expenseModalDefaultMode, setExpenseModalDefaultMode] = useState<"single" | "recurring">("single")
  const [isSalaryModalOpen, setIsSalaryModalOpen] = useState(false)
  const [isChangePasswordModalOpen, setIsChangePasswordModalOpen] = useState(false)

  const openTransactionModal = (type: "expense" | "income" = "expense", mode: "single" | "recurring" = "single") => {
    setExpenseModalDefaultType(type)
    setExpenseModalDefaultMode(mode)
    setIsExpenseModalOpen(true)
  }

  const { user, logout } = useAuth()
  const [refreshDashboard, setRefreshDashboard] = useState(0)

  const onExpenseSaved = () => setRefreshDashboard((prev) => prev + 1)
  const onSalarySaved = () => setRefreshDashboard((prev) => prev + 1)

  useEffect(() => {
    const nextPage = pageFromPathname(pathname)
    setCurrentPage(nextPage)
  }, [pathname])

  const goToPage = (page: PageType) => {
    setCurrentPage(page)
    router.push(pathForPage(page))
  }

  const goToTransactionsWithCategory = (category: string) => {
    setCurrentPage("transactions")
    router.push(`/transacoes?category=${encodeURIComponent(category)}`)
  }

  const getPageTitle = () => {
    switch (currentPage) {
      case "dashboard": {
        const firstName = (user?.name || "").trim().split(/\s+/)[0]
        const hour = new Date().getHours()
        const greeting = hour < 12 ? "Bom dia" : hour < 18 ? "Boa tarde" : "Boa noite"
        return firstName ? `${greeting}, ${firstName}.` : "Dashboard"
      }
      case "more":
        return "Mais"
      case "transactions":
        return "Transações"
      case "recurrences":
        return "Recorrências"
      case "reports":
        return "Relatórios"
      case "integrations":
        return "Integrações"
      case "admin":
        return "Admin"
      default:
        return "Dashboard"
    }
  }

  const renderCurrentPage = () => {
    switch (currentPage) {
      case "dashboard":
        return (
          <Dashboard
            selectedMonth={selectedMonth}
            selectedYear={selectedYear}
            refreshTrigger={refreshDashboard}
            onCategoryClick={goToTransactionsWithCategory}
            onAddExpense={() => openTransactionModal("expense")}
            onAddIncome={() => openTransactionModal("income")}
            onConfigureSalary={() => setIsSalaryModalOpen(true)}
            onGoToReports={() => goToPage("reports")}
            onMonthChange={setSelectedMonth}
            onYearChange={setSelectedYear}
          />
        )
      case "transactions":
        return <TransactionsPage onAddTransaction={() => openTransactionModal("expense")} />
      case "recurrences":
        return <RecurrencesPage onAddRecurrence={() => openTransactionModal("expense", "recurring")} onBack={() => goToPage("more")} />
      case "reports":
        return <ReportsPage onBack={() => goToPage("more")} />
      case "integrations":
        return <IntegrationsPage />
      case "admin":
        return <AdminPage />
      case "more":
        return (
          <MorePage
            userName={user?.name}
            isAdmin={user?.role === "admin"}
            onGoToPage={goToPage}
            onConfigureSalary={() => setIsSalaryModalOpen(true)}
            onChangePassword={() => setIsChangePasswordModalOpen(true)}
            onLogout={logout}
          />
        )
      default:
        return (
          <Dashboard
            selectedMonth={selectedMonth}
            selectedYear={selectedYear}
            refreshTrigger={refreshDashboard}
          />
        )
    }
  }

  return (
    <SidebarProvider defaultOpen>
      <div className="flex min-h-svh w-full">
        <div className="hidden md:block">
          <AppSidebar
            currentPage={currentPage}
            onPageChange={goToPage}
            onAddExpense={() => openTransactionModal("expense")}
            onConfigureSalary={() => setIsSalaryModalOpen(true)}
            onChangePassword={() => setIsChangePasswordModalOpen(true)}
            onCategoryClick={goToTransactionsWithCategory}
            onLogout={logout}
            selectedMonth={selectedMonth}
            selectedYear={selectedYear}
            refreshTrigger={refreshDashboard}
            isAdmin={user?.role === "admin"}
            userName={user?.name}
            userEmail={user?.email}
          />
        </div>

        <SidebarInset className="bg-transparent">
          <AppHeader
            title={getPageTitle()}
            currentPage={currentPage}
            userName={user?.name}
            userEmail={user?.email}
            isAdmin={user?.role === "admin"}
            selectedMonth={selectedMonth}
            selectedYear={selectedYear}
            onMonthChange={setSelectedMonth}
            onYearChange={setSelectedYear}
            onAddTransaction={() => openTransactionModal("expense")}
            onConfigureSalary={() => setIsSalaryModalOpen(true)}
            onChangePassword={() => setIsChangePasswordModalOpen(true)}
            onGoToAdmin={() => goToPage("admin")}
            onLogout={logout}
            onSearch={(term) => {
              setCurrentPage("transactions")
              router.push(term ? `/transacoes?search=${encodeURIComponent(term)}` : "/transacoes")
            }}
          />

          <main className="min-w-0 flex-1 pb-[calc(110px+env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] pt-4 md:px-[clamp(16px,3vw,40px)] md:pb-14 md:pt-5">
            {renderCurrentPage()}
          </main>
        </SidebarInset>
      </div>

      <BottomNav
        currentPage={currentPage}
        onPageChange={goToPage}
        onAddTransaction={() => openTransactionModal("expense")}
      />

      <ExpenseModal
        open={isExpenseModalOpen}
        defaultType={expenseModalDefaultType}
        defaultMode={expenseModalDefaultMode}
        onOpenChange={(open) => {
          setIsExpenseModalOpen(open)
          if (!open) onExpenseSaved()
        }}
      />

      <SalaryModal
        open={isSalaryModalOpen}
        onOpenChange={setIsSalaryModalOpen}
        onSalarySaved={onSalarySaved}
      />

      <ChangePasswordModal open={isChangePasswordModalOpen} onOpenChange={setIsChangePasswordModalOpen} />
    </SidebarProvider>
  )
}
