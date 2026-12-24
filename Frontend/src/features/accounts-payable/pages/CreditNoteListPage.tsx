import { SortableTable } from "@/components/common/SortableTable";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Eye, FileMinus2, Plus, Send } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { EmptyState } from "@/components/common/EmptyState";
import { LoadingScreen } from "@/components/common/LoadingScreen";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { AutoNumberInput } from "@/features/settings/components/AutoNumberInput";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { accountsPayableApi } from "../api/accounts-payable.api";

export default function CreditNoteListPage() {
  const { showToast } = useToast();
  const client = useQueryClient();
  const [createOpen, setCreateOpen] = useState(false);
  const [selected, setSelected] = useState<any>(null);
  const [form, setForm] = useState({
    supplierId: "",
    documentNumber: "",
    totalAmount: "",
    reason: "",
  });
  const credits = useQuery({
    queryKey: ["ap", "credits"],
    queryFn: ({ signal }) => accountsPayableApi.credits({ signal }),
  });
  const invalidate = () =>
    client.invalidateQueries({ queryKey: ["ap", "credits"] });
  const create = useMutation({
    mutationFn: () =>
      accountsPayableApi.createCredit({
        ...form,
        totalAmount: Number(form.totalAmount),
      }),
    onSuccess: async () => {
      showToast("Credit note created", "success");
      setCreateOpen(false);
      await invalidate();
    },
    onError: (e: any) =>
      showToast(e.message ?? "Could not create credit note", "error"),
  });
  const post = useMutation({
    mutationFn: (id: string) => accountsPayableApi.postCredit(id),
    onSuccess: async () => {
      showToast("Credit note posted", "success");
      await invalidate();
    },
    onError: (e: any) =>
      showToast(e.message ?? "Could not post credit note", "error"),
  });
  if (credits.isLoading)
    return <LoadingScreen text="Loading supplier credit notes..." />;
  const rows = credits.data?.data ?? [];
  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title="Credit Notes"
        subtitle="Record and post supplier credits against your payables."
        icon={<FileMinus2 className="h-6 w-6" />}
        actions={
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" />
            New credit note
          </Button>
        }
      />
      <Card padding="none" className="overflow-hidden">
        {!rows.length ? (
          <div className="p-10">
            <EmptyState
              icon={<FileMinus2 className="h-12 w-12" />}
              title="No supplier credit notes"
              description="Create a credit note when a supplier grants a value adjustment."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <SortableTable className="w-full min-w-[720px]">
              <thead className="bg-surface-secondary text-left text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-5 py-3">Document</th>
                  <th className="px-5 py-3">Date</th>
                  <th className="px-5 py-3">Reason</th>
                  <th className="px-5 py-3 text-right">Amount</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((row: any) => (
                  <tr key={row.id}>
                    <td className="px-5 py-4">
                      <p className="font-mono font-semibold">
                        {row.document_number}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {row.status}
                      </p>
                    </td>
                    <td className="px-5 py-4">
                      {String(row.credit_date).slice(0, 10)}
                    </td>
                    <td className="px-5 py-4">{row.reason}</td>
                    <td className="px-5 py-4 text-right">
                      {Number(row.total_amount).toLocaleString()}
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex justify-end gap-2">
                        <Button
                          size="xs"
                          variant="outline"
                          onClick={() => setSelected(row)}
                        >
                          <Eye className="h-3.5 w-3.5" />
                          View
                        </Button>
                        {row.status === "DRAFT" && (
                          <Button size="xs" onClick={() => post.mutate(row.id)}>
                            <Send className="h-3.5 w-3.5" />
                            Post
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </SortableTable>
          </div>
        )}
      </Card>
      <Modal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        title="New supplier credit note"
        size="md"
      >
        <div className="space-y-4">
          <Input
            label="Supplier ID"
            value={form.supplierId}
            onChange={(e) => setForm({ ...form, supplierId: e.target.value })}
          />
          <AutoNumberInput
            label="Document number"
            documentType="SUPPLIER_CREDIT_NOTE"
            value={form.documentNumber}
            onValueChange={(documentNumber) => setForm((current) => ({ ...current, documentNumber }))}
          />
          <Input
            label="Total amount"
            type="number"
            value={form.totalAmount}
            onChange={(e) => setForm({ ...form, totalAmount: e.target.value })}
          />
          <Input
            label="Reason"
            value={form.reason}
            onChange={(e) => setForm({ ...form, reason: e.target.value })}
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={
                !form.supplierId ||
                !form.documentNumber ||
                !form.reason ||
                Number(form.totalAmount) <= 0
              }
              isLoading={create.isPending}
              onClick={() => create.mutate()}
            >
              Create
            </Button>
          </div>
        </div>
      </Modal>
      <Modal
        isOpen={!!selected}
        onClose={() => setSelected(null)}
        title="Credit note details"
        size="lg"
      >
        <pre className="max-h-[60vh] overflow-auto rounded-lg bg-surface-secondary p-4 text-xs text-foreground">
          {JSON.stringify(selected, null, 2)}
        </pre>
      </Modal>
    </div>
  );
}
