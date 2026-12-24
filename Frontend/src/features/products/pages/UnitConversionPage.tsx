import { SortableTable } from "@/components/common/SortableTable";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRightLeft, Pencil, Plus, RefreshCw, Ruler, Trash2 } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { EmptyState } from "@/components/common/EmptyState";
import { LoadingScreen } from "@/components/common/LoadingScreen";
import { PageHeader } from "@/components/common/PageHeader";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { productsApi } from "../api/products.api";
import { productKeys } from "../api/products.keys";
import { unitsApi } from "../api/units.api";
import { UnitConversionForm } from "../components/UnitConversionForm";
import type { UnitConversion, UnitConversionInput } from "../products.types";

const formatFactor = (value: string | number) => Number(value).toLocaleString(undefined, { maximumFractionDigits: 6 });

export default function UnitConversionPage() {
  const [params, setParams] = useSearchParams();
  const productId = params.get("product") ?? "";
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<UnitConversion | null>(null);
  const [deleting, setDeleting] = useState<UnitConversion | null>(null);
  const client = useQueryClient();
  const { showToast } = useToast();

  const products = useQuery({
    queryKey: productKeys.list({ limit: 100 }),
    queryFn: () => productsApi.list({ page: 1, limit: 100, isActive: true }),
  });
  const units = useQuery({ queryKey: productKeys.units, queryFn: () => unitsApi.list() });
  const conversions = useQuery({
    queryKey: productKeys.conversions(productId),
    queryFn: () => unitsApi.listConversions(productId),
    enabled: !!productId,
  });

  const items = products.data?.data.data ?? [];
  const product = items.find((item) => item.id === productId);
  const unitMap = new Map((units.data?.data ?? []).map((unit) => [unit.id, unit]));
  const save = useMutation({
    mutationFn: (value: UnitConversionInput) => editing
      ? unitsApi.updateConversion(productId, editing.id, value)
      : unitsApi.createConversion(productId, value),
    onSuccess: () => {
      showToast(editing ? "Unit conversion updated" : "Unit conversion saved", "success");
      setOpen(false);
      setEditing(null);
      void client.invalidateQueries({ queryKey: productKeys.conversions(productId) });
    },
    onError: (error: Error) => showToast(error.message || "Unable to save unit conversion", "error"),
  });
  const deactivate = useMutation({
    mutationFn: (row: UnitConversion) => unitsApi.deleteConversion(productId, row.id),
    onSuccess: () => {
      showToast("Conversion deactivated; historical records were preserved", "success");
      setDeleting(null);
      void client.invalidateQueries({ queryKey: productKeys.conversions(productId) });
    },
    onError: (error: Error) => showToast(error.message || "Unable to deactivate conversion", "error"),
  });
  const startCreate = () => { setEditing(null); setOpen(true); };

  if (products.isLoading || units.isLoading) return <LoadingScreen text="Loading units and products..." />;

  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title="Unit Conversions"
        subtitle="Set how purchase and sales units convert into the product's inventory base unit."
        icon={<ArrowRightLeft className="h-6 w-6" />}
        actions={product ? <Button size="sm" onClick={startCreate}><Plus className="h-4 w-4" />Add Conversion</Button> : undefined}
      />

      <Card>
        <label className="block space-y-2">
          <span className="text-sm font-semibold text-foreground">Product</span>
          <select
            value={productId}
            onChange={(event) => setParams(event.target.value ? { product: event.target.value } : {})}
            className="h-11 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground outline-none focus:ring-2 focus:ring-primary/20"
          >
            <option value="">Select a product</option>
            {items.map((item) => <option key={item.id} value={item.id}>{item.name} · {item.sku}</option>)}
          </select>
          <p className="text-xs text-muted-foreground">The base unit is the unit used for stock balances and inventory movements.</p>
        </label>
      </Card>

      {!product ? (
        <Card><EmptyState icon={<Ruler className="h-10 w-10" />} title="Choose a product" description="Select a product to see and manage its alternate purchase and sales units." /></Card>
      ) : conversions.isLoading ? (
        <LoadingScreen text="Loading product conversions..." />
      ) : conversions.isError ? (
        <Card><Alert variant="error" title="Conversions could not be loaded">{(conversions.error as Error).message}</Alert><Button className="mt-4" variant="outline" onClick={() => conversions.refetch()}><RefreshCw className="h-4 w-4" />Try Again</Button></Card>
      ) : !(conversions.data?.data.length) ? (
        <Card><EmptyState icon={<Ruler className="h-10 w-10" />} title="No alternate units yet" description={`${product.name} is currently measured only in its base unit. Add a purchase or sales unit and define how much base stock it represents.`} action={{ label: "Add Conversion", onClick: startCreate }} /></Card>
      ) : (
        <Card padding="none" className="overflow-hidden">
          <div className="flex flex-col gap-1 border-b border-border p-4 sm:flex-row sm:items-center sm:justify-between">
            <div><h2 className="font-bold text-foreground">{product.name} unit conversions</h2><p className="text-sm text-muted-foreground">Each row describes one alternate unit relative to the product base unit.</p></div>
            <span className="text-xs font-semibold text-muted-foreground">{conversions.data.data.length} configured</span>
          </div>
          <div className="overflow-x-auto">
            <SortableTable className="w-full min-w-[760px]">
              <thead className="bg-surface-secondary text-left text-xs uppercase tracking-wide text-muted-foreground"><tr><th className="px-5 py-3">Alternate / source unit</th><th className="px-5 py-3">Equivalent base quantity</th><th className="px-5 py-3">Base unit</th><th className="px-5 py-3">Used for</th><th className="px-5 py-3">Status</th><th className="px-5 py-3 text-right">Actions</th></tr></thead>
              <tbody className="divide-y divide-border">
                {conversions.data.data.map((row) => {
                  const source = unitMap.get(row.fromUnitId);
                  const base = unitMap.get(row.toUnitId);
                  return <tr key={row.id} className="hover:bg-surface-secondary/40">
                    <td className="px-5 py-4"><p className="font-semibold text-foreground">{source?.name ?? "Unknown unit"}</p><p className="text-xs text-muted-foreground">{source?.symbol ?? "—"}</p></td>
                    <td className="px-5 py-4 font-mono text-sm font-semibold">1 {source?.symbol ?? "unit"} = {formatFactor(row.conversionFactor)} {base?.symbol ?? "base units"}</td>
                    <td className="px-5 py-4 text-sm">{base?.name ?? "—"} <span className="text-muted-foreground">({base?.symbol ?? "—"})</span></td>
                    <td className="px-5 py-4"><div className="flex flex-wrap gap-1.5">{row.isPurchaseUnit && <Tag>Purchasing</Tag>}{row.isSalesUnit && <Tag>Sales</Tag>}{!row.isPurchaseUnit && !row.isSalesUnit && <span className="text-sm text-muted-foreground">Not assigned</span>}</div></td>
                    <td className="px-5 py-4"><span className={`rounded-full px-2.5 py-1 text-xs font-bold ${row.isActive ? "bg-success/10 text-success" : "bg-surface-secondary text-muted-foreground"}`}>{row.isActive ? "Active" : "Inactive"}</span></td>
                    <td className="px-5 py-4"><div className="flex justify-end gap-1.5"><button type="button" title="Edit conversion" aria-label="Edit conversion" onClick={() => { setEditing(row); setOpen(true); }} className="rounded-lg border border-border p-2 text-muted-foreground hover:bg-surface-secondary hover:text-foreground"><Pencil className="h-4 w-4" /></button>{row.isActive && <button type="button" title="Deactivate conversion" aria-label="Deactivate conversion" onClick={() => setDeleting(row)} className="rounded-lg border border-destructive/30 p-2 text-destructive hover:bg-destructive/10"><Trash2 className="h-4 w-4" /></button>}</div></td>
                  </tr>;
                })}
              </tbody>
            </SortableTable>
          </div>
        </Card>
      )}

      <Modal isOpen={open} onClose={() => { setOpen(false); setEditing(null); }} title={`${editing ? "Edit" : "Unit conversion"} · ${product?.name ?? ""}`} description="One source unit converts to a specific quantity in the product base unit." size="lg">
        {open && product && <UnitConversionForm key={`${product.id}-${editing?.id ?? "new"}`} product={product} units={units.data?.data ?? []} conversion={editing} busy={save.isPending} onCancel={() => { setOpen(false); setEditing(null); }} onSubmit={(value) => save.mutate(value)} />}
      </Modal>
      <Modal isOpen={!!deleting} onClose={() => !deactivate.isPending && setDeleting(null)} title="Deactivate unit conversion" size="sm">
        <div className="space-y-4"><p className="text-sm text-muted-foreground">This mapping will no longer be available for new transactions. Existing records remain intact.</p><div className="flex justify-end gap-2"><Button variant="outline" onClick={() => setDeleting(null)} disabled={deactivate.isPending}>Keep active</Button><Button variant="danger" onClick={() => deleting && deactivate.mutate(deleting)} isLoading={deactivate.isPending}>Deactivate</Button></div></div>
      </Modal>
    </div>
  );
}

function Tag({ children }: { children: React.ReactNode }) {
  return <span className="rounded-full bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary">{children}</span>;
}
