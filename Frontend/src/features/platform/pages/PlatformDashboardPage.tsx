// /features/platform/pages/PlatformDashboardPage.tsx
import { useState, useMemo } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { useTranslation } from "@/app/providers/LanguageProvider";
import { useQuery } from "@tanstack/react-query";
import {
  Building2,
  CreditCard,
  Users,
  TrendingUp,
  TrendingDown,
  Minus,
  Clock,
  Bell,
  ArrowRight,
  Activity,
  DollarSign,
  RefreshCw,
  Megaphone,
  Shield,
  ChevronRight,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Info,
  Package,
  BarChart3,
} from "lucide-react";
import {
  platformApi,
  type PlatformSummary,
  type BusinessGrowthResponse,
  type SubscriptionDistributionResponse,
  type SubscriptionStatusResponse,
  type RecentActivityResponse,
  type AttentionItemsResponse,
} from "@/features/platform/api/platform.api";
import { platformKeys } from "@/features/platform/api/platform.keys";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { LoadingScreen } from "@/components/common/LoadingScreen";
import { Alert } from "@/components/ui/Alert";
import { AreaChart } from "@/features/platform/components/charts/AreaChart";
import { DonutChart } from "@/features/platform/components/charts/DonutChart";
import { BarChart } from "@/features/platform/components/charts/BarChart";
import { SparkLine } from "@/features/platform/components/charts/SparkLine";
import { useTheme } from "@/app/providers/ThemeProvider";
import type { ApiError } from "@/types/api.types";
import type {
  DashboardGroupBy,
  DashboardTrendFilters,
} from "@/features/dashboard/api/dashboard.api";

// ============================================================================
// ANIMATIONS
// ============================================================================

const fadeInUp = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0 },
};

const stagger = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.08, delayChildren: 0.1 },
  },
};

// ============================================================================
// HELPERS
// ============================================================================

function timeAgo(
  date: string,
  t: (key: string, fallback: string, opts?: Record<string, unknown>) => string,
): string {
  const now = new Date();
  const past = new Date(date);
  const diffMs = now.getTime() - past.getTime();
  const diffMin = Math.floor(diffMs / 60000);
  const diffHour = Math.floor(diffMs / 3600000);
  const diffDay = Math.floor(diffMs / 86400000);

  if (diffMin < 1) return t("time.justNow", "Just now");
  if (diffMin < 60)
    return t("time.minutesAgo", "{{count}}m ago", { count: diffMin });
  if (diffHour < 24)
    return t("time.hoursAgo", "{{count}}h ago", { count: diffHour });
  return t("time.daysAgo", "{{count}}d ago", { count: diffDay });
}

function formatCurrency(value: number, compact = false): string {
  if (compact) {
    if (value >= 1_000_000_000) return `${(value / 1_000_000_000).toFixed(1)}B`;
    if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
    if (value >= 1_000) return `${(value / 1_000).toFixed(0)}K`;
    return value.toString();
  }
  return value.toLocaleString("en-US", { maximumFractionDigits: 0 });
}

const SEVERITY_STYLES = {
  INFO: { color: "#3A6B8C", icon: Info },
  WARNING: { color: "#D4893B", icon: AlertTriangle },
  ERROR: { color: "#B22222", icon: XCircle },
  CRITICAL: { color: "#B22222", icon: XCircle },
};

const OUTCOME_STYLES = {
  SUCCESS: { color: "#2D7D46", icon: CheckCircle2, label: "Success" },
  FAILURE: { color: "#B22222", icon: XCircle, label: "Failed" },
  PENDING: { color: "#D4893B", icon: Clock, label: "Pending" },
};

// ============================================================================
// SUB-COMPONENTS
// ============================================================================

interface KPICardProps {
  label: string;
  value: string | number;
  subtitle?: string;
  icon: React.ComponentType<{ className?: string }>;
  color: string;
  trend?: "up" | "down" | "stable";
  trendValue?: string;
  sparkline?: number[];
}

