import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { ClipboardCheck, Trash2, TriangleAlert, Wallet } from "lucide-react";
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
import { date, quantity, text } from "../report-utils";
import type { WastageRow } from "../reports.types";
export default function WastageReportPage() {
  const filters = useReportFilters();
  const query = useQuery({
    queryKey: reportsKeys.report("wastage", filters.applied),
    queryFn: ({ signal }) =>
      reportsApi.advancedWaste(filters.applied, { signal }),
  });
  const rows = query.data?.data ?? [];
  const total = rows.reduce((s, r) => s + Number(r.total_cost), 0);
  const pending = rows.filter(
    (r) => !["APPROVED", "POSTED"].includes(r.approval_status),
  ).length;
  const reasonData = useMemo(
    () =>
      Object.values(
        rows.reduce<Record<string, { label: string; value: number }>>(
          (a, r) => {
            const key = r.reason_name || "Unspecified";
            (a[key] ??= { label: key, value: 0 }).value += Number(r.total_cost);
            return a;
          },
          {},
        ),
      ).sort((a, b) => b.value - a.value),
    [rows],
  );
  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title="Wastage Report"
        subtitle="Controlled consumption, loss reasons and approval status."
        icon={<Trash2 className="h-6 w-6" />}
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
          { label: "Records", value: rows.length, icon: Trash2 },
          {
            label: "Recorded value",
            value: formatCurrency(total),
            icon: Wallet,
            tone: "danger",
          },
          {
            label: "Pending approval",
            value: pending,
            icon: TriangleAlert,
            tone: pending ? "warning" : "success",
          },
          {
            label: "Approved / posted",
            value: rows.length - pending,
            icon: ClipboardCheck,
            tone: "success",
          },
        ]}
      />
      <Card>
        <h2 className="mb-4 font-bold">Wastage value by reason</h2>
        <BarChart
          horizontal
          height={Math.max(180, reasonData.length * 40)}
          data={reasonData}
        />
      </Card>
      <ReportTable
        title="Wastage transactions"
        rows={rows}
        loading={query.isLoading}
        keyFor={(r) => r.id}
        columns={columns}
      />
      <p className="text-xs text-muted-foreground">
        Monetary wastage values may be aggregated. Quantities remain
        transaction-specific because products can use different units.
      </p>
    </div>
  );
}
const columns: ReportColumn<WastageRow>[] = [
  {
    key: "document",
    label: "Document",
    render: (r) => (
      <>
        <span className="font-mono font-semibold">{r.document_number}</span>
        <p className="text-xs text-muted-foreground">
          {date(r.transaction_date)}
        </p>
      </>
    ),
  },
  {
    key: "reason",
    label: "Reason / type",
    render: (r) => (
      <>
        {r.reason_name}
        <p className="text-xs text-muted-foreground">
          {text(r.consumption_type)}
        </p>
      </>
    ),
  },
  {
    key: "location",
    label: "Branch / location",
    render: (r) => (
      <>
        {r.branch_name}
        <p className="text-xs text-muted-foreground">{r.stock_location}</p>
      </>
    ),
  },
  {
    key: "status",
    label: "Status",
    render: (r) => (
      <>
        {text(r.status)}
        <p className="text-xs text-muted-foreground">
          {text(r.approval_status)}
        </p>
      </>
    ),
  },
  {
    key: "by",
    label: "Recorded by",
    render: (r) => `${r.first_name} ${r.last_name}`,
  },
  {
    key: "quantity",
    label: "Quantity",
    align: "right",
    render: (r) => quantity(r.total_quantity),
  },
  {
    key: "value",
    label: "Value",
    align: "right",
    render: (r) => formatCurrency(r.total_cost),
  },
];
