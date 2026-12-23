// /features/platform/api/platform.api.ts
import { api, pathSegment } from "@/lib/api/client";
import type { ApiQuery, ApiRequestOptions } from "@/types/api.types";
import type {
  DashboardFilters,
  DashboardTrendFilters,
  Statistic,
} from "@/features/dashboard/api/dashboard.api";

// ============================================================================
// TYPES — Simple Dashboard (existing)
// ============================================================================

export type PlatformDashboard = {
  businesses: {
    total: number;
    pendingApproval: number;
    approved: number;
    suspended: number;
  };
  users: { total: number; active: number; platformAdmins: number };
  subscriptions: { active: number; trials: number; requiresAttention: number };
  payments: { pending: number; approved: string };
};

// ============================================================================
// TYPES — Rich Dashboard sub-APIs
// ============================================================================

export type PlatformSummary = {
  period: Record<string, unknown>;
  businesses: {
    total: number;
    approved: number;
    pendingApproval: number;
    rejected: number;
    suspended: number;
    newThisPeriod: number;
  };
  subscriptions: {
    active: number;
    trialActive: number;
    trialExpired: number;
    expired: number;
    paymentPending: number;
    expiringWithin7Days: number;
  };
  users: {
    total: number;
    active: number;
    inactive: number;
    newThisPeriod: number;
  };
  branches: { total: number; active: number };
  subscriptionRevenue: Statistic;
  pendingActions: {
    businessApprovals: number;
    paymentApprovals: number;
    failedNotifications: number;
  };
};

export type RevenueTrendDataset = {
  key: "monthly" | "annual" | "total" | string;
  label: string;
  data: number[];
};

export type RevenueTrendResponse = {
  currency: string;
  recognitionRule: string;
  labels: string[];
  datasets: RevenueTrendDataset[];
};

export type RevenueByPlanItem = {
  planId: string;
  planName: string;
  revenue: number;
  payments: number;
  percentage: number;
};

export type RevenueByPlanResponse = {
  currency: string;
  items: RevenueByPlanItem[];
};

export type BusinessGrowthResponse = {
  labels: string[];
  datasets: Array<{ key: string; label: string; data: number[] }>;
};

export type SubscriptionDistributionResponse = {
  total: number;
  items: Array<{
    planId: string;
    code: string;
    label: string;
    value: number;
    percentage: number;
  }>;
  billingCycles: { monthly: number; annual: number };
};

export type SubscriptionStatusResponse = {
  total: number;
  items: Array<{
    key: string;
    label: string;
    value: number;
    percentage: number;
  }>;
};

export type RecentActivityItem = {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  outcome: "SUCCESS" | "FAILURE" | "PENDING";
  severity: "INFO" | "WARNING" | "ERROR" | "CRITICAL";
  createdAt: string;
  businessId?: string;
  businessName?: string;
};

export type RecentActivityResponse = {
  items: RecentActivityItem[];
  limit: number;
};

export type AttentionSection = {
  total: number;
  items: Array<{
    id: string;
    label: string;
    createdAt?: string;
    metadata?: Record<string, unknown>;
  }>;
};

export type AttentionItemsResponse = {
  businessesPendingApproval: AttentionSection;
  paymentsPendingApproval: AttentionSection;
  trialsExpiringSoon: AttentionSection;
  subscriptionsExpiringSoon: AttentionSection;
  failedNotifications: AttentionSection;
};

// ============================================================================
// TYPES — Users, Roles, Permissions, Audit
// ============================================================================

export type PlatformUser = {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  platformRole: "PLATFORM_ADMIN" | "STANDARD_USER";
  isActive: boolean;
  emailVerifiedAt: string | null;
  lastLoginAt: string | null;
  createdAt: string;
  businesses: Array<{
    businessId: string;
    businessName: string;
    businessStatus: string;
    isOwner: boolean;
    membershipActive: boolean;
  }>;
};

export type PlatformUserList = {
  items: PlatformUser[];
  meta: { page: number; limit: number; total: number; totalPages: number };
};

export type PlatformUserUpdate = {
  firstName: string;
  lastName: string;
  phone?: string | null;
};

export type PlatformBroadcastInput = {
  title: string;
  message: string;
  audience: "ALL_USERS" | "BUSINESS_OWNERS";
  businessIds?: string[];
  actionUrl?: string;
};

export type PlatformPermission = {
  id: string;
  code: string;
  name: string;
  module: string;
  description: string | null;
  scope: string;
  isActive: boolean;
  createdAt: string;
  updatedAt?: string;
};

export type PlatformRole = {
  id: string;
  businessId: string | null;
  businessName: string | null;
  code: string;
  name: string;
  description: string | null;
  isSystemRole: boolean;
  isEditable: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  permissions: PlatformPermission[];
};

export type PlatformRoleUpdate = {
  name?: string;
  description?: string | null;
};

export type PlatformAuditLog = {
  id: string;
  businessId: string | null;
  businessName: string | null;
  userId: string | null;
  userName: string | null;
  action: string;
  module: string;
  entityType: string;
  entityId: string | null;
  entityReference: string | null;
  eventCategory: string;
  outcome: string;
  severity: string;
  reason: string | null;
  createdAt: string;
  oldValues?: unknown;
  newValues?: unknown;
  metadata?: unknown;
  requestId?: string | null;
  correlationId?: string | null;
};

