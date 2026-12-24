import { SortableTable } from "@/components/common/SortableTable";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { BookOpen, Eye, RefreshCw } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { EmptyState } from "@/components/common/EmptyState";
import { LoadingScreen } from "@/components/common/LoadingScreen";
import { PageHeader } from "@/components/common/PageHeader";
import { Button, IconButton } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Modal } from "@/components/ui/Modal";
import { usePermissions } from "@/hooks/usePermissions";
import { formatCurrency } from "@/utils/currency";
import { inventoryApi } from "../api/inventory.api";
import { inventoryKeys } from "../api/inventory.keys";
import {
  SelectField,
  locationOptions,
  useInventoryLookups,
} from "../components/InventoryFields";
import type { LedgerEntry } from "../inventory.types";
const LIMIT = 20;
export default function StockLedgerPage() {
  const [params] = useSearchParams();
  const { hasPermission } = usePermissions();
  const lookup = useInventoryLookups();
  const [page, setPage] = useState(1);
  const [productId, setProductId] = useState(params.get("productId") ?? "");
  const [locationId, setLocationId] = useState(
    params.get("stockLocationId") ?? "",
  );
  const [selected, setSelected] = useState<LedgerEntry | null>(null);
  const filters = {
    page,
    limit: LIMIT,
    productId: productId || undefined,
    stockLocationId: locationId || undefined,
  };
  const query = useQuery({
    queryKey: inventoryKeys.ledger(filters),
    queryFn: ({ signal }) => inventoryApi.ledger(filters, { signal }),
    placeholderData: (old) => old,
  });
  const products = new Map(lookup.products.map((x) => [x.id, x]));
  const units = new Map(lookup.units.map((x) => [x.id, x]));
  const locations = new Map(lookup.locations.map((x) => [x.id, x]));
  const canCosts = hasPermission("inventory_costs.view");
  if (query.isLoading && !query.data)
    return <LoadingScreen text="Loading stock ledger…" />;
  const rows = query.data?.data ?? [];
  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title="Stock Ledger"
        subtitle="Immutable history of authorised stock movements."
        icon={<BookOpen className="h-6 w-6" />}
        actions={
          <Button size="sm" variant="outline" onClick={() => query.refetch()}>
            <RefreshCw
              className={`h-4 w-4 ${query.isFetching ? "animate-spin" : ""}`}
            />
            Refresh
          </Button>
        }
      />
      <Card padding="none">
        <div className="grid gap-3 p-4 md:grid-cols-2">
          <SelectField
            label="Product"
            value={productId}
            onChange={(value) => {
              setProductId(value);
              setPage(1);
            }}
            placeholder="All products"
            options={lookup.products.map((x) => ({
              value: x.id,
              label: `${x.name} · ${x.sku}`,
            }))}
          />
          <SelectField
            label="Stock location"
            value={locationId}
            onChange={(value) => {
              setLocationId(value);
              setPage(1);
            }}
            placeholder="All locations"
            options={locationOptions(lookup.locations, lookup.branches)}
          />
        </div>
      </Card>
      {!rows.length ? (
        <Card>
          <EmptyState
            icon={<BookOpen className="h-12 w-12" />}
            title="No stock movements"
            description="Posted receipts, sales, transfers, counts and adjustments appear here."
          />
        </Card>
      ) : (
        <Card padding="none" className="overflow-hidden">
          <div className="overflow-x-auto">
            <SortableTable className="w-full min-w-[1000px]">
              <thead className="bg-surface-secondary text-left text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-5 py-3">Posted</th>
                  <th className="px-5 py-3">Product</th>
                  <th className="px-5 py-3">Location</th>
                  <th className="px-5 py-3">Movement</th>
                  <th className="px-5 py-3 text-right">Quantity in</th>
                  <th className="px-5 py-3 text-right">Quantity out</th>
                  {canCosts && <th className="px-5 py-3 text-right">Value</th>}
                  <th className="px-5 py-3">Reference</th>
                  <th className="px-5 py-3"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((row) => {
                  const product = products.get(row.product_id);
                  const symbol = units.get(product?.baseUnitId ?? "")?.symbol;
                  const quantity = Number(row.quantity);
                  return (
                    <tr key={row.id} className="hover:bg-surface-secondary/40">
                      <td className="px-5 py-4 text-sm">
                        {new Date(row.posting_date).toLocaleString()}
                      </td>
                      <td className="px-5 py-4">
                        <p className="font-medium">
                          {product?.name ?? row.product_id}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {product?.sku}
                        </p>
                      </td>
                      <td className="px-5 py-4 text-sm">
                        {locations.get(row.stock_location_id)?.name ?? "—"}
                      </td>
                      <td className="px-5 py-4 text-sm capitalize">
                        {row.entry_type.toLowerCase().replaceAll("_", " ")}
                      </td>
                      <td className="px-5 py-4 text-right font-semibold text-success">
                        {quantity > 0
                          ? `${quantity.toLocaleString()} ${symbol ?? ""}`
                          : "—"}
                      </td>
                      <td className="px-5 py-4 text-right font-semibold text-destructive">
                        {quantity < 0
                          ? `${Math.abs(quantity).toLocaleString()} ${symbol ?? ""}`
                          : "—"}
                      </td>
                      {canCosts && (
                        <td className="px-5 py-4 text-right">
                          {formatCurrency(
                            Math.abs(Number(row.total_cost ?? 0)),
                          )}
                        </td>
                      )}
                      <td className="px-5 py-4 font-mono text-sm">
                        {row.document_number}
                      </td>
                      <td className="px-5 py-4">
                        <IconButton
                          title="Movement details"
                          aria-label="Movement details"
                          onClick={() => setSelected(row)}
                        >
                          <Eye className="h-4 w-4" />
                        </IconButton>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </SortableTable>
          </div>
        </Card>
      )}
      <div className="flex justify-end gap-2">
        <Button
          variant="outline"
          size="sm"
          disabled={page === 1}
          onClick={() => setPage((x) => x - 1)}
        >
          Previous
        </Button>
        <Button
          variant="outline"
          size="sm"
          disabled={rows.length < LIMIT}
          onClick={() => setPage((x) => x + 1)}
        >
          Next
        </Button>
      </div>
      <Modal
        isOpen={!!selected}
        onClose={() => setSelected(null)}
        title="Stock movement details"
        size="lg"
      >
        {selected && (
          <div className="grid gap-3 sm:grid-cols-2">
            {Object.entries({
              Reference: selected.document_number,
              "Source type": selected.document_type,
              "Movement type": selected.entry_type,
              Product:
                products.get(selected.product_id)?.name ?? selected.product_id,
              Location:
                locations.get(selected.stock_location_id)?.name ??
                selected.stock_location_id,
              Quantity: selected.quantity,
              "Posting time": new Date(selected.posting_date).toLocaleString(),
              Batch: selected.batch_number ?? "—",
              Expiry: selected.expiry_date ?? "—",
            }).map(([label, value]) => (
              <div key={label} className="rounded-xl bg-surface-secondary p-3">
                <p className="text-xs uppercase text-muted-foreground">
                  {label}
                </p>
                <p className="mt-1 break-words font-semibold">{value}</p>
              </div>
            ))}
          </div>
        )}
      </Modal>
    </div>
  );
}
