import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { usePermissions } from "@/hooks/usePermissions";
import { PurchasingList } from "../components/PurchasingList";
import { SupplierInvoiceForm } from "../components/SupplierInvoiceForm";
import { purchasingApi } from "../api/purchasing.api";
import { purchasingKeys } from "../api/purchasing.keys";
import type { SupplierInvoiceInput } from "../purchasing.types";
export default function SupplierInvoiceListPage() {
  const { hasPermission } = usePermissions(),
    qc = useQueryClient(),
    { showToast } = useToast(),
    [open, setOpen] = useState(false);
  const mutation = useMutation({
    mutationFn: (v: SupplierInvoiceInput) => purchasingApi.createInvoice(v),
    onSuccess: async () => {
      showToast("Supplier bill created", "success");
      setOpen(false);
      await qc.invalidateQueries({ queryKey: purchasingKeys.all });
    },
    onError: (e: Error) => showToast(e.message, "error"),
  });
  return (
    <>
      <PurchasingList
        kind="invoices"
        canCreate={hasPermission("supplier_invoices.manage")}
        canPost={hasPermission("supplier_invoices.post")}
        onCreateInvoice={() => setOpen(true)}
      />
      <Modal
        isOpen={open}
        onClose={() => setOpen(false)}
        title="Create Supplier Bill"
        size="full"
      >
        <SupplierInvoiceForm
          onSubmit={(v) => mutation.mutate(v)}
          onCancel={() => setOpen(false)}
          isSubmitting={mutation.isPending}
        />
      </Modal>
    </>
  );
}
