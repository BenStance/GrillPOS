import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  BarChart3,
  Banknote,
  Percent,
  Receipt,
  ShoppingBag,
  TrendingUp,
} from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { Card } from "@/components/ui/Card";
import { Alert } from "@/components/ui/Alert";
import { AreaChart } from "@/features/platform/components/charts/AreaChart";
import { BarChart } from "@/features/platform/components/charts/BarChart";
import { formatCurrency } from "@/utils/currency";
import type { ApiError } from "@/types/api.types";
import { reportsApi } from "../api/reports.api";
import { reportsKeys } from "../api/reports.keys";
import { useReportFilters } from "../hooks/useReportFilters";
import { ReportFilters } from "../components/ReportFilters";
import { ReportSummary } from "../components/ReportSummary";
import { ReportTabs } from "../components/ReportTabs";
import { ReportTable, type ReportColumn } from "../components/ReportTable";
import { date, percent, quantity } from "../report-utils";
import type { SalesPayment, SalesProduct, SalesUser } from "../reports.types";

type Tab = "products" | "categories" | "payments" | "users";
export default function SalesReportPage() {
  const filters = useReportFilters("DAY");
  const [tab, setTab] = useState<Tab>("products");
  const summary = useQuery({
    queryKey: reportsKeys.report("sales-summary", filters.applied),
    queryFn: ({ signal }) =>
      reportsApi.salesSummary(filters.applied, { signal }),
  });
  const trend = useQuery({
    queryKey: reportsKeys.report("sales-trend", filters.applied),
    queryFn: ({ signal }) =>
      reportsApi.salesByPeriod(filters.applied, { signal }),
  });
  const details = useQuery({
    queryKey: reportsKeys.report(`sales-${tab}`, filters.applied),
    queryFn: async ({ signal }) => {
      if (tab === "payments")
        return (
          await reportsApi.salesByPaymentMethod(filters.applied, { signal })
        ).data.data as SalesPayment[];
      if (tab === "users")
        return (await reportsApi.salesByUser(filters.applied, { signal })).data
          .data as SalesUser[];
      return (
        await (
          tab === "products"
            ? reportsApi.salesByProduct
            : reportsApi.salesByCategory
        )(filters.applied, { signal })
      ).data.data as SalesProduct[];
    },
  });
  const value = summary.data?.data.data;
  const periods = trend.data?.data.data ?? [];
  const rows = details.data ?? [];
  const error = summary.error || trend.error || details.error;
  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title="Sales Report"
        subtitle="Posted receipt revenue, collections and selling performance."
        icon={<TrendingUp className="h-6 w-6" />}
      />
      <ReportFilters
        value={filters.draft}
        onChange={filters.setDraft}
        onApply={filters.apply}
        onReset={filters.reset}
        showGrouping
      />
      {error && <Alert variant="error">{(error as ApiError).message}</Alert>}
      <ReportSummary
        items={[
          {
            label: "Gross sales",
            value: formatCurrency(value?.gross_sales ?? 0),
            icon: ShoppingBag,
          },
          {
            label: "Discounts",
            value: formatCurrency(value?.discounts ?? 0),
            icon: Percent,
            tone: "warning",
          },
          {
            label: "Total sales",
            value: formatCurrency(value?.total_sales ?? 0),
            hint: "Receipt total including tax",
            icon: TrendingUp,
            tone: "success",
          },
          {
            label: "Tax",
            value: formatCurrency(value?.tax_amount ?? 0),
            icon: Banknote,
          },
          {
            label: "Receipts",
            value: value?.receipt_count ?? 0,
            icon: Receipt,
          },
          {
            label: "Average receipt",
            value: formatCurrency(value?.average_receipt_value ?? 0),
            icon: BarChart3,
          },
          {
            label: "Collections",
            value: formatCurrency(value?.amount_collected ?? 0),
            hint: "Cash received; not revenue",
            icon: Banknote,
            tone: "success",
          },
        ]}
      />
      <Card>
        <h2 className="mb-4 font-bold text-foreground">Sales trend</h2>
        <AreaChart
          data={periods.map((item) => Number(item.total_sales))}
          labels={periods.map((item) => date(item.period))}
          height={250}
          gradientId="sales-report-trend"
        />
      </Card>
      <ReportTabs
        value={tab}
        onChange={setTab}
        tabs={[
          { value: "products", label: "Products" },
          { value: "categories", label: "Categories" },
          { value: "payments", label: "Collections" },
          { value: "users", label: "Users" },
        ]}
      />
      {tab === "products" || tab === "categories" ? (
        <>
          <Card>
            <h2 className="mb-4 font-bold text-foreground">Top {tab}</h2>
            <BarChart
              horizontal
              height={Math.max(180, rows.length * 38)}
              data={(rows as SalesProduct[])
                .slice(0, 10)
                .map((item) => ({
                  label: item.product_name ?? item.category_name ?? "Unknown",
                  value: Number(item.net_sales),
                }))}
            />
          </Card>
          <ReportTable
            title={`${tab === "products" ? "Product" : "Category"} performance`}
            rows={rows as SalesProduct[]}
            loading={details.isLoading}
            pagination={{ page: filters.applied.page ?? 1, pageSize: filters.applied.pageSize ?? 20, onPage: filters.setPage }}
            keyFor={(row, index) =>
              row.product_id ?? row.category_id ?? String(index)
            }
            columns={productColumns(tab)}
          />
        </>
      ) : tab === "payments" ? (
        <ReportTable
          title="Payment collections"
          rows={rows as SalesPayment[]}
          loading={details.isLoading}
          keyFor={(row) => row.id}
          columns={paymentColumns}
        />
      ) : (
        <ReportTable
          title="Sales by user"
          rows={rows as SalesUser[]}
          loading={details.isLoading}
          keyFor={(row) => row.id}
          columns={userColumns}
        />
      )}
      <p className="text-xs text-muted-foreground">
        Revenue figures are based on posted receipts. Collection figures are
        shown separately and include completed payments.
      </p>
    </div>
  );
}
const productColumns = (
  tab: "products" | "categories",
): ReportColumn<SalesProduct>[] => [
  {
    key: "name",
    label: tab === "products" ? "Product" : "Category",
    render: (r) => (
      <span className="font-semibold text-foreground">
        {r.product_name ?? r.category_name}
      </span>
    ),
  },
  {
    key: "qty",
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
const paymentColumns: ReportColumn<SalesPayment>[] = [
  {
    key: "name",
    label: "Method",
    render: (r) => (
      <span className="font-semibold text-foreground">{r.name}</span>
    ),
  },
  {
    key: "count",
    label: "Transactions",
    align: "right",
    render: (r) => r.transaction_count,
  },
  {
    key: "completed",
    label: "Completed",
    align: "right",
    render: (r) => formatCurrency(r.completed_amount),
  },
  {
    key: "reversed",
    label: "Reversed",
    align: "right",
    render: (r) => formatCurrency(r.reversed_amount),
  },
  {
    key: "net",
    label: "Net collections",
    align: "right",
    render: (r) => formatCurrency(r.net_amount),
  },
];
const userColumns: ReportColumn<SalesUser>[] = [
  {
    key: "name",
    label: "Team member",
    render: (r) => (
      <span className="font-semibold text-foreground">
        {r.first_name} {r.last_name}
      </span>
    ),
  },
  {
    key: "orders",
    label: "Orders",
    align: "right",
    render: (r) => r.orders_handled,
  },
  { key: "tabs", label: "Tabs", align: "right", render: (r) => r.tabs_handled },
  {
    key: "sales",
    label: "Sales",
    align: "right",
    render: (r) => formatCurrency(r.sales_value),
  },
  {
    key: "discount",
    label: "Discounts",
    align: "right",
    render: (r) => formatCurrency(r.discounts_applied),
  },
  { key: "voids", label: "Voids", align: "right", render: (r) => r.voids },
];
