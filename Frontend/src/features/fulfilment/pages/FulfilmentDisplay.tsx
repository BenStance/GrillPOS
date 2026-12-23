import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, ChefHat, Clock3, Flame, GlassWater, RefreshCw, Search, TimerReset, XCircle } from "lucide-react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { EmptyState } from "@/components/common/EmptyState";
import { LoadingScreen } from "@/components/common/LoadingScreen";
import { PageHeader } from "@/components/common/PageHeader";
import { useToast } from "@/components/ui/Toast";
import { usePermissions } from "@/hooks/usePermissions";
import { fulfilmentApi } from "../api/fulfilment.api";
import { fulfilmentKeys } from "../api/fulfilment.keys";
import type { OrderTicket, TicketLine, TicketStatus } from "../fulfilment.types";

const FLOW: Record<TicketStatus, { label: string; next?: "accept" | "start" | "ready" | "complete"; nextLabel?: string; nextStatus?: TicketStatus; tone: string }> = {
  PENDING: { label: "New", next: "accept", nextLabel: "Accept Ticket", nextStatus: "ACCEPTED", tone: "border-warning/40 bg-warning/5" },
  ACCEPTED: { label: "Accepted", next: "start", nextLabel: "Start Preparing", nextStatus: "PREPARING", tone: "border-information/40 bg-information/5" },
  PREPARING: { label: "Preparing", next: "ready", nextLabel: "Mark Ready", nextStatus: "READY", tone: "border-primary/40 bg-primary/5" },
  READY: { label: "Ready", next: "complete", nextLabel: "Complete Handover", nextStatus: "COMPLETED", tone: "border-success/40 bg-success/5" },
  COMPLETED: { label: "Completed", tone: "border-success/30 bg-success/5" },
  CANCELLED: { label: "Cancelled", tone: "border-destructive/30 bg-destructive/5" },
};
const ACTIVE_STATUSES: TicketStatus[] = ["PENDING", "ACCEPTED", "PREPARING", "READY"];

