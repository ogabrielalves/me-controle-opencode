"use client"

import { useEffect, useState } from "react"
import { useToast } from "@/hooks/use-toast"
import { useAuth } from "@/lib/auth-context"
import { Shield, Trash2 } from "lucide-react"
import type { User } from "@/app/types/users"
import { DeleteUserModal } from "./delete-user-modal"
import { TransactionsListSkeleton } from "@/components/skeletons"
import { UserTransactionsModal } from "./user-transactions-modal"

export function AdminPage() {
  const [users, setUsers] = useState<User[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [query, setQuery] = useState("")
  const [page, setPage] = useState(1)
  const limit = 20
  const [total, setTotal] = useState(0)
  const [summary, setSummary] = useState<{ total: number; admins: number; regular: number }>({
    total: 0,
    admins: 0,
    regular: 0,
  })
  const [deleteModal, setDeleteModal] = useState<{
    open: boolean
    user: User | null
    isLoading: boolean
    error: string | null
  }>({
    open: false,
    user: null,
    isLoading: false,
    error: null,
  })
  const [historyModal, setHistoryModal] = useState<{ open: boolean; user: User | null }>({
    open: false,
    user: null,
  })

  const { user: currentUser } = useAuth()
  const { toast } = useToast()

  const currentRole = String(currentUser?.role || "").toLowerCase()

  const loadUsers = async () => {
    try {
      setIsLoading(true)
      const response = await fetch(`/api/admin/users?page=${page}&limit=${limit}`, { cache: "no-store" })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || "Erro ao carregar usuários")
      setUsers(data.users || [])
      setTotal(Number(data.total || 0))
      setSummary(data.summary || { total: 0, admins: 0, regular: 0 })
    } catch (error) {
      toast({
        title: "Erro ao carregar usuários",
        description: error instanceof Error ? error.message : "Falha inesperada.",
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    if (currentRole !== "admin") return
    loadUsers()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentRole, page])

  const handleDeleteUser = (user: User) => {
    if (user.id === currentUser?.id) {
      toast({
        title: "Ação não permitida",
        description: "Você não pode excluir sua própria conta.",
        variant: "destructive",
      })
      return
    }

    setDeleteModal({ open: true, user, isLoading: false, error: null })
  }

  const confirmDeleteUser = async () => {
    if (!deleteModal.user) return

    const userId = deleteModal.user.id
    const userName = deleteModal.user.name

    setDeleteModal((prev) => ({ ...prev, isLoading: true, error: null }))
    try {
      const response = await fetch(`/api/admin/users?userId=${encodeURIComponent(userId)}`, {
        method: "DELETE",
        cache: "no-store",
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || "Erro ao excluir usuário")

      // Remove local imediatamente e fecha modal.
      setUsers((prev) => {
        const next = prev.filter((u) => u.id !== userId)
        if (next.length === 0 && page > 1) {
          setPage((p) => Math.max(1, p - 1))
        }
        return next
      })
      setDeleteModal({ open: false, user: null, isLoading: false, error: null })
      setTotal((prev) => Math.max(0, prev - 1))

      toast({
        title: "Usuário removido",
        description: `Usuário ${userName} excluído com sucesso.`,
        className: "bg-emerald-50 border-emerald-200 text-emerald-900",
      })
    } catch (error) {
      setDeleteModal((prev) => ({
        ...prev,
        isLoading: false,
        error: error instanceof Error ? error.message : "Erro ao excluir. Tente novamente.",
      }))
    }
  }

  const totalPages = Math.max(1, Math.ceil(total / limit))

  if (currentRole !== "admin") {
    return (
      <div className="text-center py-12">
        <Shield className="h-12 w-12 text-destructive/60 mx-auto mb-4" />
        <p className="text-destructive font-medium">Acesso negado</p>
        <p className="text-sm text-muted-foreground">Você não tem permissão para acessar esta área.</p>
      </div>
    )
  }

  const initials = (name: string) => {
    const parts = name.trim().split(/\s+/).filter(Boolean)
    if (!parts.length) return "??"
    return `${parts[0][0]}${parts.length > 1 ? parts[parts.length - 1][0] : ""}`.toUpperCase()
  }

  const maskEmail = (email: string) => {
    const [local, domain] = email.split("@")
    if (!domain) return email
    return `${local.slice(0, 1)}${"•".repeat(Math.max(3, Math.min(6, local.length - 1)))}@${domain}`
  }

  const q = query.trim().toLowerCase()
  const visibleUsers = q
    ? users.filter((u) => `${u.name} ${u.email}`.toLowerCase().includes(q))
    : users

  const withoutTransactions = users.filter((u) => !u.last_transaction_at && u.role !== "admin").length
  const gridCols =
    "grid-cols-[minmax(220px,1.3fr)_minmax(180px,1fr)_100px_120px_minmax(200px,1.1fr)_150px]"

  const roleBadge = (role: string) =>
    role === "admin"
      ? "bg-[#111311] text-lime dark:bg-lime dark:text-[#111311]"
      : "bg-muted text-foreground"

  const avatarClass = (role: string) =>
    role === "admin" ? "bg-[#111311] text-lime dark:bg-lime dark:text-[#111311]" : "bg-muted text-foreground"

  const histIcon = (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5M12 7v5l3 2" />
    </svg>
  )

  return (
    <div className="flex w-full min-w-0 flex-col gap-5">
      <header className="mc-rise flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="eyebrow">Administração</div>
          <h1 className="mt-2 text-[clamp(30px,4vw,44px)] font-semibold leading-[1.02] tracking-[-0.04em]">Usuários</h1>
          <p className="mt-2 text-sm text-muted-foreground">Gerencie contas e acompanhe a atividade recente do sistema.</p>
        </div>
      </header>

      <section
        aria-label="Resumo de usuários"
        className="mc-rise flex flex-wrap items-stretch overflow-hidden rounded-[22px] bg-[#111311] text-white"
        style={{ animationDelay: "60ms" }}
      >
        <div className="grid flex-[1_1_520px] grid-cols-3">
          {[
            { label: "Usuários", value: summary.total, sub: "contas cadastradas", accent: true },
            { label: "Admins", value: summary.admins, sub: summary.admins === 1 ? "você" : "com acesso total" },
            {
              label: "Regulares",
              value: summary.regular,
              sub: withoutTransactions > 0 ? `${withoutTransactions} sem nenhuma transação` : "contas de uso comum",
            },
          ].map((c, i) => (
            <div
              key={c.label}
              className={`flex min-w-0 flex-col gap-2.5 p-4 sm:p-6 ${i < 2 ? "border-r border-white/10" : ""}`}
            >
              <span className="eyebrow !text-[#A9AEA4]">{c.label}</span>
              <span
                className={`font-mono-num text-[32px] font-semibold leading-none tracking-[-0.05em] sm:text-[44px] ${c.accent ? "text-lime" : ""}`}
              >
                {c.value}
              </span>
              <span className="text-xs text-[#A9AEA4]">{c.sub}</span>
            </div>
          ))}
        </div>
        <div className="hidden flex-[0_1_240px] place-items-center px-4 py-2 sm:grid" aria-hidden="true">
          <svg width="220" height="140" viewBox="0 0 220 140">
            <circle cx="110" cy="70" r="56" fill="none" stroke="rgba(255,255,255,.14)" strokeDasharray="3 6" />
            <g className="mc-orbit">
              <circle cx="54" cy="70" r="11" fill="#2F5BD3" />
              <circle cx="166" cy="70" r="11" fill="#B93A22" />
              <circle cx="110" cy="126" r="11" fill="#9A700A" />
              <circle cx="70" cy="30" r="9" fill="#2B7A4B" />
              <circle cx="150" cy="110" r="9" fill="#F2F2EC" />
              <circle cx="150" cy="30" r="9" fill="#B4500E" />
            </g>
            <circle cx="110" cy="70" r="24" fill="#CCFF00" />
            <text x="110" y="75" textAnchor="middle" fontFamily="Geist Mono, monospace" fontSize="14" fontWeight="700" fill="#111311">
              {initials(currentUser?.name || "GA")}
            </text>
            <path className="mc-crown" d="M98 40l4-10 8 7 8-7 4 10z" fill="#CCFF00" stroke="#111311" strokeWidth="1.5" strokeLinejoin="round" />
          </svg>
        </div>
      </section>

      <section
        aria-label="Usuários cadastrados"
        className="mc-rise overflow-hidden rounded-[20px] border bg-card"
        style={{ animationDelay: "120ms" }}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 px-[22px] py-[18px]">
          <div>
            <h2 className="m-0 text-[19px] font-semibold tracking-[-0.025em]">Usuários cadastrados</h2>
            <p className="mt-[3px] text-[13px] text-muted-foreground">E-mails mascarados por padrão</p>
          </div>
          <label className="flex h-11 flex-[0_1_300px] items-center gap-2.5 rounded-xl border bg-[#F7F7F2] px-3.5 text-muted-foreground dark:bg-muted max-sm:flex-[1_1_100%]">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <circle cx="11" cy="11" r="7" />
              <path d="M20 20l-3.5-3.5" />
            </svg>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar usuário"
              aria-label="Buscar usuário"
              className="min-w-0 flex-1 border-0 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
            />
          </label>
        </div>

        {isLoading ? (
          <TransactionsListSkeleton rows={6} />
        ) : visibleUsers.length === 0 ? (
          <div className="py-10 text-center">
            <p className="font-medium">Nenhum usuário encontrado</p>
            <p className="mt-1 text-sm text-muted-foreground">Quando houver usuários, eles aparecerão aqui.</p>
          </div>
        ) : (
          <>
            {/* Desktop */}
            <div className="hidden overflow-x-auto md:block">
              <div className="min-w-[900px]">
                <div className={`grid ${gridCols} gap-3 border-y bg-sidebar px-[22px] py-3`}>
                  <span className="eyebrow">Usuário</span>
                  <span className="eyebrow">E-mail</span>
                  <span className="eyebrow">Perfil</span>
                  <span className="eyebrow">Criado em</span>
                  <span className="eyebrow">Última transação</span>
                  <span className="eyebrow text-right">Ações</span>
                </div>
                {visibleUsers.map((user) => {
                  const isCurrentUser = user.id === currentUser?.id
                  const createdAt = new Date(user.created_at).toLocaleDateString("pt-BR")
                  const lastTransactionAt = user.last_transaction_at
                    ? new Date(user.last_transaction_at).toLocaleDateString("pt-BR")
                    : "Sem transações"
                  return (
                    <div
                      key={user.id}
                      className={`row-hover grid ${gridCols} items-center gap-3 border-b border-border/60 px-[22px] py-3`}
                    >
                      <span className="flex min-w-0 items-center gap-3">
                        <span
                          className={`font-mono-num grid h-[38px] w-[38px] flex-none place-items-center rounded-full text-xs font-semibold ${avatarClass(user.role)}`}
                        >
                          {initials(user.name)}
                        </span>
                        <span className="truncate text-sm font-semibold">{user.name}</span>
                        {isCurrentUser ? (
                          <span className="font-mono-num rounded-full bg-lime px-2 py-0.5 text-[11px] font-semibold text-[#111311]">
                            você
                          </span>
                        ) : null}
                      </span>
                      <span className="font-mono-num truncate text-[13px] text-foreground/80">{maskEmail(user.email)}</span>
                      <span>
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${roleBadge(user.role)}`}
                        >
                          {user.role === "admin" ? "Admin" : "Usuário"}
                        </span>
                      </span>
                      <span className="font-mono-num text-[13px] text-foreground/80">{createdAt}</span>
                      <span className="flex min-w-0 flex-col gap-[3px]">
                        <span className="font-mono-num text-[13px]">{lastTransactionAt}</span>
                        {user.last_transaction_name ? (
                          <span className="truncate text-xs text-muted-foreground">{user.last_transaction_name}</span>
                        ) : null}
                      </span>
                      <span className="flex justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => setHistoryModal({ open: true, user })}
                          className="inline-flex min-h-10 items-center gap-2.5 whitespace-nowrap rounded-full border border-input bg-card px-3.5 text-[13px] font-medium hover:bg-muted"
                        >
                          {histIcon}
                          Histórico
                        </button>
                        {!isCurrentUser ? (
                          <button
                            type="button"
                            onClick={() => handleDeleteUser(user)}
                            aria-label={`Excluir ${user.name}`}
                            className="grid h-10 w-10 place-items-center rounded-full border border-input bg-card text-foreground hover:border-[#A3301A] hover:bg-[#FBEAE5] hover:text-[#A3301A] dark:hover:bg-destructive/15 dark:hover:text-destructive"
                          >
                            <Trash2 className="h-4 w-4" strokeWidth={1.8} />
                          </button>
                        ) : null}
                      </span>
                    </div>
                  )
                })}
              </div>
            </div>

            {/* Celular */}
            <div className="flex flex-col gap-2.5 px-3.5 pb-3.5 md:hidden">
              {visibleUsers.map((user) => {
                const isCurrentUser = user.id === currentUser?.id
                const createdAt = new Date(user.created_at).toLocaleDateString("pt-BR")
                const lastTransactionAt = user.last_transaction_at
                  ? new Date(user.last_transaction_at).toLocaleDateString("pt-BR")
                  : "Sem transações"

                return (
                  <div key={user.id} className="rounded-2xl border bg-card p-3.5">
                    <div className="flex items-center gap-3">
                      <span
                        className={`font-mono-num grid h-10 w-10 flex-none place-items-center rounded-full text-xs font-semibold ${avatarClass(user.role)}`}
                      >
                        {initials(user.name)}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="flex items-center gap-2 text-sm font-semibold">
                          <span className="truncate">{user.name}</span>
                          {isCurrentUser ? (
                            <span className="font-mono-num rounded-full bg-lime px-2 py-0.5 text-[10px] font-semibold text-[#111311]">
                              você
                            </span>
                          ) : null}
                        </p>
                        <p className="font-mono-num mt-0.5 truncate text-xs text-muted-foreground">{maskEmail(user.email)}</p>
                      </div>
                      <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${roleBadge(user.role)}`}>
                        {user.role === "admin" ? "Admin" : "Usuário"}
                      </span>
                    </div>

                    <div className="mt-3 grid grid-cols-2 gap-2 border-t border-dashed pt-3 text-xs text-muted-foreground">
                      <p className="m-0">
                        <span className="eyebrow block text-[10px]">Cadastro</span>
                        <span className="font-mono-num text-foreground">{createdAt}</span>
                      </p>
                      <p className="m-0 min-w-0">
                        <span className="eyebrow block text-[10px]">Última transação</span>
                        <span className="font-mono-num text-foreground">{lastTransactionAt}</span>
                      </p>
                    </div>

                    <div className="mt-3 flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setHistoryModal({ open: true, user })}
                        className="inline-flex min-h-11 items-center gap-2 rounded-full border border-input bg-card px-4 text-[13px] font-medium hover:bg-muted"
                      >
                        {histIcon}
                        Histórico
                      </button>
                      {!isCurrentUser ? (
                        <button
                          type="button"
                          onClick={() => handleDeleteUser(user)}
                          aria-label={`Excluir ${user.name}`}
                          className="grid h-11 w-11 place-items-center rounded-full border border-input bg-card text-[#A3301A] hover:bg-[#FBEAE5] dark:text-destructive dark:hover:bg-destructive/15"
                        >
                          <Trash2 className="h-4 w-4" strokeWidth={1.8} />
                        </button>
                      ) : null}
                    </div>
                  </div>
                )
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 px-[22px] py-4">
              <span className="text-[13px] text-muted-foreground">
                Página <span className="font-mono-num text-foreground">{page}</span> de{" "}
                <span className="font-mono-num text-foreground">{totalPages}</span>
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page <= 1 || isLoading}
                  className="inline-flex min-h-11 items-center rounded-full border border-input bg-card px-[18px] text-sm font-medium hover:bg-muted disabled:cursor-default disabled:opacity-50 disabled:hover:bg-card"
                >
                  Anterior
                </button>
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={page >= totalPages || isLoading}
                  className="inline-flex min-h-11 items-center rounded-full border border-input bg-card px-[18px] text-sm font-medium hover:bg-muted disabled:cursor-default disabled:opacity-50 disabled:hover:bg-card"
                >
                  Próxima
                </button>
              </div>
            </div>
          </>
        )}
      </section>

      <UserTransactionsModal
        open={historyModal.open}
        onOpenChange={(open) => setHistoryModal((prev) => ({ ...prev, open }))}
        userId={historyModal.user?.id ?? null}
        userName={historyModal.user?.name ?? ""}
        userRole={currentRole}
      />

      <DeleteUserModal
        open={deleteModal.open}
        onOpenChange={(open) => setDeleteModal((prev) => ({ ...prev, open, error: null }))}
        onConfirm={confirmDeleteUser}
        userName={deleteModal.user?.name || ""}
        isLoading={deleteModal.isLoading}
        errorMessage={deleteModal.error || undefined}
      />
    </div>
  )
}
