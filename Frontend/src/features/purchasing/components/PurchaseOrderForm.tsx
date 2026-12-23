import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Alert } from "@/components/ui/Alert";
import { Input } from "@/components/ui/Input";
import { AutoNumberInput } from "@/features/settings/components/AutoNumberInput";
import { SelectField } from "@/features/inventory/components/InventoryFields";
import { formatCurrency } from "@/utils/currency";
import type { PurchaseOrder, PurchaseOrderInput } from "../purchasing.types";
import { PurchaseLines, usePurchasingLookups } from "./PurchasingFields";
import { suppliersApi } from "@/features/suppliers/api/suppliers.api";
import { usePermissions } from "@/hooks/usePermissions";

const today = () => new Date().toISOString().slice(0, 10);
export function PurchaseOrderForm({
  initial,
  supplierId,
  onSubmit,
  isSubmitting,
}: {
  initial?: PurchaseOrder;
  supplierId?: string;
  onSubmit: (value: PurchaseOrderInput) => void;
  isSubmitting?: boolean;
}) {
  const lookups = usePurchasingLookups();
  const { hasPermission } = usePermissions();
  const [value, setValue] = useState<PurchaseOrderInput>({
    branchId: "",
    supplierId: supplierId ?? "",
    documentNumber: "",
    orderDate: today(),
    currencyCode: "TZS",
    lines: [{ productId: "", unitId: "", quantity: 1, unitCost: 0 }],
  });
  const supplierProducts = useQuery({
    queryKey: ["supplier-products", value.supplierId],
    queryFn: ({ signal }) =>
      suppliersApi.products(value.supplierId, { signal }),
    enabled: Boolean(value.supplierId),
    staleTime: 30_000,
  });
  const activeSupplierProducts = (supplierProducts.data?.data ?? []).filter(
    (link) => link.is_active,
  );
  const orderableSupplierProducts = activeSupplierProducts.filter(
    (link) =>
      lookups.products.some((product) => product.id === link.product_id) &&
      lookups.units.some((unit) => unit.id === link.purchase_unit_id),
  );
  useEffect(() => {
    if (initial)
      setValue({
        branchId: initial.branch_id,
        supplierId: initial.supplier_id,
        documentNumber: initial.document_number,
        orderDate: initial.order_date.slice(0, 10),
        expectedDate: initial.expected_date?.slice(0, 10),
        currencyCode: initial.currency_code,
        supplierReference: initial.supplier_reference,
        notes: initial.notes,
        lines: (initial.lines ?? []).map((l) => ({
          productId: l.product_id,
          unitId: l.unit_id,
          quantity: Number(l.ordered_quantity),
          unitCost: Number(l.unit_cost),
          discountAmount: Number(l.discount_amount ?? 0),
          taxRate: Number(l.tax_rate ?? 0),
        })),
      });
  }, [initial]);
  const provisional = useMemo(
    () =>
      value.lines.reduce(
        (sum, l) =>
          sum +
          Math.max(0, l.quantity * l.unitCost - (l.discountAmount ?? 0)) *
            (1 + (l.taxRate ?? 0) / 100),
        0,
      ),
    [value.lines],
  );
  const valid =
    value.branchId &&
    value.supplierId &&
    value.documentNumber.trim() &&
    !lookups.isLoading &&
    !supplierProducts.isLoading &&
    !supplierProducts.isError &&
    value.lines.length > 0 &&
    value.lines.every(
      (l) =>
        l.productId &&
        l.unitId &&
        l.quantity > 0 &&
        l.unitCost >= 0 &&
        orderableSupplierProducts.some(
          (link) =>
            link.product_id === l.productId &&
            link.purchase_unit_id === l.unitId,
        ),
    );
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (valid) onSubmit(value);
      }}
      className="space-y-5"
    >
      <Card>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          <SelectField
            label="Supplier"
            required
            value={value.supplierId}
            onChange={(supplierId) =>
              setValue((v) => ({
                ...v,
                supplierId,
                lines: v.lines.map((line) => ({
                  ...line,
                  productId: "",
                  unitId: "",
                })),
              }))
            }
            options={lookups.suppliers.map((s) => ({
              value: s.id,
              label: `${s.name} · ${s.code}`,
            }))}
          />
          <SelectField
            label="Branch / destination"
            required
            value={value.branchId}
            onChange={(branchId) => setValue((v) => ({ ...v, branchId }))}
            options={lookups.branches.map((b) => ({
              value: b.id,
              label: b.name,
            }))}
          />
          <AutoNumberInput
            label="Order reference"
            documentType="PURCHASE_ORDER"
            branchId={value.branchId || undefined}
            editing={!!initial}
            required
            value={value.documentNumber}
            onValueChange={(documentNumber) =>
              setValue((v) => ({ ...v, documentNumber }))
            }
          />
          <Input
            label="Order date"
            type="date"
            required
            value={value.orderDate}
            onChange={(e) =>
              setValue((v) => ({ ...v, orderDate: e.target.value }))
            }
          />
          <Input
            label="Expected delivery"
            type="date"
            value={value.expectedDate ?? ""}
            onChange={(e) =>
              setValue((v) => ({
                ...v,
                expectedDate: e.target.value || undefined,
              }))
            }
          />
          <Input
            label="Supplier reference"
            value={value.supplierReference ?? ""}
            onChange={(e) =>
              setValue((v) => ({ ...v, supplierReference: e.target.value }))
            }
          />
        </div>
        <div className="mt-4">
          <Input
            label="Notes"
            value={value.notes ?? ""}
            onChange={(e) => setValue((v) => ({ ...v, notes: e.target.value }))}
          />
        </div>
      </Card>
      <Card>
        {value.supplierId &&
          !lookups.isLoading &&
          !supplierProducts.isLoading &&
          !orderableSupplierProducts.length && (
            <Alert variant="warning" title="Supplier catalogue is empty">
              <div className="space-y-3">
                <p>
                  Before ordering, link the products this supplier sells and
                  choose each supplier-approved purchase unit. This prevents
                  invalid orders and keeps conversions accurate.
                </p>
                {hasPermission("suppliers.manage") ? (
                  <Link
                    to={`/suppliers/${value.supplierId}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <Button type="button" size="sm" variant="outline">
                      Manage supplier catalogue
                    </Button>
                  </Link>
                ) : (
                  <p className="text-sm">
                    Ask a user with supplier-management permission to link the
                    products, then return here.
                  </p>
                )}
              </div>
            </Alert>
          )}
        {supplierProducts.isError && (
          <Alert variant="error" title="Could not load supplier catalogue">
            {supplierProducts.error.message}
          </Alert>
        )}
        <PurchaseLines
          lines={value.lines}
          onChange={(lines) => setValue((v) => ({ ...v, lines }))}
          products={lookups.products.filter((product) =>
            orderableSupplierProducts.some(
              (link) => link.product_id === product.id,
            ),
          )}
          units={lookups.units}
          supplierProducts={orderableSupplierProducts}
          supplierProductsLoading={supplierProducts.isLoading}
        />
        <div className="mt-5 flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-muted-foreground">
            Provisional total{" "}
            <strong className="text-foreground">
              {formatCurrency(provisional)}
            </strong>
            . The server recalculates tax and totals.
          </p>
          <Button type="submit" isLoading={isSubmitting} disabled={!valid}>
            {initial ? "Save changes" : "Create purchase order"}
          </Button>
        </div>
      </Card>
    </form>
  );
}
