import { SortableTable } from "@/components/common/SortableTable";
import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import {
  Beef,
  ClipboardList,
  PackageSearch,
  TriangleAlert,
} from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { EmptyState } from "@/components/common/EmptyState";
import { LoadingScreen } from "@/components/common/LoadingScreen";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { useAuth } from "@/hooks/useAuth";
import { inventoryApi } from "@/features/inventory/api/inventory.api";
import { productsApi } from "@/features/products/api/products.api";
import { formatCurrency } from "@/utils/currency";

/** Inventory-focused meat control. Processing/yield conversion is intentionally out of scope. */
export default function MeatControlPage() {
  const { branch, user } = useAuth();
  const branchId = branch?.id ?? user?.branches?.[0]?.id;
  const productsQuery = useQuery({
    queryKey: ["meat-control", "products"],
    // The API caps page size at 100; requesting 200 is rejected by validation.
    queryFn: () => productsApi.list({ page: 1, limit: 100, isActive: true }),
  });
  const balancesQuery = useQuery({
    queryKey: ["meat-control", "balances", branchId],
    queryFn: () => inventoryApi.balances({ branchId }),
    enabled: Boolean(branchId),
  });
  const meatProducts = useMemo(
    () =>
      (productsQuery.data?.data.data ?? []).filter(
        (product) => product.itemNature === "MEAT",
      ),
    [productsQuery.data],
  );
  const balances = balancesQuery.data?.data ?? [];
  const rows = useMemo(
    () =>
      meatProducts.map((product) => {
        const matching = balances.filter(
          (balance) => balance.product_id === product.id,
        );
        const available = matching.reduce(
          (sum, balance) => sum + Number(balance.available_quantity ?? 0),
          0,
        );
        const value = matching.reduce(
          (sum, balance) => sum + Number(balance.inventory_value ?? 0),
          0,
        );
        return {
          product,
          available,
          value,
          low: available <= Number(product.minimumStock ?? 0),
        };
      }),
    [balances, meatProducts],
  );
  const totals = useMemo(
    () => ({
      products: rows.length,
      low: rows.filter((row) => row.low).length,
      value: rows.reduce((sum, row) => sum + row.value, 0),
    }),
    [rows],
  );

  if (!branchId)
    return (
      <div className="space-y-6">
        <PageHeader title="Meat Control" icon={<Beef className="h-6 w-6" />} />
        <Card>
          <EmptyState
            icon={<PackageSearch className="h-12 w-12" />}
            title="Select a branch"
            description="Choose the branch whose meat stock you want to monitor."
          />
        </Card>
      </div>
    );
  if (
    (productsQuery.isLoading && !productsQuery.data) ||
    (balancesQuery.isLoading && !balancesQuery.data)
  )
    return <LoadingScreen text="Loading meat stock..." />;

  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title="Meat Control"
        subtitle="Monitor meat inventory and record controlled losses. Meat processing is not included."
        icon={<Beef className="h-6 w-6" />}
        actions={
          <Link to="/losses">
            <Button>
              <ClipboardList className="mr-2 h-4 w-4" />
              Record loss
            </Button>
          </Link>
        }
      />
      {(productsQuery.error || balancesQuery.error) && (
        <Alert variant="error">
          Unable to load the latest meat stock. Refresh and try again.
        </Alert>
      )}
      <div className="grid gap-4 sm:grid-cols-3">
        <Metric label="Meat products" value={totals.products.toString()} />
        <Metric label="Low-stock items" value={totals.low.toString()} warning />
        <Metric label="Inventory value" value={formatCurrency(totals.value)} />
      </div>
      <Card padding="none" className="overflow-hidden">
        {!rows.length ? (
          <div className="p-8">
            <EmptyState
              icon={<Beef className="h-12 w-12" />}
              title="No meat products found"
              description="Create products with item nature set to Meat to monitor them here."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <SortableTable className="w-full min-w-[680px]">
              <thead className="bg-surface-secondary/70 text-left text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-5 py-3">Product</th>
                  <th className="px-5 py-3">SKU</th>
                  <th className="px-5 py-3 text-right">Available</th>
                  <th className="px-5 py-3 text-right">Minimum</th>
                  <th className="px-5 py-3 text-right">Value</th>
                  <th className="px-5 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map(({ product, available, value, low }) => (
                  <tr
                    key={product.id}
                    className="hover:bg-surface-secondary/40"
                  >
                    <td className="px-5 py-4 font-semibold text-foreground">
                      {product.name}
                    </td>
                    <td className="px-5 py-4 font-mono text-sm text-muted-foreground">
                      {product.sku}
                    </td>
                    <td className="px-5 py-4 text-right font-semibold">
                      {available.toLocaleString()}
                    </td>
                    <td className="px-5 py-4 text-right text-muted-foreground">
                      {Number(product.minimumStock ?? 0).toLocaleString()}
                    </td>
                    <td className="px-5 py-4 text-right">
                      {formatCurrency(value)}
                    </td>
                    <td className="px-5 py-4">
                      {low ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-warning/10 px-2.5 py-1 text-xs font-semibold text-warning">
                          <TriangleAlert className="h-3.5 w-3.5" />
                          Low stock
                        </span>
                      ) : (
                        <span className="rounded-full bg-success/10 px-2.5 py-1 text-xs font-semibold text-success">
                          Healthy
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </SortableTable>
          </div>
        )}
      </Card>
    </div>
  );
}

function Metric({
  label,
  value,
  warning,
}: {
  label: string;
  value: string;
  warning?: boolean;
}) {
  return (
    <Card>
      <p className="text-sm text-muted-foreground">{label}</p>
      <p
        className={`mt-1 text-2xl font-bold ${warning ? "text-warning" : "text-foreground"}`}
      >
        {value}
      </p>
    </Card>
  );
}
