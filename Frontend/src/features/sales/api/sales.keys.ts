export const salesKeys = {
  all: ["sales"] as const,
  pos: {
    initialize: (branchId?: string, stockLocationId?: string) => ["sales", "pos", "initialize", branchId, stockLocationId] as const,
    menu: (filters: Record<string, unknown>) => ["sales", "pos", "menu", filters] as const,
    tables: (branchId?: string) => ["sales", "pos", "tables", branchId] as const,
    tabs: (filters: Record<string, unknown>) => ["sales", "pos", "tabs", filters] as const,
    order: (orderId?: string) => ["sales", "pos", "order", orderId] as const,
  },
};
