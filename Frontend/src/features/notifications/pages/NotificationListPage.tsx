import { SortableTable } from "@/components/common/SortableTable";
// /features/notifications/pages/NotificationListPage.tsx
import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Archive,
  Bell,
  Check,
  CheckCheck,
  Clock3,
  ExternalLink,
  Eye,
  RefreshCw,
  Search,
  ShieldAlert,
  Sliders,
  X,
  AlertCircle,
  Info,
  AlertTriangle,
} from "lucide-react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { EmptyState } from "@/components/common/EmptyState";
import { LoadingScreen } from "@/components/common/LoadingScreen";
import { PageHeader } from "@/components/common/PageHeader";
import { Pagination } from "@/components/common/Pagination";
import { useToast } from "@/components/ui/Toast";
import { useDebounce } from "@/hooks/useDebounce";
import { useAuthContext } from "@/features/auth/context/AuthContext";
import { useNotificationContext } from "../context/NotificationContext";
import {
  notificationKeys,
  notificationsApi,
  type Notification,
  type NotificationSeverity,
} from "../api/notifications.api";
import type { ApiError } from "@/types/api.types";

// ============================================================================
// CONSTANTS
// ============================================================================

const PAGE_SIZES = [10, 20, 50, 100] as const;

const SEVERITY_CONFIG: Record<
  NotificationSeverity,
  {
    label: string;
    color: string;
    icon: React.ComponentType<{ className?: string }>;
  }
> = {
  INFO: { label: "Information", color: "#3A6B8C", icon: Info },
  WARNING: { label: "Warning", color: "#D4893B", icon: AlertTriangle },
  CRITICAL: { label: "Critical", color: "#B22222", icon: AlertCircle },
};

// ============================================================================
// HELPERS
// ============================================================================

function dateTime(value: string) {
  return new Intl.DateTimeFormat("en-TZ", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Africa/Dar_es_Salaam",
  }).format(new Date(value));
}

function relativeTime(value: string) {
  const diff = Date.now() - new Date(value).getTime();
  const minutes = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;
  if (hours < 24) return `${hours}h ago`;
  if (days < 30) return `${days}d ago`;
  return dateTime(value);
}

function relatedPath(value: string | null) {
  return value?.startsWith("/") &&
    !value.startsWith("//") &&
    !value.includes("\\")
    ? value
    : null;
}

// ============================================================================
// SUB-COMPONENTS
// ============================================================================

function SeverityBadge({ severity }: { severity: NotificationSeverity }) {
  const config = SEVERITY_CONFIG[severity] || SEVERITY_CONFIG.INFO;
  const Icon = config.icon;
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap"
      style={{ background: `${config.color}15`, color: config.color }}
    >
      <Icon className="h-3 w-3" />
      {config.label}
    </span>
  );
}

function ReadBadge({ read }: { read: boolean }) {
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap"
      style={
        read
          ? { background: "var(--surface-secondary)", color: "var(--muted-foreground)" }
          : { background: "var(--primary)", color: "var(--primary-foreground)" }
      }
    >
      {!read && <span className="h-1.5 w-1.5 rounded-full bg-current" />}
      {read ? "Read" : "Unread"}
    </span>
  );
}

function ActionButton({
  icon: Icon,
  label,
  onClick,
  disabled,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      className="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-surface hover:bg-surface-secondary transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
    >
      <Icon className="h-3.5 w-3.5 text-muted-foreground" />
    </button>
  );
}

// ============================================================================
// MAIN PAGE
// ============================================================================

