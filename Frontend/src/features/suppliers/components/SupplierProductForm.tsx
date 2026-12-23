import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { SelectField } from "@/features/inventory/components/InventoryFields";
import { useInventoryLookups } from "@/features/inventory/components/InventoryFields";
import type { SupplierProductInput } from "../suppliers.types";
export function SupplierProductForm({
  onSubmit,
  onCancel,
  isSubmitting,
}: {
  onSubmit: (value: SupplierProductInput) => void;
  onCancel: () => void;
  isSubmitting?: boolean;
}) {
  const { products, units } = useInventoryLookups();
  const [v, setV] = useState<SupplierProductInput>({
    productId: "",
    purchaseUnitId: "",
    latestUnitCost: 0,
    minimumOrderQuantity: 0,
    leadTimeDays: 0,
    isPreferred: false,
  });
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit(v);
      }}
      className="space-y-4"
    >
      <SelectField
        label="Catalogue product"
        required
        value={v.productId}
        onChange={(productId) =>
          setV((x) => ({
            ...x,
            productId,
            purchaseUnitId:
              products.find((p) => p.id === productId)?.baseUnitId ?? "",
          }))
        }
        options={products.map((p) => ({
          value: p.id,
          label: `${p.name} · ${p.sku}`,
        }))}
      />
      <SelectField
        label="Purchase unit"
        required
        value={v.purchaseUnitId}
        onChange={(purchaseUnitId) => setV((x) => ({ ...x, purchaseUnitId }))}
        options={units.map((u) => ({
          value: u.id,
          label: `${u.name} (${u.symbol})`,
        }))}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          label="Supplier product code"
          value={v.supplierProductCode ?? ""}
          onChange={(e) =>
            setV((x) => ({ ...x, supplierProductCode: e.target.value }))
          }
        />
        <Input
          label="Latest supplier price"
          type="number"
          min="0"
          step="0.01"
          value={v.latestUnitCost ?? 0}
          onChange={(e) =>
            setV((x) => ({ ...x, latestUnitCost: Number(e.target.value) }))
          }
        />
        <Input
          label="Minimum order quantity"
          type="number"
          min="0"
          step="0.0001"
          value={v.minimumOrderQuantity ?? 0}
          onChange={(e) =>
            setV((x) => ({
              ...x,
              minimumOrderQuantity: Number(e.target.value),
            }))
          }
        />
        <Input
          label="Lead time (days)"
          type="number"
          min="0"
          value={v.leadTimeDays ?? 0}
          onChange={(e) =>
            setV((x) => ({ ...x, leadTimeDays: Number(e.target.value) }))
          }
        />
      </div>
      <label className="flex items-center gap-2 text-sm text-foreground">
        <input
          type="checkbox"
          checked={v.isPreferred ?? false}
          onChange={(e) =>
            setV((x) => ({ ...x, isPreferred: e.target.checked }))
          }
        />
        Preferred supplier for this product/unit
      </label>
      <div className="flex justify-end gap-2 border-t border-border pt-4">
        <Button variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button
          type="submit"
          isLoading={isSubmitting}
          disabled={!v.productId || !v.purchaseUnitId}
        >
          Link product
        </Button>
      </div>
    </form>
  );
}
