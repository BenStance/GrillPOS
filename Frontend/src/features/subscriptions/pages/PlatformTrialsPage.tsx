import { SortableTable } from "@/components/common/SortableTable";
import { createId } from "@/lib/random-id";
// /features/platform/pages/PlatformTrialsPage.tsx
import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "@/app/providers/LanguageProvider";
import {
  AlertTriangle,
  Building2,
  CalendarClock,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Clock3,
  Eye,
  Gift,
  Hash,
  Mail,
  Phone,
  RefreshCw,
  Search,
  ShieldCheck,
  Sliders,
  Sparkles,
  TimerOff,
  User,
  X,
  XCircle,
  Info,
  Save,
  Calendar,
  CreditCard,
  Users,
} from "lucide-react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { EmptyState } from "@/components/common/EmptyState";
import { LoadingScreen } from "@/components/common/LoadingScreen";
import { PageHeader } from "@/components/common/PageHeader";
import { useDebounce } from "@/hooks/useDebounce";
import { useTheme } from "@/app/providers/ThemeProvider";
import {
  subscriptionsApi,
  subscriptionKeys,
  type BillingCycle,
  type PlatformTrial,
  type PublicPlan,
} from "@/features/subscriptions/api/subscriptions.api";
import type { ApiError } from "@/types/api.types";

// ============================================================================
// HELPERS
// ============================================================================

const PAGE_SIZE_OPTIONS = [10, 20, 50, 100];

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-TZ", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat("en-TZ", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

function ownerName(trial: PlatformTrial) {
  if (!trial.owner) return "—";
  return `${trial.owner.firstName} ${trial.owner.lastName}`.trim();
}

function urgency(days: number) {
  if (days <= 3)
    return {
      label: "Ending soon",
      color: "#B22222",
    };
  if (days <= 7)
    return {
      label: "Expiring this week",
      color: "#D4893B",
    };
  return {
    label: "Trial active",
    color: "#2D7D46",
  };
}

// ============================================================================
// MAIN PAGE
// ============================================================================

