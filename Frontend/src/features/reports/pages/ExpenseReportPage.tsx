import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Banknote, FileText, Receipt, Wallet } from "lucide-react";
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
import { ReportTabs } from "../components/ReportTabs";
import { ReportTable, type ReportColumn } from "../components/ReportTable";
import { date, percent } from "../report-utils";
import type { ExpenseDetail, ExpenseGroup } from "../reports.types";
type Tab = "category" | "branch" | "details";
export default function ExpenseReportPage() {
  const filters = useReportFilters();
  const [tab, setTab] = useState<Tab>("category");
  const summary = useQuery({
    queryKey: reportsKeys.report("expense-summary", filters.applied),
    queryFn: ({ signal }) =>
      reportsApi.expenseSummary(filters.applied, { signal }),
  });
  const details = useQuery({
    queryKey: reportsKeys.report(`expense-${tab}`, filters.applied),
    queryFn: async ({ signal }) => {
      if (tab === "details")
        return (await reportsApi.expenseDetails(filters.applied, { signal }))
          .data.data as ExpenseDetail[];
      return (
        await (
          tab === "category"
            ? reportsApi.expensesByCategory
            : reportsApi.expensesByBranch
        )(filters.applied, { signal })
      ).data.data as ExpenseGroup[];
    },
  });
  const value = summary.data?.data.data;
  const rows = details.data ?? [];
  const error = summary.error || details.error;
  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title="Expense Report"
        subtitle="Posted operational expenses by category, branch and transaction."
        icon={<Wallet className="h-6 w-6" />}
      />
      <ReportFilters
        value={filters.draft}
        onChange={filters.setDraft}
        onApply={filters.apply}
        onReset={filters.reset}
      />
      {error && <Alert variant="error">{(error as ApiError).message}</Alert>}
      <ReportSummary
        items={[
          {
            label: "Posted expenses",
            value: formatCurrency(value?.total_expenses ?? 0),
            icon: Wallet,
            tone: "danger",
          },
          {
            label: "Transactions",
            value: value?.expense_count ?? 0,
            icon: Receipt,
          },
          {
            label: "Cash expenses",
            value: formatCurrency(value?.cash_expenses ?? 0),
            icon: Banknote,
          },
          {
            label: "Average expense",
            value: formatCurrency(value?.average_expense ?? 0),
            icon: FileText,
          },
        ]}
      />
      <ReportTabs
        value={tab}
        onChange={setTab}
        tabs={[
          { value: "category", label: "By category" },
          { value: "branch", label: "By branch" },
          { value: "details", label: "Transactions" },
        ]}
      />
      {tab !== "details" ? (
        <>
          <Card>
            <h2 className="mb-4 font-bold text-foreground">
              Expense distribution
            </h2>
            <BarChart
              horizontal
              height={Math.max(180, rows.length * 38)}
              data={(rows as ExpenseGroup[]).map((r) => ({
                label: r.category_name ?? r.branch_name ?? "Unknown",
                value: Number(r.total_amount),
              }))}
            />
          </Card>
          <ReportTable
            title={tab === "category" ? "Category totals" : "Branch totals"}
            rows={rows as ExpenseGroup[]}
            loading={details.isLoading}
            keyFor={(r, i) => r.category_id ?? r.branch_id ?? String(i)}
            columns={groupColumns(tab)}
          />
        </>
      ) : (
        <ReportTable
          title="Posted expense transactions"
          rows={rows as ExpenseDetail[]}
          loading={details.isLoading}
          pagination={{ page: filters.applied.page ?? 1, pageSize: filters.applied.pageSize ?? 20, onPage: filters.setPage }}
          keyFor={(r) => r.id}
          columns={detailColumns}
        />
      )}
      <p className="text-xs text-muted-foreground">
        This is an operational expense report. Formal financial statements are
        generated from posted general-ledger entries.
      </p>
    </div>
  );
}
const groupColumns = (
  tab: "category" | "branch",
): ReportColumn<ExpenseGroup>[] => [
  {
    key: "name",
    label: tab === "category" ? "Category" : "Branch",
    render: (r) => (
      <span className="font-semibold text-foreground">
        {r.category_name ?? r.branch_name}
      </span>
    ),
  },
  {
    key: "count",
    label: "Entries",
    align: "right",
    render: (r) => r.expense_count,
  },
  {
    key: "total",
    label: "Total",
    align: "right",
    render: (r) => formatCurrency(r.total_amount),
  },
  {
    key: "share",
    label: "Share",
    align: "right",
    render: (r) => percent(r.percentage),
  },
];
const detailColumns: ReportColumn<ExpenseDetail>[] = [
  {
    key: "document",
    label: "Document",
    render: (r) => (
      <span className="font-mono font-semibold">{r.document_number}</span>
    ),
  },
  { key: "date", label: "Date", render: (r) => date(r.expense_date) },
  { key: "category", label: "Category", render: (r) => r.category_name },
  { key: "description", label: "Description", render: (r) => r.description },
  { key: "method", label: "Payment", render: (r) => r.payment_method },
  {
    key: "amount",
    label: "Amount",
    align: "right",
    render: (r) => formatCurrency(r.amount),
  },
];
