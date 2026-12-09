import { TelegramLinkCard } from "@/components/telegram-link-card"

const STEPS = [
  {
    n: "01",
    title: "Escreva livre",
    text: "“uber 11,10”, “mercado 230 no pix”. Sem comando decorado.",
    cls: "bg-lime text-[#111311]",
  },
  {
    n: "02",
    title: "A IA classifica",
    text: "Separa entrada ou despesa e escolhe a categoria e o pagamento.",
    cls: "bg-muted text-foreground",
  },
  {
    n: "03",
    title: "Aparece aqui",
    text: "O lançamento entra no extrato e nos gráficos na hora.",
    cls: "bg-[#111311] text-lime dark:bg-lime dark:text-[#111311]",
  },
]

export function IntegrationsPage() {
  return (
    <div className="flex w-full min-w-0 flex-col gap-5">
      <header className="mc-rise">
        <div className="eyebrow">Conexões</div>
        <h1 className="mt-2 text-[clamp(30px,4vw,44px)] font-semibold leading-[1.02] tracking-[-0.04em]">Integrações</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Conecte serviços externos para lançar gastos e receber alertas sem abrir o painel.
        </p>
      </header>

      <TelegramLinkCard />

      <section
        aria-label="Como funciona"
        className="mc-rise grid grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-3"
        style={{ animationDelay: "160ms" }}
      >
        {STEPS.map((step) => (
          <div key={step.n} className="flex items-start gap-3.5 rounded-[20px] border bg-card p-[18px]">
            <span
              className={`font-mono-num grid h-8 w-8 flex-none place-items-center rounded-full text-[13px] font-semibold ${step.cls}`}
            >
              {step.n}
            </span>
            <span className="flex flex-col gap-1">
              <span className="text-sm font-semibold">{step.title}</span>
              <span className="text-[13px] leading-[1.45] text-muted-foreground">{step.text}</span>
            </span>
          </div>
        ))}
      </section>
    </div>
  )
}
