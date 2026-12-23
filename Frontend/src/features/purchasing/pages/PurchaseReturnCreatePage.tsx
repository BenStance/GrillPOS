import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Undo2 } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { PageHeader } from "@/components/common/PageHeader";
import { useToast } from "@/components/ui/Toast";
import { PurchaseReturnForm } from "../components/PurchaseReturnForm";
import { purchasingApi } from "../api/purchasing.api";
import { purchasingKeys } from "../api/purchasing.keys";
import type { PurchaseReturnInput } from "../purchasing.types";
export default function PurchaseReturnCreatePage() {
  const nav = useNavigate(),
    qc = useQueryClient(),
    { showToast } = useToast();
  const mutation = useMutation({
    mutationFn: (v: PurchaseReturnInput) => purchasingApi.createReturn(v),
    onSuccess: async () => {
      showToast("Draft purchase return created", "success");
      await qc.invalidateQueries({ queryKey: purchasingKeys.all });
      nav("/purchasing/returns");
    },
    onError: (e: Error) => showToast(e.message, "error"),
  });
  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title="Return to Supplier"
        subtitle="Create a source-linked physical return. A supplier credit remains a separate financial event."
        back
        backPath="/purchasing/returns"
        icon={<Undo2 className="h-6 w-6" />}
      />
      <PurchaseReturnForm
        onSubmit={(v) => mutation.mutate(v)}
        isSubmitting={mutation.isPending}
      />
    </div>
  );
}
