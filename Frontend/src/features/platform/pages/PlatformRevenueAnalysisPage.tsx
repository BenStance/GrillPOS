import { SortableTable } from "@/components/common/SortableTable";
// /features/platform/pages/PlatformRevenueAnalysisPage.tsx
import { useState, useMemo } from "react";
import { motion } from "framer-motion";
import { useTranslation } from "@/app/providers/LanguageProvider";
import { useQuery } from "@tanstack/react-query";
import {
  TrendingUp,
  DollarSign,
  CreditCard,
  RefreshCw,
  Wallet,
  Award,
  ChevronDown,
  Download,
  BarChart3,
  PieChart,
  Calendar,
  Info,
  ArrowUpRight,
  ArrowDownRight,
  Building2,
  CheckCircle2,
} from "lucide-react";
import {
  platformApi,
  type RevenueTrendResponse,
  type RevenueByPlanResponse,
} from "@/features/platform/api/platform.api";
import { platformKeys } from "@/features/platform/api/platform.keys";
import { PageHeader } from "@/components/common/PageHeader";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Alert";
import { LoadingScreen } from "@/components/common/LoadingScreen";
import { MultiLineChart } from "@/features/platform/components/charts/MultiLineChart";
import { DonutChart } from "@/features/platform/components/charts/DonutChart";
import { SparkLine } from "@/features/platform/components/charts/SparkLine";
import { useTheme } from "@/app/providers/ThemeProvider";
import type { ApiError } from "@/types/api.types";
import type { DashboardTrendFilters } from "@/features/dashboard/api/dashboard.api";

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

