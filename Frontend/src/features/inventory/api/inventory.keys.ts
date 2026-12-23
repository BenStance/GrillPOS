export const inventoryKeys = {
  all: ["inventory"] as const,
  balances: (filters?: object) =>
    ["inventory", "balances", filters ?? {}] as const,
  ledger: (filters?: object) => ["inventory", "ledger", filters ?? {}] as const,
  entry: (id: string) => ["inventory", "ledger", id] as const,
  documents: (kind: string, filters?: object) =>
    ["inventory", kind, filters ?? {}] as const,
  document: (kind: string, id: string) => ["inventory", kind, id] as const,
  locations: (branchId: string) =>
    ["inventory", "locations", branchId] as const,
};
