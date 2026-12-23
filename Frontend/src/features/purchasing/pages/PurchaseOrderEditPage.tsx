import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FilePenLine } from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";
import { PageHeader } from "@/components/common/PageHeader";
import { LoadingScreen } from "@/components/common/LoadingScreen";
import { Alert } from "@/components/ui/Alert";
import { useToast } from "@/components/ui/Toast";
import { purchasingApi } from "../api/purchasing.api";
import { purchasingKeys } from "../api/purchasing.keys";
import { PurchaseOrderForm } from "../components/PurchaseOrderForm";
import type { PurchaseOrderInput } from "../purchasing.types";
export default function PurchaseOrderEditPage() {
  const { id = "" } = useParams(),
    nav = useNavigate(),
    qc = useQueryClient(),
    { showToast } = useToast();
  const query = useQuery({
    queryKey: purchasingKeys.order(id),
    queryFn: ({ signal }) => purchasingApi.getPo(id, { signal }),
    enabled: !!id,
  });
  const mutation = useMutation({
    mutationFn: (v: PurchaseOrderInput) =>
      purchasingApi.updatePo(id, {
        ...v,
        expectedUpdatedAt: query.data!.data.updated_at,
      }),
    onSuccess: async () => {
      showToast("Purchase order updated", "success");
      await qc.invalidateQueries({ queryKey: purchasingKeys.all });
      nav(`/purchasing/orders/${id}`);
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
        title={`Edit ${order.document_number}`}
        subtitle="Only draft orders can be edited. Stale changes are rejected safely."
        back
        icon={<FilePenLine className="h-6 w-6" />}
      />
      {order.status !== "DRAFT" ? (
        <Alert variant="warning">
          This order is {order.status.toLowerCase()} and can no longer be
          edited.
        </Alert>
      ) : (
        <PurchaseOrderForm
          initial={order}
          onSubmit={(v) => mutation.mutate(v)}
          isSubmitting={mutation.isPending}
        />
      )}
    </div>
  );
}
