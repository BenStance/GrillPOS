import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, Boxes, Package, Scale } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { Alert } from "@/components/ui/Alert";
import { formatCurrency } from "@/utils/currency";
import type { ApiError } from "@/types/api.types";
import { usePermissions } from "@/hooks/usePermissions";
import { reportsApi } from "../api/reports.api";
import { reportsKeys } from "../api/reports.keys";
import { useReportFilters } from "../hooks/useReportFilters";
import { ReportFilters } from "../components/ReportFilters";
import { ReportSummary } from "../components/ReportSummary";
import { ReportTabs } from "../components/ReportTabs";
import { ReportTable, type ReportColumn } from "../components/ReportTable";
import { dateTime, quantity, text } from "../report-utils";
import type {
  InventoryConsistency,
  InventoryMovement,
  InventoryValuation,
  LowStock,
} from "../reports.types";
type Tab =
  | "valuation"
  | "movements"
  | "low-stock"
  | "adjustments"
  | "counts"
  | "consistency";
export default function StockReportPage() {
  const filters = useReportFilters();
  const [tab, setTab] = useState<Tab>("valuation");
  const { hasPermission } = usePermissions();
  const tabs: Array<{ value: Tab; label: string }> = [
    { value: "valuation", label: "Valuation" },
    { value: "movements", label: "Movements" },
    { value: "low-stock", label: "Low stock" },
    { value: "adjustments", label: "Adjustments" },
    { value: "counts", label: "Stock counts" },
    ...(hasPermission("inventory.reconciliation.view")
      ? [{ value: "consistency" as Tab, label: "Consistency" }]
      : []),
  ];
  const query = useQuery({
    queryKey: reportsKeys.report(`stock-${tab}`, filters.applied),
    queryFn: async ({ signal }) => {
      if (tab === "valuation")
        return (
          await reportsApi.inventoryValuation(filters.applied, { signal })
        ).data.data;
      if (tab === "movements")
        return (
          await reportsApi.inventoryMovements(filters.applied, { signal })
        ).data.data;
      if (tab === "low-stock")
        return (await reportsApi.lowStock(filters.applied, { signal })).data
          .data;
      if (tab === "adjustments")
        return (
          await reportsApi.inventoryAdjustments(filters.applied, { signal })
        ).data.data;
      if (tab === "counts")
        return (
          await reportsApi.inventoryCountVariance(filters.applied, { signal })
        ).data.data;
      return (
        await reportsApi.inventoryConsistency(filters.applied, { signal })
      ).data.data;
    },
  });
  const payload = query.data;
  const rows = Array.isArray(payload) ? payload : [];
  const valuations = tab === "valuation" ? (rows as InventoryValuation[]) : [];
  const totalValue = valuations.reduce(
    (sum, r) => sum + Number(r.inventory_value),
    0,
  );
  const consistency = !Array.isArray(payload)
    ? (payload as InventoryConsistency | undefined)
    : undefined;
  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title="Stock Report"
        subtitle="Inventory valuation, ledger movements and stock-control exceptions."
        icon={<Package className="h-6 w-6" />}
      />
      <ReportFilters
        value={filters.draft}
        onChange={filters.setDraft}
        onApply={filters.apply}
        onReset={filters.reset}
      />
      {query.error && (
        <Alert variant="error">{(query.error as ApiError).message}</Alert>
      )}
      <ReportSummary
        items={[
          { label: "Rows shown", value: rows.length, icon: Boxes },
          {
            label: "Inventory value",
            value: formatCurrency(totalValue),
            hint: "Visible valuation rows",
            icon: Scale,
            tone: "success",
          },
          {
            label: "Low-stock items",
            value: tab === "low-stock" ? rows.length : "Open Low stock tab",
            icon: AlertTriangle,
            tone: "warning",
          },
        ]}
      />
      <ReportTabs value={tab} onChange={setTab} tabs={tabs} />
      {tab === "valuation" ? (
        <ReportTable
          title="Inventory valuation"
          rows={rows as InventoryValuation[]}
          loading={query.isLoading}
          pagination={{ page: filters.applied.page ?? 1, pageSize: filters.applied.pageSize ?? 20, onPage: filters.setPage }}
          keyFor={(r, i) => `${r.product_id}-${r.stock_location_id}-${i}`}
          columns={valuationColumns}
        />
      ) : tab === "movements" ? (
        <ReportTable
          title="Inventory ledger movements"
          rows={rows as InventoryMovement[]}
          loading={query.isLoading}
          pagination={{ page: filters.applied.page ?? 1, pageSize: filters.applied.pageSize ?? 20, onPage: filters.setPage }}
          keyFor={(r, i) => `${r.posting_date}-${r.product_id}-${i}`}
          columns={movementColumns}
        />
      ) : tab === "low-stock" ? (
        <ReportTable
          title="Low-stock alerts"
          rows={rows as LowStock[]}
          loading={query.isLoading}
          pagination={{ page: filters.applied.page ?? 1, pageSize: filters.applied.pageSize ?? 20, onPage: filters.setPage }}
          keyFor={(r, i) => `${r.product_id}-${r.stock_location_id}-${i}`}
          columns={lowStockColumns}
        />
      ) : tab === "consistency" ? (
        <ReportTable
          title={
            consistency?.consistent
              ? "Inventory is consistent"
              : "Inventory consistency differences"
          }
          rows={consistency?.differences ?? []}
          loading={query.isLoading}
          keyFor={(r, i) => `${r.product_id}-${r.stock_location_id}-${i}`}
          columns={consistencyColumns}
        />
      ) : (
        <ReportTable
          title={
            tab === "counts"
              ? "Posted stock counts"
              : "Posted stock adjustments"
          }
          rows={rows as Record<string, unknown>[]}
          loading={query.isLoading}
          pagination={{ page: filters.applied.page ?? 1, pageSize: filters.applied.pageSize ?? 20, onPage: filters.setPage }}
          keyFor={(r, i) => String(r.id ?? i)}
          columns={genericColumns}
        />
      )}
      <p className="text-xs text-muted-foreground">
        Quantities are displayed per product and unit context; unlike monetary
        valuation, incompatible quantities are never combined into a single
        total.
      </p>
    </div>
  );
}
const valuationColumns: ReportColumn<InventoryValuation>[] = [
  {
    key: "product",
    label: "Product",
    render: (r) => (
      <>
        <span className="font-semibold text-foreground">{r.product_name}</span>
        <span className="ml-2 font-mono text-xs text-muted-foreground">
          {r.sku}
        </span>
      </>
    ),
  },
  { key: "location", label: "Location", render: (r) => r.stock_location },
  {
    key: "onhand",
    label: "On hand",
    align: "right",
    render: (r) => quantity(r.quantity_on_hand),
  },
  {
    key: "available",
    label: "Available",
    align: "right",
    render: (r) => quantity(r.available_quantity),
  },
  {
    key: "cost",
    label: "Average cost",
    align: "right",
    render: (r) => formatCurrency(r.average_unit_cost),
  },
  {
    key: "value",
    label: "Value",
    align: "right",
    render: (r) => formatCurrency(r.inventory_value),
  },
];
const movementColumns: ReportColumn<InventoryMovement>[] = [
  {
    key: "date",
    label: "Posting date",
    render: (r) => dateTime(r.posting_date),
  },
  {
    key: "product",
    label: "Product",
    render: (r) => <span className="font-semibold">{r.product_name}</span>,
  },
  { key: "location", label: "Location", render: (r) => r.stock_location },
  { key: "type", label: "Entry type", render: (r) => text(r.entry_type) },
  {
    key: "document",
    label: "Document",
    render: (r) => (
      <span className="font-mono text-xs">{r.document_number}</span>
    ),
  },
  {
    key: "quantity",
    label: "Quantity",
    align: "right",
    render: (r) => quantity(r.quantity),
  },
  {
    key: "cost",
    label: "Total cost",
    align: "right",
    render: (r) => formatCurrency(r.total_cost),
  },
];
const lowStockColumns: ReportColumn<LowStock>[] = [
  {
    key: "product",
    label: "Product",
    render: (r) => (
      <>
        <span className="font-semibold">{r.name}</span>
        <span className="ml-2 font-mono text-xs text-muted-foreground">
          {r.sku}
        </span>
      </>
    ),
  },
  {
    key: "onhand",
    label: "On hand",
    align: "right",
    render: (r) => quantity(r.quantity_on_hand),
  },
  {
    key: "available",
    label: "Available",
    align: "right",
    render: (r) => (
      <span className="font-bold text-warning">
        {quantity(r.available_quantity)}
      </span>
    ),
  },
  {
    key: "minimum",
    label: "Minimum",
    align: "right",
    render: (r) => quantity(r.effective_minimum_stock),
  },
];
const consistencyColumns: ReportColumn<
  InventoryConsistency["differences"][number]
