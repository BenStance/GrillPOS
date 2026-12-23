// /features/dashboard/pages/OwnerDashboardPage.tsx
import { useMemo, useState, useCallback } from "react";
import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { useTranslation } from "@/app/providers/LanguageProvider";
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Banknote,
  Boxes,
  Building2,
  CalendarClock,
  ClipboardCheck,
  Clock3,
  CreditCard,
  DollarSign,
  Minus,
  Package,
  Percent,
  Plus,
  Receipt,
  RefreshCw,
  ShoppingBag,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Users,
  WalletCards,
  Zap,
} from "lucide-react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { LoadingScreen } from "@/components/common/LoadingScreen";
import { AreaChart } from "@/features/platform/components/charts/AreaChart";
import { BarChart } from "@/features/platform/components/charts/BarChart";
import { DonutChart } from "@/features/platform/components/charts/DonutChart";
import {
  dashboardApi,
  type DashboardFilters,
  type DashboardPeriod,
  type Statistic,
} from "../api/dashboard.api";
import { dashboardKeys } from "../api/dashboard.keys";
import { useAuth } from "@/hooks/useAuth";
import { useTheme } from "@/app/providers/ThemeProvider";
import { formatCurrency } from "@/utils/currency";

// ============================================================================
// CONSTANTS
// ============================================================================

const PERIODS: Array<{ value: DashboardPeriod; label: string }> = [
  { value: "TODAY", label: "Today" },
  { value: "THIS_WEEK", label: "This Week" },
  { value: "THIS_MONTH", label: "This Month" },
  { value: "THIS_YEAR", label: "This Year" },
];

const PAYMENT_COLORS = ["#C73A2B", "#D4A843", "#3A6B8C", "#2D7D46", "#7C3AED", "#EC4899"];

// ============================================================================
// HELPERS
// ============================================================================

function changeLabel(stat: Statistic) {
  const sign = stat.changePercentage > 0 ? "+" : "";
  return `${sign}${stat.changePercentage.toFixed(1)}%`;
}

function trendOf(stat?: Statistic): "up" | "down" | "stable" {
  if (!stat) return "stable";
  if (stat.changePercentage > 0.5) return "up";
  if (stat.changePercentage < -0.5) return "down";
  return "stable";
}

// ============================================================================
// STAT CARD
// ============================================================================

interface StatCardProps {
  label: string;
  value: string;
  hint: string;
  stat?: Statistic;
  icon: React.ComponentType<{ className?: string }>;
  color: string;
  trend?: "up" | "down" | "stable";
  trendValue?: string;
}

function StatCard({
  label,
  value,
  hint,
  stat,
  icon: Icon,
  color,
  trend,
  trendValue,
}: StatCardProps) {
  const derivedTrend = trend ?? trendOf(stat);
  const TrendIcon =
    derivedTrend === "up"
      ? ArrowUpRight
      : derivedTrend === "down"
        ? ArrowDownRight
        : Minus;
  const trendColor =
    derivedTrend === "up"
      ? "#2D7D46"
      : derivedTrend === "down"
        ? "#B22222"
        : "#8A7A6E";

  const displayTrend = trendValue ?? (stat ? changeLabel(stat) : null);

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
    >
      <Card className="relative h-full overflow-hidden" padding="md">
        <span
          className="absolute -right-10 -top-10 h-28 w-28 rounded-full opacity-[0.12]"
          style={{ background: color }}
        />
        <div className="relative flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
              {label}
            </p>
            <p className="mt-2 truncate text-2xl font-bold text-foreground">
              {value}
            </p>
            <div className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground flex-wrap">
              {displayTrend && (
                <span
                  className="inline-flex items-center gap-0.5 font-semibold px-1.5 py-0.5 rounded-full"
                  style={{
                    background: `${trendColor}15`,
                    color: trendColor,
                  }}
                >
                  <TrendIcon className="h-3 w-3" />
                  {displayTrend}
                </span>
              )}
              <span className="truncate">{hint}</span>
            </div>
          </div>
          <span
            className="grid h-11 w-11 shrink-0 place-items-center rounded-xl"
            style={{ background: `${color}18`, color }}
          >
            <Icon className="h-5 w-5" />
          </span>
        </div>
      </Card>
    </motion.div>
  );
}

