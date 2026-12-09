"use client"

import { AppShellSkeleton } from "@/components/skeletons"
import { AuthPage } from "@/components/auth/auth-page"
import { FinanceApp } from "@/components/finance-app"
import { useAuth } from "@/lib/auth-context"
import type { PageType } from "@/components/app-header"

export function AppContent({ initialPage }: { initialPage?: PageType }) {
  const { user, isLoading } = useAuth()

  if (isLoading) {
    return <AppShellSkeleton />
  }

  return user ? <FinanceApp initialPage={initialPage} /> : <AuthPage />
}

