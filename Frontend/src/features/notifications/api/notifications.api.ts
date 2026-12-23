import { api, pathSegment } from "@/lib/api/client";
import type { ApiQuery, ApiRequestOptions } from "@/types/api.types";

export type NotificationSeverity = "INFO" | "WARNING" | "CRITICAL";

export type Notification = {
  id: string;
  businessId: string | null;
  businessName: string | null;
  branchId: string | null;
  userId: string;
  eventType: string;
  severity: NotificationSeverity;
  title: string;
  message: string;
  referenceType: string | null;
  referenceId: string | null;
  actionUrl: string | null;
  readAt: string | null;
  archivedAt: string | null;
  createdAt: string;
};

export type NotificationList = {
  items: Notification[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
};

export type NotificationFilters = {
  page?: number;
  limit?: number;
  search?: string;
  severity?: NotificationSeverity;
  unreadOnly?: boolean;
};

export type NotificationPreference = {
  id: string;
  eventType: string;
  inAppEnabled: boolean;
  emailEnabled: boolean;
  createdAt: string;
  updatedAt: string;
};

const withQuery = (
  filters?: NotificationFilters,
  options?: ApiRequestOptions,
): ApiRequestOptions => ({ ...options, query: filters as ApiQuery });

export const notificationsApi = {
  inbox: (filters?: NotificationFilters, options?: ApiRequestOptions) =>
    api.get<NotificationList>("/notifications", withQuery(filters, options)),
  unread: (options?: ApiRequestOptions) =>
    api.get<{ count: number }>("/notifications/unread-count", options),
  get: (id: string, options?: ApiRequestOptions) =>
    api.get<Notification>(`/notifications/${pathSegment(id)}`, options),
  read: (id: string, options?: ApiRequestOptions) =>
    api.post<Notification>(
      `/notifications/${pathSegment(id)}/read`,
      undefined,
      options,
    ),
  readAll: (options?: ApiRequestOptions) =>
    api.post<{ updated: number }>(
      "/notifications/read-all",
      undefined,
      options,
    ),
  archive: (id: string, options?: ApiRequestOptions) =>
    api.post<Notification>(
      `/notifications/${pathSegment(id)}/archive`,
      undefined,
      options,
    ),
  platformInbox: (filters?: NotificationFilters, options?: ApiRequestOptions) =>
    api.get<NotificationList>(
      "/platform/notifications",
      withQuery(filters, options),
    ),
  platformUnread: (options?: ApiRequestOptions) =>
    api.get<{ count: number }>("/platform/notifications/unread-count", options),
  platformGet: (id: string, options?: ApiRequestOptions) =>
    api.get<Notification>(
      `/platform/notifications/${pathSegment(id)}`,
      options,
    ),
  platformRead: (id: string, options?: ApiRequestOptions) =>
    api.post<Notification>(
      `/platform/notifications/${pathSegment(id)}/read`,
      undefined,
      options,
    ),
  platformReadAll: (options?: ApiRequestOptions) =>
    api.post<{ updated: number }>(
      "/platform/notifications/read-all",
      undefined,
      options,
    ),
  platformArchive: (id: string, options?: ApiRequestOptions) =>
    api.post<Notification>(
      `/platform/notifications/${pathSegment(id)}/archive`,
      undefined,
      options,
    ),
  prefs: (options?: ApiRequestOptions) =>
    api.get<NotificationPreference[]>("/notification-preferences", options),
  savePrefs: (
    payload: {
      preferences: Array<{
        eventType: string;
        inAppEnabled: boolean;
        emailEnabled: boolean;
      }>;
    },
    options?: ApiRequestOptions,
  ) =>
    api.put<NotificationPreference[]>(
      "/notification-preferences",
      payload,
      options,
    ),
  rules: (options?: ApiRequestOptions) =>
    api.get("/notification-rules", options),
  createRule: (payload: unknown, options?: ApiRequestOptions) =>
    api.post("/notification-rules", payload, options),
  getRule: (id: string, options?: ApiRequestOptions) =>
    api.get(`/notification-rules/${pathSegment(id)}`, options),
  updateRule: (id: string, payload: unknown, options?: ApiRequestOptions) =>
    api.put(`/notification-rules/${pathSegment(id)}`, payload, options),
  ruleStatus: (id: string, payload: unknown, options?: ApiRequestOptions) =>
    api.patch(
      `/notification-rules/${pathSegment(id)}/status`,
      payload,
      options,
    ),
  deliveries: (options?: ApiRequestOptions) =>
    api.get("/notification-deliveries", options),
  retry: (id: string, options?: ApiRequestOptions) =>
    api.post(
      `/notification-deliveries/${pathSegment(id)}/retry`,
      undefined,
      options,
    ),
};

export const notificationKeys = {
  all: ["notifications"] as const,
  inbox: (platform: boolean, filters?: NotificationFilters) =>
    [
      ...notificationKeys.all,
      platform ? "platform" : "tenant",
      filters,
    ] as const,
  unread: (platform: boolean) =>
    [
      ...notificationKeys.all,
      platform ? "platform" : "tenant",
      "unread",
    ] as const,
  detail: (platform: boolean, id: string) =>
    [...notificationKeys.all, platform ? "platform" : "tenant", id] as const,
  preferences: () => [...notificationKeys.all, "preferences"] as const,
};
