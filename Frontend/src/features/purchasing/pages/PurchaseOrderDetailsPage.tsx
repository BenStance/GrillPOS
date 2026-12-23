import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Edit3, PackageCheck, Send, ShoppingCart, XCircle } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { PageHeader } from "@/components/common/PageHeader";
import { LoadingScreen } from "@/components/common/LoadingScreen";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { usePermissions } from "@/hooks/usePermissions";
import { purchasingApi } from "../api/purchasing.api";
import { purchasingKeys } from "../api/purchasing.keys";
import { PurchasingDetails } from "../components/PurchasingDetails";
export default function PurchaseOrderDetailsPage() {
  const { id = "" } = useParams(),
    qc = useQueryClient(),
    { showToast } = useToast(),
    { hasPermission } = usePermissions(),
    [action, setAction] = useState<"open" | "cancel" | null>(null);
  const query = useQuery({
    queryKey: purchasingKeys.order(id),
    queryFn: ({ signal }) => purchasingApi.getPo(id, { signal }),
    enabled: !!id,
  });
  const mutation = useMutation({
    mutationFn: () =>
      action === "open" ? purchasingApi.open(id) : purchasingApi.cancel(id),
    onSuccess: async () => {
      showToast("Purchase order updated", "success");
      setAction(null);
      await qc.invalidateQueries({ queryKey: purchasingKeys.all });
    },
    onError: (e: Error) => showToast(e.message, "error"),
  });
  if (query.isLoading)
    return <LoadingScreen text="Loading purchase order..." />;
  const order = query.data?.data;
  if (!order) return <Alert variant="error">Purchase order not found.</Alert>;
  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title={order.document_number}
        subtitle="Purchase order details and receiving progress."
        back
        backPath="/purchasing/orders"
        icon={<ShoppingCart className="h-6 w-6" />}
        actions={
          <>
            {order.status === "DRAFT" &&
              hasPermission("purchase_orders.manage") && (
                <Link to={`/purchasing/orders/${id}/edit`}>
                  <Button variant="outline">
                    <Edit3 className="h-4 w-4" />
                    Edit
                  </Button>
                </Link>
              )}
            {order.status === "DRAFT" &&
              hasPermission("purchase_orders.open") && (
                <Button onClick={() => setAction("open")}>
                  <Send className="h-4 w-4" />
                  Open order
                </Button>
              )}
            {["OPEN", "PARTIALLY_RECEIVED"].includes(order.status) &&
              hasPermission("goods_receipts.manage") && (
                <Link to={`/purchasing/goods-receipts/create?orderId=${id}`}>
                  <Button>
                    <PackageCheck className="h-4 w-4" />
                    Receive stock
                  </Button>
                </Link>
              )}
            {["DRAFT", "OPEN"].includes(order.status) &&
              hasPermission("purchase_orders.cancel") && (
                <Button variant="danger" onClick={() => setAction("cancel")}>
                  <XCircle className="h-4 w-4" />
                  Cancel
                </Button>
              )}
          </>
        }
      />
      <PurchasingDetails doc={order} />
      <Modal
        isOpen={!!action}
        onClose={() => setAction(null)}
        title={
          action === "open" ? "Open purchase order?" : "Cancel purchase order?"
        }
      >
        <p className="text-sm text-muted-foreground">
          {action === "open"
            ? "Opening makes this order eligible for receiving. It does not add stock or create a payable."
            : "Cancellation does not reverse posted receipts or invoices. The server will reject an ineligible cancellation."}
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="outline" onClick={() => setAction(null)}>
            Back
          </Button>
          <Button
            variant={action === "cancel" ? "danger" : "primary"}
            isLoading={mutation.isPending}
            onClick={() => mutation.mutate()}
          >
            Confirm
          </Button>
        </div>
      </Modal>
    </div>
  );
}