export default function FulfilmentDisplay({ station }: { station: "KITCHEN" | "BAR" }) {
  const { showToast } = useToast();
  const { hasPermission } = usePermissions();
  const client = useQueryClient();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<TicketStatus | "ALL">("ALL");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [cancelReason, setCancelReason] = useState("");
  const canAccept = hasPermission("fulfilment.tickets.accept");
  const canPrepare = hasPermission("fulfilment.tickets.prepare");
  const canComplete = hasPermission("fulfilment.tickets.complete");
  const canCancel = hasPermission("fulfilment.tickets.cancel");
  const filters = { station, status: "ACTIVE" as const, page: 1, limit: 100 };
  const query = useQuery({ queryKey: fulfilmentKeys.tickets(filters), queryFn: ({ signal }) => fulfilmentApi.list(filters, { signal }), refetchInterval: 10_000 });
  const tickets = query.data?.data ?? [];
  const selected = tickets.find((ticket) => ticket.id === selectedId) ?? null;
  const invalidate = () => client.invalidateQueries({ queryKey: fulfilmentKeys.all });
  const transition = useMutation({
    mutationFn: ({ action, id }: { action: "accept" | "start" | "ready" | "complete"; id: string }) => fulfilmentApi[action](id),
    onSuccess: () => { showToast("Ticket updated", "success"); void invalidate(); },
    onError: (error: Error) => showToast(error.message, "error"),
  });
  const lineMutation = useMutation({
    mutationFn: ({ id, next }: { id: string; next: TicketStatus }) => fulfilmentApi.line(id, next),
    onSuccess: () => { showToast("Item status updated", "success"); void invalidate(); },
    onError: (error: Error) => showToast(error.message, "error"),
  });
  const cancel = useMutation({
    mutationFn: () => fulfilmentApi.cancel(selected!.id, cancelReason.trim()),
    onSuccess: () => { showToast("Ticket cancelled", "success"); setSelectedId(null); setCancelReason(""); void invalidate(); },
    onError: (error: Error) => showToast(error.message, "error"),
  });
  const visible = useMemo(() => tickets.filter((ticket) => {
    const needle = search.trim().toLowerCase();
    const matches = !needle || [ticket.ticket_number, ticket.tab_number, ticket.table_code, ticket.table_name, ...(ticket.lines ?? []).map((line) => line.item_name ?? line.description)].some((value) => value?.toLowerCase().includes(needle));
    return matches && (status === "ALL" || ticket.status === status);
  }), [search, status, tickets]);
  const title = station === "KITCHEN" ? "Kitchen Display" : "Bar Display";
  const StationIcon = station === "KITCHEN" ? ChefHat : GlassWater;

  if (query.isLoading) return <LoadingScreen text={`Opening ${station.toLowerCase()} display...`} />;
  return <div className="space-y-5 pb-8">
    <PageHeader title={title} subtitle="Live preparation queue, ordered by priority and arrival time." icon={<StationIcon className="h-6 w-6" />} actions={<Button size="sm" variant="outline" onClick={() => query.refetch()} disabled={query.isFetching}><RefreshCw className={`h-4 w-4 ${query.isFetching ? "animate-spin" : ""}`} /><span className="hidden sm:inline">Refresh</span></Button>} />
    {query.isError && <Alert variant="error" title="Tickets could not be loaded">{(query.error as Error).message}</Alert>}
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{ACTIVE_STATUSES.map((item) => <QueueMetric key={item} status={item} value={tickets.filter((ticket) => ticket.status === item).length} />)}</div>
    <Card padding="none"><div className="flex flex-col gap-3 p-4 md:flex-row"><Input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search ticket, table or item..." leftIcon={<Search className="h-4 w-4" />} containerClassName="flex-1" /><select value={status} onChange={(event) => setStatus(event.target.value as TicketStatus | "ALL")} className="h-10 rounded-md border border-border bg-surface px-3 text-sm text-foreground outline-none focus:ring-2 focus:ring-primary"><option value="ALL">All active tickets</option>{ACTIVE_STATUSES.map((item) => <option key={item} value={item}>{FLOW[item].label}</option>)}</select><div className="flex items-center gap-2 rounded-lg bg-success/10 px-3 py-2 text-xs font-semibold text-success"><span className="h-2 w-2 animate-pulse rounded-full bg-success" />Live · 10s</div></div></Card>
    {!visible.length ? <Card><EmptyState icon={<CheckCircle2 className="h-12 w-12" />} title="Queue is clear" description={search || status !== "ALL" ? "No tickets match the current filters." : `New ${station.toLowerCase()} tickets will appear automatically.`} /></Card> : <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">{visible.map((ticket, index) => <TicketCard key={ticket.id} ticket={ticket} index={index} busy={transition.isPending && transition.variables?.id === ticket.id} canAct={canPerform(ticket.status, canAccept, canPrepare, canComplete)} onOpen={() => setSelectedId(ticket.id)} onAdvance={() => { const action = FLOW[ticket.status].next; if (action) transition.mutate({ action, id: ticket.id }); }} />)}</div>}
    <Modal isOpen={!!selected} onClose={() => { setSelectedId(null); setCancelReason(""); }} title={selected?.ticket_number ?? "Ticket"} description={selected ? `${selected.table_name || selected.table_code || selected.tab_number || "Counter order"} · ${FLOW[selected.status].label}` : undefined} size="xl">
      {selected && <div className="space-y-5"><div className="grid grid-cols-2 gap-3 sm:grid-cols-4"><Info label="Station" value={selected.station_name || selected.station_type || station} /><Info label="Sent" value={formatTime(selected.sent_at)} /><Info label="Waiting" value={elapsed(selected.sent_at)} /><Info label="Priority" value={selected.priority || "Normal"} /></div><div className="overflow-hidden rounded-xl border border-border"><div className="bg-surface-secondary px-4 py-3 text-sm font-semibold">Preparation items</div><div className="divide-y divide-border">{(selected.lines ?? []).map((line) => <TicketLineRow key={line.id} line={line} canPrepare={canPrepare} busy={lineMutation.isPending && lineMutation.variables?.id === line.id} onAdvance={(next) => lineMutation.mutate({ id: line.id, next })} />)}</div></div><div className="flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-end sm:justify-between"><div className="flex-1">{canCancel && ["PENDING", "ACCEPTED"].includes(selected.status) && <Input label="Cancellation reason" value={cancelReason} onChange={(event) => setCancelReason(event.target.value)} placeholder="Required before cancelling" />}</div><div className="flex gap-2">{canCancel && ["PENDING", "ACCEPTED"].includes(selected.status) && <Button variant="danger" disabled={!cancelReason.trim()} isLoading={cancel.isPending} onClick={() => cancel.mutate()}><XCircle className="h-4 w-4" />Cancel</Button>}{FLOW[selected.status].next && canPerform(selected.status, canAccept, canPrepare, canComplete) && <Button isLoading={transition.isPending} onClick={() => transition.mutate({ action: FLOW[selected.status].next!, id: selected.id })}>{FLOW[selected.status].nextLabel}</Button>}</div></div></div>}
    </Modal>
  </div>;
}

function canPerform(status: TicketStatus, accept: boolean, prepare: boolean, complete: boolean) { return status === "PENDING" ? accept : status === "ACCEPTED" || status === "PREPARING" ? prepare : status === "READY" ? complete : false; }
function TicketCard({ ticket, index, busy, canAct, onOpen, onAdvance }: { ticket: OrderTicket; index: number; busy: boolean; canAct: boolean; onOpen: () => void; onAdvance: () => void }) { const state = FLOW[ticket.status]; return <motion.article initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: index * .025 }} className={`flex min-h-[280px] flex-col overflow-hidden rounded-2xl border-2 bg-card shadow-sm ${state.tone}`}><button onClick={onOpen} className="flex-1 p-4 text-left"><div className="flex items-start justify-between gap-3"><div><p className="font-mono text-base font-bold">{ticket.ticket_number}</p><p className="mt-1 text-sm text-muted-foreground">{ticket.table_name || (ticket.table_code ? `Table ${ticket.table_code}` : ticket.tab_number || "Counter order")}</p></div><span className="rounded-full bg-background/80 px-2.5 py-1 text-xs font-bold">{state.label}</span></div><div className="mt-4 space-y-2">{(ticket.lines ?? []).slice(0, 5).map((line) => <div key={line.id} className="flex gap-2 text-sm"><strong className="text-primary">{line.quantity}×</strong><span className="flex-1 font-medium">{line.item_name || line.description || line.product_name || "Item"}{line.notes && <small className="mt-0.5 block text-warning">{line.notes}</small>}</span></div>)}{(ticket.lines?.length ?? 0) > 5 && <p className="text-xs text-muted-foreground">+{ticket.lines!.length - 5} more items</p>}</div></button><div className="flex items-center justify-between border-t border-border bg-background/40 p-3"><span className="flex items-center gap-1 text-xs font-semibold text-muted-foreground"><Clock3 className="h-3.5 w-3.5" />{elapsed(ticket.sent_at)}</span>{state.next && canAct && <Button size="sm" onClick={onAdvance} isLoading={busy}>{state.nextLabel}</Button>}</div></motion.article>; }
function TicketLineRow({ line, canPrepare, busy, onAdvance }: { line: TicketLine; canPrepare: boolean; busy: boolean; onAdvance: (next: TicketStatus) => void }) { const next = line.status === "PENDING" ? "PREPARING" : line.status === "PREPARING" ? "READY" : line.status === "READY" ? "COMPLETED" : null; return <div className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center"><div className="flex-1"><p className="text-sm font-semibold">{line.quantity}× {line.item_name || line.description || line.product_name || "Item"}</p>{line.notes && <p className="text-xs text-warning">{line.notes}</p>}</div><div className="flex items-center justify-between gap-2 sm:justify-end"><span className="rounded-full bg-surface-secondary px-2.5 py-1 text-xs font-semibold">{FLOW[line.status]?.label ?? line.status}</span>{next && canPrepare && <Button variant="outline" size="xs" isLoading={busy} onClick={() => onAdvance(next)}>{next === "PREPARING" ? "Start" : next === "READY" ? "Ready" : "Done"}</Button>}</div></div>; }
function QueueMetric({ status, value }: { status: TicketStatus; value: number }) { const config = status === "PENDING" ? { icon: TimerReset, color: "text-warning bg-warning/10" } : status === "ACCEPTED" ? { icon: Clock3, color: "text-information bg-information/10" } : status === "PREPARING" ? { icon: Flame, color: "text-primary bg-primary/10" } : { icon: CheckCircle2, color: "text-success bg-success/10" }; const Icon = config.icon; return <Card><div className="flex items-center justify-between"><div><p className="text-xs font-semibold uppercase text-muted-foreground">{FLOW[status].label}</p><p className="mt-1 text-2xl font-bold">{value}</p></div><span className={`rounded-xl p-2.5 ${config.color}`}><Icon className="h-5 w-5" /></span></div></Card>; }
function Info({ label, value }: { label: string; value: string }) { return <div className="rounded-xl bg-surface-secondary p-3"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-1 truncate text-sm font-semibold capitalize">{value.toLowerCase()}</p></div>; }
function formatTime(value: string) { return new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit" }).format(new Date(value)); }
function elapsed(value: string) { const minutes = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 60_000)); return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)}h ${minutes % 60}m`; }