// ============================================================================
// ATTENTION ITEM ROW
// ============================================================================

interface AttentionRowProps {
  to: string;
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  count: number;
  tone: "warning" | "information" | "destructive" | "success";
  hint?: string;
}

function AttentionRow({ to, icon: Icon, label, count, tone, hint }: AttentionRowProps) {
  const toneColor = {
    warning: "#D4893B",
    information: "#3A6B8C",
    destructive: "#B22222",
    success: "#2D7D46",
  }[tone];

  const hasItems = count > 0;

  return (
    <Link to={to}>
      <div
        className={`flex items-center justify-between rounded-xl border p-3 transition-all ${
          hasItems
            ? "border-border hover:border-primary/40 hover:bg-surface-secondary"
            : "border-border/60 bg-surface-secondary/30"
        }`}
      >
        <span className="flex items-center gap-3 min-w-0">
          <span
            className="grid h-8 w-8 shrink-0 place-items-center rounded-lg"
            style={{
              background: hasItems ? `${toneColor}15` : "var(--muted-background)",
              color: hasItems ? toneColor : "var(--muted-foreground)",
            }}
          >
            <Icon className="h-4 w-4" />
          </span>
          <span className="min-w-0">
            <span className="block text-sm text-foreground truncate">{label}</span>
            {hint && (
              <span className="block text-[10px] text-muted-foreground truncate">
                {hint}
              </span>
            )}
          </span>
        </span>
        <strong
          className={`text-sm font-bold ${hasItems ? "text-foreground" : "text-muted-foreground"}`}
        >
          {count}
        </strong>
      </div>
    </Link>
  );
}

// ============================================================================
// MAIN PAGE
// ============================================================================