function formatCurrency(value: number, compact = false): string {
  if (compact) {
    if (value >= 1_000_000_000) return `${(value / 1_000_000_000).toFixed(2)}B`;
    if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(2)}M`;
    if (value >= 1_000) return `${(value / 1_000).toFixed(1)}K`;
    return value.toFixed(0);
  }
  return value.toLocaleString("en-US", { maximumFractionDigits: 0 });
}

function formatFullCurrency(value: number): string {
  return value.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

// ============================================================================
// TYPES
// ============================================================================

type PeriodValue = "THIS_MONTH" | "THIS_YEAR";
type GroupByValue = "DAY" | "WEEK" | "MONTH";

// ============================================================================
// MAIN PAGE
// ============================================================================

export default function PlatformRevenueAnalysisPage() {
  const { t } = useTranslation();
  const { isDark, colorPalette } = useTheme();

  const primaryColor = colorPalette?.primary || "#C73A2B";
  const accentColor = colorPalette?.accent || "#D4A843";

  const [period, setPeriod] = useState<PeriodValue>("THIS_YEAR");
  const [groupBy, setGroupBy] = useState<GroupByValue>("MONTH");
  const [showRecognitionInfo, setShowRecognitionInfo] = useState(false);

  // ---- Revenue Trend Query ----
  const trendQuery = useQuery({
    queryKey: platformKeys.revenueAnalysis.trend({ period, groupBy }),
    queryFn: ({ signal }) =>
      platformApi.revenueAnalysis.trend(
        { period, groupBy } as DashboardTrendFilters,
        { signal },
      ),
  });

  // ---- Revenue By Plan Query ----
  const byPlanQuery = useQuery({
    queryKey: platformKeys.revenueAnalysis.byPlan({ period }),
    queryFn: ({ signal }) =>
      platformApi.revenueAnalysis.byPlan({ period }, { signal }),
  });

  const trendData = trendQuery.data?.data as RevenueTrendResponse | undefined;
  const byPlanData = byPlanQuery.data?.data as
    | RevenueByPlanResponse
    | undefined;

  const isLoading = trendQuery.isLoading || byPlanQuery.isLoading;
  const isRefreshing = trendQuery.isFetching || byPlanQuery.isFetching;

  const handleRefresh = () => {
    trendQuery.refetch();
    byPlanQuery.refetch();
  };

  // Compute totals from trend
  const totals = useMemo(() => {
    if (!trendData?.datasets?.length) return null;

    const totalDataset = trendData.datasets.find((d) => d.key === "total");
    const monthlyDataset = trendData.datasets.find((d) => d.key === "monthly");
    const annualDataset = trendData.datasets.find((d) => d.key === "annual");

    const total = totalDataset
      ? totalDataset.data.reduce((sum, v) => sum + v, 0)
      : (monthlyDataset?.data.reduce((sum, v) => sum + v, 0) || 0) +
        (annualDataset?.data.reduce((sum, v) => sum + v, 0) || 0);

    const monthly = monthlyDataset
      ? monthlyDataset.data.reduce((sum, v) => sum + v, 0)
      : 0;
    const annual = annualDataset
      ? annualDataset.data.reduce((sum, v) => sum + v, 0)
      : 0;

    // Latest period comparison
    const lastIndex = (totalDataset?.data.length || 1) - 1;
    const currentValue = totalDataset?.data[lastIndex] || 0;
    const previousValue =
      totalDataset?.data[lastIndex - 1] || totalDataset?.data[0] || 0;
    const changePct =
      previousValue > 0
        ? ((currentValue - previousValue) / previousValue) * 100
        : 0;

    // Payments from byPlan
    const totalPayments =
      byPlanData?.items?.reduce((sum, item) => sum + item.payments, 0) || 0;

    // Average transaction
    const avgTransaction = totalPayments > 0 ? total / totalPayments : 0;

    return {
      total,
      monthly,
      annual,
      currentValue,
      previousValue,
      changePct,
      totalPayments,
      avgTransaction,
    };
  }, [trendData, byPlanData]);

  // Chart datasets
  const chartDatasets = useMemo(() => {
    if (!trendData?.datasets) return [];
    const colors = [primaryColor, accentColor, "#3A6B8C", "#2D7D46", "#7C3AED"];
    return trendData.datasets.map((ds, idx) => ({
      key: ds.key,
      label: ds.label,
      data: ds.data,
      color: colors[idx % colors.length],
    }));
  }, [trendData, primaryColor, accentColor]);

  // Sparkline data
  const sparkData = useMemo(() => {
    if (!trendData?.datasets?.[0]?.data) return [];
    return trendData.datasets[0].data.slice(-12);
  }, [trendData]);

  // Top plans (sorted by revenue)
  const topPlans = useMemo(() => {
    if (!byPlanData?.items) return [];
    return [...byPlanData.items].sort((a, b) => b.revenue - a.revenue);
  }, [byPlanData]);

  // Options
  const periodOptions = [
    { value: "THIS_MONTH" as const, label: t("period.thisMonth", "This Month") },
    { value: "THIS_YEAR" as const, label: t("period.thisYear", "This Year") },
  ];

  const groupByOptions = [
    { value: "DAY" as const, label: t("groupBy.day", "Daily") },
    { value: "WEEK" as const, label: t("groupBy.week", "Weekly") },
    { value: "MONTH" as const, label: t("groupBy.month", "Monthly") },
  ];

  if (isLoading && !trendData) {
    return (
      <LoadingScreen
        fullScreen
        text={t("platform.revenue.loading", "Loading revenue analysis...")}
      />
    );
  }

  const error = (trendQuery.error || byPlanQuery.error) as ApiError | null;

  return (
    <div className="space-y-6 pb-10">
      {/* ================================================================
          HEADER
      ================================================================ */}
      <PageHeader
        title={t("platform.revenue.title", "Revenue Analysis")}
        subtitle={t(
          "platform.revenue.subtitle",
          "Approved subscription revenue trends, billing cycles, and plan contribution.",
        )}
        icon={<TrendingUp className="h-6 w-6" />}
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleRefresh}
              disabled={isRefreshing}
            >
              <RefreshCw
                className={`h-4 w-4 ${isRefreshing ? "animate-spin" : ""}`}
              />
              <span className="hidden sm:inline ml-1.5">
                {t("common.refresh", "Refresh")}
              </span>
            </Button>
            {/* <Button variant="outline" size="sm">
              <Download className="h-4 w-4" />
              <span className="hidden sm:inline ml-1.5">
                {t("common.export", "Export")}
              </span>
            </Button> */}
          </div>
        }
      />

      {/* ================================================================
          ERROR ALERT
      ================================================================ */}
      {error && (
        <Alert variant="error" dismissible onDismiss={handleRefresh}>
          {error.message ||
            t("platform.revenue.error", "Failed to load revenue data")}
        </Alert>
      )}

      {/* ================================================================
          FILTERS
      ================================================================ */}
      <motion.div
        initial="hidden"
        animate="visible"
        variants={fadeInUp}
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl border border-border bg-surface"
      >
        <div className="flex flex-wrap items-center gap-3">
          {/* Period Selector */}
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-muted-foreground" />
            <span className="text-xs font-medium text-muted-foreground">
              {t("filter.period", "Period")}:
            </span>
            <div className="flex items-center gap-1 p-0.5 rounded-lg border border-border bg-background">
              {periodOptions.map((option) => (
                <button
                  key={option.value}
                  onClick={() => setPeriod(option.value)}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-all ${
                    period === option.value
                      ? "bg-primary text-primary-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          <div className="hidden sm:block h-5 w-px bg-border" />

          {/* Group By Selector */}
          <div className="flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-muted-foreground" />
            <span className="text-xs font-medium text-muted-foreground">
              {t("filter.groupBy", "Group By")}:
            </span>
            <div className="flex items-center gap-1 p-0.5 rounded-lg border border-border bg-background">
              {groupByOptions.map((option) => (
                <button
                  key={option.value}
                  onClick={() => setGroupBy(option.value)}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-all ${
                    groupBy === option.value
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

        {/* Recognition Rule Toggle */}
        {trendData?.recognitionRule && (
          <button
            onClick={() => setShowRecognitionInfo((v) => !v)}
            className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
          >
            <Info className="h-3.5 w-3.5" />
            <span>{t("platform.revenue.recognitionInfo", "Revenue rule")}</span>
            <ChevronDown
              className={`h-3.5 w-3.5 transition-transform ${
                showRecognitionInfo ? "rotate-180" : ""
              }`}
            />
          </button>
        )}
      </motion.div>

      {/* Recognition Rule Info Panel */}
      {showRecognitionInfo && trendData?.recognitionRule && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: "auto" }}
          exit={{ opacity: 0, height: 0 }}
        >
          <Alert variant="info">
            <Info className="h-4 w-4 flex-shrink-0 mt-0.5" />
            <div>
              <p className="font-medium text-sm">
                {t(
                  "platform.revenue.recognitionTitle",
                  "Revenue Recognition Rule",
                )}
              </p>
              <p className="text-xs mt-1">{trendData.recognitionRule}</p>
            </div>
          </Alert>
        </motion.div>
      )}

      {/* ================================================================
          KPI CARDS
      ================================================================ */}
      {totals && (
        <motion.section
          initial="hidden"
          animate="visible"
          variants={stagger}
          className="grid gap-4 grid-cols-1 sm:grid-cols-2 xl:grid-cols-4"
        >
          {/* Total Revenue */}
          <motion.div variants={fadeInUp}>
            <Card className="relative overflow-hidden h-full group">
              <div
                className="absolute -top-12 -right-12 w-32 h-32 rounded-full blur-3xl opacity-20"
                style={{ background: primaryColor }}
              />
              <div className="relative">
                <div className="flex items-start justify-between mb-4">
                  <div
                    className="flex h-11 w-11 items-center justify-center rounded-xl"
                    style={{
                      background: `${primaryColor}15`,
                      color: primaryColor,
                    }}
                  >
                    <Wallet className="h-5 w-5" />
                  </div>
                  {totals.changePct !== 0 && (
                    <div
                      className="flex items-center gap-1 px-2 py-1 rounded-full text-xs font-semibold"
                      style={{
                        background:
                          totals.changePct > 0 ? "#2D7D4615" : "#B2222215",
                        color: totals.changePct > 0 ? "#2D7D46" : "#B22222",
                      }}
                    >
                      {totals.changePct > 0 ? (
                        <ArrowUpRight className="h-3 w-3" />
                      ) : (
                        <ArrowDownRight className="h-3 w-3" />
                      )}
                      {Math.abs(totals.changePct).toFixed(1)}%
                    </div>
                  )}
                </div>
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                  {t("platform.revenue.kpi.total", "Total Revenue")}
                </p>
                <p className="text-2xl font-bold text-foreground mt-1">
                  TZS {formatCurrency(totals.total, true)}
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  {t(
                    "platform.revenue.kpi.vsPrevious",
                    "vs previous period",
                  )}
                </p>
                {sparkData.length > 0 && (
                  <div className="mt-3 -mx-1">
                    <SparkLine
                      data={sparkData}
                      color={primaryColor}
                      width={100}
                      height={24}
                    />
                  </div>
                )}
              </div>
            </Card>
          </motion.div>

          {/* Monthly Billing */}
          <motion.div variants={fadeInUp}>
            <Card className="relative overflow-hidden h-full">
              <div
                className="absolute -top-12 -right-12 w-32 h-32 rounded-full blur-3xl opacity-20"
                style={{ background: accentColor }}
              />
              <div className="relative">
                <div className="flex items-start justify-between mb-4">
                  <div
                    className="flex h-11 w-11 items-center justify-center rounded-xl"
                    style={{
                      background: `${accentColor}15`,
                      color: accentColor,
                    }}
                  >
                    <CreditCard className="h-5 w-5" />
                  </div>
                </div>
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                  {t("platform.revenue.kpi.monthly", "Monthly Billing")}
                </p>
                <p className="text-2xl font-bold text-foreground mt-1">
                  TZS {formatCurrency(totals.monthly, true)}
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  {t("platform.revenue.kpi.recurring", "Recurring revenue")}
                </p>
              </div>
            </Card>
          </motion.div>

          {/* Annual Billing */}
          <motion.div variants={fadeInUp}>
            <Card className="relative overflow-hidden h-full">
              <div
                className="absolute -top-12 -right-12 w-32 h-32 rounded-full blur-3xl opacity-20"
                style={{ background: "#3A6B8C" }}
              />
              <div className="relative">
                <div className="flex items-start justify-between mb-4">
                  <div
                    className="flex h-11 w-11 items-center justify-center rounded-xl"
                    style={{ background: "#3A6B8C15", color: "#3A6B8C" }}
                  >
                    <DollarSign className="h-5 w-5" />
                  </div>
                </div>
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                  {t("platform.revenue.kpi.annual", "Annual Billing")}
                </p>
                <p className="text-2xl font-bold text-foreground mt-1">
                  TZS {formatCurrency(totals.annual, true)}
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  {t("platform.revenue.kpi.committed", "Committed revenue")}
                </p>
              </div>
            </Card>
          </motion.div>

          {/* Avg Transaction */}
          <motion.div variants={fadeInUp}>
            <Card className="relative overflow-hidden h-full">
              <div
                className="absolute -top-12 -right-12 w-32 h-32 rounded-full blur-3xl opacity-20"
                style={{ background: "#7C3AED" }}
              />
              <div className="relative">
                <div className="flex items-start justify-between mb-4">
                  <div
                    className="flex h-11 w-11 items-center justify-center rounded-xl"
                    style={{ background: "#7C3AED15", color: "#7C3AED" }}
                  >
                    <Award className="h-5 w-5" />
                  </div>
                  {totals.totalPayments > 0 && (
                    <div className="text-xs font-semibold text-muted-foreground">
                      {totals.totalPayments}{" "}
                      {t("platform.revenue.payments", "payments")}
                    </div>
                  )}
                </div>
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                  {t("platform.revenue.kpi.avgTransaction", "Avg Transaction")}
                </p>
                <p className="text-2xl font-bold text-foreground mt-1">
                  TZS {formatCurrency(totals.avgTransaction, true)}
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  {t("platform.revenue.kpi.perPayment", "per approved payment")}
                </p>
              </div>
            </Card>
          </motion.div>
        </motion.section>
      )}

      {/* ================================================================
          REVENUE TREND CHART
      ================================================================ */}
      <motion.div
        initial="hidden"
        animate="visible"
        variants={fadeInUp}
        transition={{ delay: 0.2 }}
      >
        <Card>
          <div className="flex items-start justify-between mb-6 flex-wrap gap-3">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <div
                  className="flex h-8 w-8 items-center justify-center rounded-lg"
                  style={{
                    background: `${primaryColor}15`,
                    color: primaryColor,
                  }}
                >
                  <TrendingUp className="h-4 w-4" />
                </div>
                <h3 className="text-base sm:text-lg font-semibold text-foreground">
                  {t("platform.revenue.charts.trend", "Revenue Trend")}
                </h3>
              </div>
              <p className="text-xs text-muted-foreground">
                {t(
                  "platform.revenue.charts.trendSubtitle",
                  "Approved subscription revenue over time",
                )}
              </p>
            </div>
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-success/10 text-success text-xs font-medium">
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>
                {t("platform.revenue.approvedOnly", "Approved payments only")}
              </span>
            </div>
          </div>

          {chartDatasets.length > 0 && trendData?.labels ? (
            <MultiLineChart
              datasets={chartDatasets}
              labels={trendData.labels}
              height={360}
              currency={trendData.currency || "TZS"}
              valueFormatter={formatCurrency}
            />
          ) : (
            <div className="flex items-center justify-center h-80 text-sm text-muted-foreground">
              <RefreshCw className="h-4 w-4 animate-spin mr-2" />
              {t("platform.revenue.loadingChart", "Loading chart...")}
            </div>
          )}
        </Card>
      </motion.div>

      {/* ================================================================
          REVENUE BY PLAN + DISTRIBUTION
      ================================================================ */}
      <div className="grid gap-5 lg:grid-cols-3">
        {/* Revenue by Plan */}
        <motion.div
          initial="hidden"
          animate="visible"
          variants={fadeInUp}
          transition={{ delay: 0.3 }}
          className="lg:col-span-2"
        >
          <Card className="h-full">
            <div className="flex items-start justify-between mb-6">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <div
                    className="flex h-8 w-8 items-center justify-center rounded-lg"
                    style={{
                      background: `${accentColor}15`,
                      color: accentColor,
                    }}
                  >
                    <BarChart3 className="h-4 w-4" />
                  </div>
                  <h3 className="text-base sm:text-lg font-semibold text-foreground">
                    {t("platform.revenue.charts.byPlan", "Revenue by Plan")}
                  </h3>
                </div>
                <p className="text-xs text-muted-foreground">
                  {t(
                    "platform.revenue.charts.byPlanSubtitle",
                    "Contribution of each subscription plan to total revenue",
                  )}
                </p>
              </div>
            </div>

            {topPlans.length > 0 ? (
              <div className="space-y-5">
                {topPlans.map((plan, idx) => {
                  const colors = [
                    primaryColor,
                    accentColor,
                    "#3A6B8C",
                    "#2D7D46",
                    "#7C3AED",
                  ];
                  const color = colors[idx % colors.length];
                  const maxRevenue = topPlans[0].revenue;

                  return (
                    <motion.div
                      key={plan.planId}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: 0.4 + idx * 0.08 }}
                      className="group"
                    >
                      <div className="flex items-center justify-between mb-2 gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div
                            className="flex h-8 w-8 items-center justify-center rounded-lg flex-shrink-0 font-bold text-xs"
                            style={{ background: `${color}15`, color }}
                          >
                            {idx + 1}
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-foreground truncate">
                              {plan.planName}
                            </p>
                            <p className="text-[11px] text-muted-foreground">
                              {plan.payments}{" "}
                              {t("platform.revenue.payments", "payments")}
                            </p>
                          </div>
                        </div>
                        <div className="text-right flex-shrink-0">
                          <p className="text-sm font-bold text-foreground">
                            TZS {formatCurrency(plan.revenue, true)}
                          </p>
                          <p
                            className="text-[11px] font-semibold"
                            style={{ color }}
                          >
                            {plan.percentage.toFixed(1)}%
                          </p>
                        </div>
                      </div>
                      <div className="h-2.5 rounded-full bg-muted-background overflow-hidden">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{
                            width: `${(plan.revenue / maxRevenue) * 100}%`,
                          }}
                          transition={{
                            duration: 0.8,
                            delay: 0.5 + idx * 0.08,
                            ease: "easeOut",
                          }}
                          className="h-full rounded-full group-hover:opacity-90 transition-opacity"
                          style={{
                            background: `linear-gradient(90deg, ${color}, ${color}dd)`,
                            boxShadow: isDark ? `0 0 12px ${color}40` : "none",
                          }}
                        />
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            ) : (
              <div className="flex items-center justify-center h-60 text-sm text-muted-foreground">
                {t(
                  "platform.revenue.noPlanData",
                  "No plan revenue data available",
                )}
              </div>
            )}
          </Card>
        </motion.div>

        {/* Distribution Donut */}
        <motion.div
          initial="hidden"
          animate="visible"
          variants={fadeInUp}
          transition={{ delay: 0.4 }}
        >
          <Card className="h-full">
            <div className="mb-6">
              <div className="flex items-center gap-2 mb-1">
                <div
                  className="flex h-8 w-8 items-center justify-center rounded-lg"
                  style={{ background: "#7C3AED15", color: "#7C3AED" }}
                >
                  <PieChart className="h-4 w-4" />
                </div>
                <h3 className="text-base font-semibold text-foreground">
                  {t("platform.revenue.charts.distribution", "Distribution")}
                </h3>
              </div>
              <p className="text-xs text-muted-foreground">
                {t(
                  "platform.revenue.charts.distributionSubtitle",
                  "Share of total revenue",
                )}
              </p>
            </div>

            {topPlans.length > 0 ? (
              <div className="flex flex-col items-center gap-5">
                <DonutChart
                  items={topPlans.slice(0, 5).map((plan) => ({
                    label: plan.planName,
                    value: plan.revenue,
                    percentage: plan.percentage,
                  }))}
                  size={180}
                  thickness={24}
                  centerValue={`${topPlans.length}`}
                  centerLabel={t("platform.revenue.plans", "Plans")}
                />

                <div className="w-full space-y-2">
                  {topPlans.slice(0, 5).map((plan, idx) => {
                    const colors = [
                      primaryColor,
                      accentColor,
                      "#3A6B8C",
                      "#2D7D46",
                      "#7C3AED",
                    ];
                    return (
                      <div
                        key={plan.planId}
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
                            {plan.planName}
                          </span>
                        </div>
                        <span className="font-semibold text-foreground flex-shrink-0 ml-2">
                          {plan.percentage.toFixed(0)}%
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-center h-60 text-sm text-muted-foreground">
                {t("platform.revenue.noData", "No data available")}
              </div>
            )}
          </Card>
        </motion.div>
      </div>

      {/* ================================================================
          DETAILED PLAN TABLE
      ================================================================ */}
      {topPlans.length > 0 && (
        <motion.div
          initial="hidden"
          animate="visible"
          variants={fadeInUp}
          transition={{ delay: 0.5 }}
        >
          <Card padding="none">
            <div className="p-5 sm:p-6 border-b border-border flex items-start justify-between gap-3 flex-wrap">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <Building2 className="h-4 w-4 text-primary" />
                  <h3 className="text-base font-semibold text-foreground">
                    {t(
                      "platform.revenue.charts.detailedBreakdown",
                      "Detailed Breakdown",
                    )}
                  </h3>
                </div>
                <p className="text-xs text-muted-foreground">
                  {t(
                    "platform.revenue.charts.detailedSubtitle",
                    "Complete revenue breakdown per subscription plan",
                  )}
                </p>
              </div>
              <span className="text-xs text-muted-foreground px-3 py-1 rounded-lg bg-surface-secondary">
                {topPlans.length} {t("platform.revenue.plans", "plans")}
              </span>
            </div>

            <div className="overflow-x-auto">
              <SortableTable className="w-full">
                <thead>
                  <tr className="border-b border-border">
                    <th className="text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide px-5 sm:px-6 py-3.5">
                      {t("platform.revenue.table.plan", "Plan")}
                    </th>
                    <th className="text-right text-xs font-semibold text-muted-foreground uppercase tracking-wide px-5 sm:px-6 py-3.5">
                      {t("platform.revenue.table.revenue", "Revenue")}
                    </th>
                    <th className="text-right text-xs font-semibold text-muted-foreground uppercase tracking-wide px-5 sm:px-6 py-3.5">
                      {t("platform.revenue.table.payments", "Payments")}
                    </th>
                    <th className="text-right text-xs font-semibold text-muted-foreground uppercase tracking-wide px-5 sm:px-6 py-3.5">
                      {t("platform.revenue.table.share", "Share")}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {topPlans.map((plan, idx) => {
                    const colors = [
                      primaryColor,
                      accentColor,
                      "#3A6B8C",
                      "#2D7D46",
                      "#7C3AED",
                    ];
                    const color = colors[idx % colors.length];
                    return (
                      <motion.tr
                        key={plan.planId}
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ delay: 0.5 + idx * 0.05 }}
                        className="border-b border-border last:border-0 hover:bg-surface-secondary transition-colors"
                      >
                        <td className="px-5 sm:px-6 py-4">
                          <div className="flex items-center gap-3">
                            <div
                              className="flex h-9 w-9 items-center justify-center rounded-lg flex-shrink-0"
                              style={{ background: `${color}15`, color }}
                            >
                              <Award className="h-4 w-4" />
                            </div>
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-foreground truncate">
                                {plan.planName}
                              </p>
                              <p className="text-[11px] text-muted-foreground truncate">
                                {plan.planId}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-5 sm:px-6 py-4 text-right">
                          <p className="text-sm font-bold text-foreground">
                            TZS {formatFullCurrency(plan.revenue)}
                          </p>
                        </td>
                        <td className="px-5 sm:px-6 py-4 text-right">
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-muted-background text-xs font-medium text-foreground">
                            <CreditCard className="h-3 w-3" />
                            {plan.payments}
                          </span>
                        </td>
                        <td className="px-5 sm:px-6 py-4 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <div className="w-16 h-1.5 rounded-full bg-muted-background overflow-hidden hidden sm:block">
                              <motion.div
                                initial={{ width: 0 }}
                                animate={{ width: `${plan.percentage}%` }}
                                transition={{
                                  duration: 0.6,
                                  delay: 0.6 + idx * 0.05,
                                }}
                                className="h-full rounded-full"
                                style={{ background: color }}
                              />
                            </div>
                            <span
                              className="text-sm font-bold"
                              style={{ color }}
                            >
                              {plan.percentage.toFixed(1)}%
                            </span>
                          </div>
                        </td>
                      </motion.tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="bg-surface-secondary border-t-2 border-border">
                    <td className="px-5 sm:px-6 py-4">
                      <p className="text-sm font-bold text-foreground">
                        {t("platform.revenue.table.total", "Total")}
                      </p>
                    </td>
                    <td className="px-5 sm:px-6 py-4 text-right">
                      <p className="text-sm font-bold text-foreground">
                        TZS{" "}
                        {formatFullCurrency(
                          topPlans.reduce((sum, p) => sum + p.revenue, 0),
                        )}
                      </p>
                    </td>
                    <td className="px-5 sm:px-6 py-4 text-right">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-primary/10 text-xs font-bold text-primary">
                        {topPlans.reduce((sum, p) => sum + p.payments, 0)}
                      </span>
                    </td>
                    <td className="px-5 sm:px-6 py-4 text-right">
                      <span className="text-sm font-bold text-foreground">
                        100%
                      </span>
                    </td>
                  </tr>
                </tfoot>
              </SortableTable>
            </div>
          </Card>
        </motion.div>
      )}

      {/* ================================================================
          FOOTER NOTE
      ================================================================ */}
      <motion.div
        initial="hidden"
        animate="visible"
        variants={fadeInUp}
        transition={{ delay: 0.6 }}
        className="flex items-start gap-2.5 p-4 rounded-xl border border-border bg-surface"
      >
        <Info
          className="h-4 w-4 flex-shrink-0 mt-0.5"
          style={{ color: isDark ? accentColor : primaryColor }}
        />
        <p className="text-xs text-muted-foreground">
          {t(
            "platform.revenue.footer",
            "Only APPROVED subscription payment submissions are counted toward revenue. Pending and rejected submissions are excluded. Recognition timestamp is based on reviewedAt.",
          )}
        </p>
      </motion.div>
    </div>
  );
}