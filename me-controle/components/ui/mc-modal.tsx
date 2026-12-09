"use client"

import * as React from "react"
import * as DialogPrimitive from "@radix-ui/react-dialog"
import { X } from "lucide-react"
import { cn } from "@/lib/utils"

/**
 * Casca dos modais do design: fundo escuro pontilhado, cartão branco de 26px
 * no desktop e bottom sheet de 28px com alça no celular.
 */
export function McModal({
  open,
  onOpenChange,
  children,
  className,
  scrollRef,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  children: React.ReactNode
  className?: string
  scrollRef?: React.Ref<HTMLDivElement>
}) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay
          className={cn(
            "modal-dots fixed inset-0 z-[200]",
            "data-[state=open]:animate-in data-[state=closed]:animate-out",
            "data-[state=open]:fade-in-0 data-[state=closed]:fade-out-0",
            "data-[state=open]:duration-300 data-[state=closed]:duration-200",
          )}
        />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          className={cn(
            "fixed inset-x-0 bottom-0 z-[200] flex max-h-[92dvh] flex-col overflow-hidden rounded-t-[28px] border-0 bg-card text-card-foreground focus:outline-none",
            "data-[state=open]:animate-in data-[state=closed]:animate-out",
            "data-[state=open]:duration-500 data-[state=closed]:duration-200",
            "data-[state=open]:slide-in-from-bottom data-[state=closed]:slide-out-to-bottom",
            "sm:inset-auto sm:bottom-auto sm:left-1/2 sm:top-1/2 sm:max-h-[92dvh] sm:w-[480px] sm:max-w-[calc(100vw-32px)] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-[26px] sm:shadow-[0_30px_80px_rgba(0,0,0,0.45)]",
            "sm:data-[state=open]:slide-in-from-bottom-0 sm:data-[state=open]:slide-in-from-top-[48%] sm:data-[state=open]:slide-in-from-left-1/2 sm:data-[state=open]:zoom-in-95",
            "sm:data-[state=closed]:slide-out-to-top-[48%] sm:data-[state=closed]:slide-out-to-left-1/2 sm:data-[state=closed]:zoom-out-95",
            className,
          )}
        >
          <span
            aria-hidden="true"
            className="mx-auto mt-2.5 h-[5px] w-10 shrink-0 rounded-full bg-border sm:hidden"
          />
          <div ref={scrollRef} className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain">
            {children}
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}

export function McModalClose({ className }: { className?: string }) {
  return (
    <DialogPrimitive.Close asChild>
      <button
        type="button"
        aria-label="Fechar"
        className={cn(
          "-mr-1.5 -mt-1.5 grid h-11 w-11 flex-none place-items-center rounded-full bg-muted text-foreground/80 transition-colors hover:bg-muted/70",
          className,
        )}
      >
        <X className="h-4 w-4" strokeWidth={2.2} />
      </button>
    </DialogPrimitive.Close>
  )
}

export const McModalTitle = DialogPrimitive.Title

/** Botão escuro com círculo lima, usado como ação principal dos modais. */
export function McPrimaryButton({
  icon,
  children,
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { icon: React.ReactNode }) {
  return (
    <button
      {...props}
      className={cn(
        "inline-flex min-h-12 items-center justify-center gap-2.5 whitespace-nowrap rounded-full bg-foreground py-0 pl-[9px] pr-[22px] text-[15px] font-medium text-background transition-colors hover:bg-foreground/85 disabled:pointer-events-none disabled:opacity-60",
        className,
      )}
    >
      <span className="grid h-[30px] w-[30px] place-items-center rounded-full bg-lime text-[#111311]">{icon}</span>
      {children}
    </button>
  )
}

export function McSecondaryButton({
  icon,
  children,
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { icon?: React.ReactNode }) {
  return (
    <button
      {...props}
      className={cn(
        "inline-flex min-h-12 items-center justify-center gap-2.5 whitespace-nowrap rounded-full border border-input bg-card py-0 pl-4 pr-5 text-[15px] font-medium text-foreground transition-colors hover:bg-muted disabled:pointer-events-none disabled:opacity-60",
        className,
      )}
    >
      {icon}
      {children}
    </button>
  )
}

export const closeIcon = (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
    <path d="M6 6l12 12M18 6L6 18" />
  </svg>
)

export const checkIcon = (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M5 12l5 5 9-10" />
  </svg>
)

export const arrowIcon = (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M5 12h14M13 6l6 6-6 6" />
  </svg>
)

export const plusIcon = (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true">
    <path d="M12 5v14M5 12h14" />
  </svg>
)

export const backIcon = (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M19 12H5M11 6l-6 6 6 6" />
  </svg>
)
