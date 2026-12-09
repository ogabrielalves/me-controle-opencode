"use client"

import { useEffect, useMemo, useState } from "react"
import { Loader2, Trash2 } from "lucide-react"
import { McModal, McModalClose, McModalTitle, McSecondaryButton, closeIcon } from "@/components/ui/mc-modal"

interface DeleteUserModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onConfirm: () => void | Promise<void>
  userName: string
  isLoading: boolean
  errorMessage?: string
}

export function DeleteUserModal({
  open,
  onOpenChange,
  onConfirm,
  userName,
  isLoading,
  errorMessage,
}: DeleteUserModalProps) {
  const [confirmText, setConfirmText] = useState("")

  useEffect(() => {
    if (!open) setConfirmText("")
  }, [open])

  const canConfirm = useMemo(() => confirmText === userName && !!userName && !isLoading, [confirmText, userName, isLoading])

  return (
    <McModal open={open} onOpenChange={onOpenChange}>
      <div className="flex items-start gap-4 px-[18px] pt-3 sm:px-6 sm:pt-6">
        <span className="grid h-12 w-12 flex-none place-items-center rounded-2xl bg-[#FBEAE5] text-[#A3301A] dark:bg-destructive/15 dark:text-destructive">
          <Trash2 className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="flex-1">
          <McModalTitle className="m-0 text-[22px] font-semibold tracking-[-0.03em]">Excluir usuário</McModalTitle>
          <p className="mt-1 text-[13px] leading-[1.45] text-muted-foreground">
            Esta ação não pode ser desfeita. Todos os dados do usuário serão permanentemente removidos.
          </p>
        </div>
        <McModalClose />
      </div>

      <div className="flex flex-col gap-4 px-[18px] pb-2 pt-5 sm:px-6">
        <div className="rounded-[14px] bg-[#FBEAE5] px-4 py-3 text-[13px] dark:bg-destructive/10">
          <p className="m-0 font-medium">
            Tem certeza que deseja excluir <span className="font-semibold">“{userName}”</span>?
          </p>
          <ul className="m-0 mt-2 flex list-none flex-col gap-1 p-0 text-muted-foreground">
            <li>• Dados financeiros removidos</li>
            <li>• Salários e despesas excluídos</li>
            <li>• Ação irreversível</li>
          </ul>
        </div>

        <div className="flex flex-col gap-2">
          <label htmlFor="confirm-user" className="text-[13px] font-semibold">
            Digite “{userName}” para confirmar
          </label>
          <input
            id="confirm-user"
            value={confirmText}
            onChange={(e) => setConfirmText(e.target.value)}
            disabled={isLoading}
            placeholder={userName}
            className="h-[52px] rounded-[14px] border border-input bg-card px-3.5 text-base outline-none transition-[border-color,box-shadow] focus:border-foreground focus:shadow-[0_0_0_4px_rgba(204,255,0,0.55)]"
          />
        </div>

        {errorMessage ? <p className="m-0 text-sm text-destructive">{errorMessage}</p> : null}
      </div>

      <div className="flex items-center justify-end gap-2 px-[18px] pb-[calc(24px+env(safe-area-inset-bottom))] pt-4 sm:px-6 sm:pb-6">
        <McSecondaryButton type="button" icon={closeIcon} onClick={() => onOpenChange(false)} disabled={isLoading}>
          Cancelar
        </McSecondaryButton>
        <button
          type="button"
          onClick={() => onConfirm()}
          disabled={!canConfirm}
          className="inline-flex min-h-12 items-center justify-center gap-2.5 whitespace-nowrap rounded-full bg-[#A3301A] px-[22px] text-[15px] font-medium text-white transition-colors hover:bg-[#8B2815] disabled:pointer-events-none disabled:opacity-50"
        >
          {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
          {isLoading ? "Excluindo…" : "Excluir usuário"}
        </button>
      </div>
    </McModal>
  )
}
