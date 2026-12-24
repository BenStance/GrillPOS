import { useAuthContext } from "@/features/auth/context/AuthContext";
import { canAccessBusinessRolePath } from "@/app/router/route-access";
import { SortableTable } from "@/components/common/SortableTable";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, ClipboardList, Clock3, Eye, RefreshCw, Search, XCircle } from "lucide-react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { EmptyState } from "@/components/common/EmptyState";
import { LoadingScreen } from "@/components/common/LoadingScreen";
import { PageHeader } from "@/components/common/PageHeader";
import { Pagination } from "@/components/common/Pagination";
import { fulfilmentApi } from "../api/fulfilment.api";
import { fulfilmentKeys } from "../api/fulfilment.keys";
import type { OrderTicket, TicketStatus } from "../fulfilment.types";

const PAGE_SIZE = 20;
export default function TicketHistoryPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const { user } = useAuthContext();
  const canKitchen = canAccessBusinessRolePath(user, "/fulfilment/kitchen");
  const canBar = canAccessBusinessRolePath(user, "/fulfilment/bar");
  const [station, setStation] = useState<"ALL" | "KITCHEN" | "BAR">(canKitchen && canBar ? "ALL" : canBar ? "BAR" : "KITCHEN");
  const [status, setStatus] = useState<"COMPLETED" | "CANCELLED">("COMPLETED");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const filters = { station: station === "ALL" ? undefined : station, status, page, limit: PAGE_SIZE };
  const query = useQuery({ queryKey: fulfilmentKeys.tickets(filters), queryFn: ({ signal }) => fulfilmentApi.list(filters, { signal }), placeholderData: (previous) => previous });
  const rows = query.data?.data ?? [];
  const selected = rows.find((ticket) => ticket.id === selectedId) ?? null;
  const total = Number(rows[0]?.total_count ?? (page - 1) * PAGE_SIZE + rows.length);
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const visible = useMemo(() => rows.filter((ticket) => {
    const needle = search.trim().toLowerCase();
    return !needle || [ticket.ticket_number, ticket.tab_number, ticket.table_code, ticket.table_name, ticket.station_name, ...(ticket.lines ?? []).map((line) => line.item_name ?? line.description)].some((value) => value?.toLowerCase().includes(needle));
  }), [rows, search]);
  const averageMinutes = useMemo(() => {
    const durations = rows.filter((ticket) => ticket.completed_at).map((ticket) => (new Date(ticket.completed_at!).getTime() - new Date(ticket.sent_at).getTime()) / 60_000).filter((value) => value >= 0);
    return durations.length ? Math.round(durations.reduce((sum, value) => sum + value, 0) / durations.length) : 0;
  }, [rows]);
  const changeStation = (value: typeof station) => { setStation(value); setPage(1); };
  const changeStatus = (value: typeof status) => { setStatus(value); setPage(1); };

  return <div className="space-y-6 pb-10">
    <PageHeader title="Ticket History" subtitle="Review completed and cancelled kitchen and bar tickets." icon={<ClipboardList className="h-6 w-6" />} actions={<Button variant="outline" size="sm" onClick={() => query.refetch()} disabled={query.isFetching}><RefreshCw className={`h-4 w-4 ${query.isFetching ? "animate-spin" : ""}`} />Refresh</Button>} />
    {query.isError && <Alert variant="error" title="History could not be loaded">{(query.error as Error).message}</Alert>}
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4"><Metric label={status === "COMPLETED" ? "Completed" : "Cancelled"} value={total} icon={status === "COMPLETED" ? CheckCircle2 : XCircle} tone={status === "COMPLETED" ? "success" : "danger"} /><Metric label="On this page" value={rows.length} icon={ClipboardList} /><Metric label="Average completion" value={status === "COMPLETED" ? `${averageMinutes} min` : "—"} icon={Clock3} /><Metric label="Page" value={`${page} / ${totalPages}`} icon={ClipboardList} /></div>
    <Card padding="none"><div className="flex flex-col gap-3 p-4 lg:flex-row"><Input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search ticket, table, station or item..." leftIcon={<Search className="h-4 w-4" />} containerClassName="flex-1" /><select value={station} onChange={(event) => changeStation(event.target.value as typeof station)} className="h-10 rounded-md border border-border bg-surface px-3 text-sm">{canKitchen && canBar && <option value="ALL">All stations</option>}{canKitchen && <option value="KITCHEN">Kitchen</option>}{canBar && <option value="BAR">Bar</option>}</select><select value={status} onChange={(event) => changeStatus(event.target.value as typeof status)} className="h-10 rounded-md border border-border bg-surface px-3 text-sm"><option value="COMPLETED">Completed</option><option value="CANCELLED">Cancelled</option></select></div></Card>
    {query.isLoading ? <LoadingScreen text="Loading ticket history..." /> : !visible.length ? <Card><EmptyState icon={<ClipboardList className="h-12 w-12" />} title="No tickets found" description={search ? "No ticket on this page matches your search." : `There are no ${status.toLowerCase()} tickets for this filter.`} /></Card> : <Card padding="none" className="overflow-hidden"><div className="overflow-x-auto"><SortableTable className="w-full min-w-[860px]"><thead className="bg-surface-secondary text-left text-xs uppercase tracking-wide text-muted-foreground"><tr><th className="px-5 py-3">Ticket</th><th className="px-5 py-3">Station</th><th className="px-5 py-3">Table / Tab</th><th className="px-5 py-3">Items</th><th className="px-5 py-3">Sent</th><th className="px-5 py-3">Duration</th><th className="px-5 py-3">Status</th><th className="px-5 py-3 text-right">Action</th></tr></thead><tbody className="divide-y divide-border">{visible.map((ticket) => <tr key={ticket.id} className="hover:bg-surface-secondary/50"><td className="px-5 py-4 font-mono text-sm font-bold">{ticket.ticket_number}</td><td className="px-5 py-4 text-sm">{ticket.station_name || ticket.station_type || "—"}</td><td className="px-5 py-4"><p className="text-sm font-medium">{ticket.table_name || ticket.table_code || "Counter"}</p><p className="text-xs text-muted-foreground">{ticket.tab_number}</p></td><td className="px-5 py-4 text-sm">{ticket.lines?.length ?? 0}</td><td className="px-5 py-4 text-sm">{formatDate(ticket.sent_at)}</td><td className="px-5 py-4 text-sm">{duration(ticket)}</td><td className="px-5 py-4"><Status status={ticket.status} /></td><td className="px-5 py-4 text-right"><Button variant="outline" size="xs" onClick={() => setSelectedId(ticket.id)}><Eye className="h-3.5 w-3.5" />View</Button></td></tr>)}</tbody></SortableTable></div></Card>}
    {totalPages > 1 && <Card><div className="flex flex-col items-center justify-between gap-3 sm:flex-row"><p className="text-sm text-muted-foreground">Showing page {page} of {totalPages} · {total} records</p><Pagination currentPage={page} totalPages={totalPages} onPageChange={setPage} /></div></Card>}
    <TicketDetails ticket={selected} onClose={() => setSelectedId(null)} />
  </div>;
}

