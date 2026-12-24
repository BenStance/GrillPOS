import { SortableTable } from "@/components/common/SortableTable";
import { createId } from "@/lib/random-id";
// /features/platform/pages/PlatformBusinessesPage.tsx
import { useState, useMemo, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useTranslation } from "@/app/providers/LanguageProvider";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Building2,
  Search,
  Filter,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Eye,
  Edit3,
  Trash2,
  CheckCircle2,
  XCircle,
  Clock,
  Ban,
  MapPin,
  Mail,
  Phone,
  Sliders,
  X,
  Users,
  AlertTriangle,
  Save,
  Hash,
  Globe,
  Calendar,
  CreditCard,
  Info,
  Loader2,
  AlertCircle,
  Copy,
  Check,
} from "lucide-react";
import {
  businessesApi,
  type PlatformBusiness,
  type PlatformBusinessUpdate,
  type BusinessStatus,
} from "@/features/businesses/api/businesses.api";
import { businessKeys } from "@/features/businesses/api/businesses.keys";
import { PageHeader } from "@/components/common/PageHeader";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Alert } from "@/components/ui/Alert";
import { Modal } from "@/components/ui/Modal";
import { LoadingScreen } from "@/components/common/LoadingScreen";
import { EmptyState } from "@/components/common/EmptyState";
import { useToast } from "@/components/ui/Toast";
import { useTheme } from "@/app/providers/ThemeProvider";
import { useDebounce } from "@/hooks/useDebounce";
import type { ApiError } from "@/types/api.types";

// ============================================================================
// HELPERS
// ============================================================================

const PAGE_SIZE_OPTIONS = [10, 20, 50, 100];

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
  return formatDate(date);
}

function planStatus(subscription: PlatformBusiness["subscription"]) {
  if (!subscription)
    return {
      label: "No plan",
      detail: "Not subscribed",
      tone: "text-muted-foreground bg-surface-secondary",
    };

  const expiryDate =
    subscription.status?.toUpperCase() === "TRIAL"
      ? (subscription.trialEndsAt ?? subscription.expiresAt)
      : subscription.expiresAt;
  const expiresAt = expiryDate ? new Date(expiryDate).getTime() : NaN;
  const remaining = expiresAt - Date.now();
  const hasExpiry = Number.isFinite(expiresAt);
  const status = subscription.status?.toUpperCase();
  const isExpired =
    status === "EXPIRED" ||
    ((status === "ACTIVE" || status === "TRIAL") &&
      hasExpiry &&
      remaining <= 0);

  if (isExpired)
    return {
      label: "Expired",
      detail: hasExpiry
        ? `Expired ${relativeTime(expiryDate!)}`
        : "Plan expired",
      tone: "text-destructive bg-destructive/10",
    };
  if (
    status === "CANCELLED" ||
    status === "SUSPENDED" ||
    status === "PAST_DUE"
  ) {
    return {
      label:
        status === "PAST_DUE"
          ? "Past due"
          : status === "CANCELLED"
            ? "Cancelled"
            : "Suspended",
      detail: hasExpiry ? `Ends ${formatDate(expiryDate!)}` : "Not active",
      tone: "text-warning bg-warning/10",
    };
  }
  if (status !== "ACTIVE" && status !== "TRIAL")
    return {
      label: status?.replaceAll("_", " ") || "Unknown",
      detail: "Status unavailable",
      tone: "text-muted-foreground bg-surface-secondary",
    };
  if (!hasExpiry)
    return {
      label: status === "TRIAL" ? "Trial" : "Active",
      detail: "No expiry date",
      tone: "text-success bg-success/10",
    };

  const hours = Math.ceil(remaining / 3_600_000);
  const days = Math.floor(hours / 24);
  const remainingHours = hours % 24;
  const detail =
    days === 0
      ? `${hours}h remaining`
      : `${days}d${remainingHours ? ` ${remainingHours}h` : ""} remaining`;
  return {
    label: status === "TRIAL" ? "Trial" : "Active",
    detail,
    tone:
      hours <= 72 ? "text-warning bg-warning/10" : "text-success bg-success/10",
  };
}

const STATUS_CONFIG: Record<
  BusinessStatus,
  {
    color: string;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }
> = {
  PENDING_APPROVAL: {
    color: "#D4893B",
    label: "Pending Approval",
    icon: Clock,
  },
  APPROVED: { color: "#2D7D46", label: "Approved", icon: CheckCircle2 },
  REJECTED: { color: "#B22222", label: "Rejected", icon: XCircle },
  SUSPENDED: { color: "#8A7A6E", label: "Suspended", icon: Ban },
};

// ============================================================================
// MAIN PAGE
// ============================================================================

