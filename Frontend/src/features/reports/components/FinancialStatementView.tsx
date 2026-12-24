import { SortableTable } from "@/components/common/SortableTable";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CalendarDays, Download, Scale } from "lucide-react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { LoadingScreen } from "@/components/common/LoadingScreen";
import { accountingApi } from "@/features/accounting/api/accounting.api";
import { accountingKeys } from "@/features/accounting/api/accounting.keys";
import type {
  AccountClass,
  BalanceSheet,
  FinancialStatementLine,
  IncomeStatement,
  TrialBalanceLine,
} from "@/features/accounting/accounting.types";
import type { ApiError } from "@/types/api.types";
import { formatCurrency } from "@/utils/currency";

export type StatementKind = "trial" | "profit-loss" | "balance-sheet";
const today = new Date().toISOString().slice(0, 10);
const yearStart = `${new Date().getFullYear()}-01-01`;

export function FinancialStatementView({ kind }: { kind: StatementKind }) {
  const [draftFrom, setDraftFrom] = useState(yearStart);
  const [draftTo, setDraftTo] = useState(today);
  const [dates, setDates] = useState({ from: yearStart, to: today });
  const trial = useQuery({
    queryKey: accountingKeys.trialBalance(dates),
    queryFn: ({ signal }) =>
      accountingApi.getTrialBalance(
        { dateFrom: dates.from, dateTo: dates.to },
        { signal },
      ),
    enabled: kind === "trial",
  });
  const income = useQuery({
    queryKey: accountingKeys.incomeStatement(dates),
    queryFn: ({ signal }) =>
      accountingApi.getIncomeStatement(
        { dateFrom: dates.from, dateTo: dates.to },
        { signal },
      ),
    enabled: kind === "profit-loss",
  });
  const balance = useQuery({
    queryKey: accountingKeys.balanceSheet({ asOf: dates.to }),
    queryFn: ({ signal }) =>
      accountingApi.getBalanceSheet({ asOf: dates.to }, { signal }),
    enabled: kind === "balance-sheet",
  });
  const query =
    kind === "trial" ? trial : kind === "profit-loss" ? income : balance;
  const trialLines = useMemo(
    () => (trial.data?.data ?? []) as TrialBalanceLine[],
    [trial.data?.data],
  );
  const incomeData = income.data?.data as IncomeStatement | undefined;
  const balanceData = balance.data?.data as BalanceSheet | undefined;
  const statementLines =
    kind === "profit-loss"
      ? (incomeData?.lines ?? [])
      : (balanceData?.lines ?? []);
  const trialTotals = useMemo(
    () => ({
      debit: trialLines.reduce((s, l) => s + Number(l.debit), 0),
      credit: trialLines.reduce((s, l) => s + Number(l.credit), 0),
    }),
    [trialLines],
  );
  if (query.isLoading)
    return <LoadingScreen text="Preparing financial statement..." />;
  return (
    <div className="space-y-5">
      <Card>
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="grid flex-1 gap-3 sm:grid-cols-2">
            {kind !== "balance-sheet" && (
              <Input
                label="From date"
                type="date"
                value={draftFrom}
                max={draftTo}
                onChange={(e) => setDraftFrom(e.target.value)}
                leftIcon={<CalendarDays className="h-4 w-4" />}
              />
            )}
            <Input
              label={kind === "balance-sheet" ? "As at" : "To date"}
              type="date"
              value={draftTo}
              min={kind === "balance-sheet" ? undefined : draftFrom}
              max={today}
              onChange={(e) => setDraftTo(e.target.value)}
              leftIcon={<CalendarDays className="h-4 w-4" />}
            />
          </div>
          <div className="flex gap-2">
            <Button onClick={() => setDates({ from: draftFrom, to: draftTo })}>
              Apply Filters
            </Button>
            <Button variant="outline" onClick={() => window.print()}>
              <Download className="h-4 w-4" />
              Print
            </Button>
          </div>
        </div>
      </Card>
      {query.error && (
        <Alert variant="error">{(query.error as ApiError).message}</Alert>
      )}
      {kind === "trial" && (
        <SummaryGrid
          items={[
            { label: "Total debits", value: trialTotals.debit },
            { label: "Total credits", value: trialTotals.credit },
            {
              label: "Difference",
              value: trialTotals.debit - trialTotals.credit,
              danger: Math.abs(trialTotals.debit - trialTotals.credit) > 0.01,
            },
          ]}
        />
      )}
      {kind === "profit-loss" && incomeData && (
        <SummaryGrid
          items={[
            { label: "Revenue", value: incomeData.totals.revenue },
            { label: "Cost of sales", value: incomeData.totals.costOfSales },
            { label: "Gross profit", value: incomeData.totals.grossProfit },
            { label: "Operating expenses", value: incomeData.totals.expenses },
            {
              label: "Net profit / loss",
              value: incomeData.totals.netProfit,
              danger: incomeData.totals.netProfit < 0,
            },
          ]}
        />
      )}
      {kind === "balance-sheet" && balanceData && (
        <>
          <SummaryGrid
            items={[
              { label: "Total assets", value: balanceData.totals.assets },
              {
                label: "Total liabilities",
                value: balanceData.totals.liabilities,
              },
              { label: "Equity", value: balanceData.totals.equity },
              {
                label: "Current result",
                value: balanceData.totals.currentResult,
                danger: balanceData.totals.currentResult < 0,
              },
              {
                label: "Accounting difference",
                value: balanceData.totals.difference,
                danger: !balanceData.totals.isBalanced,
              },
            ]}
          />
          {!balanceData.totals.isBalanced && (
            <Alert variant="warning" title="Balance sheet is not balanced">
              The ledger difference is{" "}
              {formatCurrency(balanceData.totals.difference)}. No balancing
              value has been fabricated.
            </Alert>
          )}
        </>
      )}
      {kind === "trial" ? (
        <TrialTable lines={trialLines} />
      ) : (
        <StatementTable lines={statementLines} />
      )}
      <p className="text-xs text-muted-foreground">
        Figures are generated by the backend from posted general-ledger entries
        for the selected branch. Unposted operational documents are excluded.
        Generated{" "}
        {kind === "profit-loss"
          ? formatGenerated(incomeData?.generatedAt)
          : kind === "balance-sheet"
            ? formatGenerated(balanceData?.generatedAt)
            : "on request"}
        .
      </p>
    </div>
  );
}
function TrialTable({ lines }: { lines: TrialBalanceLine[] }) {
  return (
    <Card padding="none" className="overflow-hidden">
      {!lines.length ? (
        <Empty />
      ) : (
        <div className="overflow-x-auto">
          <SortableTable className="w-full min-w-[680px]">
            <thead className="bg-surface-secondary text-left text-xs uppercase text-muted-foreground">
              <tr>
                <th className="px-5 py-3">Account</th>
                <th className="px-5 py-3 text-right">Debit</th>
                <th className="px-5 py-3 text-right">Credit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {lines.map((l) => (
                <tr key={l.id}>
                  <td className="px-5 py-3">
                    <span className="mr-3 font-mono text-xs text-muted-foreground">
                      {l.account_number}
                    </span>
                    <span className="font-medium">{l.name}</span>
                  </td>
                  <td className="px-5 py-3 text-right">
                    {formatCurrency(l.debit)}
                  </td>
                  <td className="px-5 py-3 text-right">
                    {formatCurrency(l.credit)}
                  </td>
                </tr>
              ))}
            </tbody>
          </SortableTable>
        </div>
      )}
    </Card>
  );
}
function StatementTable({ lines }: { lines: FinancialStatementLine[] }) {
  const groups = lines.reduce<
    Partial<Record<AccountClass, FinancialStatementLine[]>>
  >((a, l) => {
    (a[l.account_class] ??= []).push(l);
    return a;
  }, {});
  return (
    <Card padding="none" className="overflow-hidden">
      {!lines.length ? (
        <Empty />
      ) : (
        <div className="overflow-x-auto">
          <SortableTable className="w-full min-w-[680px]">
            <thead className="bg-surface-secondary text-left text-xs uppercase text-muted-foreground">
              <tr>
                <th className="px-5 py-3">Account</th>
                <th className="px-5 py-3 text-right">Balance</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(groups).map(([group, entries]) => (
                statementGroupRows({ name: group, lines: entries })
              ))}
            </tbody>
          </SortableTable>
        </div>
      )}
    </Card>
  );
}
function statementGroupRows({
  name,
  lines,
}: {
  name: string;
  lines: FinancialStatementLine[];
}) {
  return (
    <>
      <tr className="border-t border-border bg-primary/5">
        <td
          colSpan={2}
          className="px-5 py-2 text-xs font-bold uppercase tracking-wide text-primary"
        >
          {name.replaceAll("_", " ")}
        </td>
      </tr>
      {lines.map((l) => (
        <tr key={l.id} className="border-t border-border/70">
          <td className="px-5 py-3">
            <span className="mr-3 font-mono text-xs text-muted-foreground">
              {l.account_number}
            </span>
            <span className="font-medium">{l.name}</span>
          </td>
          <td className="px-5 py-3 text-right font-semibold">
            {formatCurrency(l.balance)}
          </td>
        </tr>
      ))}
    </>
  );
}
function SummaryGrid({
  items,
}: {
  items: Array<{ label: string; value: number; danger?: boolean }>;
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
      {items.map((i) => (
        <Card key={i.label}>
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            {i.label}
          </p>
          <p
            className={`mt-1 text-xl font-bold ${i.danger ? "text-destructive" : "text-foreground"}`}
          >
            {formatCurrency(i.value)}
          </p>
        </Card>
      ))}
    </div>
  );
}
function Empty() {
  return (
    <div className="p-12 text-center">
      <Scale className="mx-auto h-10 w-10 text-muted-foreground" />
      <p className="mt-3 font-semibold">No posted ledger activity</p>
      <p className="text-sm text-muted-foreground">
        No accounts or entries matched this period.
      </p>
    </div>
  );
}
function formatGenerated(value?: string) {
  return value
    ? new Intl.DateTimeFormat("en-TZ", {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(new Date(value))
    : "on request";
}
