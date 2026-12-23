import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { BadgePercent, CircleDollarSign, TrendingUp } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { Alert } from "@/components/ui/Alert";
import { formatCurrency } from "@/utils/currency";
import type { ApiError } from "@/types/api.types";
import { reportsApi } from "../api/reports.api";
import { reportsKeys } from "../api/reports.keys";
import { useReportFilters } from "../hooks/useReportFilters";
import { ReportFilters } from "../components/ReportFilters";
import { ReportSummary } from "../components/ReportSummary";
import { ReportTabs } from "../components/ReportTabs";
import { ReportTable, type ReportColumn } from "../components/ReportTable";
import { percent, quantity } from "../report-utils";
import type { SalesProduct } from "../reports.types";
type Tab = "products" | "categories";
export default function GrossProfitReportPage() {
  const filters = useReportFilters();
  const [tab, setTab] = useState<Tab>("products");
  const summary = useQuery({
    queryKey: reportsKeys.report("gross-profit-summary", filters.applied),
    queryFn: ({ signal }) =>
      reportsApi.profitabilitySummary(filters.applied, { signal }),
  });
  const details = useQuery({
    queryKey: reportsKeys.report(`gross-profit-${tab}`, filters.applied),
    queryFn: ({ signal }) =>
      (tab === "products"
        ? reportsApi.profitabilityByProduct
        : reportsApi.profitabilityByCategory)(filters.applied, { signal }),
  });
  const value = summary.data?.data.data;
  const rows = details.data?.data.data ?? [];
  const error = summary.error || details.error;
  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title="Gross Profit Report"
        subtitle="Sales less inventory cost of goods consumed."
        icon={<BadgePercent className="h-6 w-6" />}
      />
      <ReportFilters
        value={filters.draft}
        onChange={filters.setDraft}
        onApply={filters.apply}
        onReset={filters.reset}
      />
      {error && <Alert variant="error">{(error as ApiError).message}</Alert>}
      {Number(value?.net_sales_before_tax ?? 0) > 0 &&
        Number(value?.costOfGoodsSold ?? 0) === 0 && (
          <Alert variant="warning" title="Cost coverage needs review">
            Sales exist for this period, but no posted sale-consumption cost was
            returned. Gross profit may be incomplete until inventory costing is
            posted.
          </Alert>
        )}
      <ReportSummary
        items={[
          {
            label: "Net sales before tax",
            value: formatCurrency(value?.net_sales_before_tax ?? 0),
            icon: CircleDollarSign,
          },
          {
            label: "Cost of goods sold",
            value: formatCurrency(value?.costOfGoodsSold ?? 0),
            icon: TrendingUp,
            tone: "warning",
          },
          {
            label: "Gross profit",
            value: formatCurrency(value?.grossProfit ?? 0),
            icon: TrendingUp,
            tone: Number(value?.grossProfit ?? 0) < 0 ? "danger" : "success",
          },
          {
            label: "Gross margin",
            value: percent(value?.grossMarginPercentage ?? 0),
            icon: BadgePercent,
          },
        ]}
      />
      <ReportTabs
        value={tab}
        onChange={setTab}
        tabs={[
          { value: "products", label: "By product" },
          { value: "categories", label: "By category" },
        ]}
      />
      <ReportTable
        title={`${tab === "products" ? "Product" : "Category"} gross profit`}
        rows={rows}
        loading={details.isLoading}
        keyFor={(r, i) => r.product_id ?? r.category_id ?? String(i)}
        columns={columns(tab)}
      />
      <p className="text-xs text-muted-foreground">
        Gross profit equals net sales before tax minus posted inventory
        consumption. It excludes operating expenses and is not accounting net
        profit.
      </p>
    </div>
  );
}
const columns = (tab: Tab): ReportColumn<SalesProduct>[] => [
  {
    key: "name",
    label: tab === "products" ? "Product" : "Category",
    render: (r) => (
      <span className="font-semibold">{r.product_name ?? r.category_name}</span>
    ),
  },
  {
    key: "quantity",
    label: "Quantity",
    align: "right",
    render: (r) => quantity(r.quantity_sold),
  },
  {
    key: "sales",
    label: "Net sales",
    align: "right",
    render: (r) => formatCurrency(r.net_sales),
  },
  {
    key: "cogs",
    label: "COGS",
    align: "right",
    render: (r) => formatCurrency(r.cogs),
  },
  {
    key: "profit",
    label: "Gross profit",
    align: "right",
    render: (r) => formatCurrency(r.gross_profit),
  },
  {
    key: "margin",
    label: "Margin",
    align: "right",
    render: (r) => percent(r.gross_margin_percentage),
  },
];
