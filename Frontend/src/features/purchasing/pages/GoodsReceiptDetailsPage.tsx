import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { PackageCheck, Send } from "lucide-react";
import { useParams } from "react-router-dom";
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
export default function GoodsReceiptDetailsPage() {
  const { id = "" } = useParams(),
    qc = useQueryClient(),
    { showToast } = useToast(),
    { hasPermission } = usePermissions(),
    [confirm, setConfirm] = useState(false);
  const query = useQuery({
    queryKey: purchasingKeys.receipt(id),
    queryFn: ({ signal }) => purchasingApi.getReceipt(id, { signal }),
    enabled: !!id,
  });
  const mutation = useMutation({
    mutationFn: () => purchasingApi.post(id),
    onSuccess: async () => {
      showToast("Receipt posted to stock", "success");
      setConfirm(false);
      await qc.invalidateQueries({ queryKey: purchasingKeys.all });
      await qc.invalidateQueries({ queryKey: ["inventory"] });
    },
    onError: (e: Error) => showToast(e.message, "error"),
  });
  if (query.isLoading) return <LoadingScreen text="Loading receipt..." />;
  const receipt = query.data?.data;
  if (!receipt) return <Alert variant="error">Goods receipt not found.</Alert>;
  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title={receipt.document_number}
        subtitle="Received goods and controlled stock posting."
        back
        backPath="/purchasing/goods-receipts"
        icon={<PackageCheck className="h-6 w-6" />}
        actions={
          receipt.status === "DRAFT" && hasPermission("goods_receipts.post") ? (
            <Button onClick={() => setConfirm(true)}>
              <Send className="h-4 w-4" />
              Post receipt
            </Button>
          ) : undefined
        }
      />
      <PurchasingDetails doc={receipt} />
      <Modal
        isOpen={confirm}
        onClose={() => setConfirm(false)}
        title="Post goods receipt?"
      >
        <Alert variant="warning">
          Posting will add these goods to stock. Posted receipts cannot be
          edited.
        </Alert>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="outline" onClick={() => setConfirm(false)}>
            Back
          </Button>
          <Button
            isLoading={mutation.isPending}
            onClick={() => mutation.mutate()}
          >
            Post to stock
          </Button>
        </div>
      </Modal>
    </div>
  );
}
