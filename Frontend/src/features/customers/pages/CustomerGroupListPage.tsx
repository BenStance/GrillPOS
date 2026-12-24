import { SortableTable } from "@/components/common/SortableTable";
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Crown, Eye, Pencil, Plus, RefreshCw, Search, ToggleLeft, Users2 } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { EmptyState } from "@/components/common/EmptyState";
import { LoadingScreen } from "@/components/common/LoadingScreen";
import { Pagination } from "@/components/common/Pagination";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { usePermissions } from "@/hooks/usePermissions";
import { productsApi } from "@/features/products/api/products.api";
import { productKeys } from "@/features/products/api/products.keys";
import { formatCurrency } from "@/utils/currency";
import type { ApiError } from "@/types/api.types";
import { customersApi } from "../api/customers.api";
import { customerKeys } from "../api/customers.keys";
import { CustomerGroupForm } from "../components/CustomerGroupForm";
import type { CustomerGroup, CustomerGroupPayload } from "../customers.types";

type Mode = "create" | "view" | "edit" | "status" | "default" | null;
const PAGE_SIZE = 10;

export default function CustomerGroupListPage() {
  const { hasPermission } = usePermissions();
  const canManage = hasPermission("customer_groups.manage");
  const { showToast } = useToast();
  const client = useQueryClient();
  const [mode, setMode] = useState<Mode>(null);
  const [selected, setSelected] = useState<CustomerGroup | null>(null);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("ALL");
  const [page, setPage] = useState(1);
  const query = useQuery({ queryKey: customerKeys.list(), queryFn: ({ signal }) => customersApi.list({ signal }) });
  const priceListsQuery = useQuery({ queryKey: productKeys.priceLists, queryFn: ({ signal }) => productsApi.listPriceLists({ signal }), enabled: canManage });
  const groups = query.data?.data ?? [];
  const filtered = useMemo(() => groups.filter((group) => {
    const matchesStatus = status === "ALL" || (status === "ACTIVE" ? group.is_active : !group.is_active);
    const term = search.trim().toLowerCase();
    return matchesStatus && (!term || `${group.code} ${group.name} ${group.description ?? ""}`.toLowerCase().includes(term));
  }), [groups, search, status]);
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const rows = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const open = (nextMode: Exclude<Mode, null>, group: CustomerGroup | null = null) => { setSelected(group); setMode(nextMode); };
  const close = () => { setMode(null); setSelected(null); };
  const refresh = async () => client.invalidateQueries({ queryKey: customerKeys.all });
  const save = useMutation({
    mutationFn: (payload: CustomerGroupPayload) => selected ? customersApi.update(selected.id, payload) : customersApi.create(payload),
    onSuccess: async () => { showToast(selected ? "Customer group updated" : "Customer group created", "success"); close(); await refresh(); },
    onError: (error: ApiError) => showToast(error.message || "Could not save customer group", "error"),
  });
  const action = useMutation({
    mutationFn: () => {
      if (!selected || !mode) throw new Error("Select a customer group");
      return mode === "default" ? customersApi.set(selected.id) : customersApi.status(selected.id, !selected.is_active);
    },
    onSuccess: async () => { showToast(mode === "default" ? "Default customer group changed" : "Customer group status updated", "success"); close(); await refresh(); },
    onError: (error: ApiError) => showToast(error.message || "Could not update customer group", "error"),
  });

  if (query.isLoading) return <LoadingScreen text="Loading customer groups..." />;
  return <div className="space-y-6 pb-10">
    <PageHeader title="Customer Groups" subtitle="Control customer pricing, discounts and credit policies from one place." icon={<Users2 className="h-6 w-6" />} actions={canManage ? <Button size="sm" onClick={() => open("create")}><Plus className="h-4 w-4" />New Group</Button> : undefined} />
    {query.error && <Alert variant="error">{(query.error as ApiError).message}</Alert>}
    <div className="grid gap-3 sm:grid-cols-3">
      <Metric label="Total groups" value={groups.length} />
      <Metric label="Active groups" value={groups.filter((g) => g.is_active).length} />
      <Metric label="Credit enabled" value={groups.filter((g) => g.allow_credit).length} />
    </div>
    <Card padding="none" className="overflow-hidden">
      <div className="flex flex-col gap-3 border-b border-border p-4 md:flex-row md:items-center md:justify-between">
        <div className="w-full md:max-w-md"><Input type="search" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Search code, name or description..." leftIcon={<Search className="h-4 w-4" />} /></div>
        <div className="flex gap-2"><select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className="h-10 rounded-lg border border-border bg-surface px-3 text-sm text-foreground"><option value="ALL">All statuses</option><option value="ACTIVE">Active</option><option value="INACTIVE">Inactive</option></select><Button variant="outline" size="sm" onClick={() => query.refetch()} disabled={query.isFetching}><RefreshCw className={`h-4 w-4 ${query.isFetching ? "animate-spin" : ""}`} /></Button></div>
      </div>
      {!rows.length ? <div className="p-10"><EmptyState icon={<Users2 className="h-12 w-12" />} title="No customer groups found" description="Create a group or change the current filters." /></div> : <div className="overflow-x-auto"><SortableTable className="w-full min-w-[860px]"><thead className="bg-surface-secondary/70 text-left text-xs uppercase tracking-wide text-muted-foreground"><tr><th className="px-5 py-3">Group</th><th className="px-5 py-3">Discount</th><th className="px-5 py-3">Credit policy</th><th className="px-5 py-3">Status</th><th className="px-5 py-3 text-right">Actions</th></tr></thead><tbody className="divide-y divide-border">{rows.map((group) => <tr key={group.id} className="hover:bg-surface-secondary/40"><td className="px-5 py-4"><div className="flex items-center gap-2"><p className="font-semibold text-foreground">{group.name}</p>{group.is_default && <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-bold text-primary"><Crown className="h-3 w-3" />DEFAULT</span>}</div><p className="font-mono text-xs text-muted-foreground">{group.code}</p></td><td className="px-5 py-4 text-sm font-semibold">{Number(group.default_discount_percentage).toFixed(2)}%</td><td className="px-5 py-4"><p className="text-sm font-medium">{group.allow_credit ? "Allowed" : "Cash only"}</p><p className="text-xs text-muted-foreground">{group.allow_credit ? formatCurrency(group.default_credit_limit) : "No credit exposure"}</p></td><td className="px-5 py-4"><span className={`rounded-full px-2.5 py-1 text-xs font-bold ${group.is_active ? "bg-success/10 text-success" : "bg-muted text-muted-foreground"}`}>{group.is_active ? "ACTIVE" : "INACTIVE"}</span></td><td className="px-5 py-4"><div className="flex justify-end gap-1.5"><Action title="View" icon={Eye} onClick={() => open("view", group)} />{canManage && <Action title="Edit" icon={Pencil} onClick={() => open("edit", group)} />}{canManage && group.is_active && !group.is_default && <Action title="Make default" icon={Crown} primary onClick={() => open("default", group)} />}{canManage && !group.is_default && <Action title={group.is_active ? "Deactivate" : "Activate"} icon={ToggleLeft} danger={group.is_active} onClick={() => open("status", group)} />}</div></td></tr>)}</tbody></SortableTable></div>}
      {filtered.length > PAGE_SIZE && <div className="border-t border-border p-4"><Pagination currentPage={page} totalPages={totalPages} onPageChange={setPage} /></div>}
    </Card>
    <Modal isOpen={mode === "create" || mode === "edit"} onClose={close} title={mode === "edit" ? "Edit customer group" : "Create customer group"} size="xl"><CustomerGroupForm group={mode === "edit" ? selected : null} priceLists={priceListsQuery.data?.data ?? []} pending={save.isPending} onCancel={close} onSubmit={(payload) => save.mutate(payload)} /></Modal>
    <Modal isOpen={mode === "view"} onClose={close} title={selected?.name ?? "Customer group"} size="lg">{selected && <div className="space-y-5"><div className="grid gap-3 sm:grid-cols-2"><Detail label="Code" value={selected.code} /><Detail label="Status" value={selected.is_active ? "Active" : "Inactive"} /><Detail label="Default discount" value={`${Number(selected.default_discount_percentage).toFixed(2)}%`} /><Detail label="Credit limit" value={selected.allow_credit ? formatCurrency(selected.default_credit_limit) : "Credit disabled"} /></div><Detail label="Description" value={selected.description || "No description supplied"} /><div className="flex justify-end"><Button variant="outline" onClick={close}>Close</Button></div></div>}</Modal>
    <Modal isOpen={mode === "status" || mode === "default"} onClose={close} title={mode === "default" ? "Change default group" : `${selected?.is_active ? "Deactivate" : "Activate"} group`} size="sm"><div className="space-y-5"><Alert variant={mode === "status" && selected?.is_active ? "warning" : "info"}>{mode === "default" ? `${selected?.name} will become the default group for new customers.` : `${selected?.name} will be ${selected?.is_active ? "deactivated" : "activated"}.`}</Alert><div className="flex justify-end gap-2"><Button variant="outline" onClick={close} disabled={action.isPending}>Cancel</Button><Button variant={mode === "status" && selected?.is_active ? "danger" : "primary"} isLoading={action.isPending} onClick={() => action.mutate()}>{mode === "default" ? "Set as Default" : "Confirm"}</Button></div></div></Modal>
  </div>;
}

function Metric({ label, value }: { label: string; value: number }) { return <Card><p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</p><p className="mt-1 text-2xl font-bold text-foreground">{value.toLocaleString()}</p></Card>; }
function Detail({ label, value }: { label: string; value: string }) { return <div className="rounded-xl bg-surface-secondary p-4"><p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</p><p className="mt-1 text-sm font-semibold text-foreground">{value}</p></div>; }
function Action({ title, icon: Icon, onClick, primary, danger }: { title: string; icon: React.ComponentType<{ className?: string }>; onClick: () => void; primary?: boolean; danger?: boolean }) { return <button type="button" title={title} aria-label={title} onClick={onClick} className={`flex h-9 w-9 items-center justify-center rounded-lg border transition ${primary ? "border-primary bg-primary text-primary-foreground" : danger ? "border-destructive/30 text-destructive hover:bg-destructive/10" : "border-border text-muted-foreground hover:bg-surface-secondary hover:text-foreground"}`}><Icon className="h-4 w-4" /></button>; }
