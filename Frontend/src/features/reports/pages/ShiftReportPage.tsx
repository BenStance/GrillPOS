import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Banknote, Clock, Scale } from "lucide-react";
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
import { dateTime, text } from "../report-utils";
import type {
  CashMovement,
  ShiftPayment,
  ShiftSummary,
} from "../reports.types";
type Tab = "shifts" | "payments" | "movements";
export default function ShiftReportPage() {
  const filters = useReportFilters();
  const [tab, setTab] = useState<Tab>("shifts");
  const query = useQuery({
    queryKey: reportsKeys.report(`shift-${tab}`, filters.applied),
    queryFn: async ({ signal }) => {
      if (tab === "payments")
        return (
          await reportsApi.shiftPaymentReconciliation(filters.applied, {
            signal,
          })
        ).data.data as ShiftPayment[];
      if (tab === "movements")
        return (
          await reportsApi.shiftCashMovements(filters.applied, { signal })
        ).data.data as CashMovement[];
      return (await reportsApi.shiftSummary(filters.applied, { signal })).data
        .data as ShiftSummary[];
    },
  });
  const rows = query.data ?? [];
  const shifts = tab === "shifts" ? (rows as ShiftSummary[]) : [];
  const closed = shifts.filter((r) => r.closed_at);
  const difference = closed.reduce(
    (sum, r) => sum + Number(r.cash_difference ?? 0),
    0,
  );
  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title="Shift Report"
        subtitle="Cashier sessions, payment counts and drawer movements."
        icon={<Clock className="h-6 w-6" />}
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
          { label: "Shifts shown", value: shifts.length, icon: Clock },
          {
            label: "Closed shifts",
            value: closed.length,
            icon: Scale,
            tone: "success",
          },
          {
            label: "Net cash variance",
            value: formatCurrency(difference),
            hint: "Negative is shortage; positive is extra",
            icon: Banknote,
            tone: difference < 0 ? "danger" : "success",
          },
        ]}
      />
      <ReportTabs
        value={tab}
        onChange={setTab}
        tabs={[
          { value: "shifts", label: "Shift summary" },
          { value: "payments", label: "Payment reconciliation" },
          { value: "movements", label: "Cash movements" },
        ]}
      />
      {tab === "shifts" ? (
        <ReportTable
          title="Cashier shifts"
          rows={rows as ShiftSummary[]}
          loading={query.isLoading}
          pagination={{ page: filters.applied.page ?? 1, pageSize: filters.applied.pageSize ?? 20, onPage: filters.setPage }}
          keyFor={(r) => r.id}
          columns={shiftColumns}
        />
      ) : tab === "payments" ? (
        <ReportTable
          title="Payment reconciliation"
          rows={rows as ShiftPayment[]}
          loading={query.isLoading}
          keyFor={(r, i) => `${r.shift_id}-${r.payment_method_id}-${i}`}
          columns={paymentColumns}
        />
      ) : (
        <ReportTable
          title="Cash movements"
          rows={rows as CashMovement[]}
          loading={query.isLoading}
          pagination={{ page: filters.applied.page ?? 1, pageSize: filters.applied.pageSize ?? 20, onPage: filters.setPage }}
          keyFor={(r) => r.id}
          columns={movementColumns}
        />
      )}
      <p className="text-xs text-muted-foreground">
        Cash variance equals declared cash minus expected cash. Open shifts show
        “Not closed” because no final declaration exists.
      </p>
    </div>
  );
}
const shiftColumns: ReportColumn<ShiftSummary>[] = [
  {
    key: "shift",
    label: "Shift",
    render: (r) => (
      <span className="font-mono font-semibold">{r.shift_number}</span>
    ),
  },
  {
    key: "cashier",
    label: "Cashier",
    render: (r) => `${r.first_name} ${r.last_name}`,
  },
  { key: "opened", label: "Opened", render: (r) => dateTime(r.opened_at) },
  { key: "closed", label: "Closed", render: (r) => dateTime(r.closed_at) },
  {
    key: "expected",
    label: "Expected cash",
    align: "right",
    render: (r) =>
      r.expected_cash === null ? "Not closed" : formatCurrency(r.expected_cash),
  },
  {
    key: "declared",
    label: "Declared",
    align: "right",
    render: (r) =>
      r.declared_cash === null ? "Not closed" : formatCurrency(r.declared_cash),
  },
  {
    key: "difference",
    label: "Difference",
    align: "right",
    render: (r) =>
      r.cash_difference === null ? (
        <span className="text-muted-foreground">Not closed</span>
      ) : (
        <span
          className={
            Number(r.cash_difference) < 0
              ? "font-bold text-destructive"
              : "font-bold text-success"
          }
        >
          {formatCurrency(r.cash_difference)}
        </span>
      ),
  },
];
const paymentColumns: ReportColumn<ShiftPayment>[] = [
  {
    key: "shift",
    label: "Shift",
    render: (r) => (
      <span className="font-mono font-semibold">{r.shift_number}</span>
    ),
  },
  { key: "method", label: "Method", render: (r) => r.name },
  {
    key: "expected",
    label: "Expected",
    align: "right",
    render: (r) => formatCurrency(r.expected_amount),
  },
  {
    key: "counted",
    label: "Counted",
    align: "right",
    render: (r) =>
      r.counted_amount === null
        ? "Not closed"
        : formatCurrency(r.counted_amount),
  },
  {
    key: "variance",
    label: "Variance",
    align: "right",
    render: (r) =>
      r.variance_amount === null
        ? "Not closed"
        : formatCurrency(r.variance_amount),
  },
  {
    key: "tx",
    label: "Completed / reversed",
    align: "right",
    render: (r) => `${r.completed_count} / ${r.reversed_count}`,
  },
];
const movementColumns: ReportColumn<CashMovement>[] = [
  {
    key: "shift",
    label: "Shift",
    render: (r) => (
      <span className="font-mono font-semibold">{r.shift_number}</span>
    ),
  },
  { key: "time", label: "Time", render: (r) => dateTime(r.created_at) },
  { key: "type", label: "Type", render: (r) => text(r.movement_type) },
  { key: "reason", label: "Reason", render: (r) => r.reason },
  {
    key: "user",
    label: "Recorded by",
    render: (r) => `${r.first_name} ${r.last_name}`,
  },
  {
    key: "amount",
    label: "Amount",
    align: "right",
    render: (r) => formatCurrency(r.amount),
  },
];
