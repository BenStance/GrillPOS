import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ClipboardList, PackageCheck, ShoppingBag, Truck } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { Alert } from "@/components/ui/Alert";
import { formatCurrency } from "@/utils/currency";
import type { ApiError } from "@/types/api.types";
import { reportsApi } from "../api/reports.api";
import { reportsKeys } from "../api/reports.keys";
import { useReportFilters } from "../hooks/useReportFilters";
import { ReportFilters } from "../components/ReportFilters";
import { ReportSummary } from "../components/ReportSummary";
import { ReportTabs } from "../components/ReportTabs";
import { ReportTable, type ReportColumn } from "../components/ReportTable";
import { date, quantity, text } from "../report-utils";
import type {
  OutstandingOrder,
  PurchaseProduct,
  PurchaseSupplier,
} from "../reports.types";
type Tab = "suppliers" | "products" | "outstanding";
export default function PurchaseReportPage() {
  const filters = useReportFilters();
  const [tab, setTab] = useState<Tab>("suppliers");
  const summary = useQuery({
    queryKey: reportsKeys.report("purchase-summary", filters.applied),
    queryFn: ({ signal }) =>
      reportsApi.purchaseSummary(filters.applied, { signal }),
  });
  const details = useQuery({
    queryKey: reportsKeys.report(`purchase-${tab}`, filters.applied),
    queryFn: async ({ signal }) => {
      if (tab === "products")
        return (
          await reportsApi.purchasesByProduct(filters.applied, { signal })
        ).data.data as PurchaseProduct[];
      if (tab === "outstanding")
        return (
          await reportsApi.outstandingPurchaseOrders(filters.applied, {
            signal,
          })
        ).data.data as OutstandingOrder[];
      return (await reportsApi.purchasesBySupplier(filters.applied, { signal }))
        .data.data as PurchaseSupplier[];
    },
  });
  const value = summary.data?.data.data;
  const rows = details.data ?? [];
  const error = summary.error || details.error;
  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title="Purchase Report"
        subtitle="Ordered commitments, posted receipts and supplier performance."
        icon={<ShoppingBag className="h-6 w-6" />}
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
          {
            label: "Purchase orders",
            value: value?.purchase_order_count ?? 0,
            icon: ClipboardList,
          },
          {
            label: "Ordered value",
            value: formatCurrency(value?.ordered_value ?? 0),
            hint: "Commitments, not posted cost",
            icon: ShoppingBag,
          },
          {
            label: "Posted received value",
            value: formatCurrency(value?.posted_goods_receipt_value ?? 0),
            hint: "Posted goods receipts",
            icon: PackageCheck,
            tone: "success",
          },
          {
            label: "Outstanding orders",
            value:
              (value?.open_orders ?? 0) +
              (value?.partially_received_orders ?? 0),
            icon: Truck,
            tone: "warning",
          },
        ]}
      />
      <ReportTabs
        value={tab}
        onChange={setTab}
        tabs={[
          { value: "suppliers", label: "Suppliers" },
          { value: "products", label: "Products" },
          { value: "outstanding", label: "Outstanding orders" },
        ]}
      />
      {tab === "suppliers" ? (
        <ReportTable
          title="Supplier performance"
          rows={rows as PurchaseSupplier[]}
          loading={details.isLoading}
          keyFor={(r) => r.supplier_id}
          columns={supplierColumns}
        />
      ) : tab === "products" ? (
        <ReportTable
          title="Purchased products"
          rows={rows as PurchaseProduct[]}
          loading={details.isLoading}
          pagination={{ page: filters.applied.page ?? 1, pageSize: filters.applied.pageSize ?? 20, onPage: filters.setPage }}
          keyFor={(r) => r.id}
          columns={purchaseProductColumns}
        />
      ) : (
        <ReportTable
          title="Outstanding purchase orders"
          rows={rows as OutstandingOrder[]}
          loading={details.isLoading}
          pagination={{ page: filters.applied.page ?? 1, pageSize: filters.applied.pageSize ?? 20, onPage: filters.setPage }}
          keyFor={(r) => r.id}
          columns={outstandingColumns}
        />
      )}
      <p className="text-xs text-muted-foreground">
        Ordered values reflect procurement commitments. Posted received values
        reflect goods formally received into stock.
      </p>
    </div>
  );
}
const supplierColumns: ReportColumn<PurchaseSupplier>[] = [
  {
    key: "supplier",
    label: "Supplier",
    render: (r) => (
      <span className="font-semibold text-foreground">{r.name}</span>
    ),
  },
  {
    key: "orders",
    label: "Orders",
    align: "right",
    render: (r) => r.purchase_order_count,
  },
  {
    key: "ordered",
    label: "Ordered",
    align: "right",
    render: (r) => formatCurrency(r.ordered_amount),
  },
  {
    key: "received",
    label: "Received",
    align: "right",
    render: (r) => formatCurrency(r.received_amount),
  },
];
const purchaseProductColumns: ReportColumn<PurchaseProduct>[] = [
  {
    key: "product",
    label: "Product",
    render: (r) => (
      <>
        <span className="font-semibold text-foreground">{r.name}</span>
        <span className="ml-2 font-mono text-xs text-muted-foreground">
          {r.sku}
        </span>
      </>
    ),
  },
  {
    key: "ordered",
    label: "Ordered qty",
    align: "right",
    render: (r) => quantity(r.ordered_quantity),
  },
  {
    key: "received",
    label: "Received qty",
    align: "right",
    render: (r) => quantity(r.received_base_quantity),
  },
  {
    key: "cost",
    label: "Average cost",
    align: "right",
    render: (r) => formatCurrency(r.average_receipt_cost),
  },
  {
    key: "total",
    label: "Received value",
    align: "right",
    render: (r) => formatCurrency(r.total_received_cost),
  },
];
const outstandingColumns: ReportColumn<OutstandingOrder>[] = [
  {
    key: "document",
    label: "Order",
    render: (r) => (
      <span className="font-mono font-semibold text-foreground">
        {r.document_number}
      </span>
    ),
  },
  { key: "supplier", label: "Supplier", render: (r) => r.supplier },
  { key: "expected", label: "Expected", render: (r) => date(r.expected_date) },
  { key: "status", label: "Status", render: (r) => text(r.status) },
  {
    key: "outstanding",
    label: "Outstanding qty",
    align: "right",
    render: (r) => quantity(r.outstanding_quantity),
  },
  {
    key: "overdue",
    label: "Days overdue",
    align: "right",
    render: (r) => (
      <span
        className={r.days_overdue > 0 ? "font-semibold text-destructive" : ""}
      >
        {r.days_overdue}
      </span>
    ),
  },
];
