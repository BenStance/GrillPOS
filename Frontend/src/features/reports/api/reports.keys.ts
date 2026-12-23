export const reportKeys = {
  all: ["reports"] as const,
  report: (name: string, filters: object) =>
    [...reportKeys.all, name, filters] as const,
  trialBalance: (filters: object) =>
    [...reportKeys.all, "trial-balance", filters] as const,
  sales: (filters: object) => [...reportKeys.all, "sales", filters] as const,
  expenses: (filters: object) =>
    [...reportKeys.all, "expenses", filters] as const,
};
export const reportsKeys = reportKeys;
