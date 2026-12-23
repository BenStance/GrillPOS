import { useQueries } from "@tanstack/react-query";
import { dashboardApi, type DashboardFilters, type DashboardTrendFilters } from "../api/dashboard.api";
import { dashboardKeys } from "../api/dashboard.keys";
export function useOwnerDashboard(filters: DashboardFilters = {}) {
  const trend: DashboardTrendFilters = { ...filters, groupBy: filters.period === "TODAY" ? "HOUR" : filters.period === "THIS_YEAR" ? "MONTH" : "DAY" };
  const queries = useQueries({ queries: [
    { queryKey: dashboardKeys.owner.summary(filters), queryFn: () => dashboardApi.owner.summary(filters), staleTime: 30_000 },
    { queryKey: dashboardKeys.owner.salesTrend(trend), queryFn: () => dashboardApi.owner.salesTrend(trend), staleTime: 45_000 },
    { queryKey: dashboardKeys.owner.salesByCategory(filters), queryFn: () => dashboardApi.owner.salesByCategory(filters), staleTime: 45_000 },
    { queryKey: dashboardKeys.owner.paymentMethods(filters), queryFn: () => dashboardApi.owner.paymentMethods(filters), staleTime: 45_000 },
    { queryKey: dashboardKeys.owner.profitability(trend), queryFn: () => dashboardApi.owner.profitabilityTrend(trend), staleTime: 45_000 },
    { queryKey: dashboardKeys.owner.expensesByCategory(filters), queryFn: () => dashboardApi.owner.expensesByCategory(filters), staleTime: 45_000 },
    { queryKey: dashboardKeys.owner.branches(filters), queryFn: () => dashboardApi.owner.branchPerformance(filters), staleTime: 45_000 },
    { queryKey: dashboardKeys.owner.attention(filters), queryFn: () => dashboardApi.owner.attentionItems(filters), staleTime: 30_000 },
  ] });
  return { summary: queries[0], salesTrend: queries[1], salesByCategory: queries[2], paymentMethods: queries[3], profitabilityTrend: queries[4], expensesByCategory: queries[5], branchPerformance: queries[6], attentionItems: queries[7], isLoading: queries.some((query) => query.isPending), isError: queries.some((query) => query.isError) };
}