export default function PlatformTrialsPage() {
  const { t } = useTranslation();
  const { colorPalette } = useTheme();
  const queryClient = useQueryClient();

  const primaryColor = colorPalette?.primary || "#C73A2B";
  const accentColor = colorPalette?.accent || "#D4A843";

  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [search, setSearch] = useState("");
  const [planId, setPlanId] = useState("");
  const [expiryWindow, setExpiryWindow] = useState("");
  const [showFilters, setShowFilters] = useState(false);
  const [selectedTrial, setSelectedTrial] = useState<PlatformTrial | null>(
    null,
  );

  const debouncedSearch = useDebounce(search, 350);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, planId, expiryWindow, limit]);

  const filters = useMemo(
    () => ({
      page,
      limit,
      ...(debouncedSearch.trim() && { search: debouncedSearch.trim() }),
      ...(planId && { planId }),
      ...(expiryWindow && { expiringWithinDays: Number(expiryWindow) }),
    }),
    [page, limit, debouncedSearch, planId, expiryWindow],
  );

  const trialsQuery = useQuery({
    queryKey: subscriptionKeys.platformTrials(filters),
    queryFn: ({ signal }) =>
      subscriptionsApi.platformTrials(filters, { signal }),
    placeholderData: (previous) => previous,
    refetchInterval: 60_000,
  });

  const plansQuery = useQuery({
    queryKey: [...subscriptionKeys.all, "plans"],
    queryFn: ({ signal }) => subscriptionsApi.plans({ signal }),
    staleTime: 5 * 60_000,
  });

  const data = trialsQuery.data?.data;
  const plans = plansQuery.data?.data ?? [];
  const rows = data?.items ?? [];
  const meta = data?.meta;
  const summary = data?.summary;

  const isLoading = trialsQuery.isLoading;
  const isFetching = trialsQuery.isFetching;
  const error = trialsQuery.error as ApiError | null;

  const firstRow =
    meta && meta.total > 0 ? (meta.page - 1) * meta.limit + 1 : 0;
  const lastRow = meta ? Math.min(meta.page * meta.limit, meta.total) : 0;

  const clearFilters = () => {
    setSearch("");
    setPlanId("");
    setExpiryWindow("");
    setPage(1);
  };

  const hasActiveFilters =
    search.trim() !== "" || planId !== "" || expiryWindow !== "";

  const handleRefresh = () => trialsQuery.refetch();
  const handleView = (trial: PlatformTrial) => setSelectedTrial(trial);

  const planOptions = useMemo(
    () => [
      { value: "", label: t("filter.allPlans", "All plans") },
      ...plans.map((plan) => ({ value: plan.id, label: plan.name })),
    ],
    [plans, t],
  );

  const expiryOptions = [
    { value: "", label: t("filter.anyExpiry", "Any expiry date") },
    { value: "3", label: t("filter.ending3", "Ending within 3 days") },
    { value: "7", label: t("filter.ending7", "Ending within 7 days") },
    { value: "14", label: t("filter.ending14", "Ending within 14 days") },
    { value: "30", label: t("filter.ending30", "Ending within 30 days") },
  ];

  if (isLoading && !data) {
    return (
      <LoadingScreen
        fullScreen
        text={t("platform.trials.loading", "Loading trial businesses...")}
      />
    );
  }

  return (
    <div className="space-y-6 pb-10">
      {/* ================================================================
          HEADER
      ================================================================ */}
      <PageHeader
        title={t("platform.trials.title", "Trial Management")}
        subtitle={t(
          "platform.trials.subtitle",
          "Monitor active trials, grant plans directly, or end trial access.",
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
            t("platform.trials.error", "Unable to load trial businesses.")}
        </Alert>
      )}

      {/* ================================================================
          STATS CARDS
      ================================================================ */}
      <motion.section
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="grid gap-3 grid-cols-2 lg:grid-cols-4"
      >
        <StatCard
          label={t("platform.trials.stats.active", "Active Trials")}
          value={summary?.activeTrials ?? 0}
          icon={Building2}
          color={primaryColor}
        />
        <StatCard
          label={t("platform.trials.stats.ending3", "Ending in 3 days")}
          value={summary?.expiringWithin3Days ?? 0}
          icon={AlertTriangle}
          color="#B22222"
        />
        <StatCard
          label={t("platform.trials.stats.ending7", "Ending in 7 days")}
          value={summary?.expiringWithin7Days ?? 0}
          icon={CalendarClock}
          color="#D4893B"
        />
        <StatCard
          label={t("platform.trials.stats.average", "Avg. days remaining")}
          value={`${summary?.averageDaysRemaining ?? 0}d`}
          icon={Clock3}
          color="#2D7D46"
        />
      </motion.section>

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
                "platform.trials.searchPlaceholder",
                "Search business, owner, email, or plan...",
              )}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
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

        {showFilters && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="border-t border-border px-4 py-4 overflow-hidden"
          >
            <div className="flex flex-wrap gap-4 items-center">
              {/* Plan filter */}
              <div className="flex items-center gap-2">
                <Gift className="h-4 w-4 text-muted-foreground" />
                <span className="text-xs font-medium text-muted-foreground">
                  {t("filter.plan", "Plan")}:
                </span>
                <div className="flex flex-wrap items-center gap-1 p-0.5 rounded-lg border border-border bg-background">
                  {planOptions.map((option) => (
                    <button
                      key={option.value || "all"}
                      onClick={() => setPlanId(option.value)}
                      className={`px-3 py-1 text-xs font-medium rounded-md transition-all ${
                        planId === option.value
                          ? "bg-primary text-primary-foreground shadow-sm"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Expiry filter */}
              <div className="flex items-center gap-2">
                <CalendarClock className="h-4 w-4 text-muted-foreground" />
                <span className="text-xs font-medium text-muted-foreground">
                  {t("filter.expiry", "Expiry")}:
                </span>
                <div className="flex flex-wrap items-center gap-1 p-0.5 rounded-lg border border-border bg-background">
                  {expiryOptions.map((option) => (
                    <button
                      key={option.value || "any"}
                      onClick={() => setExpiryWindow(option.value)}
                      className={`px-3 py-1 text-xs font-medium rounded-md transition-all ${
                        expiryWindow === option.value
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
      </motion.div>

      {/* ================================================================
          MAIN CONTENT
      ================================================================ */}
      {rows.length === 0 && !isLoading ? (
        <Card>
          <EmptyState
            icon={<Sparkles className="h-12 w-12" />}
            title={
              hasActiveFilters
                ? t("platform.trials.noResults", "No matching trials")
                : t("platform.trials.empty", "No active trials found")
            }
            description={
              hasActiveFilters
                ? t(
                    "platform.trials.noResultsDesc",
                    "Try adjusting your filters to find what you're looking for.",
                  )
                : t(
                    "platform.trials.emptyDesc",
                    "Approve a new business or adjust the filters to see trials.",
                  )
            }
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
                        {t("platform.trials.table.business", "Business")}
                      </th>
                      <th className="text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide px-5 py-3.5">
                        {t("platform.trials.table.owner", "Owner")}
                      </th>
                      <th className="text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide px-5 py-3.5">
                        {t("platform.trials.table.plan", "Trial Plan")}
                      </th>
                      <th className="text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide px-5 py-3.5">
                        {t("platform.trials.table.dates", "Trial Dates")}
                      </th>
                      <th className="text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide px-5 py-3.5">
                        {t("platform.trials.table.remaining", "Remaining")}
                      </th>
                      <th className="text-right text-xs font-semibold text-muted-foreground uppercase tracking-wide px-5 py-3.5">
                        {t("platform.trials.table.actions", "Actions")}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((trial, idx) => {
                      const state = urgency(trial.daysRemaining);
                      return (
                        <motion.tr
                          key={trial.id}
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
                                  {trial.businessName}
                                </p>
                                <p className="text-[11px] text-muted-foreground truncate font-mono">
                                  {trial.businessCode}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="px-5 py-4">
                            {trial.owner ? (
                              <div className="min-w-0">
                                <p className="text-sm font-medium text-foreground truncate max-w-[160px]">
                                  {ownerName(trial)}
                                </p>
                                <p className="text-[11px] text-muted-foreground truncate max-w-[160px]">
                                  {trial.owner.email}
                                </p>
                              </div>
                            ) : (
                              <span className="text-xs text-muted-foreground">
                                —
                              </span>
                            )}
                          </td>
                          <td className="px-5 py-4">
                            <div>
                              <p className="text-sm font-medium text-foreground truncate max-w-[160px]">
                                {trial.planName}
                              </p>
                              <p className="text-[11px] text-muted-foreground">
                                {trial.billingCycle === "MONTHLY"
                                  ? t("billing.monthly", "Monthly")
                                  : t("billing.annual", "Annual")}
                              </p>
                            </div>
                          </td>
                          <td className="px-5 py-4">
                            <div className="text-xs text-muted-foreground whitespace-nowrap">
                              <p>{formatDate(trial.trialStartedAt)}</p>
                              <p>→ {formatDate(trial.trialEndsAt)}</p>
                            </div>
                          </td>
                          <td className="px-5 py-4">
                            <span
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium whitespace-nowrap"
                              style={{
                                background: `${state.color}15`,
                                color: state.color,
                              }}
                            >
                              <Clock3 className="h-3 w-3" />
                              {trial.daysRemaining}d · {state.label}
                            </span>
                          </td>
                          <td className="px-5 py-4 text-right">
                            <div className="flex items-center justify-end gap-1">
                              <ActionButton
                                icon={Eye}
                                label={t("common.view", "View")}
                                onClick={() => handleView(trial)}
                                tooltip={t("common.view", "View")}
                              />
                              <ActionButton
                                icon={CheckCircle2}
                                label={t("common.approve", "Grant Plan")}
                                onClick={() => handleView(trial)}
                                tooltip={t("common.approve", "Grant Plan")}
                                color="#2D7D46"
                              />
                              <ActionButton
                                icon={TimerOff}
                                label={t("common.end", "End")}
                                onClick={() => handleView(trial)}
                                tooltip={t("common.end", "End Trial")}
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
            {rows.map((trial, idx) => {
              const state = urgency(trial.daysRemaining);
              return (
                <motion.div
                  key={trial.id}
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
                            {trial.businessName}
                          </p>
                          <p className="text-[11px] text-muted-foreground truncate font-mono">
                            {trial.businessCode}
                          </p>
                        </div>
                      </div>
                      <span
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium flex-shrink-0 whitespace-nowrap"
                        style={{
                          background: `${state.color}15`,
                          color: state.color,
                        }}
                      >
                        <Clock3 className="h-3 w-3" />
                        {trial.daysRemaining}d
                      </span>
                    </div>

                    {trial.owner && (
                      <div className="space-y-1 mb-3 pb-3 border-b border-border">
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                          <Users className="h-3 w-3 flex-shrink-0" />
                          <span className="truncate">{ownerName(trial)}</span>
                        </div>
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                          <Mail className="h-3 w-3 flex-shrink-0" />
                          <span className="truncate">{trial.owner.email}</span>
                        </div>
                      </div>
                    )}

                    <div className="mb-3">
                      <p className="text-xs text-muted-foreground truncate">
                        <span className="font-medium text-foreground">
                          {trial.planName}
                        </span>{" "}
                        ·{" "}
                        {trial.billingCycle === "MONTHLY"
                          ? t("billing.monthly", "Monthly")
                          : t("billing.annual", "Annual")}
                      </p>
                      <p className="text-[10px] text-muted-foreground mt-0.5">
                        {formatDate(trial.trialStartedAt)} →{" "}
                        {formatDate(trial.trialEndsAt)}
                      </p>
                    </div>

                    <div className="grid grid-cols-3 gap-2 pt-3 border-t border-border">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleView(trial)}
                        fullWidth
                      >
                        <Eye className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleView(trial)}
                        fullWidth
                        style={{ color: "#2D7D46" }}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleView(trial)}
                        fullWidth
                        className="!border-destructive/30 !text-destructive hover:!bg-destructive/5"
                      >
                        <TimerOff className="h-3.5 w-3.5" />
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
                  {t("pagination.showing", "Showing")}{" "}
                  <span className="font-semibold text-foreground">
                    {firstRow}-{lastRow}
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
          TRIAL MANAGEMENT MODAL
      ================================================================ */}
      <TrialManagementModal
        trial={selectedTrial}
        plans={plans}
        onClose={() => setSelectedTrial(null)}
        onChanged={async () => {
          setSelectedTrial(null);
          await queryClient.invalidateQueries({
            queryKey: subscriptionKeys.all,
          });
          trialsQuery.refetch();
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
// STAT CARD
// ============================================================================

interface StatCardProps {
  label: string;
  value: number | string;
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
// TRIAL MANAGEMENT MODAL
// ============================================================================

interface TrialManagementModalProps {
  trial: PlatformTrial | null;
  plans: PublicPlan[];
  onClose: () => void;
  onChanged: () => Promise<void>;
  primaryColor: string;
  accentColor: string;
}

function TrialManagementModal({
  trial,
  plans,
  onClose,
  onChanged,
  primaryColor,
  accentColor,
}: TrialManagementModalProps) {
  const { t } = useTranslation();
  const { showToast } = useToast();

  const [planId, setPlanId] = useState("");
  const [billingCycle, setBillingCycle] = useState<BillingCycle>("MONTHLY");
  const [grantReason, setGrantReason] = useState("");
  const [endReason, setEndReason] = useState("");
  const [showEndConfirmation, setShowEndConfirmation] = useState(false);

  useEffect(() => {
    setPlanId(trial?.planId ?? plans[0]?.id ?? "");
    setBillingCycle(trial?.billingCycle ?? "MONTHLY");
    setGrantReason("");
    setEndReason("");
    setShowEndConfirmation(false);
  }, [trial, plans]);

  const grantMutation = useMutation({
    mutationFn: () =>
      subscriptionsApi.grantTrialPlan(
        trial!.id,
        { planId, billingCycle, reason: grantReason.trim() },
        { idempotencyKey: createId() },
      ),
    onSuccess: async () => {
      showToast(
        t("platform.trials.grantSuccess", "Plan granted successfully"),
        "success",
      );
      await onChanged();
    },
    onError: (error: ApiError) =>
      showToast(
        error.message ||
          t("platform.trials.grantError", "Unable to grant plan"),
        "error",
      ),
  });

  const endMutation = useMutation({
    mutationFn: () =>
      subscriptionsApi.endTrial(trial!.id, endReason.trim(), {
        idempotencyKey: createId(),
      }),
    onSuccess: async () => {
      showToast(
        t("platform.trials.endSuccess", "Trial access ended"),
        "success",
      );
      await onChanged();
    },
    onError: (error: ApiError) =>
      showToast(
        error.message || t("platform.trials.endError", "Unable to end trial"),
        "error",
      ),
  });

  if (!trial) return null;

  const busy = grantMutation.isPending || endMutation.isPending;
  const selectedPlan = plans.find((p) => p.id === planId);
  const state = urgency(trial.daysRemaining);

  return (
    <Modal
      isOpen={!!trial}
      onClose={onClose}
      title={t("platform.trials.manageTitle", "Manage Trial Business")}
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
            <Building2 className="h-7 w-7" />
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="text-lg font-bold text-foreground truncate">
              {trial.businessName}
            </h3>
            <div className="flex items-center gap-2 mt-1 flex-wrap">
              <span className="font-mono text-xs text-muted-foreground">
                {trial.businessCode}
              </span>
              <span
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium"
                style={{
                  background: `${state.color}15`,
                  color: state.color,
                }}
              >
                <Clock3 className="h-3 w-3" />
                {trial.daysRemaining}d · {state.label}
              </span>
            </div>
          </div>
        </div>

        {/* ============== TRIAL DETAILS GRID ============== */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <InfoRow
            label={t("platform.trials.fields.owner", "Business Owner")}
            value={ownerName(trial)}
            secondary={trial.owner?.email ?? "—"}
            icon={User}
          />
          <InfoRow
            label={t("platform.trials.fields.businessEmail", "Business Email")}
            value={trial.businessEmail ?? "—"}
            icon={Mail}
          />
          <InfoRow
            label={t("platform.trials.fields.plan", "Trial Plan")}
            value={trial.planName}
            secondary={
              trial.billingCycle === "MONTHLY"
                ? t("billing.monthly", "Monthly")
                : t("billing.annual", "Annual")
            }
            icon={Gift}
          />
          <InfoRow
            label={t("platform.trials.fields.started", "Trial Started")}
            value={formatDate(trial.trialStartedAt)}
            icon={Calendar}
          />
          <InfoRow
            label={t("platform.trials.fields.ends", "Trial Ends")}
            value={formatDate(trial.trialEndsAt)}
            icon={CalendarClock}
          />
          {trial.gracePeriodEndsAt && (
            <InfoRow
              label={t("platform.trials.fields.grace", "Grace Period Ends")}
              value={formatDate(trial.gracePeriodEndsAt)}
              icon={Clock3}
            />
          )}
        </div>

        {/* ============== ACTIONS GRID ============== */}
        <div className="grid gap-5 lg:grid-cols-2">
          {/* GRANT PLAN */}
          <div className="rounded-xl border border-success/25 bg-success/5 p-4 space-y-4">
            <div className="flex gap-3">
              <ShieldCheck className="h-5 w-5 text-success flex-shrink-0 mt-0.5" />
              <div>
                <h4 className="font-semibold text-foreground">
                  {t("platform.trials.grantTitle", "Grant a plan directly")}
                </h4>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {t(
                    "platform.trials.grantDesc",
                    "Ends the trial and activates the selected plan immediately.",
                  )}
                </p>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-foreground mb-1.5">
                  {t("platform.trials.fields.planLabel", "Plan")}
                </label>
                <select
                  value={planId}
                  onChange={(e) => setPlanId(e.target.value)}
                  className="block h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-colors"
                >
                  <option value="">
                    {t("platform.trials.selectPlan", "Select plan")}
                  </option>
                  {plans.map((plan) => (
                    <option key={plan.id} value={plan.id}>
                      {plan.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-foreground mb-1.5">
                  {t("platform.trials.fields.billing", "Billing cycle")}
                </label>
                <select
                  value={billingCycle}
                  onChange={(e) =>
                    setBillingCycle(e.target.value as BillingCycle)
                  }
                  className="block h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-colors"
                >
                  <option value="MONTHLY">
                    {t("billing.monthly", "Monthly")}
                  </option>
                  <option value="ANNUAL">
                    {t("billing.annual", "Annual")}
                  </option>
                </select>
              </div>
            </div>

            {selectedPlan && (
              <div className="flex items-center gap-2 p-3 rounded-lg bg-background/70 border border-border text-xs">
                <CreditCard className="h-3.5 w-3.5 text-muted-foreground" />
                <span className="text-muted-foreground">
                  {t("platform.trials.selected", "Selected")}:{" "}
                  <strong className="text-foreground">
                    {selectedPlan.name}
                  </strong>{" "}
                  · TZS{" "}
                  {Number(
                    billingCycle === "MONTHLY"
                      ? selectedPlan.monthlyPrice
                      : selectedPlan.annualPrice,
                  ).toLocaleString("en-TZ")}
                </span>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-foreground mb-1.5">
                {t(
                  "platform.trials.fields.grantReason",
                  "Administrative reason",
                )}{" "}
                <span className="text-destructive">*</span>
              </label>
              <textarea
                value={grantReason}
                onChange={(e) => setGrantReason(e.target.value)}
                placeholder={t(
                  "platform.trials.grantReasonPlaceholder",
                  "Explain why this plan is being granted...",
                )}
                rows={2}
                className="w-full rounded-lg border border-input bg-background px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-all resize-none"
                disabled={busy}
                maxLength={500}
              />
              <p className="text-[10px] text-muted-foreground mt-1">
                {grantReason.length}/500 ·{" "}
                {t("common.min5chars", "Min 5 characters")}
              </p>
            </div>

            <Button
              variant="success"
              fullWidth
              isLoading={grantMutation.isPending}
              disabled={busy || !planId || grantReason.trim().length < 5}
              onClick={() => grantMutation.mutate()}
            >
              <CheckCircle2 className="h-4 w-4" />
              <span className="ml-1.5">
                {t("platform.trials.grantBtn", "Grant and activate plan")}
              </span>
            </Button>
          </div>

          {/* END TRIAL */}
          <div className="rounded-xl border border-destructive/25 bg-destructive/5 p-4 space-y-4">
            <div className="flex gap-3">
              <TimerOff className="h-5 w-5 text-destructive flex-shrink-0 mt-0.5" />
              <div>
                <h4 className="font-semibold text-foreground">
                  {t("platform.trials.endTitle", "End trial or grace access")}
                </h4>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {t(
                    "platform.trials.endDesc",
                    "Access is stopped immediately and the owner must select a subscription to continue.",
                  )}
                </p>
              </div>
            </div>

            {!showEndConfirmation ? (
              <Button
                variant="danger"
                fullWidth
                disabled={busy}
                onClick={() => setShowEndConfirmation(true)}
              >
                <TimerOff className="h-4 w-4" />
                <span className="ml-1.5">
                  {t("platform.trials.endBtn", "End access now")}
                </span>
              </Button>
            ) : (
              <div className="space-y-3 rounded-lg border border-destructive/25 bg-background/70 p-3">
                <div className="flex gap-2">
                  <AlertTriangle className="h-4 w-4 text-destructive flex-shrink-0 mt-0.5" />
                  <p className="text-xs text-destructive">
                    {t(
                      "platform.trials.endWarning",
                      "This action takes effect immediately and is recorded in the audit log.",
                    )}
                  </p>
                </div>
                <div>
                  <label className="block text-xs font-medium text-foreground mb-1.5">
                    {t(
                      "platform.trials.fields.endReason",
                      "Reason for ending access",
                    )}{" "}
                    <span className="text-destructive">*</span>
                  </label>
                  <textarea
                    value={endReason}
                    onChange={(e) => setEndReason(e.target.value)}
                    placeholder={t(
                      "platform.trials.endReasonPlaceholder",
                      "Required, at least 5 characters",
                    )}
                    rows={2}
                    className="w-full rounded-lg border border-input bg-background px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-destructive focus:border-transparent transition-all resize-none"
                    disabled={busy}
                    maxLength={500}
                  />
                </div>
                <div className="flex gap-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    fullWidth
                    disabled={busy}
                    onClick={() => {
                      setShowEndConfirmation(false);
                      setEndReason("");
                    }}
                  >
                    {t("common.cancel", "Cancel")}
                  </Button>
                  <Button
                    variant="danger"
                    size="sm"
                    fullWidth
                    isLoading={endMutation.isPending}
                    disabled={busy || endReason.trim().length < 5}
                    onClick={() => endMutation.mutate()}
                  >
                    {t("platform.trials.confirmEnd", "Confirm end")}
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* ============== CLOSE ============== */}
        <div className="pt-4 border-t border-border flex justify-end">
          <Button variant="outline" onClick={onClose} disabled={busy}>
            {t("common.close", "Close")}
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
  secondary?: string;
  icon: React.ComponentType<{ className?: string }>;
}

function InfoRow({ label, value, secondary, icon: Icon }: InfoRowProps) {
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
        {secondary && (
          <p className="text-[11px] text-muted-foreground truncate mt-0.5">
            {secondary}
          </p>
        )}
      </div>
    </div>
  );
}