export default function PlatformBusinessesPage() {
  const { t } = useTranslation();
  const { colorPalette } = useTheme();
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const primaryColor = colorPalette?.primary || "#C73A2B";
  const accentColor = colorPalette?.accent || "#D4A843";

  // ---- Filters state ----
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [statusFilter, setStatusFilter] = useState<BusinessStatus | "">("");
  const [searchQuery, setSearchQuery] = useState("");
  const [showFilters, setShowFilters] = useState(false);

  // ---- Modals state ----
  const [viewBusiness, setViewBusiness] = useState<PlatformBusiness | null>(
    null,
  );
  const [editBusiness, setEditBusiness] = useState<PlatformBusiness | null>(
    null,
  );
  const [deleteBusiness, setDeleteBusiness] = useState<PlatformBusiness | null>(
    null,
  );

  const debouncedSearch = useDebounce(searchQuery, 400);

  // Reset page when filters change
  useEffect(() => {
    setPage(1);
  }, [statusFilter, debouncedSearch, limit]);

  // ---- Query ----
  const filters = useMemo(
    () => ({
      page,
      limit,
      ...(statusFilter && { status: statusFilter }),
      ...(debouncedSearch && { search: debouncedSearch }),
    }),
    [page, limit, statusFilter, debouncedSearch],
  );

  const businessesQuery = useQuery({
    queryKey: businessKeys.platform.list(filters),
    queryFn: ({ signal }) =>
      businessesApi.platformBusinesses(filters, { signal }),
    refetchInterval: 30000,
    placeholderData: (prev) => prev,
  });

  const data = businessesQuery.data?.data;
  const items = data?.items || [];
  const meta = data?.meta;

  const isLoading = businessesQuery.isLoading;
  const isFetching = businessesQuery.isFetching;
  const error = businessesQuery.error as ApiError | null;

  // ---- Computed stats (from current page) ----
  const stats = useMemo(() => {
    const pending = items.filter((i) => i.status === "PENDING_APPROVAL").length;
    const approved = items.filter((i) => i.status === "APPROVED").length;
    const rejected = items.filter((i) => i.status === "REJECTED").length;
    const suspended = items.filter((i) => i.status === "SUSPENDED").length;
    return { pending, approved, rejected, suspended };
  }, [items]);

  // ---- Delete Mutation ----
  const deleteMutation = useMutation({
    mutationFn: (id: string) =>
      businessesApi.removePlatformBusiness(id, {
        idempotencyKey: createId(),
      }),
    onSuccess: () => {
      showToast(
        t("platform.businesses.deleteSuccess", "Business removed successfully"),
        "success",
      );
      queryClient.invalidateQueries({ queryKey: businessKeys.platform.all() });
      setDeleteBusiness(null);
    },
    onError: (err: ApiError) => {
      showToast(
        err.message ||
          t("platform.businesses.deleteError", "Failed to remove business"),
        "error",
      );
    },
  });
  const approveMutation = useMutation({
    mutationFn: (id: string) =>
      businessesApi.approveBusiness(id, {
        idempotencyKey: createId(),
      }),
    onSuccess: () => {
      showToast(
        t(
          "platform.businesses.approveSuccess",
          "Business approved and trial started",
        ),
        "success",
      );
      setViewBusiness(null);
      queryClient.invalidateQueries({ queryKey: businessKeys.platform.all() });
    },
    onError: (err: ApiError) =>
      showToast(
        err.message ||
          t("platform.businesses.approveError", "Failed to approve business"),
        "error",
      ),
  });
  const rejectMutation = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      businessesApi.rejectBusiness(id, reason, {
        idempotencyKey: createId(),
      }),
    onSuccess: () => {
      showToast(
        t(
          "platform.businesses.rejectSuccess",
          "Business registration rejected",
        ),
        "success",
      );
      setViewBusiness(null);
      queryClient.invalidateQueries({ queryKey: businessKeys.platform.all() });
    },
    onError: (err: ApiError) =>
      showToast(
        err.message ||
          t("platform.businesses.rejectError", "Failed to reject business"),
        "error",
      ),
  });

  // ---- Handlers ----
  const handleRefresh = () => businessesQuery.refetch();

  const clearFilters = () => {
    setStatusFilter("");
    setSearchQuery("");
    setPage(1);
  };

  const handleView = (business: PlatformBusiness) => setViewBusiness(business);
  const handleEdit = (business: PlatformBusiness) => setEditBusiness(business);
  const handleDelete = (business: PlatformBusiness) =>
    setDeleteBusiness(business);

  const hasActiveFilters = statusFilter !== "" || searchQuery !== "";

  // ---- Pagination info ----
  const startIndex = meta ? (meta.page - 1) * meta.limit + 1 : 0;
  const endIndex = meta ? Math.min(meta.page * meta.limit, meta.total) : 0;

  // Status filter options
  const statusOptions: Array<{ value: BusinessStatus | ""; label: string }> = [
    { value: "", label: t("filter.all", "All") },
    { value: "PENDING_APPROVAL", label: t("status.pending", "Pending") },
    { value: "APPROVED", label: t("status.approved", "Approved") },
    { value: "SUSPENDED", label: t("status.suspended", "Suspended") },
    { value: "REJECTED", label: t("status.rejected", "Rejected") },
  ];

  if (isLoading && !data) {
    return (
      <LoadingScreen
        fullScreen
        text={t("platform.businesses.loading", "Loading businesses...")}
      />
    );
  }

  return (
    <div className="space-y-6 pb-10">
      {/* ================================================================
          HEADER
      ================================================================ */}
      <PageHeader
        title={t("platform.businesses.title", "Businesses")}
        subtitle={t(
          "platform.businesses.subtitle",
          "Manage all registered businesses, review registrations, and control access.",
        )}
        icon={<Building2 className="h-6 w-6" />}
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
            <span className="hidden sm:inline ml-1.5">
              {t("common.refresh", "Refresh")}
            </span>
          </Button>
        }
      />

      {/* ================================================================
          ERROR
      ================================================================ */}
      {error && (
        <Alert variant="error" dismissible onDismiss={handleRefresh}>
          {error.message ||
            t("platform.businesses.error", "Failed to load businesses")}
        </Alert>
      )}

      {/* ================================================================
          STATS CARDS
      ================================================================ */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="grid gap-3 grid-cols-2 lg:grid-cols-4"
      >
        <StatCard
          label={t("platform.businesses.stats.total", "Total")}
          value={meta?.total || 0}
          icon={Building2}
          color={primaryColor}
        />
        <StatCard
          label={t("platform.businesses.stats.pending", "Pending")}
          value={stats.pending}
          icon={Clock}
          color="#D4893B"
        />
        <StatCard
          label={t("platform.businesses.stats.approved", "Approved")}
          value={stats.approved}
          icon={CheckCircle2}
          color="#2D7D46"
        />
        <StatCard
          label={t("platform.businesses.stats.suspended", "Suspended")}
          value={stats.suspended}
          icon={Ban}
          color="#8A7A6E"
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
              placeholder={t(
                "platform.businesses.searchPlaceholder",
                "Search by name, email, or code...",
              )}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              leftIcon={<Search className="h-4 w-4" />}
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
              <span className="ml-1.5">{t("filter.filters", "Filters")}</span>
              {hasActiveFilters && (
                <span className="absolute -top-1 -right-1 h-2 w-2 rounded-full bg-destructive" />
              )}
            </Button>
            {hasActiveFilters && (
              <Button variant="ghost" size="sm" onClick={clearFilters}>
                <X className="h-4 w-4" />
                <span className="ml-1.5">{t("filter.clear", "Clear")}</span>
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
              className="border-t border-border px-4 py-4 overflow-hidden"
            >
              <div className="flex flex-wrap gap-3 items-center">
                <div className="flex items-center gap-2">
                  <Filter className="h-4 w-4 text-muted-foreground" />
                  <span className="text-xs font-medium text-muted-foreground">
                    {t("filter.status", "Status")}:
                  </span>
                  <div className="flex flex-wrap items-center gap-1 p-0.5 rounded-lg border border-border bg-background">
                    {statusOptions.map((option) => (
                      <button
                        key={option.value || "all"}
                        onClick={() => setStatusFilter(option.value)}
                        className={`px-3 py-1 text-xs font-medium rounded-md transition-all ${
                          statusFilter === option.value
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
            title={
              hasActiveFilters
                ? t("platform.businesses.noResults", "No matching businesses")
                : t("platform.businesses.empty", "No business registrations")
            }
            description={
              hasActiveFilters
                ? t(
                    "platform.businesses.noResultsDesc",
                    "Try adjusting your filters to find what you're looking for.",
                  )
                : t(
                    "platform.businesses.emptyDesc",
                    "There are no business registrations yet.",
                  )
            }
            icon={<Building2 className="h-12 w-12" />}
            action={
              hasActiveFilters
                ? {
                    label: t("filter.clear", "Clear Filters"),
                    onClick: clearFilters,
                  }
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
                        {t("platform.businesses.table.business", "Business")}
                      </th>
                      <th className="text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide px-5 py-3.5">
                        {t("platform.businesses.table.owner", "Owner")}
                      </th>
                      <th className="text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide px-5 py-3.5">
                        {t("platform.businesses.table.location", "Location")}
                      </th>
                      <th className="text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide px-5 py-3.5">
                        {t("platform.businesses.table.plan", "Plan")}
                      </th>
                      <th className="text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide px-5 py-3.5">
                        Plan status
                      </th>
                      <th className="text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide px-5 py-3.5">
                        {t("platform.businesses.table.status", "Status")}
                      </th>
                      <th className="text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide px-5 py-3.5">
                        {t(
                          "platform.businesses.table.registered",
                          "Registered",
                        )}
                      </th>
                      <th className="text-right text-xs font-semibold text-muted-foreground uppercase tracking-wide px-5 py-3.5">
                        {t("platform.businesses.table.actions", "Actions")}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((business, idx) => {
                      const statusConfig =
                        STATUS_CONFIG[business.status] ||
                        STATUS_CONFIG.PENDING_APPROVAL;
                      const StatusIcon = statusConfig.icon;
                      const subscriptionStatus = planStatus(
                        business.subscription,
                      );

                      return (
                        <motion.tr
                          key={business.id}
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          transition={{ delay: idx * 0.02 }}
                          className="border-b border-border last:border-0 hover:bg-surface-secondary/50 transition-colors"
                        >
                          <td className="px-5 py-4">
                            <div className="flex items-center gap-3">
                              <div
                                className="flex h-9 w-9 items-center justify-center rounded-lg flex-shrink-0"
                                style={{
                                  background: `${primaryColor}15`,
                                  color: primaryColor,
                                }}
                              >
                                <Building2 className="h-4 w-4" />
                              </div>
                              <div className="min-w-0">
                                <p className="text-sm font-semibold text-foreground truncate max-w-[200px]">
                                  {business.name}
                                </p>
                                <p className="text-[11px] text-muted-foreground truncate font-mono">
                                  {business.code}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="px-5 py-4">
                            {business.owner ? (
                              <div className="min-w-0">
                                <p className="text-sm font-medium text-foreground truncate max-w-[160px]">
                                  {business.owner.firstName}{" "}
                                  {business.owner.lastName}
                                </p>
                                <p className="text-[11px] text-muted-foreground truncate max-w-[160px]">
                                  {business.owner.email}
                                </p>
                              </div>
                            ) : (
                              <span className="text-xs text-muted-foreground">
                                —
                              </span>
                            )}
                          </td>
                          <td className="px-5 py-4">
                            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                              <MapPin className="h-3 w-3 flex-shrink-0" />
                              <span className="truncate max-w-[140px]">
                                {business.country || business.address || "—"}
                              </span>
                            </div>
                          </td>
                          <td className="px-5 py-4">
                            {business.subscription?.planName ? (
                              <div>
                                <p className="text-sm font-medium text-foreground">
                                  {business.subscription.planName}
                                </p>
                                <p className="text-[11px] text-muted-foreground">
                                  {business.subscription.billingCycle ===
                                  "MONTHLY"
                                    ? t("billing.monthly", "Monthly")
                                    : t("billing.annual", "Annual")}
                                </p>
                              </div>
                            ) : (
                              <span className="text-xs text-muted-foreground">
                                {t("platform.businesses.noPlan", "No plan")}
                              </span>
                            )}
                          </td>
                          <td className="px-5 py-4">
                            <span
                              className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${subscriptionStatus.tone}`}
                            >
                              {subscriptionStatus.label}
                            </span>
                            <p
                              className="mt-1 text-[11px] text-muted-foreground whitespace-nowrap"
                              title={
                                business.subscription?.expiresAt
                                  ? `Expires ${formatDateTime(business.subscription.status === "TRIAL" ? (business.subscription.trialEndsAt ?? business.subscription.expiresAt) : business.subscription.expiresAt)}`
                                  : undefined
                              }
                            >
                              {subscriptionStatus.detail}
                            </p>
                          </td>
                          <td className="px-5 py-4">
                            <span
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium whitespace-nowrap"
                              style={{
                                background: `${statusConfig.color}15`,
                                color: statusConfig.color,
                              }}
                            >
                              <StatusIcon className="h-3 w-3" />
                              {statusConfig.label}
                            </span>
                          </td>
                          <td className="px-5 py-4">
                            <p className="text-xs text-foreground whitespace-nowrap">
                              {relativeTime(business.createdAt)}
                            </p>
                          </td>
                          <td className="px-5 py-4 text-right">
                            <div className="flex items-center justify-end gap-1">
                              <ActionButton
                                icon={Eye}
                                label={t("common.view", "View")}
                                onClick={() => handleView(business)}
                                tooltip={t("common.view", "View")}
                              />
                              <ActionButton
                                icon={Edit3}
                                label={t("common.edit", "Edit")}
                                onClick={() => handleEdit(business)}
                                tooltip={t("common.edit", "Edit")}
                                color={accentColor}
                              />
                              <ActionButton
                                icon={Trash2}
                                label={t("common.delete", "Delete")}
                                onClick={() => handleDelete(business)}
                                tooltip={t("common.delete", "Delete")}
                                color="#B22222"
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
            {items.map((business, idx) => {
              const statusConfig =
                STATUS_CONFIG[business.status] ||
                STATUS_CONFIG.PENDING_APPROVAL;
              const StatusIcon = statusConfig.icon;
              const subscriptionStatus = planStatus(business.subscription);

              return (
                <motion.div
                  key={business.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.03 }}
                >
                  <Card>
                    <div className="flex items-start justify-between gap-3 mb-3">
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <div
                          className="flex h-10 w-10 items-center justify-center rounded-lg flex-shrink-0"
                          style={{
                            background: `${primaryColor}15`,
                            color: primaryColor,
                          }}
                        >
                          <Building2 className="h-5 w-5" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold text-foreground truncate">
                            {business.name}
                          </p>
                          <p className="text-[11px] text-muted-foreground truncate font-mono">
                            {business.code}
                          </p>
                        </div>
                      </div>
                      <span
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium flex-shrink-0 whitespace-nowrap"
                        style={{
                          background: `${statusConfig.color}15`,
                          color: statusConfig.color,
                        }}
                      >
                        <StatusIcon className="h-3 w-3" />
                        {statusConfig.label}
                      </span>
                    </div>

                    {business.owner && (
                      <div className="space-y-1 mb-3 pb-3 border-b border-border">
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                          <Users className="h-3 w-3 flex-shrink-0" />
                          <span className="truncate">
                            {business.owner.firstName} {business.owner.lastName}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                          <Mail className="h-3 w-3 flex-shrink-0" />
                          <span className="truncate">
                            {business.owner.email}
                          </span>
                        </div>
                        {business.phone && (
                          <div className="flex items-center gap-2 text-xs text-muted-foreground">
                            <Phone className="h-3 w-3 flex-shrink-0" />
                            <span className="truncate">{business.phone}</span>
                          </div>
                        )}
                      </div>
                    )}

                    <div className="mb-3">
                      {business.subscription?.planName ? (
                        <p className="text-xs text-muted-foreground truncate">
                          <span className="font-medium text-foreground">
                            {business.subscription.planName}
                          </span>{" "}
                          ·{" "}
                          {business.subscription.billingCycle === "MONTHLY"
                            ? t("billing.monthly", "Monthly")
                            : t("billing.annual", "Annual")}
                        </p>
                      ) : (
                        <p className="text-xs text-muted-foreground">
                          {t("platform.businesses.noPlan", "No plan selected")}
                        </p>
                      )}
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-semibold ${subscriptionStatus.tone}`}
                        >
                          {subscriptionStatus.label}
                        </span>
                        <span className="text-[11px] text-muted-foreground">
                          {subscriptionStatus.detail}
                        </span>
                      </div>
                      <p className="text-[10px] text-muted-foreground mt-0.5">
                        {relativeTime(business.createdAt)}
                      </p>
                    </div>

                    {/* Mobile Action buttons */}
                    <div className="grid grid-cols-3 gap-2 pt-3 border-t border-border">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleView(business)}
                        fullWidth
                      >
                        <Eye className="h-3.5 w-3.5" />
                        <span className="ml-1.5 hidden sm:inline">
                          {t("common.view", "View")}
                        </span>
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleEdit(business)}
                        fullWidth
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        <span className="ml-1.5 hidden sm:inline">
                          {t("common.edit", "Edit")}
                        </span>
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleDelete(business)}
                        fullWidth
                        className="!border-destructive/30 !text-destructive hover:!bg-destructive/5"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span className="ml-1.5 hidden sm:inline">
                          {t("common.delete", "Delete")}
                        </span>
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
              {/* Left: Showing info + per-page selector */}
              <div className="flex flex-col sm:flex-row items-center gap-4 text-xs text-muted-foreground">
                <span className="whitespace-nowrap">
                  {t("pagination.showing", "Showing")}{" "}
                  <span className="font-semibold text-foreground">
                    {startIndex}-{endIndex}
                  </span>{" "}
                  {t("pagination.of", "of")}{" "}
                  <span className="font-semibold text-foreground">
                    {meta.total}
                  </span>
                </span>

                <div className="flex items-center gap-2">
                  <span className="whitespace-nowrap">
                    {t("pagination.perPage", "Per page")}:
                  </span>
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

              {/* Right: Page navigation */}
              <div className="flex items-center gap-1">
                <button
                  onClick={() => setPage(1)}
                  disabled={page === 1}
                  className="p-2 rounded-lg border border-border bg-surface hover:bg-surface-secondary disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                  aria-label={t("pagination.first", "First page")}
                >
                  <ChevronsLeft className="h-4 w-4" />
                </button>
                <button
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page === 1}
                  className="p-2 rounded-lg border border-border bg-surface hover:bg-surface-secondary disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                  aria-label={t("pagination.previous", "Previous page")}
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>

                <div className="px-3 py-1.5 text-sm font-medium text-foreground whitespace-nowrap">
                  {t("pagination.page", "Page")}{" "}
                  <span className="font-bold">{meta.page}</span>{" "}
                  {t("pagination.of", "of")}{" "}
                  <span className="font-bold">{meta.totalPages}</span>
                </div>

                <button
                  onClick={() =>
                    setPage((p) => Math.min(meta.totalPages, p + 1))
                  }
                  disabled={page === meta.totalPages}
                  className="p-2 rounded-lg border border-border bg-surface hover:bg-surface-secondary disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                  aria-label={t("pagination.next", "Next page")}
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
                <button
                  onClick={() => setPage(meta.totalPages)}
                  disabled={page === meta.totalPages}
                  className="p-2 rounded-lg border border-border bg-surface hover:bg-surface-secondary disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                  aria-label={t("pagination.last", "Last page")}
                >
                  <ChevronsRight className="h-4 w-4" />
                </button>
              </div>
            </motion.div>
          )}
        </>
      )}

      {/* ================================================================
          VIEW MODAL
      ================================================================ */}
      <BusinessViewModal
        business={viewBusiness}
        onClose={() => setViewBusiness(null)}
        onEdit={(b) => {
          setViewBusiness(null);
          setEditBusiness(b);
        }}
        onDelete={(b) => {
          setViewBusiness(null);
          setDeleteBusiness(b);
        }}
        primaryColor={primaryColor}
        accentColor={accentColor}
        onApprove={(id) => approveMutation.mutate(id)}
        onReject={(id, reason) => rejectMutation.mutate({ id, reason })}
        actionBusy={approveMutation.isPending || rejectMutation.isPending}
      />

      {/* ================================================================
          EDIT MODAL
      ================================================================ */}
      <BusinessEditModal
        business={editBusiness}
        onClose={() => setEditBusiness(null)}
        onSuccess={() => {
          setEditBusiness(null);
          queryClient.invalidateQueries({
            queryKey: businessKeys.platform.all(),
          });
          businessesQuery.refetch();
        }}
      />

      {/* ================================================================
          DELETE MODAL
      ================================================================ */}
      <BusinessDeleteModal
        business={deleteBusiness}
        onClose={() => setDeleteBusiness(null)}
        onConfirm={() => {
          if (deleteBusiness) {
            deleteMutation.mutate(deleteBusiness.id);
          }
        }}
        isDeleting={deleteMutation.isPending}
        primaryColor={primaryColor}
      />
    </div>
  );
}

// ============================================================================
// ACTION BUTTON
// ============================================================================

interface ActionButtonProps {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  onClick: () => void;
  tooltip: string;
  color?: string;
}

function ActionButton({
  icon: Icon,
  onClick,
  tooltip,
  color,
}: ActionButtonProps) {
  return (
    <button
      onClick={onClick}
      title={tooltip}
      aria-label={tooltip}
      className="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-surface hover:bg-surface-secondary transition-colors"
      style={color ? { color } : undefined}
    >
      <Icon className="h-3.5 w-3.5" />
    </button>
  );
}

// ============================================================================
// VIEW MODAL
// ============================================================================

interface BusinessViewModalProps {
  business: PlatformBusiness | null;
  onClose: () => void;
  onEdit: (b: PlatformBusiness) => void;
  onDelete: (b: PlatformBusiness) => void;
  primaryColor: string;
  accentColor: string;
  onApprove: (id: string) => void;
  onReject: (id: string, reason: string) => void;
  actionBusy: boolean;
}

function BusinessViewModal({
  business,
  onClose,
  onEdit,
  onDelete,
  primaryColor,
  accentColor,
  onApprove,
  onReject,
  actionBusy,
}: BusinessViewModalProps) {
  const { t } = useTranslation();
  const [copied, setCopied] = useState<string | null>(null);
  const [rejectionReason, setRejectionReason] = useState("");
  const [showReject, setShowReject] = useState(false);

  const detailQuery = useQuery({
    queryKey: businessKeys.detail(business?.id || ""),
    queryFn: ({ signal }) =>
      businessesApi.platformBusiness(business!.id, { signal }),
    enabled: Boolean(business?.id),
  });

  const handleCopy = async (value: string, field: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(field);
      setTimeout(() => setCopied(null), 1500);
    } catch {
      /* ignore */
    }
  };

  if (!business) return null;

  const record = detailQuery.data?.data || business;

  const statusConfig =
    STATUS_CONFIG[record.status] || STATUS_CONFIG.PENDING_APPROVAL;
  const StatusIcon = statusConfig.icon;

  const tin = record.tinNumber || record.tin;

  return (
    <Modal
      isOpen={!!business}
      onClose={onClose}
      title={t("platform.businesses.viewTitle", "Business Details")}
      size="lg"
      className="border border-border bg-card"
      contentClassName="bg-card"
    >
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-start gap-4">
          <div
            className="flex h-14 w-14 items-center justify-center rounded-xl flex-shrink-0"
            style={{
              background: `linear-gradient(135deg, ${primaryColor}, ${accentColor})`,
              color: "var(--primary-foreground)",
            }}
          >
            <Building2 className="h-7 w-7" />
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="text-lg font-bold text-foreground truncate">
              {business.name}
            </h3>
            <div className="flex items-center gap-2 mt-1 flex-wrap">
              <span className="font-mono text-xs text-muted-foreground">
                {business.code}
              </span>
              <span
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium"
                style={{
                  background: `${statusConfig.color}15`,
                  color: statusConfig.color,
                }}
              >
                <StatusIcon className="h-3 w-3" />
                {statusConfig.label}
              </span>
            </div>
          </div>
        </div>

        {/* Business Information */}
        <div>
          <h4 className="text-xs font-bold text-muted-foreground uppercase tracking-wide mb-3 flex items-center gap-2">
            <Building2 className="h-3.5 w-3.5" />
            {t("platform.businesses.businessInfo", "Business Information")}
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <InfoRow
              label={t("platform.businesses.fields.name", "Name")}
              value={business.name}
              icon={Building2}
            />
            <InfoRow
              label={t("platform.businesses.fields.code", "Code")}
              value={business.code}
              icon={Hash}
              mono
              onCopy={() => handleCopy(business.code, "code")}
              isCopied={copied === "code"}
            />
            {business.email && (
              <InfoRow
                label={t("platform.businesses.fields.email", "Email")}
                value={business.email}
                icon={Mail}
              />
            )}
            {business.phone && (
              <InfoRow
                label={t("platform.businesses.fields.phone", "Phone")}
                value={business.phone}
                icon={Phone}
              />
            )}
            {business.registrationNumber && (
              <InfoRow
                label={t(
                  "platform.businesses.fields.registrationNumber",
                  "Registration #",
                )}
                value={business.registrationNumber}
                icon={Hash}
                mono
              />
            )}
            {tin && (
              <InfoRow
                label={t("platform.businesses.fields.tin", "TIN")}
                value={tin}
                icon={Hash}
                mono
              />
            )}
          </div>
        </div>

        {/* Location */}
        {(business.address || business.country || business.region) && (
          <div className="pt-4 border-t border-border">
            <h4 className="text-xs font-bold text-muted-foreground uppercase tracking-wide mb-3 flex items-center gap-2">
              <MapPin className="h-3.5 w-3.5" />
              {t("platform.businesses.location", "Location")}
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {business.address && (
                <InfoRow
                  label={t("platform.businesses.fields.address", "Address")}
                  value={business.address}
                  icon={MapPin}
                />
              )}
              {business.region && (
                <InfoRow
                  label={t("platform.businesses.fields.region", "Region")}
                  value={business.region}
                  icon={Globe}
                />
              )}
              {business.country && (
                <InfoRow
                  label={t("platform.businesses.fields.country", "Country")}
                  value={business.country}
                  icon={Globe}
                />
              )}
            </div>
          </div>
        )}

        {/* Owner */}
        {business.owner && (
          <div className="pt-4 border-t border-border">
            <h4 className="text-xs font-bold text-muted-foreground uppercase tracking-wide mb-3 flex items-center gap-2">
              <Users className="h-3.5 w-3.5" />
              {t("platform.businesses.ownerInfo", "Owner Information")}
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <InfoRow
                label={t("platform.businesses.fields.ownerName", "Full Name")}
                value={`${business.owner.firstName} ${business.owner.lastName}`}
                icon={Users}
              />
              <InfoRow
                label={t("platform.businesses.fields.ownerEmail", "Email")}
                value={business.owner.email}
                icon={Mail}
              />
              {business.owner.phone && (
                <InfoRow
                  label={t("platform.businesses.fields.ownerPhone", "Phone")}
                  value={business.owner.phone}
                  icon={Phone}
                />
              )}
            </div>
          </div>
        )}

        {/* Subscription */}
        {business.subscription && (
          <div className="pt-4 border-t border-border">
            <h4 className="text-xs font-bold text-muted-foreground uppercase tracking-wide mb-3 flex items-center gap-2">
              <CreditCard className="h-3.5 w-3.5" />
              {t("platform.businesses.subscriptionInfo", "Subscription")}
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <InfoRow
                label={t("platform.businesses.fields.plan", "Plan")}
                value={business.subscription.planName || "—"}
                icon={CreditCard}
              />
              <InfoRow
                label={t("platform.businesses.fields.billing", "Billing")}
                value={
                  business.subscription.billingCycle === "MONTHLY"
                    ? t("billing.monthly", "Monthly")
                    : business.subscription.billingCycle === "ANNUAL"
                      ? t("billing.annual", "Annual")
                      : "—"
                }
                icon={Calendar}
              />
            </div>
          </div>
        )}

        {/* Metadata */}
        <div className="pt-4 border-t border-border">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <Calendar className="h-3 w-3" />
              {t("platform.businesses.registered", "Registered")}:{" "}
              {formatDateTime(business.createdAt)}
            </span>
          </div>
        </div>

        {/* Actions */}
        <div className="flex flex-col sm:flex-row gap-2 pt-4 border-t border-border">
          {business.status === "PENDING_APPROVAL" && !showReject && (
            <Button
              variant="success"
              isLoading={actionBusy}
              onClick={() => onApprove(business.id)}
              fullWidth
            >
              <CheckCircle2 className="h-4 w-4" />
              <span className="ml-1.5">Approve & start trial</span>
            </Button>
          )}
          {business.status === "PENDING_APPROVAL" && showReject && (
            <div className="w-full space-y-2">
              <Input
                label="Rejection reason"
                value={rejectionReason}
                onChange={(event) => setRejectionReason(event.target.value)}
                placeholder="At least 5 characters"
                maxLength={1000}
              />
              <div className="flex gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowReject(false)}
                >
                  Cancel
                </Button>
                <Button
                  variant="danger"
                  size="sm"
                  isLoading={actionBusy}
                  disabled={rejectionReason.trim().length < 5}
                  onClick={() => onReject(business.id, rejectionReason.trim())}
                >
                  Confirm rejection
                </Button>
              </div>
            </div>
          )}
          {business.status === "PENDING_APPROVAL" && !showReject && (
            <Button
              variant="danger"
              disabled={actionBusy}
              onClick={() => setShowReject(true)}
              fullWidth
            >
              <XCircle className="h-4 w-4" />
              <span className="ml-1.5">Reject</span>
            </Button>
          )}
          <Button variant="outline" onClick={() => onEdit(business)} fullWidth>
            <Edit3 className="h-4 w-4" />
            <span className="ml-1.5">{t("common.edit", "Edit Business")}</span>
          </Button>
          <Button
            variant="outline"
            onClick={() => onDelete(business)}
            fullWidth
            className="!border-destructive/30 !text-destructive hover:!bg-destructive/5"
          >
            <Trash2 className="h-4 w-4" />
            <span className="ml-1.5">
              {t("common.remove", "Remove Business")}
            </span>
          </Button>
        </div>
      </div>
    </Modal>
  );
}

// ============================================================================
// EDIT MODAL
// ============================================================================

interface BusinessEditModalProps {
  business: PlatformBusiness | null;
  onClose: () => void;
  onSuccess: () => void;
}

function BusinessEditModal({
  business,
  onClose,
  onSuccess,
}: BusinessEditModalProps) {
  const { t } = useTranslation();
  const { showToast } = useToast();

  const [formData, setFormData] = useState<PlatformBusinessUpdate>({});
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Reset form when business changes
  useEffect(() => {
    if (business) {
      setFormData({
        name: business.name,
        email: business.email || "",
        phone: business.phone || "",
        address: business.address || "",
        region: business.region || "",
        registrationNumber: business.registrationNumber || "",
        tin: business.tin || business.tinNumber || "",
      });
      setErrors({});
    }
  }, [business]);

  const updateMutation = useMutation({
    mutationFn: (payload: PlatformBusinessUpdate) =>
      businessesApi.updatePlatformBusiness(business!.id, payload, {
        idempotencyKey: createId(),
      }),
    onSuccess: () => {
      showToast(
        t("platform.businesses.updateSuccess", "Business updated successfully"),
        "success",
      );
      onSuccess();
    },
    onError: (err: ApiError) => {
      showToast(
        err.message ||
          t("platform.businesses.updateError", "Failed to update business"),
        "error",
      );
    },
  });

  const handleChange = (field: keyof PlatformBusinessUpdate, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  const validate = (): boolean => {
    const newErrors: Record<string, string> = {};

    if (!formData.name?.trim()) {
      newErrors.name = t(
        "platform.businesses.validation.nameRequired",
        "Business name is required",
      );
    }

    if (formData.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      newErrors.email = t(
        "platform.businesses.validation.emailInvalid",
        "Please enter a valid email",
      );
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = () => {
    if (!validate()) return;

    const payload: PlatformBusinessUpdate = {};
    Object.entries(formData).forEach(([key, value]) => {
      const original = business?.[key as keyof PlatformBusiness];
      if (value !== (original ?? "")) {
        (payload as Record<string, unknown>)[key] =
          typeof value === "string" && value.trim() === "" ? null : value;
      }
    });

    if (Object.keys(payload).length === 0) {
      showToast(
        t("platform.businesses.noChanges", "No changes to save"),
        "info",
      );
      return;
    }

    updateMutation.mutate(payload);
  };

  if (!business) return null;

  return (
    <Modal
      isOpen={!!business}
      onClose={onClose}
      title={t("platform.businesses.editTitle", "Edit Business")}
      size="lg"
      className="border border-border bg-card"
      contentClassName="bg-card"
    >
      <div className="space-y-5">
        <div className="flex items-start gap-3 p-3 rounded-xl bg-information/5 border border-information/20">
          <Info className="h-4 w-4 text-information flex-shrink-0 mt-0.5" />
          <p className="text-xs text-muted-foreground">
            {t(
              "platform.businesses.editNotice",
              "Changes will be recorded in the audit log with your admin identity.",
            )}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <Input
              label={t("platform.businesses.fields.name", "Business Name")}
              value={formData.name || ""}
              onChange={(e) => handleChange("name", e.target.value)}
              error={errors.name}
              required
            />
          </div>

          <Input
            type="email"
            label={t("platform.businesses.fields.email", "Email")}
            value={formData.email || ""}
            onChange={(e) => handleChange("email", e.target.value)}
            error={errors.email}
            leftIcon={<Mail className="h-4 w-4" />}
          />

          <Input
            type="tel"
            label={t("platform.businesses.fields.phone", "Phone")}
            value={formData.phone || ""}
            onChange={(e) => handleChange("phone", e.target.value)}
            leftIcon={<Phone className="h-4 w-4" />}
          />

          <div className="sm:col-span-2">
            <Input
              label={t("platform.businesses.fields.address", "Address")}
              value={formData.address || ""}
              onChange={(e) => handleChange("address", e.target.value)}
              leftIcon={<MapPin className="h-4 w-4" />}
            />
          </div>

          <Input
            label={t("platform.businesses.fields.region", "Region")}
            value={formData.region || ""}
            onChange={(e) => handleChange("region", e.target.value)}
            leftIcon={<Globe className="h-4 w-4" />}
          />

          <Input
            label={t(
              "platform.businesses.fields.registrationNumber",
              "Registration Number",
            )}
            value={formData.registrationNumber || ""}
            onChange={(e) => handleChange("registrationNumber", e.target.value)}
            leftIcon={<Hash className="h-4 w-4" />}
          />

          <div className="sm:col-span-2">
            <Input
              label={t("platform.businesses.fields.tin", "TIN")}
              value={formData.tin || ""}
              onChange={(e) => handleChange("tin", e.target.value)}
              leftIcon={<Hash className="h-4 w-4" />}
            />
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2 justify-end pt-4 border-t border-border">
          <Button
            variant="ghost"
            onClick={onClose}
            disabled={updateMutation.isPending}
          >
            {t("common.cancel", "Cancel")}
          </Button>
          <Button
            onClick={handleSubmit}
            isLoading={updateMutation.isPending}
            loadingText={t("common.saving", "Saving...")}
          >
            <Save className="h-4 w-4" />
            <span className="ml-1.5">
              {t("common.saveChanges", "Save Changes")}
            </span>
          </Button>
        </div>
      </div>
    </Modal>
  );
}

// ============================================================================
// DELETE MODAL
// ============================================================================

interface BusinessDeleteModalProps {
  business: PlatformBusiness | null;
  onClose: () => void;
  onConfirm: () => void;
  isDeleting: boolean;
  primaryColor: string;
}

function BusinessDeleteModal({
  business,
  onClose,
  onConfirm,
  isDeleting,
  primaryColor,
}: BusinessDeleteModalProps) {
  const { t } = useTranslation();

  if (!business) return null;

  return (
    <Modal
      isOpen={!!business}
      onClose={onClose}
      title={t("platform.businesses.deleteTitle", "Remove Business?")}
      size="sm"
      className="border border-border bg-card"
      contentClassName="bg-card"
    >
      <div className="space-y-5">
        <div className="flex items-start gap-3 p-3.5 rounded-xl bg-destructive/5 border border-destructive/20">
          <AlertTriangle className="h-5 w-5 text-destructive flex-shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-medium text-foreground">
              {t(
                "platform.businesses.deleteWarning",
                "This action cannot be undone from the UI.",
              )}
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              {t(
                "platform.businesses.deleteDesc",
                "The business will be soft-removed. Audit history is preserved.",
              )}
            </p>
          </div>
        </div>

        <div className="rounded-xl border border-border p-3 space-y-2">
          <div className="flex items-center gap-3">
            <div
              className="flex h-10 w-10 items-center justify-center rounded-lg flex-shrink-0"
              style={{
                background: `${primaryColor}15`,
                color: primaryColor,
              }}
            >
              <Building2 className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-foreground truncate">
                {business.name}
              </p>
              <p className="text-xs text-muted-foreground font-mono truncate">
                {business.code}
              </p>
            </div>
          </div>
          {business.email && (
            <p className="text-xs text-muted-foreground truncate pl-13">
              {business.email}
            </p>
          )}
        </div>

        <div className="flex flex-col sm:flex-row gap-2 justify-end pt-4 border-t border-border">
          <Button variant="ghost" onClick={onClose} disabled={isDeleting}>
            {t("common.cancel", "Cancel")}
          </Button>
          <Button
            variant="danger"
            onClick={onConfirm}
            isLoading={isDeleting}
            loadingText={t("common.removing", "Removing...")}
          >
            <Trash2 className="h-4 w-4" />
            <span className="ml-1.5">
              {t("common.confirmRemove", "Confirm Remove")}
            </span>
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
  mono?: boolean;
  onCopy?: () => void;
  isCopied?: boolean;
}

function InfoRow({
  label,
  value,
  icon: Icon,
  mono,
  onCopy,
  isCopied,
}: InfoRowProps) {
  return (
    <div className="flex items-start gap-2.5 p-3 rounded-xl border border-border bg-surface-secondary/50">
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
          {onCopy && (
            <button
              onClick={onCopy}
              className="flex-shrink-0 p-0.5 rounded hover:bg-surface transition-colors"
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
