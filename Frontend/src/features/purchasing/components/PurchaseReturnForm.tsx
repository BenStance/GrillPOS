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
import type { PurchaseReturnInput } from "../purchasing.types";
const today = () => new Date().toISOString().slice(0, 10);
export function PurchaseReturnForm({
  onSubmit,
  isSubmitting,
}: {
  onSubmit: (v: PurchaseReturnInput) => void;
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
  const [v, setV] = useState({
    reference: "",
    date: today(),
    reason: "",
    notes: "",
  });
  const [qty, setQty] = useState<Record<string, number>>({});
  useEffect(() => setQty({}), [receiptId]);
  const selected = (source?.lines ?? []).filter((l) => (qty[l.id] ?? 0) > 0);
  const valid =
    !!source && !!v.reference && !!v.reason.trim() && selected.length > 0;
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (valid)
          onSubmit({
            branchId: source!.branch_id,
            supplierId: source!.supplier_id,
            goodsReceiptId: source!.id,
            stockLocationId: source!.stock_location_id,
            documentNumber: v.reference,
            returnDate: v.date,
            reason: v.reason,
            notes: v.notes || undefined,
            lines: selected.map((l) => ({
              goodsReceiptLineId: l.id,
              quantity: qty[l.id],
            })),
          });
      }}
      className="space-y-5"
    >
      <Card>
        <div className="grid gap-4 md:grid-cols-2">
          <SelectField
            label="Original posted receipt"
            required
            value={receiptId}
            onChange={setReceiptId}
            options={(receipts.data?.data.data ?? []).map((r) => ({
              value: r.id,
              label: `${r.document_number} · ${r.supplier_name ?? "Supplier"}`,
            }))}
          />
          <AutoNumberInput
            label="Return reference"
            documentType="PURCHASE_RETURN"
            branchId={source?.branch_id}
            required
            value={v.reference}
            onValueChange={(reference) => setV((x) => ({ ...x, reference }))}
          />
          <Input
            label="Return date"
            type="date"
            required
            value={v.date}
            onChange={(e) => setV((x) => ({ ...x, date: e.target.value }))}
          />
          <Input
            label="Reason"
            required
            value={v.reason}
            onChange={(e) => setV((x) => ({ ...x, reason: e.target.value }))}
          />
        </div>
        <div className="mt-4">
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
            Select the original receipt. Returns remain linked to the supplier
            and received quantities.
          </Alert>
        ) : (
          <>
            <h2 className="font-semibold">Goods to return</h2>
            <p className="mb-4 text-xs text-muted-foreground">
              Posting reduces stock. Available-stock and previous-return limits
              are enforced by the server.
            </p>
            <div className="space-y-3">
              {(source.lines ?? []).map((l) => (
                <div
                  key={l.id}
                  className="grid items-end gap-3 rounded-xl border border-border p-3 sm:grid-cols-[1fr_180px]"
                >
                  <div>
                    <p className="font-medium">
                      {l.product_name ?? l.product_id}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Originally received: {l.received_quantity}
                    </p>
                  </div>
                  <Input
                    label="Return quantity"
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
          </>
        )}
        <div className="mt-5 flex justify-end border-t border-border pt-4">
          <Button type="submit" disabled={!valid} isLoading={isSubmitting}>
            Save draft return
          </Button>
        </div>
      </Card>
    </form>
  );
}
