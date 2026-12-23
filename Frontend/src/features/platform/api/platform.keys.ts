export const platformKeys = {
  all: ["platform"] as const,
  dashboard: () => [...platformKeys.all, "dashboard"] as const,
  dashboardRich: {
    all: () => [...platformKeys.dashboard(), "rich"] as const,
    summary: (filters?: Record<string, unknown>) =>
      [...platformKeys.dashboardRich.all(), "summary", filters] as const,
    revenueTrend: (filters?: Record<string, unknown>) =>
      [...platformKeys.dashboardRich.all(), "revenue-trend", filters] as const,
    businessGrowth: (filters?: Record<string, unknown>) =>
      [...platformKeys.dashboardRich.all(), "business-growth", filters] as const,
    subscriptionDistribution: () =>
      [...platformKeys.dashboardRich.all(), "subscription-distribution"] as const,
    subscriptionStatus: () =>
      [...platformKeys.dashboardRich.all(), "subscription-status"] as const,
    revenueByPlan: (filters?: Record<string, unknown>) =>
      [...platformKeys.dashboardRich.all(), "revenue-by-plan", filters] as const,
    recentActivity: (filters?: Record<string, unknown>) =>
      [...platformKeys.dashboardRich.all(), "recent-activity", filters] as const,
    attentionItems: () =>
      [...platformKeys.dashboardRich.all(), "attention-items"] as const,
  },
  revenueAnalysis: {
    all: () => [...platformKeys.all, "revenue-analysis"] as const,
    trend: (filters?: Record<string, unknown>) =>
      [...platformKeys.revenueAnalysis.all(), "trend", filters] as const,
    byPlan: (filters?: Record<string, unknown>) =>
      [...platformKeys.revenueAnalysis.all(), "by-plan", filters] as const,
  },
  users: {
    all: () => [...platformKeys.all, "users"] as const,
    list: (filters?: Record<string, unknown>) =>
      [...platformKeys.users.all(), "list", filters] as const,
    detail: (id: string) => [...platformKeys.users.all(), "detail", id] as const,
  },
  roles: {
    all: () => [...platformKeys.all, "roles"] as const,
    list: () => [...platformKeys.roles.all(), "list"] as const,
    detail: (id: string) => [...platformKeys.roles.all(), "detail", id] as const,
  },
  permissions: {
    all: () => [...platformKeys.all, "permissions"] as const,
    list: (filters?: Record<string, unknown>) =>
      [...platformKeys.permissions.all(), "list", filters] as const,
  },
  auditLogs: {
    all: () => [...platformKeys.all, "audit-logs"] as const,
    list: (filters?: Record<string, unknown>) =>
      [...platformKeys.auditLogs.all(), "list", filters] as const,
    detail: (id: string) =>
      [...platformKeys.auditLogs.all(), "detail", id] as const,
  },
};
