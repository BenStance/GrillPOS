import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowRightLeft } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { PageHeader } from "@/components/common/PageHeader";
import { Card } from "@/components/ui/Card";
import { useToast } from "@/components/ui/Toast";
import type { ApiError } from "@/types/api.types";
import { inventoryApi } from "../api/inventory.api";
import { inventoryKeys } from "../api/inventory.keys";
import { TransferForm } from "../components/TransferForm";
import type { TransferInput } from "../inventory.types";
export default function TransferCreatePage() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: (payload: TransferInput) =>
      inventoryApi.createTransfer(payload),
    onSuccess: async () => {
      showToast("Transfer draft saved. Stock has not moved.", "success");
      await queryClient.invalidateQueries({ queryKey: inventoryKeys.documents("transfers") });
      navigate("/inventory/transfers");
    },
    onError: (e: ApiError) => showToast(e.message, "error"),
  });
  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title="Move Stock"
        subtitle="Create a staged transfer between stock locations."
        icon={<ArrowRightLeft className="h-6 w-6" />}
      />
      <Card>
        <TransferForm
          onSubmit={(payload) => mutation.mutate(payload)}
          pending={mutation.isPending}
        />
      </Card>
    </div>
  );
}
