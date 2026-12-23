import { useMutation, useQueryClient } from "@tanstack/react-query";
import { SlidersHorizontal } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { PageHeader } from "@/components/common/PageHeader";
import { Card } from "@/components/ui/Card";
import { useToast } from "@/components/ui/Toast";
import type { ApiError } from "@/types/api.types";
import { inventoryApi } from "../api/inventory.api";
import { inventoryKeys } from "../api/inventory.keys";
import { AdjustmentForm } from "../components/AdjustmentForm";
import type { AdjustmentInput } from "../inventory.types";
export default function AdjustmentCreatePage() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: (payload: AdjustmentInput) =>
      inventoryApi.createAdjustment(payload),
    onSuccess: async () => {
      showToast(
        "Adjustment draft saved. Stock has not changed yet.",
        "success",
      );
      await queryClient.invalidateQueries({ queryKey: inventoryKeys.documents("adjustments") });
      navigate("/inventory/adjustments");
    },
    onError: (e: ApiError) => showToast(e.message, "error"),
  });
  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title="New Stock Adjustment"
        subtitle="Document a controlled increase or decrease."
        icon={<SlidersHorizontal className="h-6 w-6" />}
      />
      <Card>
        <AdjustmentForm
          onSubmit={(payload) => mutation.mutate(payload)}
          pending={mutation.isPending}
        />
      </Card>
    </div>
  );
}
