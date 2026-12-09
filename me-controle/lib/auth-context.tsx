"use client"

import { createContext, useContext, useState, useEffect, type ReactNode } from "react"
import type { User } from "./auth"

interface AuthContextType {
  user: User | null
  login: (user: User) => void
  logout: () => void
  isLoading: boolean
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    let cancelled = false

    const cached = localStorage.getItem("finance-user")
    if (cached) {
      try {
        setUser(JSON.parse(cached))
      } catch {
        localStorage.removeItem("finance-user")
      }
    }

    fetch("/api/auth/me", { cache: "no-store" })
      .then(async (res) => {
        if (cancelled) return
        if (res.ok) {
          const data = await res.json()
          setUser(data.user)
          localStorage.setItem("finance-user", JSON.stringify(data.user))
        } else if (res.status === 401) {
          setUser(null)
          localStorage.removeItem("finance-user")
        }
      })
      .catch(() => {
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [])

  const login = (user: User) => {
    setUser(user)
    localStorage.setItem("finance-user", JSON.stringify(user))
  }

  const logout = () => {
    setUser(null)
    localStorage.removeItem("finance-user")
    fetch("/api/auth/logout", { method: "POST" }).catch(() => {})
  }

  return <AuthContext.Provider value={{ user, login, logout, isLoading }}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (context === undefined) {
    throw new Error("useAuth deve ser usado dentro de um AuthProvider")
  }
  return context
}
