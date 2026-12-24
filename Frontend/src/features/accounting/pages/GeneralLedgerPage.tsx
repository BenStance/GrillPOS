import { SortableTable } from "@/components/common/SortableTable";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { BookOpen, CalendarDays, RefreshCw } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { EmptyState } from "@/components/common/EmptyState";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { formatCurrency } from "@/utils/currency";
import type { ApiError } from "@/types/api.types";
import { accountingApi } from "../api/accounting.api";
import { accountingKeys } from "../api/accounting.keys";

const today = new Date().toISOString().slice(0, 10);
export default function GeneralLedgerPage() {
  const [accountId, setAccountId] = useState("");
  const [dateFrom, setDateFrom] = useState(`${new Date().getFullYear()}-01-01`);
  const [dateTo, setDateTo] = useState(today);
  const [page, setPage] = useState(1);
  const filters = useMemo(() => ({ accountId: accountId || undefined, dateFrom, dateTo, page, limit: 25 }), [accountId, dateFrom, dateTo, page]);
  const accountsQuery = useQuery({ queryKey: accountingKeys.accounts(), queryFn: ({ signal }) => accountingApi.listAccounts({ signal }) });
  const query = useQuery({ queryKey: accountingKeys.ledger("all", filters), queryFn: ({ signal }) => accountingApi.listLedgerEntries(filters, { signal }), placeholderData: (previous) => previous });
  const entries = query.data?.data.items ?? [];
  const pagination = query.data?.data.pagination;
  const debit = entries.reduce((sum, entry) => sum + Number(entry.debit_amount), 0);
  const credit = entries.reduce((sum, entry) => sum + Number(entry.credit_amount), 0);
  return <div className="space-y-6 pb-10">
    <PageHeader title="General Ledger Entries" subtitle="Trace posted operational and manual journals to their chart-of-accounts balances." icon={<BookOpen className="h-6 w-6" />} actions={<Button variant="outline" size="sm" onClick={() => query.refetch()} disabled={query.isFetching}><RefreshCw className={`mr-2 h-4 w-4 ${query.isFetching ? "animate-spin" : ""}`} />Refresh</Button>} />
    <Card><div className="grid gap-4 md:grid-cols-3"><label className="space-y-1.5"><span className="text-sm font-medium text-foreground">Account</span><select value={accountId} onChange={(e) => { setAccountId(e.target.value); setPage(1); }} className="h-11 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground"><option value="">All accounts</option>{accountsQuery.data?.data.filter((a) => !a.is_heading).map((a) => <option key={a.id} value={a.id}>{a.account_number} · {a.name}</option>)}</select></label><Input label="From" type="date" value={dateFrom} max={dateTo} onChange={(e) => { setDateFrom(e.target.value); setPage(1); }} leftIcon={<CalendarDays className="h-4 w-4" />} /><Input label="To" type="date" value={dateTo} min={dateFrom} max={today} onChange={(e) => { setDateTo(e.target.value); setPage(1); }} leftIcon={<CalendarDays className="h-4 w-4" />} /></div></Card>
    {query.error && <Alert variant="error">{(query.error as ApiError).message}</Alert>}
    <div className="grid gap-3 sm:grid-cols-3"><Metric label="Entries in view" value={pagination?.total ?? 0} /><Metric label="Page debit" value={formatCurrency(debit)} /><Metric label="Page credit" value={formatCurrency(credit)} /></div>
    <Card padding="none" className="overflow-hidden">{query.isLoading && !query.data ? <p className="p-8 text-sm text-muted-foreground">Loading ledger entries...</p> : !entries.length ? <div className="p-10"><EmptyState icon={<BookOpen className="h-12 w-12" />} title="No ledger entries" description="No posted entries match these filters. Check the posting period and operational document status." /></div> : <div className="overflow-x-auto"><SortableTable className="w-full min-w-[1050px]"><thead className="bg-surface-secondary text-left text-xs uppercase tracking-wide text-muted-foreground"><tr><th className="px-5 py-3">Date</th><th className="px-5 py-3">Transaction / document</th><th className="px-5 py-3">Account</th><th className="px-5 py-3">Source</th><th className="px-5 py-3">Description</th><th className="px-5 py-3 text-right">Debit</th><th className="px-5 py-3 text-right">Credit</th></tr></thead><tbody className="divide-y divide-border">{entries.map((e) => <tr key={e.id} className="hover:bg-surface-secondary/40"><td className="px-5 py-3 text-sm">{new Date(e.posting_date).toLocaleDateString()}</td><td className="px-5 py-3"><p className="font-mono text-xs font-semibold">{e.transaction_number}</p><p className="font-mono text-xs text-muted-foreground">{e.document_number || "—"}</p></td><td className="px-5 py-3"><p className="font-semibold text-sm">{e.account_number}</p><p className="text-xs text-muted-foreground">{e.account_name}</p></td><td className="px-5 py-3 text-xs">{e.source_module}</td><td className="px-5 py-3 text-sm">{e.description}</td><td className="px-5 py-3 text-right text-sm">{Number(e.debit_amount) ? formatCurrency(e.debit_amount) : "—"}</td><td className="px-5 py-3 text-right text-sm">{Number(e.credit_amount) ? formatCurrency(e.credit_amount) : "—"}</td></tr>)}</tbody></SortableTable></div>}</Card>
    {pagination && pagination.totalPages > 1 && <div className="flex items-center justify-between rounded-xl border border-border bg-surface p-4 text-sm"><span>Page {pagination.page} of {pagination.totalPages} · {pagination.total} entries</span><div className="flex gap-2"><Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((v) => v - 1)}>Previous</Button><Button variant="outline" size="sm" disabled={page >= pagination.totalPages} onClick={() => setPage((v) => v + 1)}>Next</Button></div></div>}
  </div>;
}
function Metric({ label, value }: { label: string; value: string | number }) { return <Card><p className="text-xs uppercase tracking-wide text-muted-foreground">{label}</p><p className="mt-1 text-xl font-bold text-foreground">{value}</p></Card>; }
