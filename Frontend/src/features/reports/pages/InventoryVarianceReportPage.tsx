import { useQuery } from "@tanstack/react-query";
import { Boxes, MapPin, Scale, TriangleAlert } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { Alert } from "@/components/ui/Alert";
import type { ApiError } from "@/types/api.types";
import { reportsApi } from "../api/reports.api";
import { reportsKeys } from "../api/reports.keys";
import { useReportFilters } from "../hooks/useReportFilters";
import { ReportFilters } from "../components/ReportFilters";
import { ReportSummary } from "../components/ReportSummary";
import { ReportTable, type ReportColumn } from "../components/ReportTable";
import { dateTime, quantity, text } from "../report-utils";
import type { AdvancedInventory } from "../reports.types";
export default function InventoryVarianceReportPage() {
  const filters = useReportFilters();
  const counts = useQuery({
    queryKey: reportsKeys.report("inventory-count-variance", filters.applied),
    queryFn: ({ signal }) =>
      reportsApi.inventoryCountVariance(filters.applied, { signal }),
  });
  const locations = useQuery({
    queryKey: reportsKeys.report("advanced-inventory", filters.applied),
    queryFn: ({ signal }) =>
      reportsApi.advancedInventory(filters.applied, { signal }),
  });
  const rows = counts.data?.data.data ?? [];
  const stock = locations.data?.data ?? [];
  const error = counts.error || locations.error;
  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title="Inventory Variance"
        subtitle="Posted stock counts and location-level inventory control."
        icon={<Scale className="h-6 w-6" />}
      />
      <ReportFilters
        value={filters.draft}
        onChange={filters.setDraft}
        onApply={filters.apply}
        onReset={filters.reset}
      />
      {error && <Alert variant="error">{(error as ApiError).message}</Alert>}
      <ReportSummary
        items={[
          { label: "Posted counts", value: rows.length, icon: Scale },
          { label: "Stock locations", value: stock.length, icon: MapPin },
          {
            label: "Product positions",
            value: stock.reduce((s, r) => s + r.products, 0),
            icon: Boxes,
          },
          {
            label: "Counts requiring review",
            value: rows.filter(
              (r) =>
                Number(
                  r.total_variance_quantity ?? r.variance_quantity ?? 0,
                ) !== 0,
            ).length,
            icon: TriangleAlert,
            tone: "warning",
          },
        ]}
      />
      <ReportTable
        title="Posted stock counts"
        rows={rows}
        loading={counts.isLoading}
        pagination={{ page: filters.applied.page ?? 1, pageSize: filters.applied.pageSize ?? 20, onPage: filters.setPage }}
        keyFor={(r, i) => String(r.id ?? i)}
        columns={countColumns}
      />
      <ReportTable
        title="Inventory by stock location"
        rows={stock}
        loading={locations.isLoading}
        keyFor={(r) => r.stock_location_id}
        columns={locationColumns}
      />
      <Alert variant="info" title="Variance interpretation">
        Only variance values persisted by posted stock counts are shown. The
        page does not derive historical variance from the current inventory
        balance.
      </Alert>
    </div>
  );
}
const countColumns: ReportColumn<Record<string, unknown>>[] = [
  {
    key: "document",
    label: "Count",
    render: (r) => (
      <span className="font-mono font-semibold">
        {String(r.document_number ?? r.id ?? "—")}
      </span>
    ),
  },
  {
    key: "date",
    label: "Date",
    render: (r) => dateTime(r.count_date ?? r.posting_date ?? r.created_at),
  },
  { key: "status", label: "Status", render: (r) => text(r.status) },
  {
    key: "variance",
    label: "Variance quantity",
    align: "right",
    render: (r) => quantity(r.total_variance_quantity ?? r.variance_quantity),
  },
  {
    key: "value",
    label: "Variance value",
    align: "right",
    render: (r) => quantity(r.total_variance_value ?? r.variance_value),
  },
];
const locationColumns: ReportColumn<AdvancedInventory>[] = [
  {
    key: "location",
    label: "Stock location",
    render: (r) => <span className="font-semibold">{r.stock_location}</span>,
  },
  {
    key: "products",
    label: "Products",
    align: "right",
    render: (r) => r.products,
  },
  {
    key: "quantity",
    label: "Recorded quantity",
    align: "right",
    render: (r) => quantity(r.quantity),
  },
];
