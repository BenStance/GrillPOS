import { SortableTable } from "@/components/common/SortableTable";
// /features/platform/pages/PlatformSubscriptionsPage.tsx
import { useState, useMemo, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useTranslation } from "@/app/providers/LanguageProvider";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  CreditCard,
  Search,
  Filter,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Eye,
  CheckCircle2,
  XCircle,
  Clock,
  Building2,
  DollarSign,
  Calendar,
  FileText,
  X,
  Sliders,
  Download,
  AlertCircle,
  Image as ImageIcon,
  Loader2,
  Mail,
  Phone,
  Hash,
  User,
  Info,
  Copy,
  Check,
} from "lucide-react";
import {
  subscriptionsApi,
  subscriptionKeys,
  type SubscriptionPayment,
  type SubscriptionPaymentDetail,
  type PaymentStatus,
} from "@/features/subscriptions/api/subscriptions.api";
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

function formatCurrency(value: string | number, currency = "TZS"): string {
  const num = typeof value === "string" ? parseFloat(value) : value;
  return `${currency} ${num.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatCurrencyCompact(
  value: string | number,
  currency = "TZS",
): string {
  const num = typeof value === "string" ? parseFloat(value) : value;
  return `${currency} ${num.toLocaleString("en-US", {
    maximumFractionDigits: 0,
  })}`;
}

function formatDate(date: string): string {
  return new Date(date).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatDateLong(date: string): string {
  return new Date(date).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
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

const STATUS_CONFIG: Record<
  PaymentStatus,
  {
    color: string;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }
> = {
  PENDING_APPROVAL: { color: "#D4893B", label: "Pending", icon: Clock },
  APPROVED: { color: "#2D7D46", label: "Approved", icon: CheckCircle2 },
  REJECTED: { color: "#B22222", label: "Rejected", icon: XCircle },
};

// ============================================================================
// MAIN PAGE
// ============================================================================

export default function PlatformSubscriptionsPage() {
  const { t } = useTranslation();
  const { colorPalette } = useTheme();
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const primaryColor = colorPalette?.primary || "#C73A2B";
  const accentColor = colorPalette?.accent || "#D4A843";

  // ---- Filters state ----
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [statusFilter, setStatusFilter] = useState<PaymentStatus | "">("");
  const [searchQuery, setSearchQuery] = useState("");
  const [showFilters, setShowFilters] = useState(false);

  // ---- Modal state ----
  const [reviewPayment, setReviewPayment] =
    useState<SubscriptionPayment | null>(null);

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

  const paymentsQuery = useQuery({
    queryKey: subscriptionKeys.platformPayments(filters),
    queryFn: ({ signal }) =>
      subscriptionsApi.platformPayments(filters, { signal }),
    refetchInterval: 30000,
    placeholderData: (prev) => prev,
  });

  const paymentsData = paymentsQuery.data?.data;
  const items = paymentsData?.items || [];
  const meta = paymentsData?.meta;

  const isLoading = paymentsQuery.isLoading;
  const isFetching = paymentsQuery.isFetching;
  const error = paymentsQuery.error as ApiError | null;

  // ---- Computed stats ----
  const stats = useMemo(() => {
    const pending = items.filter(
      (i) => i.status === "PENDING_APPROVAL",
    ).length;
    const approved = items.filter((i) => i.status === "APPROVED").length;
    const rejected = items.filter((i) => i.status === "REJECTED").length;
    return { pending, approved, rejected };
  }, [items]);

  // ---- Handlers ----
  const handleRefresh = () => paymentsQuery.refetch();

  const clearFilters = () => {
    setStatusFilter("");
    setSearchQuery("");
    setPage(1);
  };

  const handleReview = (payment: SubscriptionPayment) => {
    setReviewPayment(payment);
  };

  const hasActiveFilters = statusFilter !== "" || searchQuery !== "";

  // ---- Pagination info ----
  const startIndex = meta ? (meta.page - 1) * meta.limit + 1 : 0;
  const endIndex = meta ? Math.min(meta.page * meta.limit, meta.total) : 0;

  const statusOptions: Array<{ value: PaymentStatus | ""; label: string }> = [
    { value: "", label: t("filter.all", "All") },
    { value: "PENDING_APPROVAL", label: t("status.pending", "Pending") },
    { value: "APPROVED", label: t("status.approved", "Approved") },
    { value: "REJECTED", label: t("status.rejected", "Rejected") },
  ];

  if (isLoading && !paymentsData) {
    return (
      <LoadingScreen
        fullScreen
        text={t(
          "platform.payments.loading",
          "Loading subscription payments...",
        )}
      />
    );
  }

  return (
    <div className="space-y-6 pb-10">
      {/* ================================================================
          HEADER
      ================================================================ */}
      <PageHeader
        title={t("platform.payments.title", "Subscriptions & Payments")}
        subtitle={t(
          "platform.payments.subtitle",
          "Review payment submissions, activate subscriptions, and manage billing.",
        )}
        icon={<CreditCard className="h-6 w-6" />}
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
            t("platform.payments.error", "Failed to load payments")}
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
          label={t("platform.payments.stats.total", "Total Submissions")}
          value={meta?.total || 0}
          icon={FileText}
          color={primaryColor}
        />
        <StatCard
          label={t("platform.payments.stats.pending", "Pending")}
          value={stats.pending}
          icon={Clock}
          color="#D4893B"
        />
        <StatCard
          label={t("platform.payments.stats.approved", "Approved")}
          value={stats.approved}
          icon={CheckCircle2}
          color="#2D7D46"
        />
        <StatCard
          label={t("platform.payments.stats.rejected", "Rejected")}
          value={stats.rejected}
          icon={XCircle}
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
              placeholder={t(
                "platform.payments.searchPlaceholder",
                "Search by reference, business, or plan...",
              )}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              leftIcon={<Search className="h-4 w-4" />}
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
              <span className="ml-1.5">
                {t("filter.filters", "Filters")}
              </span>
              {hasActiveFilters && (
                <span className="absolute -top-1 -right-1 h-2 w-2 rounded-full bg-destructive" />
              )}
            </Button>
            {hasActiveFilters && (
              <Button variant="ghost" size="sm" onClick={clearFilters}>
                <X className="h-4 w-4" />
                <span className="ml-1.5">
                  {t("filter.clear", "Clear")}
                </span>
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
                ? t(
                    "platform.payments.noResults",
                    "No matching payments",
                  )
                : t("platform.payments.empty", "No payments found")
            }
            description={
              hasActiveFilters
                ? t(
                    "platform.payments.noResultsDesc",
                    "Try adjusting your filters to find what you're looking for.",
                  )
                : t(
                    "platform.payments.emptyDesc",
                    "There are no subscription payment submissions yet.",
                  )
            }
            icon={<CreditCard className="h-12 w-12" />}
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
                        {t("platform.payments.table.business", "Business")}
                      </th>
                      <th className="text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide px-5 py-3.5">
                        {t("platform.payments.table.reference", "Reference")}
                      </th>
                      <th className="text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide px-5 py-3.5">
                        {t("platform.payments.table.plan", "Plan")}
                      </th>
                      <th className="text-right text-xs font-semibold text-muted-foreground uppercase tracking-wide px-5 py-3.5">
                        {t("platform.payments.table.amount", "Amount")}
                      </th>
                      <th className="text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide px-5 py-3.5">
                        {t("platform.payments.table.status", "Status")}
                      </th>
                      <th className="text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide px-5 py-3.5">
                        {t(
                          "platform.payments.table.submitted",
                          "Submitted",
                        )}
                      </th>
                      <th className="text-right text-xs font-semibold text-muted-foreground uppercase tracking-wide px-5 py-3.5">
                        {t("platform.payments.table.actions", "Actions")}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((item, idx) => {
                      const statusConfig =
                        STATUS_CONFIG[item.status] ||
                        STATUS_CONFIG.PENDING_APPROVAL;
                      const StatusIcon = statusConfig.icon;

                      return (
                        <motion.tr
                          key={item.id}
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
                                  {item.businessName}
                                </p>
                                <p className="text-[11px] text-muted-foreground truncate">
                                  ID: {item.businessId?.slice(0, 12)}...
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="px-5 py-4">
                            <p className="text-sm font-mono text-foreground truncate max-w-[140px]">
                              {item.paymentReference}
                            </p>
                          </td>
                          <td className="px-5 py-4">
                            <div>
                              <p className="text-sm font-medium text-foreground truncate max-w-[140px]">
                                {item.planName}
                              </p>
                              <p className="text-[11px] text-muted-foreground">
                                {item.billingCycle === "MONTHLY"
                                  ? t("billing.monthly", "Monthly")
                                  : t("billing.annual", "Annual")}
                              </p>
                            </div>
                          </td>
                          <td className="px-5 py-4 text-right">
                            <p className="text-sm font-bold text-foreground whitespace-nowrap">
                              {formatCurrencyCompact(
                                item.amount,
                                item.currency,
                              )}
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
                              {relativeTime(item.submittedAt)}
                            </p>
                          </td>
                          <td className="px-5 py-4 text-right">
                            <div className="flex items-center justify-end gap-1">
                              <ActionButton
                                icon={Eye}
                                onClick={() => handleReview(item)}
                                tooltip={t("common.review", "Review")}
                              />
                              {item.status === "PENDING_APPROVAL" && (
                                <>
                                  <ActionButton
                                    icon={CheckCircle2}
                                    onClick={() => handleReview(item)}
                                    tooltip={t(
                                      "platform.payments.approveShort",
                                      "Approve",
                                    )}
                                    color="#2D7D46"
                                  />
                                  <ActionButton
                                    icon={XCircle}
                                    onClick={() => handleReview(item)}
                                    tooltip={t(
                                      "platform.payments.rejectShort",
                                      "Reject",
                                    )}
                                    color="#B22222"
                                  />
                                </>
                              )}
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
            {items.map((item, idx) => {
              const statusConfig =
                STATUS_CONFIG[item.status] ||
                STATUS_CONFIG.PENDING_APPROVAL;
              const StatusIcon = statusConfig.icon;

              return (
                <motion.div
                  key={item.id}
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
                            {item.businessName}
                          </p>
                          <p className="text-[11px] text-muted-foreground truncate">
                            {item.planName} ·{" "}
                            {item.billingCycle === "MONTHLY"
                              ? t("billing.monthly", "Monthly")
                              : t("billing.annual", "Annual")}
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

                    <div className="grid grid-cols-2 gap-3 pb-3 border-b border-border">
                      <div>
                        <p className="text-[10px] uppercase tracking-wide text-muted-foreground mb-0.5">
                          {t("platform.payments.table.amount", "Amount")}
                        </p>
                        <p className="text-sm font-bold text-foreground">
                          {formatCurrencyCompact(item.amount, item.currency)}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] uppercase tracking-wide text-muted-foreground mb-0.5">
                          {t(
                            "platform.payments.table.submitted",
                            "Submitted",
                          )}
                        </p>
                        <p className="text-xs text-foreground">
                          {relativeTime(item.submittedAt)}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-3">
                      <p className="text-[11px] font-mono text-muted-foreground truncate max-w-[140px]">
                        {item.paymentReference}
                      </p>
                      <div className="flex items-center gap-1">
                        <ActionButton
                          icon={Eye}
                          onClick={() => handleReview(item)}
                          tooltip={t("common.review", "Review")}
                        />
                        {item.status === "PENDING_APPROVAL" && (
                          <>
                            <ActionButton
                              icon={CheckCircle2}
                              onClick={() => handleReview(item)}
                              tooltip={t(
                                "platform.payments.approveShort",
                                "Approve",
                              )}
                              color="#2D7D46"
                            />
                            <ActionButton
                              icon={XCircle}
                              onClick={() => handleReview(item)}
                              tooltip={t(
                                "platform.payments.rejectShort",
                                "Reject",
                              )}
                              color="#B22222"
                            />
                          </>
                        )}
                      </div>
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
          REVIEW MODAL
      ================================================================ */}
      <SubscriptionReviewModal
        payment={reviewPayment}
        onClose={() => setReviewPayment(null)}
        onSuccess={() => {
          setReviewPayment(null);
          queryClient.invalidateQueries({
            queryKey: subscriptionKeys.all,
          });
          paymentsQuery.refetch();
        }}
        primaryColor={primaryColor}
        accentColor={accentColor}
      />
    </div>
  );
}

// ============================================================================
// ACTION BUTTON
// ============================================================================

interface ActionButtonProps {
  icon: React.ComponentType<{ className?: string }>;
  onClick: () => void;
  tooltip: string;
  color?: string;
}

function ActionButton({ icon: Icon, onClick, tooltip, color }: ActionButtonProps) {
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

// ============================================================================
// REVIEW MODAL
// ============================================================================

interface SubscriptionReviewModalProps {
  payment: SubscriptionPayment | null;
  onClose: () => void;
  onSuccess: () => void;
  primaryColor: string;
  accentColor: string;
}

function SubscriptionReviewModal({
  payment,
  onClose,
  onSuccess,
  primaryColor,
  accentColor,
}: SubscriptionReviewModalProps) {
  const { t } = useTranslation();
  const { showToast } = useToast();

  const [rejectReason, setRejectReason] = useState("");
  const [showReject, setShowReject] = useState(false);
  const [proofUrl, setProofUrl] = useState<string | null>(null);
  const [proofLoading, setProofLoading] = useState(false);
  const [showProofModal, setShowProofModal] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);

  // ---- Detail Query ----
  const detailQuery = useQuery({
    queryKey: subscriptionKeys.platformPayment(payment?.id || ""),
    queryFn: ({ signal }) =>
      subscriptionsApi.platformPayment(payment!.id, { signal }),
    enabled: !!payment?.id,
  });

  const detail = detailQuery.data?.data as
    | SubscriptionPaymentDetail
    | undefined;

  // ---- Mutations ----
  const approveMutation = useMutation({
    mutationFn: () => subscriptionsApi.approvePayment(payment!.id),
    onSuccess: () => {
      showToast(
        t(
          "platform.payments.approveSuccess",
          "Payment approved. Subscription activated.",
        ),
        "success",
      );
      onSuccess();
    },
    onError: (error: ApiError) => {
      showToast(
        error.message ||
          t("platform.payments.approveError", "Failed to approve"),
        "error",
      );
    },
  });

  const rejectMutation = useMutation({
    mutationFn: (reason: string) =>
      subscriptionsApi.rejectPayment(payment!.id, reason),
    onSuccess: () => {
      showToast(
        t("platform.payments.rejectSuccess", "Payment rejected."),
        "success",
      );
      onSuccess();
    },
    onError: (error: ApiError) => {
      showToast(
        error.message ||
          t("platform.payments.rejectError", "Failed to reject"),
        "error",
      );
    },
  });

  // Reset state when payment changes
  useEffect(() => {
    setRejectReason("");
    setShowReject(false);
    setShowProofModal(false);
    setCopied(null);
    if (proofUrl) {
      URL.revokeObjectURL(proofUrl);
      setProofUrl(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [payment?.id]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (proofUrl) URL.revokeObjectURL(proofUrl);
    };
  }, [proofUrl]);

  const handleCopy = async (value: string, field: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(field);
      setTimeout(() => setCopied(null), 1500);
    } catch {
      /* ignore */
    }
  };

  const handleLoadProof = async () => {
    if (!payment?.id) return;
    if (proofUrl) {
      setShowProofModal(true);
      return;
    }
    setProofLoading(true);
    try {
      const response = await subscriptionsApi.paymentProof(payment.id);
      const blob = response.data as Blob;
      const url = URL.createObjectURL(blob);
      setProofUrl(url);
      setShowProofModal(true);
    } catch (err) {
      showToast(
        (err as ApiError).message ||
          t("platform.payments.proofError", "Failed to load proof"),
        "error",
      );
    } finally {
      setProofLoading(false);
    }
  };

  const handleDownloadProof = () => {
    if (!proofUrl) return;
    const link = document.createElement("a");
    link.href = proofUrl;
    link.download = `payment-proof-${payment?.paymentReference || "proof"}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleReject = () => {
    if (rejectReason.trim().length < 5) {
      showToast(
        t(
          "platform.payments.reasonTooShort",
          "Please provide a detailed reason (at least 5 characters).",
        ),
        "warning",
      );
      return;
    }
    rejectMutation.mutate(rejectReason.trim());
  };

  if (!payment) return null;

  const statusConfig =
    STATUS_CONFIG[payment.status] || STATUS_CONFIG.PENDING_APPROVAL;
  const StatusIcon = statusConfig.icon;
  const isPending = payment.status === "PENDING_APPROVAL";

  // Use detail when loaded, fallback to payment summary
  const data = detail || payment;

  return (
    <>
      <Modal
        isOpen={!!payment}
        onClose={onClose}
        title={t("platform.payments.reviewTitle", "Payment Review")}
        size="xl"
        className="border border-border bg-card"
        contentClassName="bg-card"
      >
        <div className="space-y-6">
          {/* ============== HEADER ============== */}
          <div className="flex items-start gap-4">
            <div
              className="flex h-14 w-14 items-center justify-center rounded-xl flex-shrink-0"
              style={{
                background: `linear-gradient(135deg, ${primaryColor}, ${accentColor})`,
                color: "var(--primary-foreground)",
              }}
            >
              <CreditCard className="h-7 w-7" />
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="text-lg font-bold text-foreground">
                {data.businessName}
              </h3>
              <div className="flex items-center gap-2 mt-1 flex-wrap">
                <span className="font-mono text-xs text-muted-foreground">
                  {data.paymentReference}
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

          {/* ============== STATS ROW ============== */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div className="p-3 rounded-xl border border-border bg-surface-secondary/50">
              <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wide mb-1">
                {t("platform.payments.amount", "Amount")}
              </p>
              <p className="text-base font-bold text-foreground">
                {formatCurrency(data.amount, data.currency)}
              </p>
            </div>
            <div className="p-3 rounded-xl border border-border bg-surface-secondary/50">
              <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wide mb-1">
                {t("platform.payments.billing", "Billing")}
              </p>
              <p className="text-base font-semibold text-foreground">
                {data.billingCycle === "MONTHLY"
                  ? t("billing.monthly", "Monthly")
                  : t("billing.annual", "Annual")}
              </p>
            </div>
            <div className="p-3 rounded-xl border border-border bg-surface-secondary/50 col-span-2 sm:col-span-1">
              <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wide mb-1">
                {t("platform.payments.submitted", "Submitted")}
              </p>
              <p className="text-xs font-medium text-foreground">
                {relativeTime(data.submittedAt)}
              </p>
            </div>
          </div>

          {/* ============== LOADING / CONTENT ============== */}
          {detailQuery.isLoading ? (
            <div className="flex items-center justify-center py-12 text-sm text-muted-foreground">
              <Loader2 className="h-5 w-5 animate-spin mr-2" />
              {t("common.loading", "Loading...")}
            </div>
          ) : (
            <div className="grid gap-5 lg:grid-cols-3">
              {/* ============== LEFT COLUMN (2/3) ============== */}
              <div className="lg:col-span-2 space-y-4">
                {/* Payment Details */}
                <div>
                  <h4 className="text-xs font-bold text-muted-foreground uppercase tracking-wide mb-3 flex items-center gap-2">
                    <DollarSign className="h-3.5 w-3.5" />
                    {t(
                      "platform.payments.paymentInfo",
                      "Payment Information",
                    )}
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <InfoRow
                      label={t("platform.payments.reference", "Reference")}
                      value={data.paymentReference}
                      icon={Hash}
                      mono
                      onCopy={() =>
                        handleCopy(data.paymentReference, "reference")
                      }
                      isCopied={copied === "reference"}
                    />
                    <InfoRow
                      label={t("platform.payments.method", "Method")}
                      value={data.paymentMethod || "—"}
                      icon={CreditCard}
                    />
                    <InfoRow
                      label={t("platform.payments.txnRef", "Transaction Ref")}
                      value={data.transactionReference || "—"}
                      icon={Hash}
                      mono
                    />
                    <InfoRow
                      label={t("platform.payments.submittedAt", "Submitted")}
                      value={formatDateLong(data.submittedAt)}
                      icon={Calendar}
                    />
                    {data.paymentDate && (
                      <InfoRow
                        label={t(
                          "platform.payments.paymentDate",
                          "Payment Date",
                        )}
                        value={formatDateLong(data.paymentDate)}
                        icon={Calendar}
                      />
                    )}
                    {data.reviewedAt && (
                      <InfoRow
                        label={t("platform.payments.reviewedAt", "Reviewed")}
                        value={formatDateLong(data.reviewedAt)}
                        icon={Calendar}
                      />
                    )}
                  </div>
                </div>

                {/* Business & Plan */}
                {detail && (
                  <>
                    <div className="pt-4 border-t border-border">
                      <h4 className="text-xs font-bold text-muted-foreground uppercase tracking-wide mb-3 flex items-center gap-2">
                        <Building2 className="h-3.5 w-3.5" />
                        {t("platform.payments.business", "Business")}
                      </h4>
                      <div className="p-3 rounded-xl border border-border bg-surface-secondary/50">
                        <div className="flex items-start gap-3">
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
                            <p className="text-sm font-semibold text-foreground">
                              {detail.business.name}
                            </p>
                            {detail.business.email && (
                              <div className="flex items-center gap-1.5 mt-1 text-xs text-muted-foreground">
                                <Mail className="h-3 w-3" />
                                <span className="truncate">
                                  {detail.business.email}
                                </span>
                              </div>
                            )}
                            {detail.business.phone && (
                              <div className="flex items-center gap-1.5 mt-0.5 text-xs text-muted-foreground">
                                <Phone className="h-3 w-3" />
                                <span>{detail.business.phone}</span>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="pt-4 border-t border-border">
                      <h4 className="text-xs font-bold text-muted-foreground uppercase tracking-wide mb-3 flex items-center gap-2">
                        <CreditCard className="h-3.5 w-3.5" />
                        {t("platform.payments.plan", "Subscription Plan")}
                      </h4>
                      <div className="p-3 rounded-xl border border-border bg-surface-secondary/50">
                        <div className="flex items-start gap-3">
                          <div
                            className="flex h-10 w-10 items-center justify-center rounded-lg flex-shrink-0"
                            style={{
                              background: `${accentColor}15`,
                              color: accentColor,
                            }}
                          >
                            <CreditCard className="h-5 w-5" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-semibold text-foreground">
                              {detail.plan.name}
                            </p>
                            {detail.plan.description && (
                              <p className="text-xs text-muted-foreground mt-0.5">
                                {detail.plan.description}
                              </p>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  </>
                )}

                {/* Rejection reason */}
                {data.status === "REJECTED" && data.rejectionReason && (
                  <div className="pt-4 border-t border-border">
                    <h4 className="text-xs font-bold text-muted-foreground uppercase tracking-wide mb-2 flex items-center gap-2">
                      <AlertCircle className="h-3.5 w-3.5" />
                      {t(
                        "platform.payments.rejectionReason",
                        "Rejection Reason",
                      )}
                    </h4>
                    <div className="p-3 rounded-xl bg-destructive/5 border border-destructive/20 text-sm text-foreground">
                      {data.rejectionReason}
                    </div>
                  </div>
                )}

                {/* Review notes */}
                {data.reviewNotes && (
                  <div className="pt-4 border-t border-border">
                    <h4 className="text-xs font-bold text-muted-foreground uppercase tracking-wide mb-2">
                      {t("platform.payments.reviewNotes", "Review Notes")}
                    </h4>
                    <p className="text-xs text-muted-foreground">
                      {data.reviewNotes}
                    </p>
                  </div>
                )}
              </div>

              {/* ============== RIGHT COLUMN (1/3) ============== */}
              <div className="space-y-4">
                {/* Payment Proof */}
                <div>
                  <h4 className="text-xs font-bold text-muted-foreground uppercase tracking-wide mb-3 flex items-center gap-2">
                    <FileText className="h-3.5 w-3.5" />
                    {t("platform.payments.proof", "Payment Proof")}
                  </h4>

                  {data.proofAvailable ? (
                    <div className="space-y-2">
                      <div className="aspect-[4/3] rounded-xl border border-border bg-surface-secondary flex items-center justify-center overflow-hidden">
                        {proofUrl ? (
                          <img
                            src={proofUrl}
                            alt="Payment proof"
                            className="w-full h-full object-contain"
                          />
                        ) : (
                          <div className="flex flex-col items-center gap-2 text-muted-foreground p-4 text-center">
                            <ImageIcon className="h-8 w-8 opacity-40" />
                            <p className="text-[11px]">
                              {t(
                                "platform.payments.proofHint",
                                "Click to load",
                              )}
                            </p>
                          </div>
                        )}
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={handleLoadProof}
                          disabled={proofLoading}
                        >
                          {proofLoading ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Eye className="h-3.5 w-3.5" />
                          )}
                          <span className="ml-1.5 text-xs">
                            {t("common.view", "View")}
                          </span>
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={handleDownloadProof}
                          disabled={!proofUrl}
                        >
                          <Download className="h-3.5 w-3.5" />
                          <span className="ml-1.5 text-xs">
                            {t("common.download", "Download")}
                          </span>
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center gap-2 py-6 text-center text-muted-foreground rounded-xl border border-border bg-surface-secondary/50">
                      <AlertCircle className="h-8 w-8 opacity-40" />
                      <p className="text-[11px]">
                        {t(
                          "platform.payments.noProof",
                          "No proof uploaded",
                        )}
                      </p>
                    </div>
                  )}
                </div>

                {/* Submitted By */}
                {detail?.submittedBy && (
                  <div className="pt-4 border-t border-border">
                    <h4 className="text-xs font-bold text-muted-foreground uppercase tracking-wide mb-3 flex items-center gap-2">
                      <User className="h-3.5 w-3.5" />
                      {t("platform.payments.submittedBy", "Submitted By")}
                    </h4>
                    <div className="p-3 rounded-xl border border-border bg-surface-secondary/50">
                      <div className="flex items-center gap-3">
                        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-primary text-primary-foreground font-bold text-xs flex-shrink-0">
                          {(detail.submittedBy.firstName?.[0] || "") +
                            (detail.submittedBy.lastName?.[0] || "")}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-semibold text-foreground truncate">
                            {detail.submittedBy.firstName}{" "}
                            {detail.submittedBy.lastName}
                          </p>
                          <p className="text-[10px] text-muted-foreground truncate">
                            {detail.submittedBy.email}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ============== ACTIONS ============== */}
          {isPending && !showReject && (
            <div className="flex flex-col sm:flex-row gap-2 pt-4 border-t border-border">
              <Button
                variant="success"
                onClick={() => approveMutation.mutate()}
                isLoading={approveMutation.isPending}
                disabled={rejectMutation.isPending}
                fullWidth
              >
                <CheckCircle2 className="h-4 w-4" />
                <span className="ml-1.5">
                  {t("platform.payments.approveBtn", "Approve Payment")}
                </span>
              </Button>
              <Button
                variant="danger"
                onClick={() => setShowReject(true)}
                disabled={approveMutation.isPending || rejectMutation.isPending}
                fullWidth
              >
                <XCircle className="h-4 w-4" />
                <span className="ml-1.5">
                  {t("platform.payments.rejectBtn", "Reject")}
                </span>
              </Button>
            </div>
          )}

          {isPending && showReject && (
            <div className="pt-4 border-t border-border space-y-3">
              <div className="flex items-start gap-2 p-3 rounded-xl bg-destructive/5 border border-destructive/20">
                <AlertCircle className="h-4 w-4 text-destructive flex-shrink-0 mt-0.5" />
                <p className="text-xs text-muted-foreground">
                  {t(
                    "platform.payments.rejectDesc",
                    "The reason will be sent to the business owner.",
                  )}
                </p>
              </div>
              <div>
                <label className="block text-xs font-medium text-foreground mb-2">
                  {t(
                    "platform.payments.rejectionReason",
                    "Rejection Reason",
                  )}{" "}
                  <span className="text-destructive">*</span>
                </label>
                <textarea
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  placeholder={t(
                    "platform.payments.reasonPlaceholder",
                    "Explain clearly why this payment is being rejected...",
                  )}
                  rows={3}
                  className="w-full rounded-xl border border-border bg-surface px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-all resize-none"
                  disabled={rejectMutation.isPending}
                  maxLength={500}
                />
                <p className="text-[11px] text-muted-foreground mt-1.5 flex items-center justify-between">
                  <span>
                    {t("platform.payments.reasonHint", "Min 5 characters")}
                  </span>
                  <span>{rejectReason.length}/500</span>
                </p>
              </div>
              <div className="flex flex-col sm:flex-row gap-2 justify-end">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setShowReject(false);
                    setRejectReason("");
                  }}
                  disabled={rejectMutation.isPending}
                >
                  {t("common.cancel", "Cancel")}
                </Button>
                <Button
                  variant="danger"
                  size="sm"
                  onClick={handleReject}
                  isLoading={rejectMutation.isPending}
                  loadingText={t("common.rejecting", "Rejecting...")}
                  disabled={rejectReason.trim().length < 5}
                >
                  <XCircle className="h-4 w-4" />
                  <span className="ml-1.5">
                    {t("common.confirmReject", "Confirm Reject")}
                  </span>
                </Button>
              </div>
            </div>
          )}

          {/* ============== CLOSE ============== */}
          {!isPending && (
            <div className="pt-4 border-t border-border flex justify-end">
              <Button variant="outline" onClick={onClose}>
                {t("common.close", "Close")}
              </Button>
            </div>
          )}
        </div>
      </Modal>

      {/* ============== PROOF PREVIEW MODAL ============== */}
      <Modal
        isOpen={showProofModal}
        onClose={() => setShowProofModal(false)}
        title={t("platform.payments.proofPreview", "Payment Proof Preview")}
        size="full"
        className="border border-border bg-card"
        contentClassName="bg-card"
      >
        {proofUrl ? (
          <div className="flex flex-col items-center gap-4">
            <img
              src={proofUrl}
              alt="Payment proof"
              className="max-w-full max-h-[70vh] object-contain rounded-xl"
            />
            <Button variant="outline" onClick={handleDownloadProof}>
              <Download className="h-4 w-4" />
              <span className="ml-1.5">
                {t("common.download", "Download")}
              </span>
            </Button>
          </div>
        ) : (
          <div className="flex items-center justify-center py-12 text-muted-foreground">
            <Loader2 className="h-8 w-8 animate-spin" />
          </div>
        )}
      </Modal>
    </>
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

// Backward-compatible alias used by the payment-approvals module.
export { PlatformSubscriptionsPage as PlatformSubscriptionPaymentsPage };