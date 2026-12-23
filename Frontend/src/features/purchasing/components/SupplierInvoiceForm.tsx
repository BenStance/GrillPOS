import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { AutoNumberInput } from "@/features/settings/components/AutoNumberInput";
import { Alert } from "@/components/ui/Alert";
import { SelectField } from "@/features/inventory/components/InventoryFields";
import { purchasingApi } from "../api/purchasing.api";
import { purchasingKeys } from "../api/purchasing.keys";
import type { SupplierInvoiceInput } from "../purchasing.types";
const today = () => new Date().toISOString().slice(0, 10);
export function SupplierInvoiceForm({
  onSubmit,
  onCancel,
  isSubmitting,
}: {
  onSubmit: (v: SupplierInvoiceInput) => void;
  onCancel: () => void;
  isSubmitting?: boolean;
}) {
  const receipts = useQuery({
    queryKey: purchasingKeys.receipts({
      page: 1,
      limit: 100,
      status: "POSTED",
    }),
    queryFn: ({ signal }) =>
      purchasingApi.receipts(
        { page: 1, limit: 100, status: "POSTED" },
        { signal },
      ),
  });
  const [receiptId, setReceiptId] = useState("");
  const receipt = useQuery({
    queryKey: purchasingKeys.receipt(receiptId),
    queryFn: ({ signal }) => purchasingApi.getReceipt(receiptId, { signal }),
    enabled: !!receiptId,
  });
  const source = receipt.data?.data;
  const [v, setV] = useState({ reference: "", date: today(), due: "" });
  const [qty, setQty] = useState<Record<string, number>>({});
  useEffect(() => setQty({}), [receiptId]);
  const selected = (source?.lines ?? []).filter((l) => (qty[l.id] ?? 0) > 0);
  const valid = !!source && !!v.reference && selected.length > 0;
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (valid)
          onSubmit({
            branchId: source!.branch_id,
            supplierId: source!.supplier_id,
            purchaseOrderId: source!.purchase_order_id,
            goodsReceiptId: source!.id,
            documentNumber: v.reference,
            invoiceDate: v.date,
            dueDate: v.due || undefined,
            lines: selected.map((l) => ({
              productId: l.product_id,
              unitId: l.unit_id,
              quantity: qty[l.id],
              unitCost: Number(l.unit_cost),
              taxRate: Number(l.tax_rate),
              goodsReceiptLineId: l.id,
            })),
          });
      }}
      className="space-y-4"
    >
      <SelectField
        label="Posted goods receipt"
        required
        value={receiptId}
        onChange={setReceiptId}
        options={(receipts.data?.data.data ?? []).map((r) => ({
          value: r.id,
          label: `${r.document_number} · ${r.supplier_name ?? "Supplier"}`,
        }))}
      />
      <div className="grid gap-4 sm:grid-cols-3">
        <AutoNumberInput
          label="Invoice document number"
          documentType="SUPPLIER_INVOICE"
          branchId={source?.branch_id}
          required
          value={v.reference}
          onValueChange={(reference) => setV((x) => ({ ...x, reference }))}
        />
        <Input
          label="Invoice date"
          type="date"
          required
          value={v.date}
          onChange={(e) => setV((x) => ({ ...x, date: e.target.value }))}
        />
        <Input
          label="Due date"
          type="date"
          value={v.due}
          onChange={(e) => setV((x) => ({ ...x, due: e.target.value }))}
        />
      </div>
      {!source ? (
        <Alert variant="info">
          Select a posted receipt, then deliberately enter the quantities
          billed.
        </Alert>
      ) : (
        <div className="max-h-[42vh] space-y-2 overflow-y-auto pr-1">
          {(source.lines ?? []).map((l) => (
            <div
              key={l.id}
              className="grid items-end gap-3 rounded-lg border border-border p-3 sm:grid-cols-[1fr_160px]"
            >
              <div>
                <p className="text-sm font-medium">
                  {l.product_name ?? l.product_id}
                </p>
                <p className="text-xs text-muted-foreground">
                  Received {l.received_quantity} · Unit cost{" "}
                  {Number(l.unit_cost).toLocaleString("en-TZ")}
                </p>
              </div>
              <Input
                label="Quantity billed"
                type="number"
                min="0"
                max={l.received_quantity}
                step="0.0001"
                value={qty[l.id] ?? 0}
                onChange={(e) =>
                  setQty((x) => ({ ...x, [l.id]: Number(e.target.value) }))
                }
              />
            </div>
          ))}
        </div>
      )}
      <div className="flex justify-end gap-2 border-t border-border pt-4">
        <Button variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" disabled={!valid} isLoading={isSubmitting}>
          Save supplier bill
        </Button>
      </div>
    </form>
  );
}
