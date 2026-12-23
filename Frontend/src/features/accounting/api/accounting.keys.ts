export const accountingKeys = {
  all: ["accounting"] as const,
  accounts: () => [...accountingKeys.all, "accounts"] as const,
  fiscalYears: () => [...accountingKeys.all, "fiscal-years"] as const,
  periods: () => [...accountingKeys.all, "periods"] as const,
  transactions: () => [...accountingKeys.all, "transactions"] as const,
  transaction: (id: string) => [...accountingKeys.transactions(), id] as const,
  ledger: (id: string, filters: object) =>
    [...accountingKeys.all, "ledger", id, filters] as const,
  trialBalance: (filters: object) =>
    [...accountingKeys.all, "trial-balance", filters] as const,
  incomeStatement: (filters: object) =>
    [...accountingKeys.all, "income-statement", filters] as const,
  balanceSheet: (filters: object) =>
    [...accountingKeys.all, "balance-sheet", filters] as const,
};
