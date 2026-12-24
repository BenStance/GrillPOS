import { SortableTable } from "@/components/common/SortableTable";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Eye, Plus, RefreshCw } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { EmptyState } from "@/components/common/EmptyState";
import { LoadingScreen } from "@/components/common/LoadingScreen";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { reconciliationApi } from "../api/reconciliation.api";

export default function ReconciliationListPage() {
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const [creating, setCreating] = useState(false);
  const [selected, setSelected] = useState<any>(null);
  const [accountId, setAccountId] = useState("");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const sessions = useQuery({
    queryKey: ["reconciliation", "sessions"],
    queryFn: ({ signal }) => reconciliationApi.sessions({ signal }),
  });
  const accounts = useQuery({
    queryKey: ["reconciliation", "accounts"],
    queryFn: ({ signal }) => reconciliationApi.accounts({ signal }),
  });
  const detail = useQuery({
    queryKey: ["reconciliation", "detail", selected?.id],
    queryFn: ({ signal }) => reconciliationApi.detail(selected.id, { signal }),
    enabled: !!selected,
  });
  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: ["reconciliation"] });
  const create = useMutation({
    mutationFn: () =>
      reconciliationApi.session({
        reconciliationAccountId: accountId,
        reconciliationDate: date,
      }),
    onSuccess: async () => {
      showToast("Reconciliation session created", "success");
      setCreating(false);
      await invalidate();
    },
    onError: (error: any) =>
      showToast(error.message ?? "Unable to create reconciliation", "error"),
  });
  const execute = useMutation({
    mutationFn: ({
      name,
      id,
    }: {
      name: "load" | "auto" | "review" | "cancel";
      id: string;
    }) => reconciliationApi[name](id),
    onSuccess: async () => {
      showToast("Reconciliation updated", "success");
      await invalidate();
      detail.refetch();
    },
    onError: (error: any) =>
      showToast(error.message ?? "Action failed", "error"),
  });
  if (sessions.isLoading)
    return <LoadingScreen text="Loading reconciliations..." />;
  const rows = sessions.data?.data ?? [];
  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title="Reconciliation"
        subtitle="Match payment-account statements with expected transaction values."
        icon={<RefreshCw className="h-6 w-6" />}
        actions={
          <Button onClick={() => setCreating(true)}>
            <Plus className="h-4 w-4" />
            New reconciliation
          </Button>
        }
      />
      <Card padding="none" className="overflow-hidden">
        {!rows.length ? (
          <div className="p-10">
            <EmptyState
              icon={<RefreshCw className="h-12 w-12" />}
              title="No reconciliation sessions"
              description="Create a session to begin matching statement entries."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <SortableTable className="w-full min-w-[680px]">
              <thead className="bg-surface-secondary text-left text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-5 py-3">Account</th>
                  <th className="px-5 py-3">Date</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Expected</th>
                  <th className="px-5 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((row: any) => (
                  <tr key={row.id}>
                    <td className="px-5 py-4 font-semibold">
                      {row.account_name ??
                        row.reconciliation_account_name ??
                        "Payment account"}
                    </td>
                    <td className="px-5 py-4">
                      {String(row.reconciliation_date).slice(0, 10)}
                    </td>
                    <td className="px-5 py-4">
                      <span className="rounded-full bg-primary/10 px-2.5 py-1 text-xs font-bold text-primary">
                        {row.status}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-right">
                      {Number(row.expected_amount ?? 0).toLocaleString()}
                    </td>
                    <td className="px-5 py-4 text-right">
                      <Button
                        size="xs"
                        variant="outline"
                        onClick={() => setSelected(row)}
                      >
                        <Eye className="h-3.5 w-3.5" />
                        Review
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </SortableTable>
          </div>
        )}
      </Card>
      <Modal
        isOpen={creating}
        onClose={() => setCreating(false)}
        title="New reconciliation"
        size="md"
      >
        <div className="space-y-4">
          <label className="block space-y-1">
            <span className="text-sm font-medium">Payment account</span>
            <select
              className="h-11 w-full rounded-md border border-border bg-background px-3"
              value={accountId}
              onChange={(event) => setAccountId(event.target.value)}
            >
              <option value="">Select account</option>
              {(accounts.data?.data ?? []).map((account: any) => (
                <option key={account.id} value={account.id}>
                  {account.name}
                </option>
              ))}
            </select>
          </label>
          <Input
            label="Reconciliation date"
            type="date"
            value={date}
            onChange={(event) => setDate(event.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setCreating(false)}>
              Cancel
            </Button>
            <Button
              disabled={!accountId}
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
        title="Reconciliation workspace"
        size="xl"
      >
        {detail.isLoading ? (
          <LoadingScreen text="Loading reconciliation..." />
        ) : (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <Metric
                label="Expected"
                value={detail.data?.data?.expected_amount}
              />
              <Metric
                label="Statement"
                value={detail.data?.data?.statement_amount}
              />
              <Metric
                label="Difference"
                value={detail.data?.data?.difference_amount}
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                onClick={() =>
                  execute.mutate({ name: "load", id: selected.id })
                }
              >
                Load expected
              </Button>
              <Button
                variant="outline"
                onClick={() =>
                  execute.mutate({ name: "auto", id: selected.id })
                }
              >
                Auto match
              </Button>
              <Button
                onClick={() =>
                  execute.mutate({ name: "review", id: selected.id })
                }
              >
                Start review
              </Button>
              <Button
                variant="danger"
                onClick={() =>
                  execute.mutate({ name: "cancel", id: selected.id })
                }
              >
                Cancel session
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
function Metric({ label, value }: { label: string; value: unknown }) {
  return (
    <Card>
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 text-lg font-bold">
        {Number(value ?? 0).toLocaleString()}
      </p>
    </Card>
  );
}
