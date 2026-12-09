"use client"

/** Ilustrações dos meios de pagamento usadas no passo 2 do modal de transação. */
export function PaymentCardArt({ type }: { type: string }) {
  const common = "payic block"
  if (type === "credit") {
    return (
      <svg className={common} width="48" height="32" viewBox="0 0 48 32" aria-hidden="true">
        <rect x=".5" y=".5" width="47" height="31" rx="4.5" fill="#111311" />
        <path d="M27 .5h16.5a4 4 0 0 1 4 4v27H13z" fill="#1F221E" />
        <rect x="6" y="9" width="9.5" height="7.5" rx="1.6" fill="#D9BF73" />
        <path d="M6 11.6h3.2M12.3 11.6h3.2M6 14h3.2M12.3 14h3.2M9.2 9v7.5M12.3 9v7.5" fill="none" stroke="#A3873C" strokeWidth=".55" />
        <path d="M19.6 10.8a3 3 0 0 1 0 4.4M21.8 9.4a5.3 5.3 0 0 1 0 7.2" fill="none" stroke="#8A8E85" strokeWidth=".9" strokeLinecap="round" />
        <path d="M6 23.5h21" stroke="#6F736A" strokeWidth="1.5" strokeLinecap="round" strokeDasharray="3.6 1.6" />
        <rect x="35" y="21" width="8" height="5" rx="1.4" fill="#CCFF00" />
      </svg>
    )
  }
  if (type === "debit") {
    return (
      <svg className={common} width="48" height="32" viewBox="0 0 48 32" aria-hidden="true">
        <rect x=".5" y=".5" width="47" height="31" rx="4.5" fill="#EDEDE6" stroke="#BDBDB3" />
        <path d="M27 1h16.5a3.5 3.5 0 0 1 3.5 3.5V31H13z" fill="#E2E2DA" />
        <rect x="6" y="9" width="9.5" height="7.5" rx="1.6" fill="#C9CCD2" />
        <path d="M6 11.6h3.2M12.3 11.6h3.2M6 14h3.2M12.3 14h3.2M9.2 9v7.5M12.3 9v7.5" fill="none" stroke="#8C9098" strokeWidth=".55" />
        <path d="M19.6 10.8a3 3 0 0 1 0 4.4M21.8 9.4a5.3 5.3 0 0 1 0 7.2" fill="none" stroke="#5D6159" strokeWidth=".9" strokeLinecap="round" />
        <path d="M6 23.5h21" stroke="#8A8E85" strokeWidth="1.5" strokeLinecap="round" strokeDasharray="3.6 1.6" />
        <rect x="35" y="21" width="8" height="5" rx="1.4" fill="#111311" />
      </svg>
    )
  }
  if (type === "cash") {
    return (
      <svg className={common} width="48" height="32" viewBox="0 0 48 32" aria-hidden="true">
        <g transform="rotate(-9 24 16)">
          <rect x="5" y="4" width="38" height="21" rx="2.5" fill="#9EC98D" stroke="#2B6B3F" strokeWidth=".8" />
        </g>
        <rect x="3.5" y="7" width="40" height="22" rx="2.5" fill="#D3E9C8" stroke="#2B6B3F" strokeWidth=".9" />
        <rect x="6" y="9.5" width="35" height="17" rx="1.5" fill="none" stroke="#2B6B3F" strokeWidth=".5" strokeDasharray="1 1" />
        <path d="M7 23c3-2 5 2 8 0s5 2 8 0" fill="none" stroke="#7FB06D" strokeWidth=".6" />
        <circle cx="23.5" cy="18" r="5.8" fill="#B8DAA8" stroke="#2B6B3F" strokeWidth=".7" />
        <text x="23.5" y="20.3" textAnchor="middle" fontFamily="Geist Mono, monospace" fontSize="6.2" fontWeight="700" fill="#1F5530">R$</text>
        <text x="8" y="14.6" fontFamily="Geist Mono, monospace" fontSize="4.6" fontWeight="700" fill="#1F5530">100</text>
        <circle cx="40" cy="25.5" r="5.2" fill="#E3C56B" stroke="#8A6A1C" strokeWidth=".8" />
        <circle cx="40" cy="25.5" r="3.5" fill="none" stroke="#8A6A1C" strokeWidth=".5" strokeDasharray=".6 .6" />
        <text x="40" y="27.1" textAnchor="middle" fontFamily="Geist Mono, monospace" fontSize="4.4" fontWeight="700" fill="#6B5214">1</text>
      </svg>
    )
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src="/pix.svg" alt="" aria-hidden="true" width={32} height={32} className={common} />
  )
}