export type PlatformAuditLogList = {
  items: PlatformAuditLog[];
  meta: { page: number; limit: number; total: number; totalPages: number };
};

// ============================================================================
// HELPER — merges DashboardFilters into the request envelope as `query`
// ============================================================================

const opts = (
  query?: DashboardFilters,
  request?: ApiRequestOptions,
): ApiRequestOptions => ({ ...request, query: query as ApiQuery });

// ============================================================================
// API
// ============================================================================

export const platformApi = {
  // ============================================================
  // Simple Dashboard (existing endpoint)
  // ============================================================
  dashboard: (options?: ApiRequestOptions) =>
    api.get<PlatformDashboard>("/platform/dashboard", options),

  // ============================================================
  // Rich Dashboard sub-API
  // ============================================================
  dashboardRich: {
    summary: (query?: DashboardFilters, request?: ApiRequestOptions) =>
      api.get<PlatformSummary>(
        "/platform/dashboard/summary",
        opts(query, request),
      ),

    revenueTrend: (
      query?: DashboardTrendFilters,
      request?: ApiRequestOptions,
    ) =>
      api.get<RevenueTrendResponse>(
        "/platform/dashboard/revenue-trend",
        opts(query, request),
      ),

    businessGrowth: (
      query?: DashboardTrendFilters,
      request?: ApiRequestOptions,
    ) =>
      api.get<BusinessGrowthResponse>(
        "/platform/dashboard/business-growth",
        opts(query, request),
      ),

    subscriptionDistribution: (request?: ApiRequestOptions) =>
      api.get<SubscriptionDistributionResponse>(
        "/platform/dashboard/subscription-distribution",
        request,
      ),

    subscriptionStatus: (request?: ApiRequestOptions) =>
      api.get<SubscriptionStatusResponse>(
        "/platform/dashboard/subscription-status",
        request,
      ),

    revenueByPlan: (query?: DashboardFilters, request?: ApiRequestOptions) =>
      api.get<RevenueByPlanResponse>(
        "/platform/dashboard/revenue-by-plan",
        opts(query, request),
      ),

    recentActivity: (
      query?: DashboardFilters & { limit?: number },
      request?: ApiRequestOptions,
    ) =>
      api.get<RecentActivityResponse>(
        "/platform/dashboard/recent-activity",
        opts(query, request),
      ),

    attentionItems: (request?: ApiRequestOptions) =>
      api.get<AttentionItemsResponse>(
        "/platform/dashboard/attention-items",
        request,
      ),
  },

  // ============================================================
  // Revenue Analysis (dedicated endpoints)
  // ============================================================
  revenueAnalysis: {
    trend: (query?: DashboardTrendFilters, request?: ApiRequestOptions) =>
      api.get<RevenueTrendResponse>(
        "/platform/dashboard/revenue-trend",
        opts(query, request),
      ),

    byPlan: (query?: DashboardFilters, request?: ApiRequestOptions) =>
      api.get<RevenueByPlanResponse>(
        "/platform/dashboard/revenue-by-plan",
        opts(query, request),
      ),
  },

  // ============================================================
  // Users
  // ============================================================
  users: (options?: ApiRequestOptions) =>
    api.get<PlatformUserList>("/platform/users", options),

  user: (id: string, options?: ApiRequestOptions) =>
    api.get<PlatformUser>(`/platform/users/${pathSegment(id)}`, options),

  updateUser: (
    id: string,
    payload: PlatformUserUpdate,
    options?: ApiRequestOptions,
  ) =>
    api.put<PlatformUser>(
      `/platform/users/${pathSegment(id)}`,
      payload,
      options,
    ),

  setUserStatus: (id: string, isActive: boolean, options?: ApiRequestOptions) =>
    api.patch<PlatformUser>(
      `/platform/users/${pathSegment(id)}/status`,
      { isActive },
      options,
    ),

  // ============================================================
  // Notifications Broadcast
  // ============================================================
  broadcast: (payload: PlatformBroadcastInput, options?: ApiRequestOptions) =>
    api.post<{ id: string; recipientCount: number }>(
      "/platform/notifications/broadcast",
      payload,
      options,
    ),

  // ============================================================
  // Roles & Permissions
  // ============================================================
  roles: (options?: ApiRequestOptions) =>
    api.get<PlatformRole[]>("/platform/roles", options),

  role: (id: string, options?: ApiRequestOptions) =>
    api.get<PlatformRole>(`/platform/roles/${pathSegment(id)}`, options),

  updateRole: (
    id: string,
    payload: PlatformRoleUpdate,
    options?: ApiRequestOptions,
  ) => api.patch<PlatformRole>(`/platform/roles/${pathSegment(id)}`, payload, options),

  setRolePermissions: (
    id: string,
    permissionIds: string[],
    options?: ApiRequestOptions,
  ) => api.put<PlatformRole>(
    `/platform/roles/${pathSegment(id)}/permissions`,
    { permissionIds },
    options,
  ),

  permissions: (options?: ApiRequestOptions) =>
    api.get<PlatformPermission[]>("/platform/permissions", options),

  // ============================================================
  // Audit Logs
  // ============================================================
  auditLogs: (options?: ApiRequestOptions) =>
    api.get<PlatformAuditLogList>("/platform/audit-logs", options),

  auditLog: (id: string, options?: ApiRequestOptions) =>
    api.get<PlatformAuditLog>(
      `/platform/audit-logs/${pathSegment(id)}`,
      options,
    ),
};