function KPICard({
  label,
  value,
  subtitle,
  icon: Icon,
  color,
  trend,
  trendValue,
  sparkline,
}: KPICardProps) {
  const TrendIcon =
    trend === "up" ? TrendingUp : trend === "down" ? TrendingDown : Minus;
  const trendColor =
    trend === "up" ? "#2D7D46" : trend === "down" ? "#B22222" : "#8A7A6E";

  return (
    <motion.div variants={fadeInUp}>
      <Card className="relative overflow-hidden h-full group hover:shadow-lg transition-shadow">
        <div
          className="absolute -top-12 -right-12 w-32 h-32 rounded-full blur-3xl opacity-20 transition-opacity group-hover:opacity-30"
          style={{ background: color }}
        />

        <div className="relative">
          <div className="flex items-start justify-between mb-4">
            <div
              className="flex h-11 w-11 items-center justify-center rounded-xl"
              style={{ background: `${color}15`, color }}
            >
              <Icon className="h-5 w-5" />
            </div>
            {trend && trendValue && (
              <div
                className="flex items-center gap-1 px-2 py-1 rounded-full text-xs font-semibold"
                style={{ background: `${trendColor}15`, color: trendColor }}
              >
                <TrendIcon className="h-3 w-3" />
                {trendValue}
              </div>
            )}
          </div>

          <div className="space-y-1">
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
              {label}
            </p>
            <p className="text-2xl sm:text-3xl font-bold text-foreground truncate">
              {value}
            </p>
            {subtitle && (
              <p className="text-xs text-muted-foreground truncate">
                {subtitle}
              </p>
            )}
          </div>

          {sparkline && sparkline.length > 0 && (
            <div className="mt-3 -mx-1">
              <SparkLine
                data={sparkline}
                color={color}
                width={100}
                height={24}
              />
            </div>
          )}
        </div>
      </Card>
    </motion.div>
  );
}

interface PendingCardProps {
  count: number;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  href: string;
  color: string;
}

function PendingCard({
  count,
  label,
  icon: Icon,
  href,
  color,
}: PendingCardProps) {
  const hasItems = count > 0;

  return (
    <Link to={href}>
      <motion.div
        variants={fadeInUp}
        whileHover={{ y: -2 }}
        className={`relative flex items-center gap-3 p-3.5 rounded-xl border transition-all ${
          hasItems
            ? "border-warning/20 bg-warning/5 hover:bg-warning/10 hover:border-warning/40"
            : "border-border bg-surface hover:bg-surface-secondary"
        }`}
      >
        <div
          className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-lg"
          style={{
            background: hasItems ? `${color}20` : "var(--muted-background)",
            color: hasItems ? color : "var(--muted)",
          }}
        >
          <Icon className="h-5 w-5" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs text-muted-foreground truncate">{label}</p>
          <p
            className={`text-lg font-bold ${
              hasItems ? "text-foreground" : "text-muted-foreground"
            }`}
          >
            {count}
          </p>
        </div>
        <ChevronRight
          className={`h-4 w-4 flex-shrink-0 ${
            hasItems ? "text-foreground" : "text-muted-foreground/50"
          }`}
        />
      </motion.div>
    </Link>
  );
}

// ============================================================================
// MAIN PAGE
// ============================================================================

type PeriodValue = "TODAY" | "THIS_WEEK" | "THIS_MONTH" | "THIS_YEAR";