export default function OwnerDashboardPage() {
  const { t } = useTranslation();
  const { user, branch } = useAuth();
  const { colorPalette } = useTheme();
  const queryClient = useQueryClient();

  const primaryColor = colorPalette?.primary || "#C73A2B";
  const accentColor = colorPalette?.accent || "#D4A843";

  const [period, setPeriod] = useState<DashboardPeriod>("TODAY");
  const [branchId, setBranchId] = useState("");

  // ---- Filters ----
  const filters = useMemo<DashboardFilters>(
    () => ({
      period,
      branchId: branchId || undefined,
      timezone: "Africa/Dar_es_Salaam",
    }),
    [period, branchId],
  );

  const trendFilters = useMemo(
    () => ({
      ...filters,
      groupBy:
        period === "TODAY"
          ? ("HOUR" as const)
          : period === "THIS_YEAR"
            ? ("MONTH" as const)
            : ("DAY" as const),
    }),
    [filters, period],
  );

  // ---- Queries ----
  const summary = useQuery({
    queryKey: dashboardKeys.owner.summary(filters),
    queryFn: ({ signal }) => dashboardApi.owner.summary(filters, { signal }),
    staleTime: 30_000,
    refetchInterval: 60_000,
  });

  const salesTrend = useQuery({
    queryKey: dashboardKeys.owner.salesTrend(filters),
    queryFn: ({ signal }) => dashboardApi.owner.salesTrend(trendFilters, { signal }),
    staleTime: 45_000,
  });

  const category = useQuery({
    queryKey: dashboardKeys.owner.salesByCategory(filters),
    queryFn: ({ signal }) => dashboardApi.owner.salesByCategory(filters, { signal }),
    staleTime: 45_000,
  });

  const payments = useQuery({
    queryKey: dashboardKeys.owner.paymentMethods(filters),
    queryFn: ({ signal }) => dashboardApi.owner.paymentMethods(filters, { signal }),
    staleTime: 45_000,
  });

  const profitability = useQuery({
    queryKey: dashboardKeys.owner.profitability(filters),
    queryFn: ({ signal }) =>
      dashboardApi.owner.profitabilityTrend(trendFilters, { signal }),
    staleTime: 45_000,
  });

  const branches = useQuery({
    queryKey: dashboardKeys.owner.branches(filters),
    queryFn: ({ signal }) => dashboardApi.owner.branchPerformance(filters, { signal }),
    staleTime: 45_000,
  });

  const attention = useQuery({
    queryKey: dashboardKeys.owner.attention(filters),
    queryFn: ({ signal }) => dashboardApi.owner.attentionItems(filters, { signal }),
    staleTime: 30_000,
    refetchInterval: 60_000,
  });

  // ---- Refresh ----
  const refresh = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: dashboardKeys.all });
  }, [queryClient]);

  // ---- Guards ----
  if (summary.isPending) {
    return (
      <div className="min-h-[55vh] grid place-items-center">
        <LoadingScreen text={t("dashboard.loading", "Preparing your business overview...")} />
      </div>
    );
  }

  if (summary.isError || !summary.data?.data) {
    return (
      <Alert variant="error" title={t("dashboard.error", "Dashboard unavailable")}>
        {t(
          "dashboard.errorDesc",
          "We could not load the owner dashboard. Check the selected business context and try again.",
        )}
      </Alert>
    );
  }

  // ---- Data ----
  const data = summary.data.data;
  const paymentItems = payments.data?.data.items ?? [];
  const paymentTotal = paymentItems.reduce((sum, item) => sum + item.value, 0);
  const attentionData = attention.data?.data;

  const lowStockCount = attentionData?.lowStock.length ?? 0;
  const pendingApprovalsCount = attentionData?.pendingApprovals.length ?? 0;
  const openShiftsCount = attentionData?.openShifts.length ?? 0;
  const alertCount = lowStockCount + pendingApprovalsCount + openShiftsCount;

  const branchesList = user?.branches ?? [];
  const activeBranchName = branch?.name;

  return (
    <section className="mx-auto w-full max-w-[1600px] space-y-6">
      {/* ================================================================
          HEADER
      ================================================================ */}
      <motion.div
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between"
      >
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span
              className="flex h-6 w-6 items-center justify-center rounded-lg"
              style={{
                background: `linear-gradient(135deg, ${primaryColor}, ${accentColor})`,
              }}
            >
              <Sparkles className="h-3.5 w-3.5 text-white" />
            </span>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-primary">
              {t("dashboard.badge", "Business Command Centre")}
            </p>
          </div>
          <h1 className="text-2xl font-bold text-foreground sm:text-3xl lg:text-4xl">
            {t("dashboard.greeting", "Good day, {{name}}", {
              name: user?.firstName ?? "Owner",
            })}
          </h1>
          <p className="mt-1.5 text-sm text-muted-foreground max-w-2xl">
            {t(
              "dashboard.subtitle",
              "Live performance, cash flow, and operational exceptions across your business.",
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Branch selector */}
          <div className="relative">
            <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
            <select
              aria-label={t("dashboard.filters.branch", "Select branch")}
              value={branchId}
              onChange={(event) => {
                const nextBranchId = event.target.value;
                setBranchId(nextBranchId);
              }}
              className="h-10 rounded-lg border border-border bg-card pl-9 pr-8 text-sm text-foreground outline-none focus:ring-2 focus:ring-primary transition-colors"
            >
              <option value="">{t("dashboard.filters.allBranches", "All branches")}</option>
              {branchesList.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </div>

          {/* Period selector */}
          <div className="relative">
            <CalendarClock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
            <select
              aria-label={t("dashboard.filters.period", "Select period")}
              value={period}
              onChange={(event) => setPeriod(event.target.value as DashboardPeriod)}
              className="h-10 rounded-lg border border-border bg-card pl-9 pr-8 text-sm text-foreground outline-none focus:ring-2 focus:ring-primary transition-colors"
            >
              {PERIODS.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>

          {/* Refresh */}
          <Button
            variant="outline"
            size="sm"
            onClick={refresh}
            disabled={summary.isFetching}
          >
            <RefreshCw
              className={`h-4 w-4 ${summary.isFetching ? "animate-spin" : ""}`}
            />
            <span className="hidden sm:inline ml-1.5">
              {t("common.refresh", "Refresh")}
            </span>
          </Button>
        </div>
      </motion.div>

      {/* Workspace hint */}
      {!branchId && activeBranchName && (
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="-mt-3 text-xs text-muted-foreground flex items-center gap-2"
        >
          <span className="inline-block h-1.5 w-1.5 rounded-full bg-success animate-pulse" />
          {t(
            "dashboard.workspaceHint",
            "Showing all accessible branches. Current workspace: {{name}}",
            { name: activeBranchName },
          )}
        </motion.p>
      )}

      {/* ================================================================
          KPI CARDS
      ================================================================ */}
      <motion.div
        initial="hidden"
        animate="visible"
        variants={{
          hidden: { opacity: 0 },
          visible: {
            opacity: 1,
            transition: { staggerChildren: 0.06 },
          },
        }}
        className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        <StatCard
          label={t("dashboard.kpi.netSales", "Net Sales")}
          value={formatCurrency(data.sales.value)}
          hint={t("dashboard.kpi.vsPrevious", "vs previous period")}
          stat={data.sales}
          icon={Banknote}
          color={primaryColor}
        />
        <StatCard
          label={t("dashboard.kpi.operatingResult", "Operating Result")}
          value={formatCurrency(data.profit.value)}
          hint={t("dashboard.kpi.opResultHint", "Sales less posted expenses")}
          stat={data.profit}
          icon={TrendingUp}
          color="#2D7D46"
        />
        <StatCard
          label={t("dashboard.kpi.orders", "Orders")}
          value={data.sales.transactions.toLocaleString()}
          hint={t("dashboard.kpi.averageTicket", "{{value}} avg. ticket", {
            value: formatCurrency(data.sales.averageTicket),
          })}
          icon={ShoppingBag}
          color="#3A6B8C"
        />
        <StatCard
          label={t("dashboard.kpi.inventory", "Inventory Value")}
          value={formatCurrency(data.inventory.value)}
          hint={t("dashboard.kpi.lowStockHint", "{{count}} low-stock items", {
            count: data.inventory.lowStockItems,
          })}
          icon={Boxes}
          color={accentColor}
          trend={data.inventory.lowStockItems > 0 ? "down" : "stable"}
          trendValue={
            data.inventory.lowStockItems > 0
              ? `${data.inventory.lowStockItems}`
              : undefined
          }
        />
      </motion.div>

      {/* ================================================================
          SECONDARY STATS ROW
      ================================================================ */}
      <motion.div
        initial="hidden"
        animate="visible"
        variants={{
          hidden: { opacity: 0 },
          visible: {
            opacity: 1,
            transition: { staggerChildren: 0.06, delayChildren: 0.1 },
          },
        }}
        className="grid gap-3 grid-cols-2 lg:grid-cols-4"
      >
        <MiniStat
          label={t("dashboard.mini.averageTicket", "Avg. Ticket")}
          value={formatCurrency(data.sales.averageTicket)}
          icon={Receipt}
          color="#3A6B8C"
        />
        <MiniStat
          label={t("dashboard.mini.grossMargin", "Gross Margin")}
          value={`${data.profit.marginPercentage?.toFixed(1) ?? "0.0"}%`}
          icon={Percent}
          color="#2D7D46"
        />
        <MiniStat
          label={t("dashboard.mini.expenses", "Expenses")}
          value={formatCurrency(data.expenses.value)}
          icon={CreditCard}
          color="#B22222"
        />
        <MiniStat
          label={t("dashboard.mini.lowStock", "Low Stock")}
          value={String(data.inventory.lowStockItems)}
          icon={Package}
          color="#D4893B"
        />
      </motion.div>

      {/* ================================================================
          ROW 1: Sales Trend + Payment Mix
      ================================================================ */}
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.7fr)_minmax(300px,0.8fr)]">
        {/* Sales Trend */}
        <Card>
          <div className="mb-5 flex items-center justify-between flex-wrap gap-3">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <div
                  className="flex h-8 w-8 items-center justify-center rounded-lg"
                  style={{ background: `${primaryColor}15`, color: primaryColor }}
                >
                  <TrendingUp className="h-4 w-4" />
                </div>
                <h2 className="text-base font-bold text-foreground">
                  {t("dashboard.charts.salesTrend", "Sales Trend")}
                </h2>
              </div>
              <p className="text-xs text-muted-foreground">
                {t(
                  "dashboard.charts.salesTrendDesc",
                  "Net receipt value for the selected period",
                )}
              </p>
            </div>
            <span
              className="rounded-full px-3 py-1 text-[11px] font-bold"
              style={{ background: `${primaryColor}15`, color: primaryColor }}
            >
              TZS
            </span>
          </div>
          {salesTrend.isPending ? (
            <div className="h-[250px] animate-pulse rounded-xl bg-surface-secondary" />
          ) : (
            <AreaChart
              height={250}
              color={primaryColor}
              labels={salesTrend.data?.data.labels ?? []}
              data={
                salesTrend.data?.data.datasets.find(
                  (set) => set.key === "revenue",
                )?.data ?? []
              }
              gradientId="owner-sales"
            />
          )}
        </Card>

        {/* Payment Mix */}
        <Card>
          <div className="mb-4">
            <div className="flex items-center gap-2 mb-1">
              <div
                className="flex h-8 w-8 items-center justify-center rounded-lg"
                style={{ background: `${accentColor}15`, color: accentColor }}
              >
                <WalletCards className="h-4 w-4" />
              </div>
              <h2 className="text-base font-bold text-foreground">
                {t("dashboard.charts.paymentMix", "Payment Mix")}
              </h2>
            </div>
            <p className="text-xs text-muted-foreground">
              {t(
                "dashboard.charts.paymentMixDesc",
                "Completed receipts by tender type",
              )}
            </p>
          </div>
          <div className="flex flex-col items-center gap-4">
            <DonutChart
              size={180}
              thickness={24}
              centerValue={formatCurrency(paymentTotal).replace("TZS", "").trim()}
              centerLabel={t("dashboard.charts.collected", "collected")}
              items={paymentItems.map((item) => ({
                label: item.label,
                value: item.value,
                percentage: paymentTotal ? (item.value / paymentTotal) * 100 : 0,
              }))}
            />
            <div className="grid w-full gap-2">
              {paymentItems.slice(0, 4).map((item, index) => (
                <div
                  key={item.label}
                  className="flex items-center justify-between text-xs"
                >
                  <span className="flex items-center gap-2 text-muted-foreground min-w-0">
                    <i
                      className="h-2.5 w-2.5 rounded-full flex-shrink-0"
                      style={{
                        background: PAYMENT_COLORS[index % PAYMENT_COLORS.length],
                      }}
                    />
                    <span className="truncate">{item.label}</span>
                  </span>
                  <strong className="text-foreground flex-shrink-0 ml-2">
                    {formatCurrency(item.value)}
                  </strong>
                </div>
              ))}
              {paymentItems.length === 0 && (
                <p className="text-xs text-muted-foreground text-center py-4">
                  {t("dashboard.charts.noPayments", "No payments in this period")}
                </p>
              )}
            </div>
          </div>
        </Card>
      </div>

      {/* ================================================================
          ROW 2: Profitability + Category
      ================================================================ */}
      <div className="grid gap-5 lg:grid-cols-2">
        {/* Profitability */}
        <Card>
          <div className="mb-5">
            <div className="flex items-center gap-2 mb-1">
              <div
                className="flex h-8 w-8 items-center justify-center rounded-lg"
                style={{ background: `#2D7D4615`, color: "#2D7D46" }}
              >
                <DollarSign className="h-4 w-4" />
              </div>
              <h2 className="text-base font-bold text-foreground">
                {t("dashboard.charts.profitability", "Profitability Trend")}
              </h2>
            </div>
            <p className="text-xs text-muted-foreground">
              {t(
                "dashboard.charts.profitabilityDesc",
                "Revenue, cost, and posted expense movement",
              )}
            </p>
          </div>
          {profitability.isPending ? (
            <div className="h-[220px] animate-pulse rounded-xl bg-surface-secondary" />
          ) : (
            <AreaChart
              height={220}
              color="#2D7D46"
              labels={profitability.data?.data.labels ?? []}
              data={
                profitability.data?.data.datasets.find(
                  (set) => set.key === "profit",
                )?.data ?? []
              }
              gradientId="owner-profit"
            />
          )}
        </Card>

        {/* Category */}
        <Card>
          <div className="mb-5">
            <div className="flex items-center gap-2 mb-1">
              <div
                className="flex h-8 w-8 items-center justify-center rounded-lg"
                style={{ background: `${accentColor}15`, color: accentColor }}
              >
                <Boxes className="h-4 w-4" />
              </div>
              <h2 className="text-base font-bold text-foreground">
                {t("dashboard.charts.salesByCategory", "Sales by Category")}
              </h2>
            </div>
            <p className="text-xs text-muted-foreground">
              {t(
                "dashboard.charts.salesByCategoryDesc",
                "Your strongest menu categories",
              )}
            </p>
          </div>
          {category.isPending ? (
            <div className="h-[220px] animate-pulse rounded-xl bg-surface-secondary" />
          ) : (
            <BarChart
              height={220}
              horizontal
              data={(category.data?.data.items ?? [])
                .slice(0, 6)
                .map((item) => ({ label: item.label, value: item.value }))}
            />
          )}
        </Card>
      </div>

      {/* ================================================================
          ROW 3: Branch Performance + Attention
      ================================================================ */}
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)]">
        {/* Branch Performance */}
        <Card>
          <div className="mb-5 flex items-center gap-2">
            <div
              className="flex h-8 w-8 items-center justify-center rounded-lg"
              style={{ background: `${primaryColor}15`, color: primaryColor }}
            >
              <Building2 className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-foreground">
                {t("dashboard.charts.branchPerformance", "Branch Performance")}
              </h2>
              <p className="text-xs text-muted-foreground">
                {t(
                  "dashboard.charts.branchPerformanceDesc",
                  "Net sales comparison for accessible branches",
                )}
              </p>
            </div>
          </div>
          {branches.isPending ? (
            <div className="h-[230px] animate-pulse rounded-xl bg-surface-secondary" />
          ) : (
            <BarChart
              height={230}
              data={(branches.data?.data.items ?? []).map((item) => ({
                label: item.name,
                value: item.revenue,
              }))}
            />
          )}
        </Card>

        {/* Attention */}
        <Card>
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div
                className="flex h-8 w-8 items-center justify-center rounded-lg"
                style={{ background: "#D4893B15", color: "#D4893B" }}
              >
                <AlertTriangle className="h-4 w-4" />
              </div>
              <h2 className="text-base font-bold text-foreground">
                {t("dashboard.charts.needsAttention", "Needs Attention")}
              </h2>
            </div>
            {alertCount > 0 && (
              <span
                className="rounded-full px-2.5 py-1 text-xs font-bold"
                style={{ background: "#D4893B20", color: "#D4893B" }}
              >
                {alertCount}
              </span>
            )}
          </div>
          <div className="space-y-2.5">
            <AttentionRow
              to="/inventory/stock-balance"
              icon={Boxes}
              label={t("dashboard.attention.lowStock", "Low-stock products")}
              hint={t(
                "dashboard.attention.lowStockHint",
                "Items at or below reorder level",
              )}
              count={lowStockCount}
              tone="warning"
            />
            <AttentionRow
              to="/approvals"
              icon={ClipboardCheck}
              label={t("dashboard.attention.pendingApprovals", "Pending approvals")}
              hint={t(
                "dashboard.attention.pendingApprovalsHint",
                "Requests awaiting your decision",
              )}
              count={pendingApprovalsCount}
              tone="information"
            />
            <AttentionRow
              to="/shifts"
              icon={Clock3}
              label={t("dashboard.attention.openShifts", "Open or unclosed shifts")}
              hint={t(
                "dashboard.attention.openShiftsHint",
                "Shifts not yet reconciled",
              )}
              count={openShiftsCount}
              tone="destructive"
            />
          </div>

          {alertCount === 0 && (
            <div className="mt-4 p-3 rounded-xl bg-success/5 border border-success/20 flex items-center gap-2.5">
              <Zap className="h-4 w-4 text-success flex-shrink-0" />
              <p className="text-xs text-muted-foreground">
                {t(
                  "dashboard.attention.allClear",
                  "Everything looks good. No pending issues.",
                )}
              </p>
            </div>
          )}
        </Card>
      </div>

      {/* ================================================================
          QUICK LINKS
      ================================================================ */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
      >
        <div className="mb-3">
          <h2 className="text-base font-bold text-foreground">
            {t("dashboard.quickLinks.title", "Quick Actions")}
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            {t(
              "dashboard.quickLinks.subtitle",
              "Jump into the most common operations",
            )}
          </p>
        </div>

        <div className="grid gap-3 grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
          <QuickLink
            to="/pos"
            icon={ShoppingBag}
            label={t("dashboard.quickLinks.pos", "Open POS")}
            color={primaryColor}
          />
          <QuickLink
            to="/reports/sales"
            icon={TrendingUp}
            label={t("dashboard.quickLinks.salesReports", "Sales Reports")}
            color="#3A6B8C"
          />
          <QuickLink
            to="/inventory/stock-balance"
            icon={Boxes}
            label={t("dashboard.quickLinks.stock", "Stock Balances")}
            color={accentColor}
          />
          <QuickLink
            to="/approvals"
            icon={ClipboardCheck}
            label={t("dashboard.quickLinks.approvals", "Review Approvals")}
            color="#D4893B"
          />
          <QuickLink
            to="/expenses/create"
            icon={CreditCard}
            label={t("dashboard.quickLinks.expense", "Record Expense")}
            color="#B22222"
          />
          <QuickLink
            to="/users"
            icon={Users}
            label={t("dashboard.quickLinks.users", "Manage Users")}
            color="#7C3AED"
          />
        </div>
      </motion.div>

      {/* ================================================================
          FOOTER NOTE
      ================================================================ */}
      <p className="text-[11px] text-muted-foreground text-center pt-2">
        {t(
          "dashboard.footerNote",
          "Data refreshes automatically every 60 seconds. All times shown in Africa/Dar es Salaam.",
        )}
      </p>
    </section>
  );
}

