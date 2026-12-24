import { SortableTable } from "@/components/common/SortableTable";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import { CheckCircle2, PackagePlus, ShoppingCart, Truck } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { LoadingScreen } from "@/components/common/LoadingScreen";
import { EmptyState } from "@/components/common/EmptyState";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { formatCurrency } from "@/utils/currency";
import { usePermissions } from "@/hooks/usePermissions";
import { suppliersApi } from "../api/suppliers.api";
import { supplierKeys } from "../api/suppliers.keys";
import { SupplierProductForm } from "../components/SupplierProductForm";
import type { SupplierProductInput } from "../suppliers.types";
import { purchasingApi } from "@/features/purchasing/api/purchasing.api";
import { purchasingKeys } from "@/features/purchasing/api/purchasing.keys";
export default function SupplierDetailsPage() {
  const { id = "" } = useParams(),
    qc = useQueryClient(),
    { showToast } = useToast(),
    { hasPermission } = usePermissions(),
    [linking, setLinking] = useState(false);
  const supplier = useQuery({
    queryKey: supplierKeys.detail(id),
    queryFn: ({ signal }) => suppliersApi.get(id, { signal }),
    enabled: !!id,
  });
  const products = useQuery({
    queryKey: supplierKeys.products(id),
    queryFn: ({ signal }) => suppliersApi.products(id, { signal }),
    enabled: !!id,
  });
  const orders = useQuery({
    queryKey: purchasingKeys.orders({ supplierId: id, page: 1, limit: 5 }),
    queryFn: ({ signal }) =>
      purchasingApi.pos({ supplierId: id, page: 1, limit: 5 }, { signal }),
    enabled: !!id,
  });
  const receipts = useQuery({
    queryKey: purchasingKeys.receipts({ supplierId: id, page: 1, limit: 5 }),
    queryFn: ({ signal }) =>
      purchasingApi.receipts({ supplierId: id, page: 1, limit: 5 }, { signal }),
    enabled: !!id,
  });
  const mutation = useMutation({
    mutationFn: (v: SupplierProductInput) => suppliersApi.product(id, v),
    onSuccess: async () => {
      showToast("Product linked", "success");
      setLinking(false);
      await qc.invalidateQueries({ queryKey: supplierKeys.products(id) });
    },
    onError: (e: Error) => showToast(e.message, "error"),
  });
  const preferred = useMutation({
    mutationFn: (rid: string) => suppliersApi.preferred(id, rid),
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: supplierKeys.products(id) }),
  });
  if (supplier.isLoading) return <LoadingScreen text="Loading supplier..." />;
  const s = supplier.data?.data;
  if (!s) return <EmptyState title="Supplier not found" />;
  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title={s.name}
        subtitle={`${s.code} · ${s.phone || "No phone"}`}
        back
        backPath="/suppliers"
        icon={<Truck className="h-6 w-6" />}
        actions={
          <Link to={`/purchasing/orders/create?supplierId=${id}`}>
            <Button>
              <ShoppingCart className="h-4 w-4" />
              Create purchase order
            </Button>
          </Link>
        }
      />
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <h2 className="mb-4 font-semibold">Supplier profile</h2>
          <dl className="space-y-3 text-sm">
            {[
              ["Contact", s.contactPerson],
              ["Phone", s.phone],
              ["Email", s.email],
              ["Location", [s.city, s.region].filter(Boolean).join(", ")],
              ["Payment terms", `${s.paymentTermsDays ?? 0} days`],
            ].map(([k, v]) => (
              <div key={k}>
                <dt className="text-xs uppercase text-muted-foreground">{k}</dt>
                <dd className="font-medium text-foreground">{v || "—"}</dd>
              </div>
            ))}
          </dl>
        </Card>
        <Card className="lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="font-semibold">Supplier products</h2>
              <p className="text-xs text-muted-foreground">
                Purchasing defaults only; selling prices are unchanged.
              </p>
            </div>
            {hasPermission("suppliers.manage") && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => setLinking(true)}
              >
                <PackagePlus className="h-4 w-4" />
                Link product
              </Button>
            )}
          </div>
          {!products.data?.data.length ? (
            <EmptyState
              title="No linked products"
              description="Link catalogue products supplied by this supplier."
            />
          ) : (
            <div className="overflow-x-auto">
              <SortableTable className="w-full min-w-[620px] text-sm">
                <thead className="text-left text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="py-2">Product</th>
                    <th>Purchase unit</th>
                    <th>Latest price</th>
                    <th>Lead time</th>
                    <th className="text-right">Preferred</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {products.data.data.map((p) => (
                    <tr key={p.id}>
                      <td className="py-3 font-medium">
                        {p.product_name ||
                          p.supplier_product_code ||
                          p.product_id}
                      </td>
                      <td>{p.unit_name || p.unit_symbol || "—"}</td>
                      <td>{formatCurrency(p.latest_unit_cost ?? 0)}</td>
                      <td>{p.lead_time_days ?? 0} days</td>
                      <td className="text-right">
                        <button
                          disabled={p.is_preferred || preferred.isPending}
                          onClick={() => preferred.mutate(p.id)}
                          className={`inline-flex h-9 w-9 items-center justify-center rounded-lg border ${p.is_preferred ? "border-success/30 bg-success/10 text-success" : "border-border text-muted-foreground hover:text-primary"}`}
                          title="Set preferred"
                        >
                          <CheckCircle2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </SortableTable>
            </div>
          )}
        </Card>
      </div>
      <div className="grid gap-4 xl:grid-cols-2">
        <History
          title="Recent purchase orders"
          rows={(orders.data?.data.data ?? []).map((x) => ({
            id: x.id,
            ref: x.document_number,
            date: x.order_date,
            status: x.status,
            href: `/purchasing/orders/${x.id}`,
          }))}
        />
        <History
          title="Recent goods receipts"
          rows={(receipts.data?.data.data ?? []).map((x) => ({
            id: x.id,
            ref: x.document_number,
            date: x.receipt_date,
            status: x.status,
            href: `/purchasing/goods-receipts/${x.id}`,
          }))}
        />
      </div>
      <Modal
        isOpen={linking}
        onClose={() => setLinking(false)}
        title="Link supplier product"
        size="lg"
      >
        <SupplierProductForm
          onSubmit={(v) => mutation.mutate(v)}
          onCancel={() => setLinking(false)}
          isSubmitting={mutation.isPending}
        />
      </Modal>
    </div>
  );
}
function History({
  title,
  rows,
}: {
  title: string;
  rows: Array<{
    id: string;
    ref: string;
    date: string;
    status: string;
    href: string;
  }>;
}) {
  return (
    <Card>
      <h2 className="mb-4 font-semibold">{title}</h2>
      {!rows.length ? (
        <p className="text-sm text-muted-foreground">No records yet.</p>
      ) : (
        <div className="divide-y divide-border">
          {rows.map((r) => (
            <Link
              key={r.id}
              to={r.href}
              className="flex items-center justify-between py-3 hover:text-primary"
            >
              <span>
                <strong className="block text-sm">{r.ref}</strong>
                <small className="text-muted-foreground">
                  {new Date(r.date).toLocaleDateString("en-TZ")}
                </small>
              </span>
              <span className="rounded-full bg-primary/10 px-2 py-1 text-xs text-primary">
                {r.status.replaceAll("_", " ")}
              </span>
            </Link>
          ))}
        </div>
      )}
    </Card>
  );
}