>[] = [
  {
    key: "product",
    label: "Product ID",
    render: (r) => <span className="font-mono text-xs">{r.product_id}</span>,
  },
  {
    key: "location",
    label: "Location ID",
    render: (r) => (
      <span className="font-mono text-xs">{r.stock_location_id}</span>
    ),
  },
  {
    key: "balance",
    label: "Balance",
    align: "right",
    render: (r) => quantity(r.balance_quantity),
  },
  {
    key: "ledger",
    label: "Ledger",
    align: "right",
    render: (r) => quantity(r.ledger_quantity),
  },
  {
    key: "difference",
    label: "Difference",
    align: "right",
    render: (r) => (
      <span className="font-bold text-destructive">
        {quantity(r.difference)}
      </span>
    ),
  },
];
const genericColumns: ReportColumn<Record<string, unknown>>[] = [
  {
    key: "document",
    label: "Document",
    render: (r) => (
      <span className="font-mono font-semibold">
        {String(r.document_number ?? r.id ?? "—")}
      </span>
    ),
  },
  {
    key: "date",
    label: "Date",
    render: (r) => dateTime(r.posting_date ?? r.count_date ?? r.created_at),
  },
  { key: "status", label: "Status", render: (r) => text(r.status) },
  {
    key: "notes",
    label: "Notes",
    render: (r) => String(r.notes ?? r.reason ?? "—"),
  },
];
