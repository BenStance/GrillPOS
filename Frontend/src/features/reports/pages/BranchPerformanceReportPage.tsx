import { useQuery } from "@tanstack/react-query";
import { Building2, Receipt, TrendingUp, Wallet } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { Alert } from "@/components/ui/Alert";
import { Card } from "@/components/ui/Card";
import { BarChart } from "@/features/platform/components/charts/BarChart";
import { formatCurrency } from "@/utils/currency";
import type { ApiError } from "@/types/api.types";
import { reportsApi } from "../api/reports.api";
import { reportsKeys } from "../api/reports.keys";
import { useReportFilters } from "../hooks/useReportFilters";
import { ReportFilters } from "../components/ReportFilters";
import { ReportSummary } from "../components/ReportSummary";
import { ReportTable, type ReportColumn } from "../components/ReportTable";
import type { BranchPerformance } from "../reports.types";
export default function BranchPerformanceReportPage() {
  const filters = useReportFilters();
  const query = useQuery({
    queryKey: reportsKeys.report("branch-performance", filters.applied),
    queryFn: ({ signal }) =>
      reportsApi.compareBranches(filters.applied, { signal }),
  });
  const rows = query.data?.data ?? [];
  const sales = rows.reduce((s, r) => s + Number(r.net_sales_before_tax), 0);
  const result = rows.reduce((s, r) => s + Number(r.operational_result), 0);
  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title="Branch Performance"
        subtitle="Compare posted sales, inventory cost and operational expenses across branches."
        icon={<Building2 className="h-6 w-6" />}
      />
      <ReportFilters
        value={filters.draft}
        onChange={filters.setDraft}
        onApply={filters.apply}
        onReset={filters.reset}
      />
      {query.error && (
        <Alert variant="error">{(query.error as ApiError).message}</Alert>
      )}
      <ReportSummary
        items={[
          { label: "Branches", value: rows.length, icon: Building2 },
          { label: "Net sales", value: formatCurrency(sales), icon: Receipt },
          {
            label: "Operational result",
            value: formatCurrency(result),
            icon: TrendingUp,
            tone: result < 0 ? "danger" : "success",
          },
          {
            label: "Posted expenses",
            value: formatCurrency(
              rows.reduce((s, r) => s + Number(r.expenses), 0),
            ),
            icon: Wallet,
            tone: "warning",
          },
        ]}
      />
      <div className="grid gap-4 xl:grid-cols-2">
        <Card>
          <h2 className="mb-4 font-bold">Net sales by branch</h2>
          <BarChart
            horizontal
            height={Math.max(200, rows.length * 44)}
            data={rows.map((r) => ({
              label: r.branch_name,
              value: Number(r.net_sales_before_tax),
            }))}
          />
        </Card>
        <Card>
          <h2 className="mb-4 font-bold">Operational result by branch</h2>
          <BarChart
            horizontal
            height={Math.max(200, rows.length * 44)}
            data={rows.map((r) => ({
              label: r.branch_name,
              value: Math.max(0, Number(r.operational_result)),
            }))}
          />
        </Card>
      </div>
      <ReportTable
        title="Branch comparison"
        rows={rows}
        loading={query.isLoading}
        keyFor={(r) => r.branch_id}
        columns={columns}
      />
      <p className="text-xs text-muted-foreground">
        Operational result is net sales before tax less inventory consumption
        and posted operational expenses; it is not a formal accounting profit.
      </p>
    </div>
  );
}
const columns: ReportColumn<BranchPerformance>[] = [
  {
    key: "branch",
    label: "Branch",
    render: (r) => <span className="font-semibold">{r.branch_name}</span>,
  },
  {
    key: "receipts",
    label: "Receipts",
    align: "right",
    render: (r) => r.receipt_count,
  },
  {
    key: "sales",
    label: "Net sales",
    align: "right",
    render: (r) => formatCurrency(r.net_sales_before_tax),
  },
  {
    key: "cogs",
    label: "COGS",
    align: "right",
    render: (r) => formatCurrency(r.cost_of_goods_sold),
  },
  {
    key: "expenses",
    label: "Expenses",
    align: "right",
    render: (r) => formatCurrency(r.expenses),
  },
  {
    key: "gross",
    label: "Gross profit",
    align: "right",
    render: (r) => formatCurrency(r.gross_profit),
  },
  {
    key: "result",
    label: "Operational result",
    align: "right",
    render: (r) => (
      <span
        className={
          Number(r.operational_result) < 0
            ? "font-bold text-destructive"
            : "font-bold text-success"
        }
      >
        {formatCurrency(r.operational_result)}
      </span>
    ),
  },
];
