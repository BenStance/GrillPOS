import { SortableTable } from "@/components/common/SortableTable";
// /features/platform/pages/PlatformAuditLogsPage.tsx
import { useState, useMemo, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useQuery } from "@tanstack/react-query";
import {
  FileText,
  RefreshCw,
  Search,
  Sliders,
  X,
  Filter,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Info,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  User,
  Building2,
  Clock,
  Activity,
  AlertCircle,
  ChevronDown,
  Hash,
  Server,
  Copy,
  Check,
  Calendar,
  Layers,
  Eye,
} from "lucide-react";
import {
  platformApi,
  type PlatformAuditLog,
} from "@/features/platform/api/platform.api";
import { platformKeys } from "@/features/platform/api/platform.keys";
import { PageHeader } from "@/components/common/PageHeader";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Alert } from "@/components/ui/Alert";
import { Modal } from "@/components/ui/Modal";
import { EmptyState } from "@/components/common/EmptyState";
import { LoadingScreen } from "@/components/common/LoadingScreen";
import { useTheme } from "@/app/providers/ThemeProvider";
import { useDebounce } from "@/hooks/useDebounce";
import { useToast } from "@/components/ui/Toast";
import type { ApiError } from "@/types/api.types";

// ============================================================================
// TYPES
// ============================================================================

type OutcomeFilter = "ALL" | "SUCCESS" | "FAILURE" | "PENDING";
type SeverityFilter = "ALL" | "INFO" | "WARNING" | "ERROR" | "CRITICAL";

// ============================================================================
// HELPERS
// ============================================================================

const PAGE_SIZE_OPTIONS = [10, 25, 50, 100];

const OUTCOME_CONFIG = {
  SUCCESS: {
    color: "#2D7D46",
    bg: "#2D7D4615",
    icon: CheckCircle2,
    label: "Success",
  },
  FAILURE: {
    color: "#B22222",
    bg: "#B2222215",
    icon: XCircle,
    label: "Failed",
  },
  PENDING: {
    color: "#D4893B",
    bg: "#D4893B15",
    icon: Clock,
    label: "Pending",
  },
} as const;

const SEVERITY_CONFIG = {
  INFO: {
    color: "#3A6B8C",
    bg: "#3A6B8C15",
    icon: Info,
    label: "Info",
  },
  WARNING: {
    color: "#D4893B",
    bg: "#D4893B15",
    icon: AlertTriangle,
    label: "Warning",
  },
  ERROR: {
    color: "#B22222",
    bg: "#B2222215",
    icon: XCircle,
    label: "Error",
  },
  CRITICAL: {
    color: "#7F1D1D",
    bg: "#7F1D1D20",
    icon: AlertCircle,
    label: "Critical",
  },
} as const;

