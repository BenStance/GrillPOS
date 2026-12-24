import { SortableTable } from "@/components/common/SortableTable";
// /features/platform/pages/PlatformNotificationsPage.tsx
import { useState, useMemo, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Bell,
  Search,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Sliders,
  X,
  Filter,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  Info,
  Archive,
  ExternalLink,
  Eye,
  Clock,
  Mail,
  Building2,
  BellRing,
  CheckCheck,
  Inbox,
  Check,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { PageHeader } from "@/components/common/PageHeader";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Alert } from "@/components/ui/Alert";
import { Modal } from "@/components/ui/Modal";
import { EmptyState } from "@/components/common/EmptyState";
import { LoadingScreen } from "@/components/common/LoadingScreen";
import { useToast } from "@/components/ui/Toast";
import { useTheme } from "@/app/providers/ThemeProvider";
import { useDebounce } from "@/hooks/useDebounce";
import { useAuthContext } from "@/features/auth/context/AuthContext";
import {
  notificationsApi,
  type Notification,
  type NotificationList,
  type NotificationSeverity,
} from "@/features/notifications/api/notifications.api";
import type { ApiError } from "@/types/api.types";

// ============================================================================
// TYPES & CONSTANTS
// ============================================================================

const PAGE_SIZE_OPTIONS = [10, 20, 50, 100];

const emptyResult: NotificationList = {
  items: [],
  meta: { page: 1, limit: 20, total: 0, totalPages: 0 },
};

const SEVERITY_CONFIG: Record<
  NotificationSeverity,
  {
    color: string;
    bg: string;
    icon: React.ComponentType<{ className?: string }>;
    label: string;
  }
> = {
  INFO: {
    color: "#3A6B8C",
    bg: "#3A6B8C15",
    icon: Info,
    label: "Information",
  },
  WARNING: {
    color: "#D4893B",
    bg: "#D4893B15",
    icon: AlertTriangle,
    label: "Warning",
  },
  CRITICAL: {
    color: "#B22222",
    bg: "#B2222215",
    icon: AlertCircle,
    label: "Critical",
  },
};

type ReadFilter = "ALL" | "UNREAD" | "READ";

// ============================================================================
// HELPERS
// ============================================================================

function formatDate(date: string): string {
  return new Date(date).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function relativeTime(date: string): string {
  const diff = Date.now() - new Date(date).getTime();
  const minutes = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);

  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;
  if (hours < 24) return `${hours}h ago`;
  if (days < 30) return `${days}d ago`;
  return new Date(date).toLocaleDateString();
}

function safeActionUrl(value: string | null): string | null {
  if (!value) return null;
  if (value.startsWith("/") && !value.startsWith("//")) return value;
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) ? value : null;
  } catch {
    return null;
  }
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
      style={{ background: config.bg, color: config.color }}
    >
      <Icon className="h-3 w-3" />
      {config.label}
    </span>
  );
}

