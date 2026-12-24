import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ClipboardCheck } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { PageHeader } from "@/components/common/PageHeader";
import { Card } from "@/components/ui/Card";
import { useToast } from "@/components/ui/Toast";
import type { ApiError } from "@/types/api.types";
import { inventoryApi } from "../api/inventory.api";
import { inventoryKeys } from "../api/inventory.keys";
import { StockCountForm } from "../components/StockCountForm";
import type { CountInput } from "../inventory.types";
export default function StockCountCreatePage() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: (payload: CountInput) => inventoryApi.createCount(payload),
    onSuccess: async (response) => {
      showToast("Stock count draft saved", "success");
      await queryClient.invalidateQueries({ queryKey: inventoryKeys.documents("stock-counts") });
      navigate(`/inventory/stock-counts/${response.data.id}`);
    },
    onError: (e: ApiError) => showToast(e.message, "error"),
  });
  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title="Start Stock Count"
        subtitle="Create a physical-count snapshot for one location."
        icon={<ClipboardCheck className="h-6 w-6" />}
      />
      <Card>
        <StockCountForm
          onSubmit={(payload) => mutation.mutate(payload)}
          pending={mutation.isPending}
        />
      </Card>
    </div>
  );
}