function formatDate(date: string): string {
  return new Date(date).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function formatDateTime(date: string): string {
  return new Date(date).toLocaleString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function stringifyValue(value: unknown): string {
  if (typeof value === "string") return value;
  try {
    return JSON.stringify(value, null, 2) ?? "";
  } catch {
    return "";
  }
}

function relativeTime(date: string): string {
  const diff = Date.now() - new Date(date).getTime();
  const seconds = Math.floor(diff / 1000);
  const minutes = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);

  if (seconds < 60) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;
  if (hours < 24) return `${hours}h ago`;
  if (days < 30) return `${days}d ago`;
  return formatDate(date);
}

// ============================================================================
// SUB-COMPONENTS
// ============================================================================

function OutcomeBadge({ outcome }: { outcome: string }) {
  const key = (outcome?.toUpperCase() as keyof typeof OUTCOME_CONFIG) || "SUCCESS";
  const config = OUTCOME_CONFIG[key] || OUTCOME_CONFIG.SUCCESS;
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

function SeverityBadge({ severity }: { severity: string }) {
  const key = (severity?.toUpperCase() as keyof typeof SEVERITY_CONFIG) || "INFO";
  const config = SEVERITY_CONFIG[key] || SEVERITY_CONFIG.INFO;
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

function ActionButton({
  icon: Icon,
  label,
  onClick,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-surface hover:bg-surface-secondary transition-colors"
    >
      <Icon className="h-3.5 w-3.5 text-muted-foreground" />
    </button>
  );
}

// ============================================================================
// MAIN PAGE
// ============================================================================

export default function PlatformAuditLogsPage() {
  const { colorPalette } = useTheme();
  const showToast = useToast();

  const primaryColor = colorPalette?.primary || "#C73A2B";
  const accentColor = colorPalette?.accent || "#D4A843";

  // ---- Filters ----
  const [search, setSearch] = useState("");
  const [outcomeFilter, setOutcomeFilter] = useState<OutcomeFilter>("ALL");
  const [severityFilter, setSeverityFilter] = useState<SeverityFilter>("ALL");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(25);
  const [showFilters, setShowFilters] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);

  const debouncedSearch = useDebounce(search.trim(), 400);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, outcomeFilter, severityFilter, limit]);

  // ---- Queries ----
  const filters = useMemo(
    () => ({
      search: debouncedSearch || undefined,
      outcome: outcomeFilter !== "ALL" ? outcomeFilter : undefined,
      severity: severityFilter !== "ALL" ? severityFilter : undefined,
      page,
      limit,
    }),
    [debouncedSearch, outcomeFilter, severityFilter, page, limit],
  );

  const logsQuery = useQuery({
    queryKey: platformKeys.auditLogs.list(filters),
    queryFn: ({ signal }) => platformApi.auditLogs({ query: filters, signal }),
    placeholderData: (prev) => prev,
    refetchInterval: 60000,
  });

  const detailQuery = useQuery({
    queryKey: platformKeys.auditLogs.detail(selected || ""),
    queryFn: ({ signal }) => platformApi.auditLog(selected || "", { signal }),
    enabled: Boolean(selected),
  });

  const data = logsQuery.data?.data;
  const logs = data?.items ?? [];
  const meta = data?.meta;

  const isLoading = logsQuery.isLoading;
  const isFetching = logsQuery.isFetching;
  const error = logsQuery.error as ApiError | null;

  // ---- Stats ----
  const stats = useMemo(() => {
    const success = logs.filter((l) => l.outcome === "SUCCESS").length;
    const failure = logs.filter((l) => l.outcome === "FAILURE").length;
    const warning = logs.filter((l) => l.severity === "WARNING").length;
    const critical = logs.filter((l) => l.severity === "CRITICAL").length;
    return { success, failure, warning, critical };
  }, [logs]);

  // ---- Handlers ----
  const handleRefresh = () => logsQuery.refetch();

  const clearFilters = () => {
    setSearch("");
    setOutcomeFilter("ALL");
    setSeverityFilter("ALL");
    setPage(1);
  };

  const hasActiveFilters =
    search !== "" || outcomeFilter !== "ALL" || severityFilter !== "ALL";

  const startIndex = meta ? (meta.page - 1) * meta.limit + 1 : 0;
  const endIndex = meta ? Math.min(meta.page * meta.limit, meta.total) : 0;

  const outcomeOptions: Array<{ value: OutcomeFilter; label: string }> = [
    { value: "ALL", label: "All" },
    { value: "SUCCESS", label: "Success" },
    { value: "FAILURE", label: "Failed" },
    { value: "PENDING", label: "Pending" },
  ];

  const severityOptions: Array<{ value: SeverityFilter; label: string }> = [
    { value: "ALL", label: "All" },
    { value: "INFO", label: "Info" },
    { value: "WARNING", label: "Warning" },
    { value: "ERROR", label: "Error" },
    { value: "CRITICAL", label: "Critical" },
  ];

  if (isLoading && !data) {
    return <LoadingScreen fullScreen text="Loading audit logs..." />;
  }

  return (
    <div className="space-y-6 pb-10">
      {/* ================================================================
          HEADER
      ================================================================ */}
      <PageHeader
        title="Audit Logs"
        subtitle="Append-only security and administration activity across the platform."
        icon={<FileText className="h-6 w-6" />}
        actions={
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
        }
      />

      {/* ================================================================
          ERROR
      ================================================================ */}
      {error && (
        <Alert variant="error" dismissible onDismiss={handleRefresh}>
          {error.message || "Failed to load audit logs"}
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
          label="Total Events"
          value={meta?.total || 0}
          icon={Activity}
          color={primaryColor}
        />
        <StatCard
          label="Successful"
          value={stats.success}
          icon={CheckCircle2}
          color="#2D7D46"
        />
        <StatCard
          label="Failed"
          value={stats.failure}
          icon={XCircle}
          color="#B22222"
        />
        <StatCard
          label="Critical"
          value={stats.critical}
          icon={AlertCircle}
          color="#7F1D1D"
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
              placeholder="Search action, entity, business, or user..."
              leftIcon={<Search className="h-4 w-4" />}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant={showFilters || hasActiveFilters ? "primary" : "outline"}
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
                  <Activity className="h-4 w-4 text-muted-foreground" />
                  <span className="text-xs font-medium text-muted-foreground">
                    Outcome:
                  </span>
                  <div className="flex flex-wrap items-center gap-1 p-0.5 rounded-lg border border-border bg-background">
                    {outcomeOptions.map((option) => (
                      <button
                        key={option.value}
                        onClick={() => setOutcomeFilter(option.value)}
                        className={`px-3 py-1 text-xs font-medium rounded-md transition-all ${
                          outcomeFilter === option.value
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
                  <Filter className="h-4 w-4 text-muted-foreground" />
                  <span className="text-xs font-medium text-muted-foreground">
                    Severity:
                  </span>
                  <div className="flex flex-wrap items-center gap-1 p-0.5 rounded-lg border border-border bg-background">
                    {severityOptions.map((option) => (
                      <button
                        key={option.value}
                        onClick={() => setSeverityFilter(option.value)}
                        className={`px-3 py-1 text-xs font-medium rounded-md transition-all ${
                          severityFilter === option.value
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
      {logs.length === 0 && !isLoading ? (
        <Card>
          <EmptyState
            icon={<FileText className="h-12 w-12" />}
            title={
              hasActiveFilters ? "No matching events" : "No audit events found"
            }
            description={
              hasActiveFilters
                ? "Try adjusting your search or filters."
                : "Audit events will appear here as activity occurs."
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
                        Event
                      </th>
                      <th className="text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide px-5 py-3.5">
                        Module
                      </th>
                      <th className="text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide px-5 py-3.5">
                        Entity
                      </th>
                      <th className="text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide px-5 py-3.5">
                        User
                      </th>
                      <th className="text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide px-5 py-3.5">
                        Business
                      </th>
                      <th className="text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide px-5 py-3.5">
                        Severity
                      </th>
                      <th className="text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide px-5 py-3.5">
                        Outcome
                      </th>
                      <th className="text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide px-5 py-3.5">
                        Time
                      </th>
                      <th className="text-right text-xs font-semibold text-muted-foreground uppercase tracking-wide px-5 py-3.5">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {logs.map((log, idx) => (
                      <motion.tr
                        key={log.id}
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ delay: idx * 0.02 }}
                        className="border-b border-border last:border-0 transition-colors hover:bg-surface-secondary/40"
                      >
                        {/* Event / Action */}
                        <td className="px-5 py-4 max-w-[260px]">
                          <p className="text-sm font-semibold text-foreground truncate">
                            {log.action}
                          </p>
                          <p className="text-[11px] text-muted-foreground truncate">
                            {log.eventCategory}
                          </p>
                        </td>

                        {/* Module */}
                        <td className="px-5 py-4 whitespace-nowrap">
                          <span className="inline-flex items-center gap-1.5 text-xs text-foreground">
                            <Layers className="h-3 w-3 text-muted-foreground" />
                            {log.module || "—"}
                          </span>
                        </td>

                        {/* Entity */}
                        <td className="px-5 py-4 whitespace-nowrap max-w-[180px]">
                          <p className="text-xs text-foreground truncate">
                            {log.entityType}
                          </p>
                          {log.entityReference && (
                            <p className="text-[10px] font-mono text-muted-foreground truncate">
                              {log.entityReference}
                            </p>
                          )}
                        </td>

                        {/* User */}
                        <td className="px-5 py-4 whitespace-nowrap">
                          <span className="inline-flex items-center gap-1.5 text-xs text-foreground">
                            <User className="h-3 w-3 text-muted-foreground" />
                            <span className="truncate max-w-[120px]">
                              {log.userName || "System"}
                            </span>
                          </span>
                        </td>

                        {/* Business */}
                        <td className="px-5 py-4 whitespace-nowrap">
                          <span className="inline-flex items-center gap-1.5 text-xs text-foreground">
                            <Building2 className="h-3 w-3 text-muted-foreground" />
                            <span className="truncate max-w-[140px]">
                              {log.businessName || "Platform"}
                            </span>
                          </span>
                        </td>

                        {/* Severity */}
                        <td className="px-5 py-4 whitespace-nowrap">
                          <SeverityBadge severity={log.severity} />
                        </td>

                        {/* Outcome */}
                        <td className="px-5 py-4 whitespace-nowrap">
                          <OutcomeBadge outcome={log.outcome} />
                        </td>

                        {/* Time */}
                        <td className="px-5 py-4 whitespace-nowrap">
                          <p className="text-xs text-foreground">
                            {relativeTime(log.createdAt)}
                          </p>
                          <p className="text-[10px] text-muted-foreground">
                            {formatDateTime(log.createdAt)}
                          </p>
                        </td>

                        {/* Actions */}
                        <td className="px-5 py-4">
                          <div className="flex items-center justify-end">
                            <ActionButton
                              icon={Eye}
                              label="View details"
                              onClick={() => setSelected(log.id)}
                            />
                          </div>
                        </td>
                      </motion.tr>
                    ))}
                  </tbody>
                </SortableTable>
              </div>
            </Card>
          </motion.div>

          {/* ============== MOBILE CARDS ============== */}
          <div className="lg:hidden space-y-3">
            {logs.map((log) => (
              <Card key={log.id}>
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-foreground truncate">
                      {log.action}
                    </p>
                    <p className="text-[11px] text-muted-foreground truncate">
                      {log.eventCategory}
                    </p>
                  </div>
                  <SeverityBadge severity={log.severity} />
                </div>

                <div className="grid grid-cols-2 gap-2 pb-3 border-b border-border">
                  <div>
                    <p className="text-[9px] font-medium uppercase tracking-wide text-muted-foreground">
                      Module
                    </p>
                    <p className="text-xs text-foreground truncate">
                      {log.module || "—"}
                    </p>
                  </div>
                  <div>
                    <p className="text-[9px] font-medium uppercase tracking-wide text-muted-foreground">
                      Outcome
                    </p>
                    <OutcomeBadge outcome={log.outcome} />
                  </div>
                  <div>
                    <p className="text-[9px] font-medium uppercase tracking-wide text-muted-foreground">
                      User
                    </p>
                    <p className="text-xs text-foreground truncate">
                      {log.userName || "System"}
                    </p>
                  </div>
                  <div>
                    <p className="text-[9px] font-medium uppercase tracking-wide text-muted-foreground">
                      Business
                    </p>
                    <p className="text-xs text-foreground truncate">
                      {log.businessName || "Platform"}
                    </p>
                  </div>
                  <div>
                    <p className="text-[9px] font-medium uppercase tracking-wide text-muted-foreground">
                      Entity
                    </p>
                    <p className="text-xs text-foreground truncate">
                      {log.entityType}
                    </p>
                  </div>
                  <div>
                    <p className="text-[9px] font-medium uppercase tracking-wide text-muted-foreground">
                      Time
                    </p>
                    <p className="text-xs text-foreground">
                      {relativeTime(log.createdAt)}
                    </p>
                  </div>
                </div>

                <div className="pt-3">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setSelected(log.id)}
                    fullWidth
                  >
                    <Eye className="h-3.5 w-3.5" />
                    <span className="ml-1.5">View Details</span>
                  </Button>
                </div>
              </Card>
            ))}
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
      <Modal
        isOpen={!!selected}
        onClose={() => setSelected(null)}
        title="Audit Event Details"
        size="xl"
        className="border border-border bg-card"
        contentClassName="bg-card"
      >
        <DetailPanel
          log={detailQuery.data?.data}
          loading={detailQuery.isLoading}
          error={detailQuery.error as ApiError | null}
          primaryColor={primaryColor}
          accentColor={accentColor}
        />
      </Modal>
    </div>
  );
}

// ============================================================================
// DETAIL PANEL
// ============================================================================

interface DetailPanelProps {
  log?: PlatformAuditLog;
  loading: boolean;
  error: ApiError | null;
  primaryColor: string;
  accentColor: string;
}

function DetailPanel({
  log,
  loading,
  error,
  primaryColor,
  accentColor,
}: DetailPanelProps) {
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const handleCopy = async (value: string, field: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(field);
      setTimeout(() => setCopiedField(null), 1500);
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = value;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
      setCopiedField(field);
      setTimeout(() => setCopiedField(null), 1500);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center gap-3 py-12 text-sm text-muted-foreground">
        <RefreshCw className="h-4 w-4 animate-spin" />
        Loading event details...
      </div>
    );
  }

  if (error) {
    return <Alert variant="error">{error.message}</Alert>;
  }

  if (!log) return null;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-start gap-4">
        <div
          className="flex h-12 w-12 items-center justify-center rounded-xl flex-shrink-0"
          style={{
            background: `linear-gradient(135deg, ${primaryColor}, ${accentColor})`,
            color: "var(--primary-foreground)",
          }}
        >
          <Activity className="h-6 w-6" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
            Event
          </p>
          <h3 className="text-lg font-bold text-foreground mt-0.5">
            {log.action}
          </h3>
          <p className="text-xs text-muted-foreground mt-0.5 flex items-center gap-2 flex-wrap">
            <Calendar className="h-3 w-3" />
            {formatDateTime(log.createdAt)}
          </p>
        </div>
      </div>

      {/* Grid of details */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-5 border-t border-border">
        <DetailField label="Module" value={log.module} icon={Layers} />
        <DetailField
          label="Category"
          value={log.eventCategory}
          icon={Hash}
        />
        <DetailField
          label="Outcome"
          value={log.outcome}
          icon={CheckCircle2}
          colored
        />
        <DetailField
          label="Severity"
          value={log.severity}
          icon={AlertCircle}
        />
        <DetailField
          label="Entity Type"
          value={log.entityType}
          icon={Server}
        />
        <DetailField
          label="Entity ID"
          value={log.entityId || "—"}
          icon={Hash}
          mono
          onCopy={handleCopy}
          copiedField={copiedField}
          fieldKey="entityId"
        />
        <DetailField
          label="User"
          value={log.userName || "System"}
          icon={User}
        />
        <DetailField
          label="Business"
          value={log.businessName || "Platform"}
          icon={Building2}
        />
        {log.entityReference && (
          <DetailField
            label="Reference"
            value={log.entityReference}
            icon={Hash}
            mono
            onCopy={handleCopy}
            copiedField={copiedField}
            fieldKey="entityReference"
          />
        )}
      </div>

      {/* Reason */}
      {Boolean(log.reason) && (
        <div className="pt-4 border-t border-border">
          <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wide mb-2">
            Reason
          </p>
          <div
            className="p-3 rounded-xl text-sm text-foreground leading-relaxed"
            style={{
              background: `${primaryColor}08`,
              borderLeft: `3px solid ${primaryColor}`,
            }}
          >
            {String(log.reason)}
          </div>
        </div>
      )}

      {/* Technical identifiers */}
      <div className="pt-4 border-t border-border">
        <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wide mb-3">
          Technical Identifiers
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {log.requestId && (
            <CopyField
              label="Request ID"
              value={log.requestId}
              onCopy={handleCopy}
              copiedField={copiedField}
              fieldKey="requestId"
            />
          )}
          {log.correlationId && (
            <CopyField
              label="Correlation ID"
              value={log.correlationId}
              onCopy={handleCopy}
              copiedField={copiedField}
              fieldKey="correlationId"
            />
          )}
          <CopyField
            label="Event ID"
            value={log.id}
            onCopy={handleCopy}
            copiedField={copiedField}
            fieldKey="id"
          />
        </div>
      </div>

      {/* Payload diff */}
      {Boolean(log.oldValues || log.newValues) && (
        <div className="pt-4 border-t border-border space-y-4">
          <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wide">
            Payload Changes
          </p>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {Boolean(log.oldValues) && (
              <div>
                <p className="text-[10px] font-semibold text-destructive uppercase tracking-wide mb-2 flex items-center gap-1.5">
                  <XCircle className="h-3 w-3" />
                  Previous
                </p>
                <pre className="p-3 rounded-xl bg-destructive/5 border border-destructive/20 text-[11px] text-foreground overflow-x-auto font-mono leading-relaxed max-h-64 overflow-y-auto">
                  {stringifyValue(log.oldValues)}
                </pre>
              </div>
            )}
            {Boolean(log.newValues) && (
              <div>
                <p className="text-[10px] font-semibold text-success uppercase tracking-wide mb-2 flex items-center gap-1.5">
                  <CheckCircle2 className="h-3 w-3" />
                  Current
                </p>
                <pre className="p-3 rounded-xl bg-success/5 border border-success/20 text-[11px] text-foreground overflow-x-auto font-mono leading-relaxed max-h-64 overflow-y-auto">
                  {stringifyValue(log.newValues)}
                </pre>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Metadata */}
      {log.metadata !== null && log.metadata !== undefined && (
        <div className="pt-4 border-t border-border">
          <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wide mb-2">
            Additional Metadata
          </p>
          <pre className="p-3 rounded-xl bg-surface-secondary border border-border text-[11px] text-foreground overflow-x-auto font-mono leading-relaxed max-h-64 overflow-y-auto">
            {stringifyValue(log.metadata)}
          </pre>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// DETAIL FIELD
// ============================================================================

interface DetailFieldProps {
  label: string;
  value: string;
  icon: React.ComponentType<{ className?: string }>;
  mono?: boolean;
  colored?: boolean;
  onCopy?: (value: string, field: string) => void;
  copiedField?: string | null;
  fieldKey?: string;
}

function DetailField({
  label,
  value,
  icon: Icon,
  mono,
  onCopy,
  copiedField,
  fieldKey,
}: DetailFieldProps) {
  const isCopied = copiedField === fieldKey;

  return (
    <div className="flex items-start gap-2.5">
      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-muted-background text-muted-foreground flex-shrink-0">
        <Icon className="h-3.5 w-3.5" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wide">
          {label}
        </p>
        <div className="flex items-center gap-1.5 mt-0.5">
          <p
            className={`text-sm font-medium text-foreground truncate ${
              mono ? "font-mono text-xs" : ""
            }`}
          >
            {value}
          </p>
          {onCopy && fieldKey && (
            <button
              onClick={() => onCopy(value, fieldKey)}
              className="flex-shrink-0 p-0.5 rounded hover:bg-surface-secondary transition-colors"
              title="Copy"
            >
              {isCopied ? (
                <Check className="h-3 w-3 text-success" />
              ) : (
                <Copy className="h-3 w-3 text-muted-foreground" />
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// COPY FIELD
// ============================================================================

interface CopyFieldProps {
  label: string;
  value: string;
  onCopy: (value: string, field: string) => void;
  copiedField: string | null;
  fieldKey: string;
}

function CopyField({
  label,
  value,
  onCopy,
  copiedField,
  fieldKey,
}: CopyFieldProps) {
  const isCopied = copiedField === fieldKey;

  return (
    <div className="rounded-xl border border-border bg-surface-secondary/50 p-3">
      <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wide mb-1.5">
        {label}
      </p>
      <div className="flex items-center gap-2">
        <p className="text-xs text-foreground truncate flex-1 font-mono">
          {value}
        </p>
        <button
          onClick={() => onCopy(value, fieldKey)}
          className="flex-shrink-0 p-1 rounded hover:bg-background transition-colors"
          title="Copy"
        >
          {isCopied ? (
            <Check className="h-3.5 w-3.5 text-success" />
          ) : (
            <Copy className="h-3.5 w-3.5 text-muted-foreground" />
          )}
        </button>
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