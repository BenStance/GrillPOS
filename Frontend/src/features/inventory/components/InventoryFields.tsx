import { useQueries, useQuery } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import { branchesApi } from "@/features/branches/api/branches.api";
import { productsApi } from "@/features/products/api/products.api";
import { unitsApi } from "@/features/products/api/units.api";
import type {
  Product,
  UnitOfMeasure,
} from "@/features/products/products.types";
import { useAuth } from "@/hooks/useAuth";
import { Button, IconButton } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import type { InventoryLineInput, StockLocation } from "../inventory.types";
import { inventoryKeys } from "../api/inventory.keys";

export function unwrapLocations(value: unknown): StockLocation[] {
  if (Array.isArray(value) && Array.isArray(value[0]))
    return value[0] as StockLocation[];
  if (Array.isArray(value)) return value as StockLocation[];
  if (
    value &&
    typeof value === "object" &&
    "data" in value &&
    Array.isArray((value as { data: unknown }).data)
  )
    return (value as { data: StockLocation[] }).data;
  return [];
}

export function useInventoryLookups() {
  const { user } = useAuth();
  const branches = user?.branches ?? [];
  const productQuery = useQuery({
    queryKey: ["products", "inventory-lookup"],
    queryFn: ({ signal }) =>
      productsApi.list({ page: 1, limit: 100, isActive: true }, { signal }),
  });
  const unitQuery = useQuery({
    queryKey: ["units", "inventory-lookup"],
    queryFn: ({ signal }) => unitsApi.list({ signal }),
  });
  const locationQueries = useQueries({
    queries: branches.map((branch) => ({
      queryKey: inventoryKeys.locations(branch.id),
      queryFn: ({ signal }: { signal: AbortSignal }) =>
        branchesApi.stockLocationList(branch.id, { signal }),
      staleTime: 60_000,
    })),
  });
  const products = (productQuery.data?.data.data ?? []).filter(
    (product) => product.trackInventory,
  );
  const units = unitQuery.data?.data ?? [];
  const locations = locationQueries.flatMap((result, index) =>
    unwrapLocations(result.data?.data).map((location) => ({
      ...location,
      branchId: location.branchId ?? location.branch_id ?? branches[index]?.id,
    })),
  );
  return {
    branches,
    products,
    units,
    locations,
    isLoading:
      productQuery.isLoading ||
      unitQuery.isLoading ||
      locationQueries.some((x) => x.isLoading),
  };
}

export function SelectField({
  label,
  value,
  onChange,
  options,
  required,
  disabled,
  placeholder = "Select an option",
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: Array<{ value: string; label: string }>;
  required?: boolean;
  disabled?: boolean;
  placeholder?: string;
}) {
  return (
    <label className="flex w-full flex-col gap-1.5">
      <span className="text-sm font-medium text-foreground">
        {label}
        {required && <span className="ml-1 text-destructive">*</span>}
      </span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        required={required}
        disabled={disabled}
        className="h-10 w-full rounded-md border border-border bg-surface px-3 text-sm text-foreground outline-none focus:ring-2 focus:ring-primary"
      >
        <option value="">{placeholder}</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

export function LineEditor({
  lines,
  onChange,
  products,
  units,
  signed = false,
}: {
  lines: InventoryLineInput[];
  onChange: (lines: InventoryLineInput[]) => void;
  products: Product[];
  units: UnitOfMeasure[];
  signed?: boolean;
}) {
  const update = (index: number, patch: Partial<InventoryLineInput>) =>
    onChange(
      lines.map((line, position) =>
        position === index ? { ...line, ...patch } : line,
      ),
    );
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="font-semibold text-foreground">Products</h3>
          <p className="text-xs text-muted-foreground">
            Quantities are validated and converted by the server.
          </p>
        </div>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() =>
            onChange([
              ...lines,
              { productId: "", unitId: "", quantity: signed ? 0 : 1 },
            ])
          }
        >
          <Plus className="h-4 w-4" />
          Add line
        </Button>
      </div>
      <div className="space-y-3">
        {lines.map((line, index) => {
          const product = products.find((item) => item.id === line.productId);
          return (
            <div
              key={index}
              className="grid gap-3 rounded-xl border border-border bg-surface-secondary/30 p-3 md:grid-cols-[minmax(180px,2fr)_minmax(120px,1fr)_minmax(110px,1fr)_auto]"
            >
              <SelectField
                label="Product"
                value={line.productId}
                onChange={(productId) => {
                  const selected = products.find(
                    (item) => item.id === productId,
                  );
                  update(index, {
                    productId,
                    unitId: selected?.baseUnitId ?? "",
                  });
                }}
                required
                options={products.map((item) => ({
                  value: item.id,
                  label: `${item.name} · ${item.sku}`,
                }))}
              />
              <SelectField
                label="Unit"
                value={line.unitId}
                onChange={(unitId) => update(index, { unitId })}
                required
                options={units
                  .filter((item) => !product || item.id === product.baseUnitId)
                  .map((item) => ({
                    value: item.id,
                    label: `${item.name} (${item.symbol})`,
                  }))}
              />
              <Input
                label={signed ? "Quantity (+ / −)" : "Quantity"}
                type="number"
                step="0.0001"
                value={line.quantity}
                onChange={(event) =>
                  update(index, { quantity: Number(event.target.value) })
                }
                helper={
                  product
                    ? `Base unit: ${units.find((unit) => unit.id === product.baseUnitId)?.symbol ?? "—"}`
                    : undefined
                }
                required
              />
              <div className="flex items-end pb-0.5">
                <IconButton
                  type="button"
                  title="Remove line"
                  aria-label="Remove line"
                  onClick={() =>
                    onChange(lines.filter((_, position) => position !== index))
                  }
                  disabled={lines.length === 1}
                >
                  <Trash2 className="h-4 w-4 text-destructive" />
                </IconButton>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function locationOptions(
  locations: StockLocation[],
  branches: Array<{ id: string; name?: string }>,
) {
  return locations
    .filter((item) => !item.status || item.status === "ACTIVE")
    .map((item) => ({
      value: item.id,
      label: `${branches.find((branch) => branch.id === (item.branchId ?? item.branch_id))?.name ?? "Branch"} · ${item.name}`,
    }));
}
