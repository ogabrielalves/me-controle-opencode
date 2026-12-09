export const expenseCategoryLabels = {
  food: "Alimentacao",
  subscriptions: "Assinaturas",
  home: "Casa",
  shopping: "Compras",
  bills: "Contas",
  personalCare: "Cuidados Pessoais",
  charity: "Doacoes",
  education: "Educacao",
  gasoline: "Gasolina",
  taxes: "Impostos",
  investments: "Investimentos",
  entertainment: "Lazer",
  other: "Outros",
  pets: "Pets",
  gifts: "Presentes",
  health: "Saude",
  work: "Trabalho",
  transport: "Transporte",
  uber: "Uber / 99",
  travel: "Viagens",
} as const

export const incomeCategoryLabels = {
  bonus: "Bonus",
  freelance: "Freelance",
  otherIncome: "Outras Entradas",
  giftIncome: "Presente Recebido",
  refund: "Reembolso",
  investmentIncome: "Rendimento",
  salaryExtra: "Salario Extra",
  sales: "Vendas",
} as const

export const categoryLabels = {
  ...expenseCategoryLabels,
  ...incomeCategoryLabels,
} as const

export type CategoryKey = keyof typeof categoryLabels
