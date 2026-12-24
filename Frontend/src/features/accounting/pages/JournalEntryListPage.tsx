import { SortableTable } from "@/components/common/SortableTable";
import { createId } from "@/lib/random-id";
import { useMemo, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Eye,
  FileSpreadsheet,
  Plus,
  RotateCcw,
  Search,
  Trash2,
} from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { EmptyState } from "@/components/common/EmptyState";
import { LoadingScreen } from "@/components/common/LoadingScreen";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { usePermissions } from "@/hooks/usePermissions";
import { formatCurrency } from "@/utils/currency";
import type { ApiError } from "@/types/api.types";
import { accountingApi } from "../api/accounting.api";
import { accountingKeys } from "../api/accounting.keys";
import type {
  Account,
  FinancialTransaction,
  JournalPayload,
} from "../accounting.types";

type Mode = "create" | "view" | "reverse" | null;
export default function JournalEntryListPage() {
  const { hasPermission } = usePermissions();
  const canPost = hasPermission("accounting.post");
  const canReverse = hasPermission("accounting.reverse");
  const { showToast } = useToast();
  const client = useQueryClient();
  const [mode, setMode] = useState<Mode>(null);
  const [selected, setSelected] = useState<FinancialTransaction | null>(null);
  const [search, setSearch] = useState("");
  const [reason, setReason] = useState("");
  const list = useQuery({
    queryKey: accountingKeys.transactions(),
    queryFn: ({ signal }) => accountingApi.listTransactions({ signal }),
  });
  const accounts = useQuery({
    queryKey: accountingKeys.accounts(),
    queryFn: ({ signal }) => accountingApi.listAccounts({ signal }),
    enabled: mode === "create",
  });
  const detail = useQuery({
    queryKey: accountingKeys.transaction(selected?.id ?? ""),
    queryFn: ({ signal }) =>
      accountingApi.getTransaction(selected!.id, { signal }),
    enabled: mode === "view" && !!selected,
  });
  const rows = useMemo(
    () =>
      (list.data?.data ?? []).filter(
        (item) =>
          !search.trim() ||
          `${item.transaction_number} ${item.description} ${item.source_module}`
            .toLowerCase()
            .includes(search.trim().toLowerCase()),
      ),
    [list.data?.data, search],
  );
  const close = () => {
    setMode(null);
    setSelected(null);
    setReason("");
  };
  const refresh = () =>
    client.invalidateQueries({ queryKey: accountingKeys.all });
  const reverse = useMutation({
    mutationFn: () =>
      accountingApi.reverseTransaction(selected!.id, { reason }),
    onSuccess: async () => {
      showToast("Journal reversed", "success");
      close();
      await refresh();
    },
    onError: (error: ApiError) => showToast(error.message, "error"),
  });
  if (list.isLoading)
    return <LoadingScreen text="Loading journal entries..." />;
  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title="Journal Entries"
        subtitle="Review, post and reverse balanced general-ledger transactions."
        icon={<FileSpreadsheet className="h-6 w-6" />}
        actions={
          canPost ? (
            <Button size="sm" onClick={() => setMode("create")}>
              <Plus className="h-4 w-4" />
              New Journal
            </Button>
          ) : undefined
        }
      />
      {list.error && (
        <Alert variant="error">{(list.error as ApiError).message}</Alert>
      )}
      <Card padding="none" className="overflow-hidden">
        <div className="border-b border-border p-4">
          <div className="max-w-md">
            <Input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search journal number, source or description..."
              leftIcon={<Search className="h-4 w-4" />}
            />
          </div>
        </div>
        {!rows.length ? (
          <div className="p-12">
            <EmptyState
              icon={<FileSpreadsheet className="h-12 w-12" />}
              title="No journal entries"
              description="Posted operational transactions and manual journals will appear here."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <SortableTable className="w-full min-w-[900px]">
              <thead className="bg-surface-secondary text-left text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-5 py-3">Transaction</th>
                  <th className="px-5 py-3">Posting date</th>
                  <th className="px-5 py-3">Source</th>
                  <th className="px-5 py-3 text-right">Amount</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((item) => (
                  <tr key={item.id} className="hover:bg-surface-secondary/40">
                    <td className="px-5 py-4">
                      <p className="font-mono text-sm font-bold text-primary">
                        {item.transaction_number}
                      </p>
                      <p className="max-w-sm truncate text-xs text-muted-foreground">
                        {item.description}
                      </p>
                    </td>
                    <td className="px-5 py-4 text-sm">
                      {new Date(item.posting_date).toLocaleDateString()}
                    </td>
                    <td className="px-5 py-4">
                      <p className="text-sm font-medium">
                        {item.source_module}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {item.source_document_type}
                      </p>
                    </td>
                    <td className="px-5 py-4 text-right text-sm font-bold">
                      {formatCurrency(item.total_debit)}
                    </td>
                    <td className="px-5 py-4">
                      <span
                        className={`rounded-full px-2.5 py-1 text-xs font-bold ${item.status === "POSTED" ? "bg-success/10 text-success" : "bg-muted text-muted-foreground"}`}
                      >
                        {item.status}
                      </span>
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex justify-end gap-1.5">
                        <Action
                          title="View"
                          icon={Eye}
                          onClick={() => {
                            setSelected(item);
                            setMode("view");
                          }}
                        />
                        {canReverse && item.status === "POSTED" && (
                          <Action
                            title="Reverse"
                            icon={RotateCcw}
                            danger
                            onClick={() => {
                              setSelected(item);
                              setMode("reverse");
                            }}
                          />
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
        isOpen={mode === "create"}
        onClose={close}
        title="Post manual journal"
        size="full"
      >
        <JournalForm
          accounts={accounts.data?.data ?? []}
          onCancel={close}
          onPosted={async () => {
            showToast("Journal posted", "success");
            close();
            await refresh();
          }}
          onError={(message) => showToast(message, "error")}
        />
      </Modal>
      <Modal
        isOpen={mode === "view"}
        onClose={close}
        title={selected?.transaction_number ?? "Journal details"}
        size="xl"
      >
        {detail.isLoading ? (
          <LoadingScreen text="Loading journal..." />
        ) : (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <Metric
                label="Posting date"
                value={detail.data?.data.posting_date ?? "—"}
              />
              <Metric
                label="Source"
                value={detail.data?.data.source_module ?? "—"}
              />
              <Metric
                label="Total"
                value={formatCurrency(detail.data?.data.total_debit ?? 0)}
              />
            </div>
            <div className="overflow-x-auto rounded-xl border border-border">
              <SortableTable className="w-full min-w-[650px]">
                <thead className="bg-surface-secondary text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3 text-left">Description</th>
                    <th className="px-4 py-3 text-right">Debit</th>
                    <th className="px-4 py-3 text-right">Credit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {(detail.data?.data.entries ?? [])
                    .filter(Boolean)
                    .map((entry) => (
                      <tr key={entry.id}>
                        <td className="px-4 py-3 text-sm">
                          {entry.description}
                        </td>
                        <td className="px-4 py-3 text-right text-sm">
                          {formatCurrency(entry.debit_amount)}
                        </td>
                        <td className="px-4 py-3 text-right text-sm">
                          {formatCurrency(entry.credit_amount)}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </SortableTable>
            </div>
            <div className="flex justify-end">
              <Button variant="outline" onClick={close}>
                Close
              </Button>
            </div>
          </div>
        )}
      </Modal>
      <Modal
        isOpen={mode === "reverse"}
        onClose={close}
        title="Reverse journal"
        size="sm"
      >
        <div className="space-y-4">
          <Alert variant="warning">
            A new equal and opposite journal will be posted. The original entry
            is retained for audit history.
          </Alert>
          <Input
            label="Reversal reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            required
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={close}>
              Cancel
            </Button>
            <Button
              variant="danger"
              isLoading={reverse.isPending}
              disabled={!reason.trim()}
              onClick={() => reverse.mutate()}
            >
              Reverse Journal
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

type Line = {
  accountId: string;
  debit: string;
  credit: string;
  description: string;
};
function JournalForm({
  accounts,
  onCancel,
  onPosted,
  onError,
}: {
  accounts: Account[];
  onCancel: () => void;
  onPosted: () => void;
  onError: (message: string) => void;
}) {
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [description, setDescription] = useState("");
  const [lines, setLines] = useState<Line[]>([
    { accountId: "", debit: "", credit: "", description: "" },
    { accountId: "", debit: "", credit: "", description: "" },
  ]);
  const [pending, setPending] = useState(false);
  const debit = lines.reduce((sum, line) => sum + Number(line.debit || 0), 0);
  const credit = lines.reduce((sum, line) => sum + Number(line.credit || 0), 0);
  const valid =
    !!date &&
    lines.length >= 2 &&
    lines.every(
      (line) =>
        line.accountId &&
        (Number(line.debit) > 0 || Number(line.credit) > 0) &&
        !(Number(line.debit) > 0 && Number(line.credit) > 0),
    ) &&
    Math.abs(debit - credit) < 0.01;
  const update = (index: number, patch: Partial<Line>) =>
    setLines((value) =>
      value.map((line, position) =>
        position === index ? { ...line, ...patch } : line,
      ),
    );
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!valid) return;
    setPending(true);
    const payload: JournalPayload = {
      sourceModule: "ACCOUNTING",
      sourceDocumentType: "JOURNAL",
      postingDate: date,
      documentDate: date,
      description: description.trim() || "Manual journal",
      idempotencyKey: createId(),
      lines: lines.map((line) => ({
        accountId: line.accountId,
        debit: Number(line.debit || 0),
        credit: Number(line.credit || 0),
        description: line.description.trim() || undefined,
      })),
    };
    try {
      await accountingApi.postTransaction(payload, {
        idempotencyKey: payload.idempotencyKey,
      });
      await onPosted();
    } catch (error) {
      onError((error as ApiError).message);
    } finally {
      setPending(false);
    }
  };
  return (
    <form onSubmit={submit} className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2">
        <Input
          label="Posting date"
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          required
        />
        <Input
          label="Journal description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
      </div>
      <div className="overflow-x-auto rounded-xl border border-border">
        <SortableTable className="w-full min-w-[780px]">
          <thead className="bg-surface-secondary text-left text-xs uppercase text-muted-foreground">
            <tr>
              <th className="px-3 py-3">Account</th>
              <th className="px-3 py-3">Line description</th>
              <th className="px-3 py-3">Debit</th>
              <th className="px-3 py-3">Credit</th>
              <th className="w-12" />
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {lines.map((line, index) => (
              <tr key={index}>
                <td className="p-3">
                  <select
                    value={line.accountId}
                    onChange={(e) =>
                      update(index, { accountId: e.target.value })
                    }
                    className="h-10 w-full rounded-md border border-border bg-surface px-3 text-sm"
                  >
                    <option value="">Select account</option>
                    {accounts
                      .filter(
                        (account) => account.is_active && !account.is_heading,
                      )
                      .map((account) => (
                        <option key={account.id} value={account.id}>
                          {account.account_number} · {account.name}
                        </option>
                      ))}
                  </select>
                </td>
                <td className="p-3">
                  <Input
                    value={line.description}
                    onChange={(e) =>
                      update(index, { description: e.target.value })
                    }
                  />
                </td>
                <td className="p-3">
                  <Input
                    type="number"
                    min="0"
                    step="0.01"
                    value={line.debit}
                    onChange={(e) =>
                      update(index, {
                        debit: e.target.value,
                        credit: Number(e.target.value) > 0 ? "" : line.credit,
                      })
                    }
                  />
                </td>
                <td className="p-3">
                  <Input
                    type="number"
                    min="0"
                    step="0.01"
                    value={line.credit}
                    onChange={(e) =>
                      update(index, {
                        credit: e.target.value,
                        debit: Number(e.target.value) > 0 ? "" : line.debit,
                      })
                    }
                  />
                </td>
                <td className="p-3">
                  <button
                    type="button"
                    disabled={lines.length <= 2}
                    onClick={() =>
                      setLines((value) =>
                        value.filter((_, position) => position !== index),
                      )
                    }
                    className="text-destructive disabled:opacity-30"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot className="bg-surface-secondary font-bold">
            <tr>
              <td colSpan={2} className="px-3 py-3 text-right">
                Totals
              </td>
              <td className="px-3 py-3">{formatCurrency(debit)}</td>
              <td className="px-3 py-3">{formatCurrency(credit)}</td>
              <td />
            </tr>
          </tfoot>
        </SortableTable>
      </div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Button
          variant="outline"
          onClick={() =>
            setLines((value) => [
              ...value,
              { accountId: "", debit: "", credit: "", description: "" },
            ])
          }
        >
          <Plus className="h-4 w-4" />
          Add Line
        </Button>
        <div className="flex gap-2">
          <Button variant="outline" onClick={onCancel}>
            Cancel
          </Button>
          <Button type="submit" isLoading={pending} disabled={!valid}>
            Post Journal
          </Button>
        </div>
      </div>
      {Math.abs(debit - credit) >= 0.01 && (
        <Alert variant="warning">
          Journal difference: {formatCurrency(debit - credit)}. Debits and
          credits must balance.
        </Alert>
      )}
    </form>
  );
}
function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-surface-secondary p-4">
      <p className="text-xs uppercase text-muted-foreground">{label}</p>
      <p className="mt-1 font-bold text-foreground">{value}</p>
    </div>
  );
}
function Action({
  title,
  icon: Icon,
  onClick,
  danger,
}: {
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  onClick: () => void;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      title={title}
      onClick={onClick}
      className={`flex h-9 w-9 items-center justify-center rounded-lg border ${danger ? "border-destructive/30 text-destructive hover:bg-destructive/10" : "border-border text-muted-foreground hover:bg-surface-secondary"}`}
    >
      <Icon className="h-4 w-4" />
    </button>
  );
}
