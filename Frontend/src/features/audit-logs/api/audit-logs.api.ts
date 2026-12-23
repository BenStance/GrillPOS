import { api, pathSegment } from "@/lib/api/client";
import type { ApiQuery, ApiRequestOptions } from "@/types/api.types";

export type AuditLog = {
  id: string;
  business_id: string;
  branch_id: string | null;
  user_id: string | null;
  action: string;
  module: string;
  entity_type: string;
  entity_id: string | null;
  entity_reference: string | null;
  event_category:
    "SECURITY" | "MASTER_DATA" | "TRANSACTION" | "CONFIGURATION" | "SYSTEM";
  outcome: "SUCCESS" | "FAILURE" | "DENIED";
  severity: "INFO" | "WARNING" | "CRITICAL";
  reason: string | null;
  request_id: string | null;
  correlation_id: string | null;
  created_at: string;
  ip_address?: string | null;
  user_agent?: string | null;
  old_values?: unknown;
  new_values?: unknown;
  metadata?: unknown;
};

export type AuditLogFilters = {
  page?: number;
  limit?: number;
  dateFrom?: string;
  dateTo?: string;
  search?: string;
  module?: string;
  category?: AuditLog["event_category"];
  outcome?: AuditLog["outcome"];
  severity?: AuditLog["severity"];
};

export type AuditLogList = {
  data: AuditLog[];
  total: number;
  page: number;
  limit: number;
  filters: { dateFrom: string; dateTo: string };
};

export const auditLogsApi = {
  list: (filters: AuditLogFilters = {}, options?: ApiRequestOptions) =>
    api.get<AuditLogList>("/audit-logs", {
      ...options,
      query: filters as ApiQuery,
    }),
  history: (
    entityType: string,
    entityId: string,
    options?: ApiRequestOptions,
  ) =>
    api.get<AuditLogList>(
      `/audit-logs/entity/${pathSegment(entityType)}/${pathSegment(entityId)}`,
      options,
    ),
  get: (id: string, options?: ApiRequestOptions) =>
    api.get<AuditLog>(`/audit-logs/${pathSegment(id)}`, options),
};
