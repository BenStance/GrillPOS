import { SortableTable } from "@/components/common/SortableTable";
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Hash, Pencil, Plus, Search, ToggleLeft, ToggleRight } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { usePermissions } from "@/hooks/usePermissions";
import { branchesApi } from "@/features/branches/api/branches.api";
import { settingsApi } from "../api/settings.api";

type Period = "NEVER" | "DAILY" | "MONTHLY" | "YEARLY";
type Sequence = { id: string; documentType: string; branchId: string | null; prefix: string; suffix: string | null; nextNumber: string; incrementBy: number; padding: number; resetPeriod: Period; isActive: boolean };
type Form = Omit<Sequence, "id" | "isActive">;
type Branch = { id: string; name: string };
const groups: Record<string, string[]> = {
  "Master data": ["BRANCH", "STOCK_LOCATION", "PRODUCT_CATEGORY", "UNIT_OF_MEASURE", "TAX_RATE", "SERVICE_TABLE", "EXPENSE_CATEGORY", "PRODUCT", "PRICE_LIST", "SUPPLIER", "CUSTOMER_GROUP", "MENU", "MENU_CATEGORY", "RECIPE", "PREPARATION_STATION"],
  Purchasing: ["PURCHASE_ORDER", "GOODS_RECEIPT", "SUPPLIER_INVOICE", "PURCHASE_RETURN", "SUPPLIER_CREDIT_NOTE", "SUPPLIER_PAYMENT"],
  Inventory: ["STOCK_REQUISITION", "STOCK_TRANSFER", "STOCK_ADJUSTMENT", "STOCK_COUNT", "CONTROLLED_CONSUMPTION"],
  Sales: ["SALES_ORDER", "SALES_RECEIPT", "SALES_TAB", "ORDER_TICKET", "CASHIER_SHIFT"],
  Finance: ["EXPENSE", "PAYMENT_RECONCILIATION", "FINANCIAL_TRANSACTION"],
};
const catalog = Object.entries(groups).flatMap(([group, types]) => types.map((type) => ({ group, type })));
const businessWideTypes = new Set(["BRANCH", "PRODUCT_CATEGORY", "UNIT_OF_MEASURE", "TAX_RATE", "EXPENSE_CATEGORY", "PRODUCT", "PRICE_LIST", "SUPPLIER", "CUSTOMER_GROUP", "MENU", "MENU_CATEGORY", "RECIPE"]);
const label = (type: string) => type.replaceAll("_", " ").toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase());
const initial = (type: string, branchId: string): Form => ({ documentType: type, branchId: branchId || null, prefix: `${type.split("_").map((part) => part[0]).join("")}-`, suffix: "", nextNumber: "1", incrementBy: 1, padding: 6, resetPeriod: "NEVER" });
function preview(s: Form) {
  const date = new Date().toISOString().slice(0, 10);
  return `${s.prefix}${String(s.nextNumber || "1").padStart(Number(s.padding) || 6, "0")}${s.suffix || ""}`.replaceAll("{YYYY}", date.slice(0, 4)).replaceAll("{YY}", date.slice(2, 4)).replaceAll("{MM}", date.slice(5, 7)).replaceAll("{DD}", date.slice(8, 10));
}
export default function NumberSequencesPage() {
  const { hasPermission } = usePermissions();
  const canManage = hasPermission("number_sequences.manage");
  const { showToast } = useToast();
  const cache = useQueryClient();
  const [search, setSearch] = useState("");
  const [group, setGroup] = useState("All modules");
  const [branchId, setBranchId] = useState("");
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<Sequence | null>(null);
  const [form, setForm] = useState<Form | null>(null);
  const sequencesQuery = useQuery({ queryKey: ["settings", "number-sequences"], queryFn: ({ signal }) => settingsApi.numberSequenceList({ signal }) });
  const branchesQuery = useQuery({ queryKey: ["branches", "number-sequences"], queryFn: ({ signal }) => branchesApi.list({ signal }) });
  const sequences = (Array.isArray(sequencesQuery.data?.data) ? sequencesQuery.data.data : []) as Sequence[];
  const rawBranches = branchesQuery.data?.data as Branch[] | { items?: Branch[] } | undefined;
  const branches = Array.isArray(rawBranches) ? (Array.isArray(rawBranches[0]) ? rawBranches[0] as Branch[] : rawBranches as Branch[]) : rawBranches?.items ?? [];
  const rows = useMemo(() => catalog.filter(({ group: section, type }) => (!branchId || !businessWideTypes.has(type)) && (group === "All modules" || group === section) && (!search || label(type).toLowerCase().includes(search.toLowerCase()))).map(({ group: section, type }) => ({ group: section, type, sequence: sequences.find((item) => item.documentType === type && (item.branchId ?? "") === branchId), fallback: branchId ? sequences.find((item) => item.documentType === type && !item.branchId && item.isActive) : undefined })), [group, search, sequences, branchId]);
  const pages = Math.max(1, Math.ceil(rows.length / 10));
  const visible = rows.slice((Math.min(page, pages) - 1) * 10, Math.min(page, pages) * 10);
  const close = () => { setForm(null); setEditing(null); };
  const change = <K extends keyof Form>(key: K, value: Form[K]) => setForm((current) => current ? { ...current, [key]: value } : current);
  const save = useMutation({
    mutationFn: async () => {
      if (!form) throw new Error("Select a series");
      if (!/^[1-9]\d{0,17}$/.test(form.nextNumber)) throw new Error("Next number must be a positive whole number");
      const format = `${form.prefix}${form.suffix ?? ""}`;
      if (form.resetPeriod !== "NEVER" && !/\{YYYY\}|\{YY\}/.test(format)) throw new Error("A resetting series needs a {YYYY} or {YY} token");
      if (["MONTHLY", "DAILY"].includes(form.resetPeriod) && !format.includes("{MM}")) throw new Error("Monthly or daily reset needs {MM}");
      if (form.resetPeriod === "DAILY" && !format.includes("{DD}")) throw new Error("Daily reset needs {DD}");
      const payload = { ...form, branchId: form.branchId || undefined, prefix: form.prefix.trim().toUpperCase(), suffix: form.suffix?.trim().toUpperCase() || undefined };
      return editing ? settingsApi.numberSequenceUpdate(editing.id, payload) : settingsApi.numberSequenceCreate(payload);
    },
    onSuccess: async () => { close(); await cache.invalidateQueries({ queryKey: ["settings", "number-sequences"] }); showToast("Number series saved", "success"); },
    onError: (error: Error) => showToast(error.message || "Could not save series", "error"),
  });
  const toggle = useMutation({ mutationFn: (s: Sequence) => settingsApi.numberSequenceStatus(s.id, { isActive: !s.isActive }), onSuccess: async () => { await cache.invalidateQueries({ queryKey: ["settings", "number-sequences"] }); showToast("Series status updated", "success"); }, onError: (error: Error) => showToast(error.message || "Could not update series", "error") });
  return <div className="space-y-6 pb-10">
    <PageHeader title="Number Sequences" subtitle="Set document and master-record numbering. Branch series override business-wide defaults." icon={<Hash className="h-6 w-6" />} />
    <div className="grid gap-3 sm:grid-cols-3"><Card><p className="text-xs text-muted-foreground">Document types</p><p className="text-2xl font-bold">{catalog.length}</p></Card><Card><p className="text-xs text-muted-foreground">Configured series</p><p className="text-2xl font-bold">{sequences.length}</p></Card><Card><p className="text-xs text-muted-foreground">Active series</p><p className="text-2xl font-bold text-primary">{sequences.filter((s) => s.isActive).length}</p></Card></div>
    <Alert variant="info">Numbers are allocated by the server when a record is created. Existing numbers do not change. If a branch has no active override, its business-wide series applies.</Alert>
    {sequencesQuery.error && <Alert variant="error">{(sequencesQuery.error as Error).message}</Alert>}
    <Card padding="none" className="overflow-hidden"><div className="grid gap-3 border-b border-border p-4 sm:grid-cols-2 xl:grid-cols-3"><Input type="search" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Search a document type..." leftIcon={<Search className="h-4 w-4" />} /><select aria-label="Module" value={group} onChange={(e) => { setGroup(e.target.value); setPage(1); }} className="h-11 rounded-lg border border-border bg-background px-3 text-sm text-foreground"><option>All modules</option>{Object.keys(groups).map((g) => <option key={g}>{g}</option>)}</select><select aria-label="Sequence scope" value={branchId} onChange={(e) => { setBranchId(e.target.value); setPage(1); }} className="h-11 rounded-lg border border-border bg-background px-3 text-sm text-foreground"><option value="">Business defaults</option>{branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></div>
      {sequencesQuery.isLoading ? <p className="p-8 text-sm text-muted-foreground">Loading number series...</p> : <div className="overflow-x-auto"><SortableTable className="w-full min-w-[800px] text-sm"><thead className="bg-surface-secondary text-left text-xs uppercase text-muted-foreground"><tr><th className="px-5 py-3">Document / master</th><th className="px-5 py-3">Preview</th><th className="px-5 py-3">Next number</th><th className="px-5 py-3">Reset</th><th className="px-5 py-3">Status</th><th className="px-5 py-3 text-right">Actions</th></tr></thead><tbody className="divide-y divide-border">{visible.map(({ group: section, type, sequence, fallback }) => { const effective = sequence?.isActive ? sequence : fallback; return <tr key={type} className="hover:bg-surface-secondary/40"><td className="px-5 py-3"><p className="font-semibold text-foreground">{label(type)}</p><p className="text-xs text-muted-foreground">{section}</p></td><td className="px-5 py-3 font-mono text-xs">{effective ? preview(effective) : "—"}</td><td className="px-5 py-3 font-mono">{effective?.nextNumber ?? "—"}</td><td className="px-5 py-3">{effective?.resetPeriod ?? "—"}</td><td className="px-5 py-3"><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${effective ? "bg-success/10 text-success" : "bg-surface-secondary text-muted-foreground"}`}>{sequence?.isActive ? "Active" : fallback ? "Inherited" : sequence ? "Inactive" : "Not configured"}</span></td><td className="px-5 py-3"><div className="flex justify-end gap-2">{canManage && <Button variant="outline" size="sm" onClick={() => { setEditing(sequence ?? null); setForm(sequence ? { documentType: sequence.documentType, branchId: sequence.branchId, prefix: sequence.prefix, suffix: sequence.suffix, nextNumber: sequence.nextNumber, incrementBy: sequence.incrementBy, padding: sequence.padding, resetPeriod: sequence.resetPeriod } : initial(type, branchId)); }} title={sequence ? "Edit" : "Configure"}>{sequence ? <Pencil className="h-4 w-4" /> : <Plus className="h-4 w-4" />}</Button>}{canManage && sequence && <Button variant="outline" size="sm" onClick={() => toggle.mutate(sequence)} disabled={toggle.isPending} title={sequence.isActive ? "Disable" : "Enable"}>{sequence.isActive ? <ToggleRight className="h-4 w-4 text-success" /> : <ToggleLeft className="h-4 w-4" />}</Button>}</div></td></tr>; })}</tbody></SortableTable>{!visible.length && <p className="p-8 text-center text-muted-foreground">No matching document types.</p>}</div>}</Card>
    <div className="flex items-center justify-between text-sm text-muted-foreground"><span>{rows.length} types · Page {Math.min(page, pages)} of {pages}</span><div className="flex gap-2"><Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((v) => v - 1)}>Previous</Button><Button variant="outline" size="sm" disabled={page >= pages} onClick={() => setPage((v) => v + 1)}>Next</Button></div></div>
    <Modal isOpen={!!form} onClose={close} title={`${editing ? "Edit" : "Configure"} ${form ? label(form.documentType) : "series"}`} size="lg">{form && <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}><p className="rounded-lg bg-surface-secondary p-3 text-sm text-muted-foreground">Scope: {form.branchId ? branches.find((b) => b.id === form.branchId)?.name ?? "Branch" : "Business-wide"}. Preview: <strong className="font-mono text-foreground">{preview(form)}</strong></p><div className="grid gap-4 sm:grid-cols-2"><Input label="Prefix" value={form.prefix} maxLength={20} required onChange={(e) => change("prefix", e.target.value)} /><Input label="Suffix" value={form.suffix ?? ""} maxLength={20} onChange={(e) => change("suffix", e.target.value)} /><Input label="Next number" type="text" inputMode="numeric" value={form.nextNumber} required onChange={(e) => change("nextNumber", e.target.value)} /><Input label="Padding" type="number" min={1} max={20} value={form.padding} required onChange={(e) => change("padding", Number(e.target.value))} /><Input label="Increment" type="number" min={1} value={form.incrementBy} required onChange={(e) => change("incrementBy", Number(e.target.value))} /><label className="space-y-1.5 text-sm font-medium text-foreground">Reset period<select className="mt-1 h-11 w-full rounded-lg border border-border bg-background px-3 text-sm" value={form.resetPeriod} onChange={(e) => change("resetPeriod", e.target.value as Period)}><option value="NEVER">Never</option><option value="YEARLY">Yearly</option><option value="MONTHLY">Monthly</option><option value="DAILY">Daily</option></select></label></div><p className="text-xs text-muted-foreground">Date tokens: {"{YYYY}"}, {"{YY}"}, {"{MM}"}, {"{DD}"}. Resetting requires matching date tokens. Next number can only move forward.</p><div className="flex justify-end gap-2 border-t border-border pt-4"><Button type="button" variant="outline" onClick={close}>Cancel</Button><Button type="submit" disabled={save.isPending}>{save.isPending ? "Saving..." : "Save series"}</Button></div></form>}</Modal>
  </div>;
}
