import { useMutation, useQueryClient } from "@tanstack/react-query";
import { PackageCheck } from "lucide-react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { PageHeader } from "@/components/common/PageHeader";
import { useToast } from "@/components/ui/Toast";
import { GoodsReceiptForm } from "../components/GoodsReceiptForm";
import { purchasingApi } from "../api/purchasing.api";
import { purchasingKeys } from "../api/purchasing.keys";
import type { GoodsReceiptInput } from "../purchasing.types";
export default function GoodsReceiptCreatePage() {
  const nav = useNavigate(),
    qc = useQueryClient(),
    { showToast } = useToast(),
    [params] = useSearchParams();
  const mutation = useMutation({
    mutationFn: (v: GoodsReceiptInput) => purchasingApi.receipt(v),
    onSuccess: async (r) => {
      showToast(
        "Draft receipt saved. Stock is unchanged until posting.",
        "success",
      );
      await qc.invalidateQueries({ queryKey: purchasingKeys.all });
      nav(`/purchasing/goods-receipts/${r.data.id}`);
    },
    onError: (e: Error) => showToast(e.message, "error"),
  });
  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title="Receive Stock"
        subtitle="Record only the goods physically received in this delivery."
        back
        backPath="/purchasing/goods-receipts"
        icon={<PackageCheck className="h-6 w-6" />}
      />
      <GoodsReceiptForm
        initialOrderId={params.get("orderId") ?? undefined}
        onSubmit={(v) => mutation.mutate(v)}
        isSubmitting={mutation.isPending}
      />
    </div>
  );
}
