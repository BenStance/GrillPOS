import { useQuery } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import { suppliersApi } from "@/features/suppliers/api/suppliers.api";
import {
  useInventoryLookups,
  SelectField,
} from "@/features/inventory/components/InventoryFields";
import { Button, IconButton } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import type { PurchaseLineInput } from "../purchasing.types";
import type { SupplierProduct } from "@/features/suppliers/suppliers.types";

export function usePurchasingLookups() {
  const inventory = useInventoryLookups();
  const suppliers = useQuery({
    queryKey: ["suppliers", "purchasing-lookup"],
    queryFn: ({ signal }) =>
      suppliersApi.list({ page: 1, limit: 100, isActive: true }, { signal }),
    staleTime: 60_000,
  });
  return {
    ...inventory,
    suppliers: suppliers.data?.data.data ?? [],
    isLoading: inventory.isLoading || suppliers.isLoading,
  };
}

export function PurchaseLines({
  lines,
  onChange,
  products,
  units,
  supplierProducts,
  supplierProductsLoading,
  locked,
}: {
  lines: PurchaseLineInput[];
  onChange: (value: PurchaseLineInput[]) => void;
  products: Array<{
    id: string;
    name: string;
    sku?: string;
    baseUnitId?: string;
  }>;
  units: Array<{ id: string; name: string; symbol: string }>;
  supplierProducts: SupplierProduct[];
  supplierProductsLoading?: boolean;
  locked?: boolean;
}) {
  const update = (index: number, patch: Partial<PurchaseLineInput>) =>
    onChange(
      lines.map((line, i) => (i === index ? { ...line, ...patch } : line)),
    );
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="font-semibold text-foreground">Products</h3>
          <p className="text-xs text-muted-foreground">
            Use the supplier's valid purchase unit. Server totals remain
            authoritative.
          </p>
        </div>
        {!locked && (
          <Button
            size="sm"
            variant="outline"
            onClick={() =>
              onChange([
                ...lines,
                { productId: "", unitId: "", quantity: 1, unitCost: 0 },
              ])
            }
          >
            <Plus className="h-4 w-4" />
            Add line
          </Button>
        )}
      </div>
      {lines.map((line, index) => (
        <div
          key={index}
          className="grid gap-3 rounded-xl border border-border bg-surface-secondary/30 p-3 md:grid-cols-2 xl:grid-cols-[2fr_1.2fr_1fr_1fr_1fr_1fr_auto]"
        >
          <SelectField
            label="Product"
            value={line.productId}
            disabled={locked}
            required
            onChange={(productId) => {
              const product = products.find((x) => x.id === productId);
              const preferred = supplierProducts.find((link) => link.product_id === productId && link.is_preferred);
              const firstAvailable = supplierProducts.find((link) => link.product_id === productId);
              update(index, {
                productId,
                unitId: preferred?.purchase_unit_id ?? firstAvailable?.purchase_unit_id ?? product?.baseUnitId ?? "",
              });
            }}
            options={products.map((x) => ({
              value: x.id,
              label: `${x.name}${x.sku ? ` · ${x.sku}` : ""}`,
            }))}
            placeholder={supplierProductsLoading ? "Loading supplier catalogue…" : supplierProducts.length ? "Select a linked supplier product" : "Link products to this supplier first"}
          />
          <SelectField
            label="Purchase unit"
            value={line.unitId}
            disabled={locked}
            required
            onChange={(unitId) => update(index, { unitId })}
            options={supplierProducts
              .filter((link) => link.product_id === line.productId)
              .map((link) => {
                const unit = units.find((item) => item.id === link.purchase_unit_id);
                return {
                  value: link.purchase_unit_id,
                  label: `${unit?.name ?? link.unit_name ?? "Purchase unit"} (${unit?.symbol ?? link.unit_symbol ?? "—"})${link.is_preferred ? " · preferred" : ""}`,
                };
              })}
            placeholder={line.productId ? "Select a supplier-approved purchase unit" : "Select a product first"}
          />
          <Input
            label="Quantity"
            type="number"
            step="0.0001"
            min="0.0001"
            disabled={locked}
            value={line.quantity}
            onChange={(e) =>
              update(index, { quantity: Number(e.target.value) })
            }
          />
          <Input
            label="Unit cost"
            type="number"
            step="0.01"
            min="0"
            disabled={locked}
            value={line.unitCost}
            onChange={(e) =>
              update(index, { unitCost: Number(e.target.value) })
            }
          />
          <Input
            label="Discount"
            type="number"
            step="0.01"
            min="0"
            disabled={locked}
            value={line.discountAmount ?? 0}
            onChange={(e) =>
              update(index, { discountAmount: Number(e.target.value) })
            }
          />
          <Input
            label="Tax %"
            type="number"
            step="0.01"
            min="0"
            max="100"
            disabled={locked}
            value={line.taxRate ?? 0}
            onChange={(e) => update(index, { taxRate: Number(e.target.value) })}
          />
          {!locked && (
            <div className="flex items-end">
              <IconButton
                title="Remove line"
                aria-label="Remove line"
                disabled={lines.length === 1}
                onClick={() => onChange(lines.filter((_, i) => i !== index))}
                className="h-10 w-10 border border-border"
              >
                <Trash2 className="h-4 w-4 text-destructive" />
              </IconButton>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
