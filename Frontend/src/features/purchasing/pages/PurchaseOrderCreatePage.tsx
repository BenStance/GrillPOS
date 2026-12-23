import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ShoppingCart } from "lucide-react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { PageHeader } from "@/components/common/PageHeader";
import { useToast } from "@/components/ui/Toast";
import { purchasingApi } from "../api/purchasing.api";
import { purchasingKeys } from "../api/purchasing.keys";
import { PurchaseOrderForm } from "../components/PurchaseOrderForm";
import type { PurchaseOrderInput } from "../purchasing.types";
export default function PurchaseOrderCreatePage() {
  const nav = useNavigate(),
    qc = useQueryClient(),
    { showToast } = useToast(),
    [params] = useSearchParams();
  const mutation = useMutation({
    mutationFn: (v: PurchaseOrderInput) => purchasingApi.po(v),
    onSuccess: async (r) => {
      showToast("Purchase order created", "success");
      await qc.invalidateQueries({ queryKey: purchasingKeys.all });
      nav(`/purchasing/orders/${r.data.id}`);
    },
    onError: (e: Error) => showToast(e.message, "error"),
  });
  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title="Order from Supplier"
        subtitle="Prepare a draft order. Saving or opening it does not change stock."
        back
        backPath="/purchasing/orders"
        icon={<ShoppingCart className="h-6 w-6" />}
      />
      <PurchaseOrderForm
        supplierId={params.get("supplierId") ?? undefined}
        onSubmit={(v) => mutation.mutate(v)}
        isSubmitting={mutation.isPending}
      />
    </div>
  );
}