function ReadBadge({ read, primaryColor }: { read: boolean; primaryColor: string }) {
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap"
      style={
        read
          ? { background: "var(--surface-secondary)", color: "var(--muted-foreground)" }
          : { background: `${primaryColor}15`, color: primaryColor }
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

export function PlatformNotificationsPage() {
  const { colorPalette } = useTheme();
  const { showToast } = useToast();
  const { user } = useAuthContext();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const primaryColor = colorPalette?.primary || "#C73A2B";
  const accentColor = colorPalette?.accent || "#D4A843";

  const isPlatformAdmin = user?.platformRole === "PLATFORM_ADMIN";

  // ---- Filters ----
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [search, setSearch] = useState("");
  const [severity, setSeverity] = useState<NotificationSeverity | "">("");
  const [readFilter, setReadFilter] = useState<ReadFilter>("ALL");
  const [showFilters, setShowFilters] = useState(false);

  // ---- Detail modal ----
  const [viewNotification, setViewNotification] =
    useState<Notification | null>(null);

  const debouncedSearch = useDebounce(search.trim(), 400);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, severity, readFilter, limit]);

  // ---- Query ----
  const filters = useMemo(
    () => ({
      page,
      limit,
      search: debouncedSearch || undefined,
      severity: severity || undefined,
      unreadOnly: readFilter === "UNREAD" ? true : undefined,
    }),
    [page, limit, debouncedSearch, severity, readFilter],
  );

  const notificationsQuery = useQuery({
    queryKey: ["notifications", isPlatformAdmin ? "platform" : "user", filters],
    queryFn: ({ signal }) =>
      isPlatformAdmin
        ? notificationsApi.platformInbox(filters, { signal })
        : notificationsApi.inbox(filters, { signal }),
    placeholderData: (prev) => prev,
    refetchInterval: 30000,
  });

  const result = notificationsQuery.data?.data ?? emptyResult;
  const items = result.items ?? [];
  const meta = result.meta;

  const isLoading = notificationsQuery.isLoading;
  const isFetching = notificationsQuery.isFetching;
  const error = notificationsQuery.error as ApiError | null;

  // ---- Stats ----
  const stats = useMemo(() => {
    const unread = items.filter((n) => !n.readAt).length;
    const critical = items.filter((n) => n.severity === "CRITICAL").length;
    const warning = items.filter((n) => n.severity === "WARNING").length;
    const withAction = items.filter((n) => safeActionUrl(n.actionUrl)).length;
    return { unread, critical, warning, withAction };
  }, [items]);

  // ---- Mark read ----
  const markReadMutation = useMutation({
    mutationFn: (id: string) =>
      isPlatformAdmin
        ? notificationsApi.platformRead(id)
        : notificationsApi.read(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
    },
    onError: (err: ApiError) => {
      showToast(err.message || "Failed to mark as read", "error");
    },
  });

  // ---- Mark all read ----
  const markAllReadMutation = useMutation({
    mutationFn: () =>
      isPlatformAdmin
        ? notificationsApi.platformReadAll()
        : notificationsApi.readAll(),
    onSuccess: () => {
      showToast("All notifications marked as read", "success");
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
    },
    onError: (err: ApiError) => {
      showToast(err.message || "Failed to mark all read", "error");
    },
  });

  // ---- Archive ----
  const archiveMutation = useMutation({
    mutationFn: (id: string) =>
      isPlatformAdmin
        ? notificationsApi.platformArchive(id)
        : notificationsApi.archive(id),
    onSuccess: () => {
      showToast("Notification archived", "success");
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
      setViewNotification(null);
    },
    onError: (err: ApiError) => {
      showToast(err.message || "Failed to archive", "error");
    },
  });

  // ---- Handlers ----
  const handleRefresh = () => notificationsQuery.refetch();

  const clearFilters = () => {
    setSearch("");
    setSeverity("");
    setReadFilter("ALL");
    setPage(1);
  };

  const handleView = async (notification: Notification) => {
    setViewNotification(notification);
    if (!notification.readAt) {
      try {
        await markReadMutation.mutateAsync(notification.id);
        setViewNotification({
          ...notification,
          readAt: new Date().toISOString(),
        });
      } catch {
        /* already toasted */
      }
    }
  };

  const hasActiveFilters =
    search !== "" || severity !== "" || readFilter !== "ALL";

  const startIndex = meta ? (meta.page - 1) * meta.limit + 1 : 0;
  const endIndex = meta ? Math.min(meta.page * meta.limit, meta.total) : 0;

  const severityOptions: Array<{
    value: NotificationSeverity | "";
    label: string;
  }> = [
    { value: "", label: "All" },
    { value: "INFO", label: "Information" },
    { value: "WARNING", label: "Warning" },
    { value: "CRITICAL", label: "Critical" },
  ];

  const readOptions: Array<{ value: ReadFilter; label: string }> = [
    { value: "ALL", label: "All" },
    { value: "UNREAD", label: "Unread" },
    { value: "READ", label: "Read" },
  ];

  if (isLoading && !notificationsQuery.data) {
    return <LoadingScreen fullScreen text="Loading notifications..." />;
  }

  return (
    <div className="space-y-6 pb-10">
      {/* ================================================================
          HEADER
      ================================================================ */}
      <PageHeader
        title="Notifications"
        subtitle="Review operational alerts and platform messages."
        icon={<Bell className="h-6 w-6" />}
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleRefresh}
              disabled={isFetching}
            >
              <RefreshCw
                className={`h-4 w-4 ${isFetching ? "animate-spin" : ""}`}
              />
              <span className="hidden sm:inline ml-1.5">Refresh</span>
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => markAllReadMutation.mutate()}
              disabled={stats.unread === 0 || markAllReadMutation.isPending}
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
      {error && (
        <Alert variant="error" dismissible onDismiss={handleRefresh}>
          {error.message || "Failed to load notifications"}
        </Alert>
      )}

      {/* ================================================================
          STATS
      ================================================================ */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="grid gap-3 grid-cols-2 lg:grid-cols-4"
      >
        <StatCard
          label="Total Notifications"
          value={meta?.total || 0}
          icon={Inbox}
          color={primaryColor}
        />
        <StatCard
          label="Unread"
          value={stats.unread}
          icon={BellRing}
          color="#7C3AED"
        />
        <StatCard
          label="Warnings"
          value={stats.warning}
          icon={AlertTriangle}
          color="#D4893B"
        />
        <StatCard
          label="Critical"
          value={stats.critical}
          icon={AlertCircle}
          color="#B22222"
        />
      </motion.div>

      {/* ================================================================
          FILTERS
      ================================================================ */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="rounded-xl border border-border bg-surface"
      >
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 p-4">
          <div className="flex-1">
            <Input
              type="search"
              placeholder="Search by title, message, or business..."
              leftIcon={<Search className="h-4 w-4" />}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant={
                showFilters || hasActiveFilters ? "primary" : "outline"
              }
              size="sm"
              onClick={() => setShowFilters((v) => !v)}
              className="relative"
            >
              <Sliders className="h-4 w-4" />
              <span className="ml-1.5 hidden sm:inline">Filters</span>
              {hasActiveFilters && (
                <span className="absolute -top-1 -right-1 h-2 w-2 rounded-full bg-destructive" />
              )}
            </Button>
            {hasActiveFilters && (
              <Button variant="ghost" size="sm" onClick={clearFilters}>
                <X className="h-4 w-4" />
                <span className="ml-1.5 hidden sm:inline">Clear</span>
              </Button>
            )}
          </div>
        </div>

        <AnimatePresence>
          {showFilters && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="border-t border-border px-4 py-4 overflow-hidden space-y-4"
            >
              <div className="flex flex-wrap gap-3 items-center">
                <div className="flex items-center gap-2">
                  <Filter className="h-4 w-4 text-muted-foreground" />
                  <span className="text-xs font-medium text-muted-foreground">
                    Severity:
                  </span>
                  <div className="flex flex-wrap items-center gap-1 p-0.5 rounded-lg border border-border bg-background">
                    {severityOptions.map((option) => (
                      <button
                        key={option.value || "all"}
                        onClick={() => setSeverity(option.value)}
                        className={`px-3 py-1 text-xs font-medium rounded-md transition-all ${
                          severity === option.value
                            ? "bg-primary text-primary-foreground shadow-sm"
                            : "text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        {option.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-3 items-center">
                <div className="flex items-center gap-2">
                  <BellRing className="h-4 w-4 text-muted-foreground" />
                  <span className="text-xs font-medium text-muted-foreground">
                    Status:
                  </span>
                  <div className="flex flex-wrap items-center gap-1 p-0.5 rounded-lg border border-border bg-background">
                    {readOptions.map((option) => (
                      <button
                        key={option.value}
                        onClick={() => setReadFilter(option.value)}
                        className={`px-3 py-1 text-xs font-medium rounded-md transition-all ${
                          readFilter === option.value
                            ? "bg-primary text-primary-foreground shadow-sm"
                            : "text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        {option.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>

      {/* ================================================================
          MAIN CONTENT
      ================================================================ */}
      {items.length === 0 && !isLoading ? (
        <Card>
          <EmptyState
            icon={<Bell className="h-12 w-12" />}
            title={
              hasActiveFilters
                ? "No matching notifications"
                : "No notifications found"
            }
            description={
              hasActiveFilters
                ? "Try adjusting your search or filters."
                : "You are all caught up."
            }
            action={
              hasActiveFilters
                ? { label: "Clear Filters", onClick: clearFilters }
                : undefined
            }
          />
        </Card>
      ) : (
        <>
          {/* ============== DESKTOP TABLE ============== */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15 }}
            className="hidden lg:block"
          >
            <Card padding="none" className="overflow-hidden">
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
                    {items.map((notification, idx) => {
                      const actionUrl = safeActionUrl(notification.actionUrl);
                      const isArchiving =
                        archiveMutation.isPending &&
                        archiveMutation.variables === notification.id;

                      return (
                        <motion.tr
                          key={notification.id}
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          transition={{ delay: idx * 0.02 }}
                          className={`border-b border-border last:border-0 transition-colors hover:bg-surface-secondary/40 ${
                            !notification.readAt ? "bg-primary/[0.03]" : ""
                          }`}
                        >
                          {/* Notification title + message */}
                          <td className="px-5 py-4 max-w-[320px]">
                            <div className="flex items-start gap-2">
                              <span
                                className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${
                                  notification.readAt
                                    ? "bg-transparent"
                                    : "bg-primary"
                                }`}
                              />
                              <div className="min-w-0">
                                <p className="text-sm font-semibold text-foreground truncate">
                                  {notification.title}
                                </p>
                                <p className="text-[11px] text-muted-foreground line-clamp-2 mt-0.5">
                                  {notification.message}
                                </p>
                              </div>
                            </div>
                          </td>

                          {/* Severity */}
                          <td className="px-5 py-4 whitespace-nowrap">
                            <SeverityBadge severity={notification.severity} />
                          </td>

                          {/* Business */}
                          <td className="px-5 py-4 whitespace-nowrap">
                            <p className="text-sm text-foreground truncate max-w-[160px]">
                              {notification.businessName || "Platform"}
                            </p>
                          </td>

                          {/* Received */}
                          <td className="px-5 py-4 whitespace-nowrap">
                            <p className="text-xs text-foreground">
                              {relativeTime(notification.createdAt)}
                            </p>
                            <p className="text-[10px] text-muted-foreground">
                              {formatDate(notification.createdAt)}
                            </p>
                          </td>

                          {/* Status */}
                          <td className="px-5 py-4 whitespace-nowrap">
                            <ReadBadge
                              read={!!notification.readAt}
                              primaryColor={primaryColor}
                            />
                          </td>

                          {/* Has action */}
                          <td className="px-5 py-4 text-center whitespace-nowrap">
                            {actionUrl ? (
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
                                onClick={() => handleView(notification)}
                              />
                              {!notification.readAt && (
                                <ActionButton
                                  icon={Check}
                                  label="Mark read"
                                  onClick={() =>
                                    markReadMutation.mutate(notification.id)
                                  }
                                  disabled={markReadMutation.isPending}
                                />
                              )}
                              <ActionButton
                                icon={isArchiving ? RefreshCw : Archive}
                                label="Archive"
                                onClick={() =>
                                  archiveMutation.mutate(notification.id)
                                }
                                disabled={isArchiving}
                              />
                            </div>
                          </td>
                        </motion.tr>
                      );
                    })}
                  </tbody>
                </SortableTable>
              </div>
            </Card>
          </motion.div>

          {/* ============== MOBILE CARDS ============== */}
          <div className="lg:hidden space-y-3">
            {items.map((notification, idx) => {
              const severityConfig =
                SEVERITY_CONFIG[notification.severity] || SEVERITY_CONFIG.INFO;
              const SeverityIcon = severityConfig.icon;
              const actionUrl = safeActionUrl(notification.actionUrl);
              const isUnread = !notification.readAt;

              return (
                <motion.div
                  key={notification.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.03 }}
                >
                  <Card
                    className={`${
                      isUnread ? "border-primary/30" : ""
                    }`}
                  >
                    {/* Header */}
                    <div className="flex items-start gap-3 mb-3">
                      <div
                        className="flex h-10 w-10 items-center justify-center rounded-lg flex-shrink-0"
                        style={{
                          background: severityConfig.bg,
                          color: severityConfig.color,
                        }}
                      >
                        <SeverityIcon className="h-5 w-5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="text-sm font-semibold text-foreground truncate">
                            {notification.title}
                          </p>
                          {isUnread && (
                            <span
                              className="h-1.5 w-1.5 rounded-full flex-shrink-0"
                              style={{ background: primaryColor }}
                            />
                          )}
                        </div>
                        <p className="text-[11px] text-muted-foreground line-clamp-2 mt-1">
                          {notification.message}
                        </p>
                      </div>
                      <SeverityBadge severity={notification.severity} />
                    </div>

                    {/* Meta */}
                    <div className="grid grid-cols-2 gap-2 pb-3 border-b border-border">
                      <div>
                        <p className="text-[9px] font-medium uppercase tracking-wide text-muted-foreground">
                          Business
                        </p>
                        <p className="text-xs font-medium text-foreground truncate">
                          {notification.businessName || "Platform"}
                        </p>
                      </div>
                      <div>
                        <p className="text-[9px] font-medium uppercase tracking-wide text-muted-foreground">
                          Received
                        </p>
                        <p className="text-xs text-foreground">
                          {relativeTime(notification.createdAt)}
                        </p>
                      </div>
                      <div>
                        <p className="text-[9px] font-medium uppercase tracking-wide text-muted-foreground">
                          Status
                        </p>
                        <ReadBadge
                          read={!!notification.readAt}
                          primaryColor={primaryColor}
                        />
                      </div>
                      <div>
                        <p className="text-[9px] font-medium uppercase tracking-wide text-muted-foreground">
                          Action
                        </p>
                        {actionUrl ? (
                          <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold bg-information/10 text-information">
                            <ExternalLink className="h-2.5 w-2.5" />
                            Link
                          </span>
                        ) : (
                          <span className="text-xs text-muted-foreground">
                            —
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="grid grid-cols-3 gap-2 pt-3">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleView(notification)}
                        fullWidth
                      >
                        <Eye className="h-3.5 w-3.5" />
                        <span className="ml-1.5 hidden sm:inline">View</span>
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => markReadMutation.mutate(notification.id)}
                        disabled={!!notification.readAt}
                        fullWidth
                      >
                        <Check className="h-3.5 w-3.5" />
                        <span className="ml-1.5 hidden sm:inline">Read</span>
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => archiveMutation.mutate(notification.id)}
                        disabled={archiveMutation.isPending}
                        fullWidth
                        className="!border-destructive/30 !text-destructive hover:!bg-destructive/5"
                      >
                        <Archive className="h-3.5 w-3.5" />
                        <span className="ml-1.5 hidden sm:inline">Archive</span>
                      </Button>
                    </div>
                  </Card>
                </motion.div>
              );
            })}
          </div>

          {/* ============== PAGINATION ============== */}
          {meta && meta.total > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
              className="flex flex-col sm:flex-row items-center justify-between gap-4 p-4 rounded-xl border border-border bg-surface"
            >
              <div className="flex flex-col sm:flex-row items-center gap-4 text-xs text-muted-foreground">
                <span className="whitespace-nowrap">
                  Showing{" "}
                  <span className="font-semibold text-foreground">
                    {startIndex}-{endIndex}
                  </span>{" "}
                  of{" "}
                  <span className="font-semibold text-foreground">
                    {meta.total}
                  </span>
                </span>
                <div className="flex items-center gap-2">
                  <span className="whitespace-nowrap">Per page:</span>
                  <div className="flex items-center gap-1 p-0.5 rounded-lg border border-border bg-background">
                    {PAGE_SIZE_OPTIONS.map((size) => (
                      <button
                        key={size}
                        onClick={() => setLimit(size)}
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

              <div className="flex items-center gap-1">
                <button
                  onClick={() => setPage(1)}
                  disabled={page === 1}
                  className="p-2 rounded-lg border border-border bg-surface hover:bg-surface-secondary disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                  aria-label="First page"
                >
                  <ChevronsLeft className="h-4 w-4" />
                </button>
                <button
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page === 1}
                  className="p-2 rounded-lg border border-border bg-surface hover:bg-surface-secondary disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                  aria-label="Previous page"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>

                <div className="px-3 py-1.5 text-sm font-medium text-foreground whitespace-nowrap">
                  Page <span className="font-bold">{meta.page}</span> of{" "}
                  <span className="font-bold">{meta.totalPages}</span>
                </div>

                <button
                  onClick={() =>
                    setPage((p) => Math.min(meta.totalPages, p + 1))
                  }
                  disabled={page === meta.totalPages}
                  className="p-2 rounded-lg border border-border bg-surface hover:bg-surface-secondary disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                  aria-label="Next page"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
                <button
                  onClick={() => setPage(meta.totalPages)}
                  disabled={page === meta.totalPages}
                  className="p-2 rounded-lg border border-border bg-surface hover:bg-surface-secondary disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                  aria-label="Last page"
                >
                  <ChevronsRight className="h-4 w-4" />
                </button>
              </div>
            </motion.div>
          )}
        </>
      )}

      {/* ================================================================
          DETAIL MODAL
      ================================================================ */}
      <NotificationDetailModal
        notification={viewNotification}
        onClose={() => setViewNotification(null)}
        onArchive={(id) => archiveMutation.mutate(id)}
        isArchiving={archiveMutation.isPending}
        primaryColor={primaryColor}
        accentColor={accentColor}
        navigate={navigate}
      />
    </div>
  );
}

// ============================================================================
// NOTIFICATION DETAIL MODAL
// ============================================================================

interface NotificationDetailModalProps {
  notification: Notification | null;
  onClose: () => void;
  onArchive: (id: string) => void;
  isArchiving: boolean;
  primaryColor: string;
  accentColor: string;
  navigate: (path: string) => void;
}

function NotificationDetailModal({
  notification,
  onClose,
  onArchive,
  isArchiving,
  primaryColor,
  accentColor,
  navigate,
}: NotificationDetailModalProps) {
  if (!notification) return null;

  const severityConfig =
    SEVERITY_CONFIG[notification.severity] || SEVERITY_CONFIG.INFO;
  const SeverityIcon = severityConfig.icon;
  const actionUrl = safeActionUrl(notification.actionUrl);

  const handleActionClick = () => {
    if (!actionUrl) return;
    if (actionUrl.startsWith("/")) {
      navigate(actionUrl);
    } else {
      window.open(actionUrl, "_blank", "noopener,noreferrer");
    }
  };

  return (
    <Modal
      isOpen={!!notification}
      onClose={onClose}
      title="Notification Details"
      size="lg"
      className="border border-border bg-card"
      contentClassName="bg-card"
    >
      <div className="space-y-6">
        <div className="flex items-start gap-4">
          <div
            className="flex h-14 w-14 items-center justify-center rounded-xl flex-shrink-0"
            style={{
              background: `linear-gradient(135deg, ${primaryColor}, ${accentColor})`,
              color: "var(--primary-foreground)",
            }}
          >
            <Bell className="h-7 w-7" />
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="text-lg font-bold text-foreground break-words">
              {notification.title}
            </h3>
            <div className="flex items-center gap-2 mt-1 flex-wrap">
              <span
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wide"
                style={{
                  background: severityConfig.bg,
                  color: severityConfig.color,
                }}
              >
                <SeverityIcon className="h-3 w-3" />
                {severityConfig.label}
              </span>
              {notification.businessName && (
                <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                  <Building2 className="h-3 w-3" />
                  {notification.businessName}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <InfoRow
            label="Created"
            value={formatDate(notification.createdAt)}
            icon={Clock}
          />
          <InfoRow
            label="Status"
            value={notification.readAt ? "Read" : "Unread"}
            icon={notification.readAt ? CheckCircle2 : BellRing}
          />
          {notification.readAt && (
            <InfoRow
              label="Read at"
              value={formatDate(notification.readAt)}
              icon={CheckCircle2}
            />
          )}
          <InfoRow
            label="Has action"
            value={actionUrl ? "Yes" : "No"}
            icon={ExternalLink}
          />
        </div>

        <div>
          <h4 className="text-xs font-bold text-muted-foreground uppercase tracking-wide mb-3 flex items-center gap-2">
            <Mail className="h-3.5 w-3.5" />
            Message
          </h4>
          <div className="p-4 rounded-xl border border-border bg-surface-secondary/50">
            <p className="text-sm text-foreground whitespace-pre-wrap leading-relaxed">
              {notification.message}
            </p>
          </div>
        </div>

        {actionUrl && (
          <div>
            <h4 className="text-xs font-bold text-muted-foreground uppercase tracking-wide mb-3 flex items-center gap-2">
              <ExternalLink className="h-3.5 w-3.5" />
              Action URL
            </h4>
            <div className="p-3 rounded-xl border border-border bg-surface-secondary/50">
              <p className="text-xs font-mono text-foreground break-all">
                {actionUrl}
              </p>
            </div>
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-2 pt-4 border-t border-border">
          {actionUrl && (
            <Button onClick={handleActionClick} fullWidth>
              <ExternalLink className="h-4 w-4" />
              <span className="ml-1.5">Open Related Item</span>
            </Button>
          )}
          <Button
            variant="outline"
            onClick={() => onArchive(notification.id)}
            disabled={isArchiving}
            fullWidth
          >
            {isArchiving ? (
              <RefreshCw className="h-4 w-4 animate-spin" />
            ) : (
              <Archive className="h-4 w-4" />
            )}
            <span className="ml-1.5">Archive</span>
          </Button>
        </div>
      </div>
    </Modal>
  );
}

// ============================================================================
// INFO ROW
// ============================================================================

interface InfoRowProps {
  label: string;
  value: string;
  icon: React.ComponentType<{ className?: string }>;
}

function InfoRow({ label, value, icon: Icon }: InfoRowProps) {
  return (
    <div className="flex items-start gap-2.5 p-3 rounded-xl border border-border bg-surface-secondary/50">
      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-muted-background text-muted-foreground flex-shrink-0">
        <Icon className="h-3.5 w-3.5" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wide">
          {label}
        </p>
        <p className="text-sm font-medium text-foreground truncate mt-0.5">
          {value}
        </p>
      </div>
    </div>
  );
}

// ============================================================================
// STAT CARD
// ============================================================================

interface StatCardProps {
  label: string;
  value: number;
  icon: React.ComponentType<{ className?: string }>;
  color: string;
}

function StatCard({ label, value, icon: Icon, color }: StatCardProps) {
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
          <p className="text-xl font-bold text-foreground">{value}</p>
        </div>
      </div>
    </Card>
  );
}

export default PlatformNotificationsPage;