// ============================================================================
// SUB-COMPONENTS
// ============================================================================

interface MiniStatProps {
  label: string;
  value: string;
  icon: React.ComponentType<{ className?: string }>;
  color: string;
}

function MiniStat({ label, value, icon: Icon, color }: MiniStatProps) {
  return (
    <motion.div
      variants={{
        hidden: { opacity: 0, y: 10 },
        visible: { opacity: 1, y: 0 },
      }}
    >
      <Card padding="sm" className="relative overflow-hidden">
        <div className="flex items-center gap-3">
          <span
            className="grid h-9 w-9 shrink-0 place-items-center rounded-lg"
            style={{ background: `${color}15`, color }}
          >
            <Icon className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wide truncate">
              {label}
            </p>
            <p className="text-sm font-bold text-foreground truncate">
              {value}
            </p>
          </div>
        </div>
      </Card>
    </motion.div>
  );
}

interface QuickLinkProps {
  to: string;
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  color: string;
}

function QuickLink({ to, icon: Icon, label, color }: QuickLinkProps) {
  return (
    <Link to={to}>
      <motion.div
        whileHover={{ y: -3 }}
        transition={{ duration: 0.15 }}
        className="flex flex-col items-center justify-center gap-2 p-4 rounded-xl border border-border bg-surface hover:border-primary/40 hover:shadow-md transition-all"
      >
        <span
          className="grid h-11 w-11 place-items-center rounded-xl"
          style={{ background: `${color}15`, color }}
        >
          <Icon className="h-5 w-5" />
        </span>
        <span className="text-xs font-medium text-foreground text-center leading-tight">
          {label}
        </span>
      </motion.div>
    </Link>
  );
}