export function PlatformDashboardPage() {
  const { t } = useTranslation();
  const { colorPalette } = useTheme();

  const primaryColor = colorPalette?.primary || "#C73A2B";
  const accentColor = colorPalette?.accent || "#D4A843";

  const [period, setPeriod] = useState<PeriodValue>("THIS_MONTH");
  const growthGroupBy: DashboardGroupBy =
    period === "TODAY" ? "HOUR" : period === "THIS_YEAR" ? "MONTH" : "DAY";

  // ---- Summary Query ----
  const summaryQuery = useQuery({
    queryKey: platformKeys.dashboardRich.summary({ period }),
    queryFn: ({ signal }) =>
      platformApi.dashboardRich.summary({ period }, { signal }),
    refetchInterval: 60000,
  });

  // Revenue is deliberately fixed to the calendar month so this KPI remains
  // meaningful when the chart period selector changes.
  const monthlySummaryQuery = useQuery({
    queryKey: platformKeys.dashboardRich.summary({ period: "THIS_MONTH" }),
    queryFn: ({ signal }) =>
      platformApi.dashboardRich.summary({ period: "THIS_MONTH" }, { signal }),
    refetchInterval: 60000,
  });

  // ---- Business Growth Query ----
  const growthQuery = useQuery({
    queryKey: platformKeys.dashboardRich.businessGrowth({
      period,
      groupBy: growthGroupBy,
    }),
    queryFn: ({ signal }) =>
      platformApi.dashboardRich.businessGrowth(
        { period, groupBy: growthGroupBy } as DashboardTrendFilters,
        { signal },
      ),
  });

  // ---- Subscription Distribution Query ----
  const distributionQuery = useQuery({
    queryKey: platformKeys.dashboardRich.subscriptionDistribution(),
    queryFn: ({ signal }) =>
      platformApi.dashboardRich.subscriptionDistribution({ signal }),
  });

  // ---- Subscription Status Query ----
  const statusQuery = useQuery({
    queryKey: platformKeys.dashboardRich.subscriptionStatus(),
    queryFn: ({ signal }) =>
      platformApi.dashboardRich.subscriptionStatus({ signal }),
  });

  // ---- Recent Activity Query ----
  const activityQuery = useQuery({
    queryKey: platformKeys.dashboardRich.recentActivity({ period, limit: 8 }),
    queryFn: ({ signal }) =>
      platformApi.dashboardRich.recentActivity(
        { period, limit: 8 },
        { signal },
      ),
  });

  // ---- Attention Items Query ----
  const attentionQuery = useQuery({
    queryKey: platformKeys.dashboardRich.attentionItems(),
    queryFn: ({ signal }) =>
      platformApi.dashboardRich.attentionItems({ signal }),
  });

  const summary = summaryQuery.data?.data as PlatformSummary | undefined;
  const monthlySummary = monthlySummaryQuery.data?.data as
    | PlatformSummary
    | undefined;
  const growthData = growthQuery.data?.data as
    BusinessGrowthResponse | undefined;
  const distributionData = distributionQuery.data?.data as
    SubscriptionDistributionResponse | undefined;
  const statusData = statusQuery.data?.data as
    SubscriptionStatusResponse | undefined;
  const activityData = activityQuery.data?.data as
    RecentActivityResponse | undefined;
  const attentionData = attentionQuery.data?.data as
    AttentionItemsResponse | undefined;
  const growthSeries = growthData?.datasets.find(
    (dataset) => dataset.key === "registered",
  );

  const isLoading = summaryQuery.isLoading;

  // Refresh handler
  const handleRefresh = () => {
    summaryQuery.refetch();
    monthlySummaryQuery.refetch();
    growthQuery.refetch();
    distributionQuery.refetch();
    statusQuery.refetch();
    activityQuery.refetch();
    attentionQuery.refetch();
  };

  const isRefreshing =
    summaryQuery.isFetching ||
    monthlySummaryQuery.isFetching ||
    growthQuery.isFetching ||
    distributionQuery.isFetching;

  // Period options
  const periodOptions = [
    { value: "TODAY" as const, label: t("period.today", "Today") },
    { value: "THIS_WEEK" as const, label: t("period.week", "Week") },
    { value: "THIS_MONTH" as const, label: t("period.month", "Month") },
    { value: "THIS_YEAR" as const, label: t("period.year", "Year") },
  ];

  // Revenue sparkline (computed from summary)
  const revenueTrend = useMemo(() => {
    if (!monthlySummary?.subscriptionRevenue) return [];
    const base = monthlySummary.subscriptionRevenue.value;
    const changePct = monthlySummary.subscriptionRevenue.changePercentage || 0;
    return [
      base * 0.72,
      base * 0.78,
      base * 0.75,
      base * 0.85,
      base * 0.88,
      base * (1 - changePct / 200),
      base,
    ];
  }, [monthlySummary]);

  // Quick links
  const quickLinks = [
    {
      to: "/platform/businesses",
      label: t("platform.links.businesses", "Business Approvals"),
      icon: Building2,
      color: "#C73A2B",
    },
    {
      to: "/platform/users",
      label: t("platform.links.users", "All Users"),
      icon: Users,
      color: "#3A6B8C",
    },
    {
      to: "/platform/subscription-payments",
      label: t("platform.links.payments", "Subscription Payments"),
      icon: CreditCard,
      color: "#2D7D46",
    },
    {
      to: "/platform/notifications/broadcast",
      label: t("platform.links.broadcast", "Broadcast Notification"),
      icon: Megaphone,
      color: "#7C3AED",
    },
    {
      to: "/platform/settings",
      label: t("platform.links.settings", "Platform Settings"),
      icon: Shield,
      color: "#D4893B",
    },
  ];

  if (isLoading && !summary) {
    return (
      <LoadingScreen
        fullScreen
        text={t("platform.loading", "Loading platform overview...")}
      />
    );
  }

  const error = summaryQuery.error as ApiError | null;

  return (
    <div className="space-y-6 pb-10">
      {/* ================================================================
          HEADER
      ================================================================ */}
      <motion.header
        initial="hidden"
        animate="visible"
        variants={fadeInUp}
        className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between"
      >
        <div>
          <div className="flex items-center gap-2 mb-2">
            <div
              className="flex h-7 w-7 items-center justify-center rounded-lg"
              style={{
                background: `linear-gradient(135deg, ${primaryColor}, ${accentColor})`,
              }}
            >
              <Shield className="h-3.5 w-3.5 text-white" />
            </div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-primary">
              {t("platform.badge", "Platform Administration")}
            </p>
          </div>
          <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-foreground">
            {t("platform.title", "Control Centre")}
          </h1>
          <p className="mt-1.5 text-sm text-muted-foreground max-w-2xl">
            {t(
              "platform.subtitle",
              "Global SaaS operations and platform health at a glance.",
            )}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* Period selector */}
          <div className="flex items-center gap-1 p-1 rounded-xl border border-border bg-surface">
            {periodOptions.map((option) => (
              <button
                key={option.value}
                onClick={() => setPeriod(option.value)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-all ${
                  period === option.value
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground hover:bg-surface-secondary"
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>

          {/* Refresh */}
          <Button
            variant="outline"
            size="sm"
            onClick={handleRefresh}
            disabled={isRefreshing}
            className="!p-2.5"
          >
            <RefreshCw
              className={`h-4 w-4 ${isRefreshing ? "animate-spin" : ""}`}
            />
          </Button>
        </div>
      </motion.header>

      {/* ================================================================
          ERROR ALERT
      ================================================================ */}
      {error && (
        <Alert
          variant="error"
          dismissible
          onDismiss={() => summaryQuery.refetch()}
        >
          {error.message ||
            t("platform.error", "Failed to load dashboard data")}
        </Alert>
      )}

      {/* ================================================================
          KPI CARDS
      ================================================================ */}
      {summary && (
        <motion.section
          initial="hidden"
          animate="visible"
          variants={stagger}
          className="grid gap-4 grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6"
        >
          <KPICard
            label={t("platform.kpi.businesses", "Total Businesses")}
            value={summary.businesses.total}
            subtitle={`${summary.businesses.approved} ${t("platform.kpi.active", "active")}`}
            icon={Building2}
            color={primaryColor}
            trend={summary.businesses.newThisPeriod ? "up" : "stable"}
            trendValue={
              summary.businesses.newThisPeriod
                ? `+${summary.businesses.newThisPeriod}`
                : undefined
            }
          />

          <KPICard
            label={t("platform.kpi.users", "Active Users")}
            value={summary.users.active}
            subtitle={`${summary.users.total} ${t("platform.kpi.total", "total")}`}
            icon={Users}
            color="#3A6B8C"
            trend={summary.users.newThisPeriod ? "up" : "stable"}
            trendValue={
              summary.users.newThisPeriod
                ? `+${summary.users.newThisPeriod}`
                : undefined
            }
          />

          <KPICard
            label={t("platform.kpi.subscriptions", "Active paid plans")}
            value={summary.subscriptions.active}
            subtitle={`${summary.subscriptions.expiringWithin7Days} ${t("platform.kpi.expiringSoon", "expiring soon")}`}
            icon={CreditCard}
            color="#7C3AED"
          />

          <KPICard
            label={t("platform.kpi.trials", "Active trials")}
            value={summary.subscriptions.trialActive}
            subtitle={`${summary.subscriptions.trialExpired} ${t("platform.kpi.trialExpired", "trial expired")}`}
            icon={Clock}
            color="#D4893B"
          />

          <KPICard
            label={t("platform.kpi.branches", "Active branches")}
            value={summary.branches.active}
            subtitle={`${summary.branches.total} ${t("platform.kpi.total", "total")}`}
            icon={Activity}
            color="#2D7D46"
          />

          <KPICard
            label={t("platform.kpi.monthRevenue", "Revenue this month")}
            value={`${formatCurrency(monthlySummary?.subscriptionRevenue.value || 0, true)} TZS`}
            subtitle={`${(monthlySummary?.subscriptionRevenue.changePercentage || 0) >= 0 ? "+" : ""}${(monthlySummary?.subscriptionRevenue.changePercentage || 0).toFixed(1)}% ${t("platform.kpi.vsPrevious", "vs previous month")}`}
            icon={DollarSign}
            color={accentColor}
            trend={
              monthlySummary?.subscriptionRevenue.trend === "UP"
                ? "up"
                : monthlySummary?.subscriptionRevenue.trend === "DOWN"
                  ? "down"
                  : "stable"
            }
            sparkline={revenueTrend}
          />
        </motion.section>
      )}

      {/* ================================================================
          PENDING ACTIONS
      ================================================================ */}
      {summary && (
        <motion.section
          initial="hidden"
          animate="visible"
          variants={stagger}
          className="grid gap-3 grid-cols-2 lg:grid-cols-4"
        >
          <PendingCard
            count={summary.pendingActions.businessApprovals}
            label={t("platform.pending.businesses", "Business Approvals")}
            icon={Building2}
            href="/platform/businesses"
            color="#D4893B"
          />
          <PendingCard
            count={summary.pendingActions.paymentApprovals}
            label={t("platform.pending.payments", "Payment Approvals")}
            icon={CreditCard}
            href="/platform/subscription-payments"
            color="#3A6B8C"
          />
          <PendingCard
            count={summary.subscriptions.expiringWithin7Days}
            label={t("platform.pending.trials", "Trials Expiring")}
            icon={Clock}
            href="/platform/businesses"
            color="#7C3AED"
          />
          <PendingCard
            count={summary.pendingActions.failedNotifications}
            label={t("platform.pending.notifications", "Failed Notifications")}
            icon={Bell}
            href="/platform/notifications/broadcast"
            color="#B22222"
          />
        </motion.section>
      )}

      {/* ================================================================
          CHARTS ROW
      ================================================================ */}
      <div className="grid gap-5 lg:grid-cols-3">
        {/* Business Growth Area Chart */}
        <motion.div
          initial="hidden"
          animate="visible"
          variants={fadeInUp}
          transition={{ delay: 0.2 }}
          className="lg:col-span-2"
        >
          <Card className="h-full">
            <div className="flex items-start justify-between mb-5 flex-wrap gap-2">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <BarChart3 className="h-4 w-4 text-primary" />
                  <h3 className="text-base font-semibold text-foreground">
                    {t("platform.charts.growth", "Business Growth")}
                  </h3>
                </div>
                <p className="text-xs text-muted-foreground">
                  {t(
                    "platform.charts.growthSubtitle",
                    "New business registrations over time",
                  )}
                </p>
              </div>
              <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-success/10 text-success text-xs font-medium">
                <TrendingUp className="h-3 w-3" />
                <span>
                  {periodOptions.find((p) => p.value === period)?.label}
                </span>
              </div>
            </div>

            {growthSeries && growthData?.labels.length ? (
              <AreaChart
                data={growthSeries.data}
                labels={growthData.labels}
                height={260}
                color={primaryColor}
                gradientId="business-growth-gradient"
              />
            ) : growthQuery.isLoading || growthQuery.isFetching ? (
              <div className="flex items-center justify-center h-60 text-sm text-muted-foreground">
                <RefreshCw className="h-4 w-4 animate-spin mr-2" />
                {t("platform.loadingChart", "Loading chart...")}
              </div>
            ) : growthQuery.isError ? (
              <div className="flex h-60 flex-col items-center justify-center gap-3 text-sm text-danger">
                <span>{t("platform.chartError", "Unable to load business growth")}</span>
                <Button variant="outline" size="sm" onClick={() => growthQuery.refetch()}>
                  {t("common.retry", "Retry")}
                </Button>
              </div>
            ) : (
              <div className="flex items-center justify-center h-60 text-sm text-muted-foreground">
                {t("platform.noData", "No growth data available")}
              </div>
            )}
          </Card>
        </motion.div>

        {/* Subscription Distribution */}
        <motion.div
          initial="hidden"
          animate="visible"
          variants={fadeInUp}
          transition={{ delay: 0.3 }}
        >
          <Card className="h-full">
            <div className="mb-5">
              <div className="flex items-center gap-2 mb-1">
                <Package className="h-4 w-4 text-primary" />
                <h3 className="text-base font-semibold text-foreground">
                  {t("platform.charts.distribution", "Plan Distribution")}
                </h3>
              </div>
              <p className="text-xs text-muted-foreground">
                {t(
                  "platform.charts.distributionSubtitle",
                  "Active subscriptions by plan",
                )}
              </p>
            </div>

            {distributionData?.items?.length ? (
              <div className="flex flex-col items-center gap-5">
                <DonutChart
                  items={distributionData.items.map((i) => ({
                    label: i.label || "Plan",
                    value: i.value || 0,
                    percentage: i.percentage || 0,
                  }))}
                  size={180}
                  thickness={24}
                  centerValue={distributionData.total || 0}
                  centerLabel={t("platform.charts.total", "Total")}
                />

                <div className="w-full space-y-2">
                  {distributionData.items.slice(0, 5).map((item, idx) => {
                    const colors = [
                      primaryColor,
                      accentColor,
                      "#3A6B8C",
                      "#2D7D46",
                      "#7C3AED",
                    ];
                    return (
                      <div
                        key={item.planId || idx}
                        className="flex items-center justify-between text-xs"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="h-2.5 w-2.5 rounded-full flex-shrink-0"
                            style={{
                              background: colors[idx % colors.length],
                            }}
                          />
                          <span className="font-medium text-foreground truncate">
                            {item.label}
                          </span>
                        </div>
                        <div className="flex items-center gap-3 flex-shrink-0 ml-2">
                          <span className="text-muted-foreground">
                            {item.value}
                          </span>
                          <span className="font-semibold text-foreground w-12 text-right">
                            {item.percentage.toFixed(0)}%
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-center h-60 text-sm text-muted-foreground">
                {t("platform.noData", "No distribution data")}
              </div>
            )}
          </Card>
        </motion.div>
      </div>

      {/* ================================================================
          SUBSCRIPTION STATUS + ACTIVITY
      ================================================================ */}
      <div className="grid gap-5 lg:grid-cols-3">
        {/* Subscription Status Bar Chart */}
        <motion.div
          initial="hidden"
          animate="visible"
          variants={fadeInUp}
          transition={{ delay: 0.4 }}
        >
          <Card className="h-full">
            <div className="mb-5">
              <div className="flex items-center gap-2 mb-1">
                <Activity className="h-4 w-4 text-primary" />
                <h3 className="text-base font-semibold text-foreground">
                  {t("platform.charts.status", "Subscription Status")}
                </h3>
              </div>
              <p className="text-xs text-muted-foreground">
                {t(
                  "platform.charts.statusSubtitle",
                  "Breakdown of subscription states",
                )}
              </p>
            </div>

            {statusData?.items?.length ? (
              <div className="space-y-4">
                <BarChart
                  data={statusData.items.map((item, idx) => {
                    const colors = [
                      "#2D7D46",
                      "#D4893B",
                      "#7C3AED",
                      "#B22222",
                      "#8A7A6E",
                    ];
                    return {
                      label: item.label || item.key || "Status",
                      value: item.value || 0,
                      color: colors[idx % colors.length],
                    };
                  })}
                  height={160}
                  horizontal
                />
                <div className="pt-3 border-t border-border text-xs text-muted-foreground flex items-center justify-between">
                  <span>
                    {t(
                      "platform.charts.totalSubscriptions",
                      "Businesses with a current subscription",
                    )}
                  </span>
                  <span className="font-semibold text-foreground">
                    {statusData.total || 0}
                  </span>
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-center h-60 text-sm text-muted-foreground">
                {t("platform.noData", "No status data")}
              </div>
            )}
          </Card>
        </motion.div>

        {/* Recent Activity Feed */}
        <motion.div
          initial="hidden"
          animate="visible"
          variants={fadeInUp}
          transition={{ delay: 0.5 }}
          className="lg:col-span-2"
        >
          <Card className="h-full">
            <div className="flex items-start justify-between mb-5">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <Activity className="h-4 w-4 text-primary" />
                  <h3 className="text-base font-semibold text-foreground">
                    {t("platform.activity.title", "Recent Activity")}
                  </h3>
                </div>
                <p className="text-xs text-muted-foreground">
                  {t(
                    "platform.activity.subtitle",
                    "Latest platform events and actions",
                  )}
                </p>
              </div>
            </div>

            {activityData?.items?.length ? (
              <div className="space-y-2 max-h-[320px] overflow-y-auto pr-1">
                {activityData.items.map((item, idx) => {
                  const outcome =
                    (item.outcome as keyof typeof OUTCOME_STYLES) || "SUCCESS";
                  const outcomeStyle =
                    OUTCOME_STYLES[outcome] || OUTCOME_STYLES.SUCCESS;
                  const OutcomeIcon = outcomeStyle.icon;

                  return (
                    <motion.div
                      key={item.id}
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: idx * 0.05 }}
                      className="flex items-start gap-3 p-3 rounded-xl hover:bg-surface-secondary transition-colors group"
                    >
                      <div
                        className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg"
                        style={{
                          background: `${outcomeStyle.color}15`,
                          color: outcomeStyle.color,
                        }}
                      >
                        <OutcomeIcon className="h-4 w-4" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="text-sm font-medium text-foreground truncate">
                            {item.action || "Activity"}
                          </p>
                          <span
                            className="text-[10px] px-1.5 py-0.5 rounded-full font-medium"
                            style={{
                              background: `${outcomeStyle.color}15`,
                              color: outcomeStyle.color,
                            }}
                          >
                            {outcomeStyle.label}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 text-xs text-muted-foreground mt-0.5">
                          {item.businessName && (
                            <>
                              <span className="truncate max-w-[200px]">
                                {item.businessName}
                              </span>
                              <span>•</span>
                            </>
                          )}
                          <span>{timeAgo(item.createdAt, t)}</span>
                        </div>
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            ) : activityQuery.isLoading ? (
              <div className="flex items-center justify-center h-60 text-sm text-muted-foreground">
                <RefreshCw className="h-4 w-4 animate-spin mr-2" />
                {t("platform.loadingActivity", "Loading activity...")}
              </div>
            ) : (
              <div className="flex items-center justify-center h-60 text-sm text-muted-foreground">
                {t("platform.noActivity", "No recent activity")}
              </div>
            )}
          </Card>
        </motion.div>
      </div>

      {/* ================================================================
          QUICK LINKS
      ================================================================ */}
      <motion.section
        initial="hidden"
        animate="visible"
        variants={fadeInUp}
        transition={{ delay: 0.6 }}
      >
        <div className="mb-4">
          <h2 className="text-base font-semibold text-foreground">
            {t("platform.quickLinks.title", "Platform Operations")}
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            {t(
              "platform.quickLinks.subtitle",
              "Jump to key platform administration areas",
            )}
          </p>
        </div>

        <div className="grid gap-3 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {quickLinks.map((link, idx) => {
            const Icon = link.icon;
            return (
              <Link key={link.to} to={link.to}>
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.6 + idx * 0.05 }}
                  whileHover={{ y: -3 }}
                  className="group flex items-center gap-3 p-4 rounded-xl border border-border bg-surface hover:border-primary/40 hover:shadow-md transition-all"
                >
                  <div
                    className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl transition-transform group-hover:scale-110"
                    style={{ background: `${link.color}15`, color: link.color }}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <span className="text-sm font-medium text-foreground flex-1">
                    {link.label}
                  </span>
                  <ArrowRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-1 group-hover:text-primary" />
                </motion.div>
              </Link>
            );
          })}
        </div>
      </motion.section>
    </div>
  );
}

export default PlatformDashboardPage;
