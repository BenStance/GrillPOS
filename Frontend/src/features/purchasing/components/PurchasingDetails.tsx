import { SortableTable } from "@/components/common/SortableTable";
import { Card } from "@/components/ui/Card";
import { formatCurrency } from "@/utils/currency";
import { formatDate } from "@/utils/dates";
import type {
  GoodsReceipt,
  PurchaseOrder,
  PurchaseReturn,
  SupplierInvoice,
} from "../purchasing.types";
type Doc = PurchaseOrder | GoodsReceipt | SupplierInvoice | PurchaseReturn;
export function PurchasingDetails({ doc }: { doc: Doc }) {
  const total =
    "total_amount" in doc
      ? doc.total_amount
      : "original_amount" in doc
        ? doc.original_amount
        : (doc.lines?.reduce((s, l) => s + Number(l.line_total), 0) ?? 0);
  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Metric label="Supplier" value={doc.supplier_name ?? doc.supplier_id} />
        <Metric label="Branch" value={doc.branch_name ?? doc.branch_id} />
        <Metric label="Status" value={doc.status.replaceAll("_", " ")} />
        <Metric label="Total" value={formatCurrency(total)} />
      </div>
      <Card padding="none" className="overflow-hidden">
        <div className="border-b border-border px-5 py-4">
          <h2 className="font-semibold">Document lines</h2>
          <p className="text-xs text-muted-foreground">
            Quantities, taxes and values confirmed by the server.
          </p>
        </div>
        <div className="overflow-x-auto">
          <SortableTable className="w-full min-w-[780px]">
            <thead className="bg-surface-secondary text-left text-xs uppercase text-muted-foreground">
              <tr>
                <th className="px-5 py-3">Product</th>
                <th className="px-5 py-3 text-right">Ordered / received</th>
                <th className="px-5 py-3 text-right">Unit cost</th>
                <th className="px-5 py-3 text-right">Tax</th>
                <th className="px-5 py-3 text-right">Line total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {(doc.lines ?? []).map((l) => (
                <tr key={l.id}>
                  <td className="px-5 py-4 font-medium">
                    {l.product_name ?? l.description ?? l.product_id}
                  </td>
                  <td className="px-5 py-4 text-right">
                    {l.ordered_quantity ??
                      l.received_quantity ??
                      l.return_quantity ??
                      l.quantity ??
                      "—"}
                    {l.ordered_quantity && (
                      <span className="block text-xs text-muted-foreground">
                        Received so far: {l.received_quantity ?? 0} · Still to
                        receive:{" "}
                        {Math.max(
                          0,
                          Number(l.ordered_quantity) -
                            Number(l.received_quantity ?? 0),
                        )}
                      </span>
                    )}
                  </td>
                  <td className="px-5 py-4 text-right">
                    {formatCurrency(l.unit_cost)}
                  </td>
                  <td className="px-5 py-4 text-right">
                    {formatCurrency(l.tax_amount)}
                  </td>
                  <td className="px-5 py-4 text-right font-semibold">
                    {formatCurrency(l.line_total)}
                  </td>
                </tr>
              ))}
            </tbody>
          </SortableTable>
        </div>
      </Card>
      <Card>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Metric label="Reference" value={doc.document_number} />
          <Metric
            label="Document date"
            value={formatDate(
              "order_date" in doc
                ? doc.order_date
                : "receipt_date" in doc
                  ? doc.receipt_date
                  : "invoice_date" in doc
                    ? doc.invoice_date
                    : doc.return_date,
            )}
          />
          {"due_date" in doc && (
            <Metric
              label="Due date"
              value={doc.due_date ? formatDate(doc.due_date) : "—"}
            />
          )}{" "}
          {"posted_at" in doc && (
            <Metric
              label="Posted"
              value={doc.posted_at ? formatDate(doc.posted_at) : "Not posted"}
            />
          )}
        </div>
      </Card>
    </div>
  );
}
function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
      <p className="mt-1 font-semibold text-foreground">{value}</p>
    </div>
  );
}