export function NotificationListPage() {
  const navigate = useNavigate();
  const { user } = useAuthContext();
  const context = useNotificationContext();
  const { showToast } = useToast();
  const queryClient = useQueryClient();

  const platform = user?.platformRole === "PLATFORM_ADMIN";

  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [search, setSearch] = useState("");
  const [severity, setSeverity] = useState<NotificationSeverity | "">("");
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [selected, setSelected] = useState<Notification | null>(null);

  const debouncedSearch = useDebounce(search.trim(), 350);

  const filters = useMemo(
    () => ({
      page,
      limit,
      search: debouncedSearch || undefined,
      severity: severity || undefined,
      unreadOnly: unreadOnly || undefined,
    }),
    [page, limit, debouncedSearch, severity, unreadOnly],
  );

  // ---- Query ----
  const inbox = useQuery({
    queryKey: notificationKeys.inbox(platform, filters),
    queryFn: ({ signal }) =>
      platform
        ? notificationsApi.platformInbox(filters, { signal })
        : notificationsApi.inbox(filters, { signal }),
    placeholderData: (previous) => previous,
    refetchInterval: 60_000,
  });

  const result = inbox.data?.data;
  const items = result?.items ?? [];
  const meta = result?.meta;

  const pageUnread = items.filter((item) => !item.readAt).length;
  const pageUrgent = items.filter((item) => item.severity !== "INFO").length;

  // ---- Handlers ----
  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: notificationKeys.all });
    await context.refresh();
  };

  const read = useMutation({
    mutationFn: (id: string) => context.markRead(id),
    onSuccess: async (_, id) => {
      setSelected((item) =>
        item?.id === id ? { ...item, readAt: new Date().toISOString() } : item,
      );
      await refresh();
    },
    onError: (error: ApiError) =>
      showToast(error.message || "Could not mark notification read", "error"),
  });

  const readAll = useMutation({
    mutationFn: () => context.markAllRead(),
    onSuccess: async () => {
      await refresh();
      showToast("All notifications marked read", "success");
    },
    onError: (error: ApiError) =>
      showToast(error.message || "Could not mark all read", "error"),
  });

  const archive = useMutation({
    mutationFn: (id: string) => context.archive(id),
    onSuccess: async () => {
      setSelected(null);
      if (items.length === 1 && page > 1) setPage(page - 1);
      await refresh();
      showToast("Notification archived", "success");
    },
    onError: (error: ApiError) =>
      showToast(error.message || "Could not archive notification", "error"),
  });

  const open = (item: Notification) => {
    setSelected(item);
    if (!item.readAt && !read.isPending) read.mutate(item.id);
  };

  const changeSearch = (value: string) => {
    setSearch(value);
    setPage(1);
  };

  const clearFilters = () => {
    setSearch("");
    setSeverity("");
    setUnreadOnly(false);
    setPage(1);
  };

  const hasFilters = !!search || !!severity || unreadOnly;

  if (inbox.isLoading && !result) {
    return <LoadingScreen fullScreen text="Loading notifications..." />;
  }

  return (
    <div className="space-y-6 pb-10">
      {/* ================================================================
          HEADER
      ================================================================ */}
      <PageHeader
        title="Notifications"
        subtitle="Review alerts, mark them read, and follow up on related work."
        icon={<Bell className="h-6 w-6" />}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => void refresh()}
              disabled={inbox.isFetching}
            >
              <RefreshCw
                className={`h-4 w-4 ${inbox.isFetching ? "animate-spin" : ""}`}
              />
              <span className="hidden sm:inline ml-1.5">Refresh</span>
            </Button>
            <Button
              size="sm"
              onClick={() => readAll.mutate()}
              disabled={context.unreadCount === 0 || readAll.isPending}
            >
              <CheckCheck className="h-4 w-4" />
              <span className="hidden sm:inline ml-1.5">Mark all read</span>
            </Button>
          </div>
        }
      />

      {/* ================================================================
          ERROR
      ================================================================ */}
      {inbox.isError && (
        <Alert variant="error" title="Notifications could not be loaded">
          {(inbox.error as ApiError).message}
        </Alert>
      )}

      {/* ================================================================
          STATS CARDS
      ================================================================ */}
      <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Total Notifications"
          value={meta?.total ?? 0}
          icon={Bell}
          color="#C73A2B"
        />
        <StatCard
          label="Unread (All)"
          value={context.unreadCount}
          icon={Clock3}
          color="#D4893B"
        />
        <StatCard
          label="Unread (Page)"
          value={pageUnread}
          icon={Eye}
          color="#3A6B8C"
        />
        <StatCard
          label="Priority (Page)"
          value={pageUrgent}
          icon={ShieldAlert}
          color="#B22222"
        />
      </div>

      {/* ================================================================
          FILTERS
      ================================================================ */}
      <div className="rounded-xl border border-border bg-surface">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 p-4">
          <div className="flex-1">
            <Input
              type="search"
              value={search}
              onChange={(event) => changeSearch(event.target.value)}
              placeholder="Search title or message..."
              leftIcon={<Search className="h-4 w-4" />}
            />
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant={showFilters || hasFilters ? "primary" : "outline"}
              size="sm"
              onClick={() => setShowFilters((v) => !v)}
              className="relative"
            >
              <Sliders className="h-4 w-4" />
              <span className="ml-1.5 hidden sm:inline">Filters</span>
              {hasFilters && (
                <span className="absolute -top-1 -right-1 h-2 w-2 rounded-full bg-destructive" />
              )}
            </Button>
            {hasFilters && (
              <Button variant="ghost" size="sm" onClick={clearFilters}>
                <X className="h-4 w-4" />
                <span className="ml-1.5 hidden sm:inline">Clear</span>
              </Button>
            )}
          </div>
        </div>

        {showFilters && (
          <div className="border-t border-border px-4 py-4 space-y-4">
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-xs font-medium text-muted-foreground">
                Severity:
              </span>
              <div className="flex flex-wrap items-center gap-1 p-0.5 rounded-lg border border-border bg-background">
                <button
                  onClick={() => {
                    setSeverity("");
                    setPage(1);
                  }}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-all ${
                    severity === ""
                      ? "bg-primary text-primary-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  All
                </button>
                {(Object.keys(SEVERITY_CONFIG) as NotificationSeverity[]).map(
                  (key) => {
                    const config = SEVERITY_CONFIG[key];
                    const active = severity === key;
                    return (
                      <button
                        key={key}
                        onClick={() => {
                          setSeverity(key);
                          setPage(1);
                        }}
                        className={`px-3 py-1 text-xs font-medium rounded-md transition-all ${
                          active
                            ? "text-white shadow-sm"
                            : "text-muted-foreground hover:text-foreground"
                        }`}
                        style={active ? { background: config.color } : undefined}
                      >
                        {config.label}
                      </button>
                    );
                  },
                )}
              </div>
            </div>

            <label className="flex items-center gap-2 text-sm text-foreground cursor-pointer">
              <input
                type="checkbox"
                checked={unreadOnly}
                onChange={(event) => {
                  setUnreadOnly(event.target.checked);
                  setPage(1);
                }}
                className="h-4 w-4 accent-primary"
              />
              Show unread only
            </label>
          </div>
        )}
      </div>

      {/* ================================================================
          MAIN CONTENT
      ================================================================ */}
      {!items.length ? (
        <Card>
          <EmptyState
            icon={<Bell className="h-12 w-12" />}
            title="No notifications found"
            description={
              hasFilters
                ? "Try changing your filters."
                : "You are all caught up."
            }
            action={
              hasFilters
                ? { label: "Clear Filters", onClick: clearFilters }
                : undefined
            }
          />
        </Card>
      ) : (
        <>
          {/* ============== DESKTOP TABLE ============== */}
          <div className="hidden lg:block rounded-xl border border-border bg-surface overflow-hidden">
            <div className="overflow-x-auto">
              <SortableTable className="w-full">
                <thead>
                  <tr className="border-b border-border bg-surface-secondary/50">
                    <th className="text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide px-5 py-3.5">
                      Notification
                    </th>
                    <th className="text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide px-5 py-3.5">
                      Severity
                    </th>
                    <th className="text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide px-5 py-3.5">
                      Business
                    </th>
                    <th className="text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide px-5 py-3.5">
                      Event
                    </th>
                    <th className="text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide px-5 py-3.5">
                      Received
                    </th>
                    <th className="text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide px-5 py-3.5">
                      Status
                    </th>
                    <th className="text-center text-xs font-semibold text-muted-foreground uppercase tracking-wide px-5 py-3.5">
                      Action
                    </th>
                    <th className="text-right text-xs font-semibold text-muted-foreground uppercase tracking-wide px-5 py-3.5">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((item, idx) => {
                    const actionPath = relatedPath(item.actionUrl);
                    return (
                      <tr
                        key={item.id}
                        className={`border-b border-border last:border-0 transition-colors hover:bg-surface-secondary/40 ${
                          !item.readAt ? "bg-primary/[0.03]" : ""
                        }`}
                      >
                        {/* Notification title + message */}
                        <td className="px-5 py-4 max-w-[280px]">
                          <div className="flex items-start gap-2">
                            <span
                              className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${
                                item.readAt ? "bg-transparent" : "bg-primary"
                              }`}
                            />
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-foreground truncate">
                                {item.title}
                              </p>
                              <p className="text-[11px] text-muted-foreground line-clamp-2 mt-0.5">
                                {item.message}
                              </p>
                            </div>
                          </div>
                        </td>

                        {/* Severity */}
                        <td className="px-5 py-4 whitespace-nowrap">
                          <SeverityBadge severity={item.severity} />
                        </td>

                        {/* Business */}
                        <td className="px-5 py-4 whitespace-nowrap">
                          <p className="text-sm text-foreground truncate max-w-[140px]">
                            {item.businessName || "Platform"}
                          </p>
                        </td>

                        {/* Event type */}
                        <td className="px-5 py-4 whitespace-nowrap">
                          <p className="text-xs text-muted-foreground">
                            {item.eventType.replaceAll("_", " ")}
                          </p>
                        </td>

                        {/* Received */}
                        <td className="px-5 py-4 whitespace-nowrap">
                          <p className="text-xs text-foreground">
                            {relativeTime(item.createdAt)}
                          </p>
                          <p className="text-[10px] text-muted-foreground">
                            {dateTime(item.createdAt)}
                          </p>
                        </td>

                        {/* Read status */}
                        <td className="px-5 py-4 whitespace-nowrap">
                          <ReadBadge read={!!item.readAt} />
                        </td>

                        {/* Has action */}
                        <td className="px-5 py-4 text-center whitespace-nowrap">
                          {actionPath ? (
                            <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold bg-information/10 text-information">
                              <ExternalLink className="h-2.5 w-2.5" />
                              Link
                            </span>
                          ) : (
                            <span className="text-[11px] text-muted-foreground">
                              —
                            </span>
                          )}
                        </td>

                        {/* Actions */}
                        <td className="px-5 py-4">
                          <div className="flex items-center justify-end gap-1">
                            <ActionButton
                              icon={Eye}
                              label="View"
                              onClick={() => open(item)}
                            />
                            {!item.readAt && (
                              <ActionButton
                                icon={Check}
                                label="Mark read"
                                onClick={() => read.mutate(item.id)}
                                disabled={read.isPending}
                              />
                            )}
                            <ActionButton
                              icon={Archive}
                              label="Archive"
                              onClick={() => archive.mutate(item.id)}
                              disabled={archive.isPending}
                            />
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </SortableTable>
            </div>
          </div>

          {/* ============== MOBILE CARDS ============== */}
          <div className="lg:hidden space-y-3">
            {items.map((item) => {
              const actionPath = relatedPath(item.actionUrl);
              return (
                <div
                  key={item.id}
                  className={`rounded-xl border border-border bg-surface p-4 space-y-3 ${
                    !item.readAt ? "border-primary/30" : ""
                  }`}
                >
                  {/* Header */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-sm font-semibold text-foreground truncate">
                          {item.title}
                        </p>
                        {!item.readAt && (
                          <span className="h-1.5 w-1.5 rounded-full bg-primary shrink-0" />
                        )}
                      </div>
                      <p className="text-[11px] text-muted-foreground line-clamp-2 mt-1">
                        {item.message}
                      </p>
                    </div>
                    <SeverityBadge severity={item.severity} />
                  </div>

                  {/* Meta grid */}
                  <div className="grid grid-cols-2 gap-2 text-[11px] pb-3 border-b border-border">
                    <div>
                      <p className="text-muted-foreground uppercase tracking-wide text-[9px] font-medium">
                        Business
                      </p>
                      <p className="text-foreground font-medium truncate">
                        {item.businessName || "Platform"}
                      </p>
                    </div>
                    <div>
                      <p className="text-muted-foreground uppercase tracking-wide text-[9px] font-medium">
                        Event
                      </p>
                      <p className="text-foreground truncate">
                        {item.eventType.replaceAll("_", " ")}
                      </p>
                    </div>
                    <div>
                      <p className="text-muted-foreground uppercase tracking-wide text-[9px] font-medium">
                        Received
                      </p>
                      <p className="text-foreground">
                        {relativeTime(item.createdAt)}
                      </p>
                    </div>
                    <div>
                      <p className="text-muted-foreground uppercase tracking-wide text-[9px] font-medium">
                        Status
                      </p>
                      <ReadBadge read={!!item.readAt} />
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => open(item)}
                      className="flex-1"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      <span className="ml-1.5">View</span>
                    </Button>
                    {actionPath && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => navigate(actionPath)}
                        className="flex-1"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        <span className="ml-1.5">Open</span>
                      </Button>
                    )}
                    <ActionButton
                      icon={Archive}
                      label="Archive"
                      onClick={() => archive.mutate(item.id)}
                      disabled={archive.isPending}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {/* ================================================================
          PAGINATION
      ================================================================ */}
      {meta && meta.total > 0 && (
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 p-4 rounded-xl border border-border bg-surface">
          <div className="flex flex-col sm:flex-row items-center gap-4 text-xs text-muted-foreground">
            <span className="whitespace-nowrap">
              Showing{" "}
              <span className="font-semibold text-foreground">
                {(meta.page - 1) * meta.limit + 1}–
                {Math.min(meta.page * meta.limit, meta.total)}
              </span>{" "}
              of{" "}
              <span className="font-semibold text-foreground">
                {meta.total}
              </span>
            </span>
            <div className="flex items-center gap-2">
              <span className="whitespace-nowrap">Per page:</span>
              <div className="flex items-center gap-1 p-0.5 rounded-lg border border-border bg-background">
                {PAGE_SIZES.map((size) => (
                  <button
                    key={size}
                    onClick={() => {
                      setLimit(size);
                      setPage(1);
                    }}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-all ${
                      limit === size
                        ? "bg-primary text-primary-foreground shadow-sm"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {size}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {meta.totalPages > 1 && (
            <Pagination
              currentPage={page}
              totalPages={meta.totalPages}
              onPageChange={setPage}
            />
          )}
        </div>
      )}

      {/* ================================================================
          DETAIL MODAL
      ================================================================ */}
      <Modal
        isOpen={!!selected}
        onClose={() => setSelected(null)}
        title={selected?.title ?? "Notification"}
        description={selected ? dateTime(selected.createdAt) : undefined}
        size="xl"
        className="border border-border bg-card"
        contentClassName="bg-card"
      >
        {selected && (
          <div className="space-y-5">
            <div className="flex flex-wrap gap-2">
              <SeverityBadge severity={selected.severity} />
              <ReadBadge read={!!selected.readAt} />
              {selected.businessName && (
                <span className="inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-semibold bg-primary/10 text-primary">
                  {selected.businessName}
                </span>
              )}
            </div>

            <div className="rounded-xl bg-surface-secondary/50 border border-border p-4">
              <p className="whitespace-pre-wrap leading-7 text-sm text-foreground">
                {selected.message}
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <InfoTile
                label="Event type"
                value={selected.eventType.replaceAll("_", " ")}
              />
              <InfoTile
                label="Reference"
                value={selected.referenceType || "—"}
              />
              <InfoTile label="Received" value={dateTime(selected.createdAt)} />
              <InfoTile
                label="Has action"
                value={relatedPath(selected.actionUrl) ? "Yes" : "No"}
              />
            </div>

            <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-4">
              {relatedPath(selected.actionUrl) && (
                <Button
                  variant="outline"
                  onClick={() => navigate(relatedPath(selected.actionUrl)!)}
                >
                  <ExternalLink className="h-4 w-4" />
                  <span className="ml-1.5">Open Related</span>
                </Button>
              )}
              {!selected.readAt && (
                <Button
                  variant="outline"
                  onClick={() => read.mutate(selected.id)}
                  disabled={read.isPending}
                >
                  <Check className="h-4 w-4" />
                  <span className="ml-1.5">Mark Read</span>
                </Button>
              )}
              <Button
                variant="outline"
                onClick={() => archive.mutate(selected.id)}
                disabled={archive.isPending}
              >
                <Archive className="h-4 w-4" />
                <span className="ml-1.5">Archive</span>
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

// ============================================================================
// STAT CARD
// ============================================================================

function StatCard({
  label,
  value,
  icon: Icon,
  color,
}: {
  label: string;
  value: number;
  icon: React.ComponentType<{ className?: string }>;
  color: string;
}) {
  return (
    <Card className="relative overflow-hidden">
      <div
        className="absolute -top-8 -right-8 w-24 h-24 rounded-full blur-2xl opacity-20"
        style={{ background: color }}
      />
      <div className="relative flex items-center gap-3">
        <div
          className="flex h-10 w-10 items-center justify-center rounded-lg flex-shrink-0"
          style={{ background: `${color}15`, color }}
        >
          <Icon className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wide truncate">
            {label}
          </p>
          <p className="text-xl font-bold text-foreground">
            {value.toLocaleString()}
          </p>
        </div>
      </div>
    </Card>
  );
}

// ============================================================================
// INFO TILE
// ============================================================================

function InfoTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-border bg-surface-secondary/50 p-3">
      <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wide">
        {label}
      </p>
      <p className="text-sm font-semibold text-foreground mt-0.5 truncate">
        {value}
      </p>
    </div>
  );
}

export default NotificationListPage;