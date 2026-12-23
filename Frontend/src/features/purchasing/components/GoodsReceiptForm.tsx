import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { AutoNumberInput } from "@/features/settings/components/AutoNumberInput";
import { Alert } from "@/components/ui/Alert";
import { SelectField } from "@/features/inventory/components/InventoryFields";
import { purchasingApi } from "../api/purchasing.api";
import { purchasingKeys } from "../api/purchasing.keys";
import { usePurchasingLookups } from "./PurchasingFields";
import type { GoodsReceiptInput } from "../purchasing.types";
const today = () => new Date().toISOString().slice(0, 10);
export function GoodsReceiptForm({
  initialOrderId,
  onSubmit,
  isSubmitting,
}: {
  initialOrderId?: string;
  onSubmit: (v: GoodsReceiptInput) => void;
  isSubmitting?: boolean;
}) {
  const lookups = usePurchasingLookups();
  const orders = useQuery({
    queryKey: purchasingKeys.orders({ page: 1, limit: 100 }),
    queryFn: ({ signal }) =>
      purchasingApi.pos({ page: 1, limit: 100 }, { signal }),
  });
  const [orderId, setOrderId] = useState(initialOrderId ?? "");
  const order = useQuery({
    queryKey: purchasingKeys.order(orderId),
    queryFn: ({ signal }) => purchasingApi.getPo(orderId, { signal }),
    enabled: !!orderId,
  });
  const source = order.data?.data;
  const [v, setV] = useState({
    location: "",
    reference: "",
    delivery: "",
    date: today(),
    notes: "",
  });
  const [qty, setQty] = useState<Record<string, number>>({});
  useEffect(() => setQty({}), [orderId]);
  const eligible = (orders.data?.data.data ?? []).filter((o) =>
    ["OPEN", "PARTIALLY_RECEIVED"].includes(o.status),
  );
  const lines = (source?.lines ?? []).map((l) => ({
    ...l,
    outstanding: Math.max(
      0,
      Number(l.ordered_quantity) - Number(l.received_quantity ?? 0),
    ),
  }));
  const selected = lines.filter((l) => (qty[l.id] ?? 0) > 0);
  const valid =
    !!source && !!v.location && !!v.reference && selected.length > 0;
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (valid)
          onSubmit({
            branchId: source!.branch_id,
            supplierId: source!.supplier_id,
            purchaseOrderId: source!.id,
            stockLocationId: v.location,
            documentNumber: v.reference,
            receiptDate: v.date,
            supplierDeliveryNumber: v.delivery || undefined,
            notes: v.notes || undefined,
            lines: selected.map((l) => ({
              productId: l.product_id,
              unitId: l.unit_id,
              quantity: qty[l.id],
              unitCost: Number(l.unit_cost),
              taxRate: Number(l.tax_rate),
              purchaseOrderLineId: l.id,
            })),
          });
      }}
      className="space-y-5"
    >
      <Card>
        <div className="grid gap-4 md:grid-cols-2">
          <SelectField
            label="Purchase order"
            required
            value={orderId}
            onChange={setOrderId}
            options={eligible.map((o) => ({
              value: o.id,
              label: `${o.document_number} · ${o.supplier_name ?? "Supplier"}`,
            }))}
          />
          <SelectField
            label="Receiving location"
            required
            value={v.location}
            onChange={(location) => setV((x) => ({ ...x, location }))}
            disabled={!source}
            options={lookups.locations
              .filter((l) => l.branchId === source?.branch_id)
              .map((l) => ({ value: l.id, label: l.name }))}
          />
          <AutoNumberInput
            label="Receipt reference"
            documentType="GOODS_RECEIPT"
            branchId={source?.branch_id}
            required
            value={v.reference}
            onValueChange={(reference) => setV((x) => ({ ...x, reference }))}
          />
          <Input
            label="Receipt date"
            type="date"
            required
            value={v.date}
            onChange={(e) => setV((x) => ({ ...x, date: e.target.value }))}
          />
          <Input
            label="Supplier delivery reference"
            value={v.delivery}
            onChange={(e) => setV((x) => ({ ...x, delivery: e.target.value }))}
          />
          <Input
            label="Notes"
            value={v.notes}
            onChange={(e) => setV((x) => ({ ...x, notes: e.target.value }))}
          />
        </div>
      </Card>
      <Card>
        {!source ? (
          <Alert variant="info">
            Select an open purchase order to enter the quantities physically
            received.
          </Alert>
        ) : (
          <>
            <h2 className="font-semibold">Received products</h2>
            <p className="mb-4 text-xs text-muted-foreground">
              Quantities start at zero. Enter only what you counted in this
              delivery.
            </p>
            <div className="space-y-3">
              {lines.map((l) => (
                <div
                  key={l.id}
                  className="grid items-end gap-3 rounded-xl border border-border p-3 sm:grid-cols-[1fr_140px_180px]"
                >
                  <div>
                    <p className="font-medium">
                      {l.product_name ?? l.product_id}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Ordered {l.ordered_quantity} · Received so far{" "}
                      {l.received_quantity ?? 0} · Still to receive{" "}
                      {l.outstanding}
                    </p>
                  </div>
                  <p className="pb-2 text-sm text-muted-foreground">
                    Unit cost {Number(l.unit_cost).toLocaleString("en-TZ")}
                  </p>
                  <Input
                    label="Received now"
                    type="number"
                    step="0.0001"
                    min="0"
                    max={l.outstanding}
                    value={qty[l.id] ?? 0}
                    onChange={(e) =>
                      setQty((x) => ({ ...x, [l.id]: Number(e.target.value) }))
                    }
                  />
                </div>
              ))}
            </div>
          </>
        )}
        <div className="mt-5 flex justify-end border-t border-border pt-4">
          <Button type="submit" disabled={!valid} isLoading={isSubmitting}>
            Save draft receipt
          </Button>
        </div>
      </Card>
    </form>
  );
}
