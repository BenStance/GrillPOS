import { SortableTable } from "@/components/common/SortableTable";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Boxes, RefreshCw, Search } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { EmptyState } from "@/components/common/EmptyState";
import { LoadingScreen } from "@/components/common/LoadingScreen";
import { PageHeader } from "@/components/common/PageHeader";
import { Button, IconButton } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { usePermissions } from "@/hooks/usePermissions";
import { formatCurrency } from "@/utils/currency";
import { inventoryApi } from "../api/inventory.api";
import { inventoryKeys } from "../api/inventory.keys";
import {
  SelectField,
  locationOptions,
  useInventoryLookups,
} from "../components/InventoryFields";
const LIMIT = 20;
export default function StockBalancePage() {
  const navigate = useNavigate();
  const { hasPermission } = usePermissions();
  const lookup = useInventoryLookups();
  const [page, setPage] = useState(1);
  const [branchId, setBranchId] = useState("");
  const [locationId, setLocationId] = useState("");
  const [search, setSearch] = useState("");
  const [lowOnly, setLowOnly] = useState(false);
  const filters = {
    page,
    limit: LIMIT,
    branchId: branchId || undefined,
    stockLocationId: locationId || undefined,
  };
  const query = useQuery({
    queryKey: inventoryKeys.balances(filters),
    queryFn: ({ signal }) => inventoryApi.balances(filters, { signal }),
    placeholderData: (old) => old,
  });
  const productMap = new Map(lookup.products.map((x) => [x.id, x]));
  const unitMap = new Map(lookup.units.map((x) => [x.id, x]));
  const locationMap = new Map(lookup.locations.map((x) => [x.id, x]));
  const rows = useMemo(
    () =>
      (query.data?.data ?? []).filter((row) => {
        const product = productMap.get(row.product_id);
        const matches =
          !search.trim() ||
          [product?.name, product?.sku]
            .join(" ")
            .toLowerCase()
            .includes(search.toLowerCase());
        return (
          matches &&
          (!lowOnly ||
            Number(row.available_quantity) <=
              Number(product?.minimumStock ?? 0))
        );
      }),
    [query.data, search, lowOnly, lookup.products],
  );
  const canCosts = hasPermission("inventory_costs.view");
  if (query.isLoading && !query.data)
    return <LoadingScreen text="Loading stock balances…" />;
  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title="Stock Balances"
        subtitle="Stock available at each branch location. Balances are read-only."
        icon={<Boxes className="h-6 w-6" />}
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
        <div className="grid gap-3 p-4 md:grid-cols-2 xl:grid-cols-4">
          <Input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search product or SKU…"
            leftIcon={<Search className="h-4 w-4" />}
          />
          <SelectField
            label=""
            value={branchId}
            onChange={(value) => {
              setBranchId(value);
              setLocationId("");
              setPage(1);
            }}
            placeholder="All assigned branches"
            options={lookup.branches.map((x) => ({
              value: x.id,
              label: x.name ?? "Branch",
            }))}
          />
          <SelectField
            label=""
            value={locationId}
            onChange={(value) => {
              setLocationId(value);
              setPage(1);
            }}
            placeholder="All stock locations"
            options={locationOptions(
              lookup.locations.filter(
                (x) => !branchId || (x.branchId ?? x.branch_id) === branchId,
              ),
              lookup.branches,
            )}
          />
          <label className="flex h-10 items-center gap-2 rounded-md border border-border bg-surface px-3 text-sm">
            <input
              type="checkbox"
              checked={lowOnly}
              onChange={(e) => setLowOnly(e.target.checked)}
            />
            Low or out of stock only
          </label>
        </div>
      </Card>
      {!rows.length ? (
        <Card>
          <EmptyState
            icon={<Boxes className="h-12 w-12" />}
            title="No stock balances found"
            description="Balances appear after the first authorised stock posting."
          />
        </Card>
      ) : (
        <Card padding="none" className="overflow-hidden">
          <div className="overflow-x-auto">
            <SortableTable className="w-full min-w-[980px]">
              <thead className="bg-surface-secondary text-left text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-5 py-3">Product</th>
                  <th className="px-5 py-3">Location</th>
                  <th className="px-5 py-3 text-right">On hand</th>
                  <th className="px-5 py-3 text-right">Reserved</th>
                  <th className="px-5 py-3 text-right">Stock available</th>
                  {canCosts && (
                    <th className="px-5 py-3 text-right">Stock value</th>
                  )}
                  <th className="px-5 py-3">Level</th>
                  <th className="px-5 py-3 text-right">Ledger</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((row) => {
                  const p = productMap.get(row.product_id);
                  const unit = unitMap.get(p?.baseUnitId ?? "");
                  const location = locationMap.get(row.stock_location_id);
                  const low =
                    Number(row.available_quantity) <=
                    Number(p?.minimumStock ?? 0);
                  return (
                    <tr key={row.id} className="hover:bg-surface-secondary/40">
                      <td className="px-5 py-4">
                        <p className="font-semibold">
                          {p?.name ?? row.product_id}
                        </p>
                        <p className="font-mono text-xs text-muted-foreground">
                          {p?.sku ?? "—"}
                        </p>
                      </td>
                      <td className="px-5 py-4 text-sm">
                        {location?.name ?? row.stock_location_id}
                      </td>
                      <td className="px-5 py-4 text-right tabular-nums">
                        {Number(row.quantity_on_hand).toLocaleString()}{" "}
                        {unit?.symbol}
                      </td>
                      <td className="px-5 py-4 text-right tabular-nums">
                        {Number(row.reserved_quantity).toLocaleString()}{" "}
                        {unit?.symbol}
                      </td>
                      <td className="px-5 py-4 text-right font-bold tabular-nums">
                        {Number(row.available_quantity).toLocaleString()}{" "}
                        {unit?.symbol}
                      </td>
                      {canCosts && (
                        <td className="px-5 py-4 text-right">
                          {formatCurrency(Number(row.inventory_value ?? 0))}
                        </td>
                      )}
                      <td className="px-5 py-4">
                        <span
                          className={`rounded-full px-2.5 py-1 text-xs font-bold ${low ? "bg-warning/10 text-warning" : "bg-success/10 text-success"}`}
                        >
                          {Number(row.available_quantity) <= 0
                            ? "Out of stock"
                            : low
                              ? "Low stock"
                              : "Available"}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-right">
                        <IconButton
                          title="Open ledger"
                          aria-label="Open ledger"
                          onClick={() =>
                            navigate(
                              `/inventory/ledger?productId=${row.product_id}&stockLocationId=${row.stock_location_id}`,
                            )
                          }
                        >
                          <ArrowRight className="h-4 w-4" />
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
          disabled={(query.data?.data.length ?? 0) < LIMIT}
          onClick={() => setPage((x) => x + 1)}
        >
          Next
        </Button>
      </div>
    </div>
  );
}