function TicketDetails({ ticket, onClose }: { ticket: OrderTicket | null; onClose: () => void }) { return <Modal isOpen={!!ticket} onClose={onClose} title={ticket?.ticket_number ?? "Ticket details"} description={ticket ? `${ticket.station_name || ticket.station_type || "Station"} · ${ticket.table_name || ticket.table_code || ticket.tab_number || "Counter"}` : undefined} size="xl">{ticket && <div className="space-y-5"><div className="grid grid-cols-2 gap-3 sm:grid-cols-4"><Info label="Status" value={ticket.status} /><Info label="Priority" value={ticket.priority || "Normal"} /><Info label="Sent" value={formatDate(ticket.sent_at)} /><Info label="Duration" value={duration(ticket)} /></div><div className="overflow-hidden rounded-xl border border-border"><div className="bg-surface-secondary px-4 py-3 text-sm font-semibold">Ticket items</div><div className="divide-y divide-border">{(ticket.lines ?? []).map((line) => <div key={line.id} className="flex items-center justify-between gap-3 px-4 py-3"><div><p className="text-sm font-semibold">{line.quantity}× {line.item_name || line.description || line.product_name || "Item"}</p>{line.notes && <p className="text-xs text-warning">{line.notes}</p>}</div><Status status={line.status} /></div>)}</div></div><div className="flex justify-end"><Button variant="outline" onClick={onClose}>Close</Button></div></div>}</Modal>; }
function Status({ status }: { status: TicketStatus }) { const complete = status === "COMPLETED"; const cancelled = status === "CANCELLED"; return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-bold ${complete ? "bg-success/10 text-success" : cancelled ? "bg-destructive/10 text-destructive" : "bg-primary/10 text-primary"}`}>{status.replaceAll("_", " ")}</span>; }
function Metric({ label, value, icon: Icon, tone = "neutral" }: { label: string; value: string | number; icon: typeof ClipboardList; tone?: "neutral" | "success" | "danger" }) { const tones = { neutral: "bg-surface-secondary text-foreground", success: "bg-success/10 text-success", danger: "bg-destructive/10 text-destructive" }; return <Card><div className="flex items-center justify-between"><div><p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</p><p className="mt-1 text-xl font-bold sm:text-2xl">{value}</p></div><span className={`rounded-xl p-2.5 ${tones[tone]}`}><Icon className="h-5 w-5" /></span></div></Card>; }
function Info({ label, value }: { label: string; value: string }) { return <div className="rounded-xl bg-surface-secondary p-3"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-1 text-sm font-semibold capitalize">{value.toLowerCase()}</p></div>; }
function formatDate(value?: string | null) { return value ? new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value)) : "—"; }
function duration(ticket: OrderTicket) { const end = ticket.completed_at; if (!end) return "—"; const minutes = Math.max(0, Math.round((new Date(end).getTime() - new Date(ticket.sent_at).getTime()) / 60_000)); return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)}h ${minutes % 60}m`; }
