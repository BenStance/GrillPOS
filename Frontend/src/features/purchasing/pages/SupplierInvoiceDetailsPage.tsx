import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Receipt, Send } from "lucide-react";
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
export default function SupplierInvoiceDetailsPage() {
  const { id = "" } = useParams(),
    qc = useQueryClient(),
    { showToast } = useToast(),
    { hasPermission } = usePermissions(),
    [confirm, setConfirm] = useState(false);
  const query = useQuery({
    queryKey: purchasingKeys.invoice(id),
    queryFn: ({ signal }) => purchasingApi.invoice(id, { signal }),
    enabled: !!id,
  });
  const mutation = useMutation({
    mutationFn: () => purchasingApi.postInvoice(id),
    onSuccess: async () => {
      showToast("Supplier bill posted", "success");
      setConfirm(false);
      await qc.invalidateQueries({ queryKey: purchasingKeys.all });
      await qc.invalidateQueries({ queryKey: ["accounts-payable"] });
    },
    onError: (e: Error) => showToast(e.message, "error"),
  });
  if (query.isLoading) return <LoadingScreen text="Loading supplier bill..." />;
  const invoice = query.data?.data;
  if (!invoice) return <Alert variant="error">Supplier bill not found.</Alert>;
  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title={invoice.document_number}
        subtitle={`${invoice.payment_status.replaceAll("_", " ")} · ${invoice.ap_posting_status.replaceAll("_", " ")}`}
        back
        backPath="/purchasing/supplier-invoices"
        icon={<Receipt className="h-6 w-6" />}
        actions={
          <>
            {invoice.status === "DRAFT" &&
              hasPermission("supplier_invoices.post") && (
                <Button onClick={() => setConfirm(true)}>
                  <Send className="h-4 w-4" />
                  Post bill
                </Button>
              )}
            {invoice.status === "POSTED" && (
              <Link to="/accounts-payable/payments/create">
                <Button variant="outline">Record supplier payment</Button>
              </Link>
            )}
          </>
        }
      />
      <PurchasingDetails doc={invoice} />
      <Modal
        isOpen={confirm}
        onClose={() => setConfirm(false)}
        title="Post supplier bill?"
      >
        <p className="text-sm text-muted-foreground">
          Posting creates the accounts-payable liability. It will not receive
          stock again.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="outline" onClick={() => setConfirm(false)}>
            Back
          </Button>
          <Button
            isLoading={mutation.isPending}
            onClick={() => mutation.mutate()}
          >
            Post bill
          </Button>
        </div>
      </Modal>
    </div>
  );
}
