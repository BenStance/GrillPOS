import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  BadgePercent,
  Receipt,
  TrendingDown,
  TrendingUp,
  Wallet,
} from "lucide-react";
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
import { percent } from "../report-utils";
import type { SalesProduct } from "../reports.types";
type Tab = "products" | "categories";
export default function ProfitabilityReportPage() {
  const filters = useReportFilters();
  const [tab, setTab] = useState<Tab>("products");
  const summary = useQuery({
    queryKey: reportsKeys.report("profitability-summary", filters.applied),
    queryFn: ({ signal }) =>
      reportsApi.profitabilitySummary(filters.applied, { signal }),
  });
  const details = useQuery({
    queryKey: reportsKeys.report(`profitability-${tab}`, filters.applied),
    queryFn: ({ signal }) =>
      (tab === "products"
        ? reportsApi.profitabilityByProduct
        : reportsApi.profitabilityByCategory)(filters.applied, { signal }),
  });
  const value = summary.data?.data.data;
  const rows = details.data?.data.data ?? [];
  const result = Number(value?.basicOperationalResult ?? 0);
  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title="Profitability Report"
        subtitle="Operational sales, cost and expense performance."
        icon={<TrendingUp className="h-6 w-6" />}
      />
      <ReportFilters
        value={filters.draft}
        onChange={filters.setDraft}
        onApply={filters.apply}
        onReset={filters.reset}
      />
      {(summary.error || details.error) && (
        <Alert variant="error">
          {((summary.error || details.error) as ApiError).message}
        </Alert>
      )}
      {Number(value?.net_sales_before_tax ?? 0) > 0 &&
        Number(value?.costOfGoodsSold ?? 0) === 0 && (
          <Alert variant="warning" title="Cost coverage needs review">
            Sales exist for this period, but the report returned no posted cost
            of goods sold. Treat the operational result as incomplete.
          </Alert>
        )}
      <ReportSummary
        items={[
          {
            label: "Net sales before tax",
            value: formatCurrency(value?.net_sales_before_tax ?? 0),
            icon: Receipt,
          },
          {
            label: "Cost of goods sold",
            value: formatCurrency(value?.costOfGoodsSold ?? 0),
            icon: TrendingDown,
            tone: "warning",
          },
          {
            label: "Posted expenses",
            value: formatCurrency(value?.postedExpenses ?? 0),
            icon: Wallet,
            tone: "danger",
          },
          {
            label: "Operational result",
            value: formatCurrency(result),
            hint: value?.label ?? "Not formal accounting profit",
            icon: TrendingUp,
            tone: result < 0 ? "danger" : "success",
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
          { value: "products", label: "Products" },
          { value: "categories", label: "Categories" },
        ]}
      />
      <ReportTable
        title={`${tab === "products" ? "Product" : "Category"} profitability`}
        rows={rows}
        loading={details.isLoading}
        keyFor={(r, i) => r.product_id ?? r.category_id ?? String(i)}
        columns={columns(tab)}
      />
      <Alert variant="info" title="Operational view">
        This report combines posted receipt sales, inventory consumption and
        posted operational expenses. Use the Income Statement for formal
        ledger-based profit.
      </Alert>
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
    key: "sales",
    label: "Net sales",
    align: "right",
    render: (r) => formatCurrency(r.net_sales),
  },
  {
    key: "cost",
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
