import { useMutation } from "@tanstack/react-query";
import { ClipboardPlus } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { PageHeader } from "@/components/common/PageHeader";
import { Card } from "@/components/ui/Card";
import { useToast } from "@/components/ui/Toast";
import type { ApiError } from "@/types/api.types";
import { inventoryApi } from "../api/inventory.api";
import { RequisitionForm } from "../components/RequisitionForm";
import type { RequisitionInput } from "../inventory.types";
export default function RequisitionCreatePage() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const mutation = useMutation({
    mutationFn: (payload: RequisitionInput) =>
      inventoryApi.createRequisition(payload),
    onSuccess: (r) => {
      showToast("Requisition draft saved. Stock has not changed.", "success");
      navigate(`/inventory/requisitions/${r.data.id}`);
    },
    onError: (e: ApiError) => showToast(e.message, "error"),
  });
  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title="Request Stock"
        subtitle="Ask a supplying location for the products you need."
        icon={<ClipboardPlus className="h-6 w-6" />}
      />
      <Card>
        <RequisitionForm
          onSubmit={(payload) => mutation.mutate(payload)}
          pending={mutation.isPending}
        />
      </Card>
    </div>
  );
}
