import { SortableTable } from "@/components/common/SortableTable";
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Eye,
  FilePenLine,
  Plus,
  RefreshCw,
  Search,
  Send,
  XCircle,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { PageHeader } from "@/components/common/PageHeader";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { EmptyState } from "@/components/common/EmptyState";
import { LoadingScreen } from "@/components/common/LoadingScreen";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { formatCurrency } from "@/utils/currency";
import { formatDate } from "@/utils/dates";
import { useDebounce } from "@/hooks/useDebounce";
import type { ApiResponse } from "@/types/api.types";
import { purchasingApi } from "../api/purchasing.api";
import { purchasingKeys } from "../api/purchasing.keys";
import type {
  GoodsReceipt,
  DocumentPage,
  PurchaseOrder,
  PurchaseReturn,
  SupplierInvoice,
} from "../purchasing.types";
type Kind = "orders" | "receipts" | "invoices" | "returns";
type Row = PurchaseOrder | GoodsReceipt | SupplierInvoice | PurchaseReturn;
const config = {
  orders: {
    title: "Purchase Orders",
    subtitle: "Order goods from suppliers and track receiving progress.",
    create: "/purchasing/orders/create",
    detail: "/purchasing/orders",
    label: "Order from Supplier",
  },
  receipts: {
    title: "Goods Receipts",
    subtitle: "Record deliveries and post them into stock exactly once.",
    create: "/purchasing/goods-receipts/create",
    detail: "/purchasing/goods-receipts",
    label: "Receive Stock",
  },
  invoices: {
    title: "Supplier Bills",
    subtitle: "Track supplier invoices, posting and outstanding balances.",
    create: "",
    detail: "/purchasing/supplier-invoices",
    label: "Create Supplier Bill",
  },
  returns: {
    title: "Purchase Returns",
    subtitle: "Return source-linked goods to suppliers under stock control.",
    create: "/purchasing/returns/create",
    detail: "",
    label: "Return to Supplier",
  },
} as const;
const statusOptions: Record<Kind, string[]> = {
  orders: ["DRAFT", "OPEN", "PARTIALLY_RECEIVED", "RECEIVED", "CANCELLED"],
  receipts: ["DRAFT", "POSTED"],
  invoices: ["DRAFT", "POSTED"],
  returns: ["DRAFT", "POSTED", "CANCELLED"],
};
export function PurchasingList({
  kind,
  canCreate,
  canPost,
  canManage,
  onCreateInvoice,
}: {
  kind: Kind;
  canCreate: boolean;
  canPost?: boolean;
  canManage?: boolean;
  onCreateInvoice?: () => void;
}) {
  const c = config[kind],
    nav = useNavigate(),
    qc = useQueryClient(),
    { showToast } = useToast();
  const [page, setPage] = useState(1),
    [search, setSearch] = useState(""),
    [status, setStatus] = useState(""),
    [confirm, setConfirm] = useState<{
      row: Row;
      action: "open" | "post" | "cancel";
    } | null>(null);
  const q = useDebounce(search, 300);
  const filters = useMemo(
    () => ({
      page,
      limit: 15,
      search: q || undefined,
      status: status || undefined,
    }),
    [page, q, status],
  );
  const query = useQuery<ApiResponse<DocumentPage<Row>>>({
    queryKey: ["purchasing", kind, filters],
    queryFn: async ({ signal }) => {
      const response =
        kind === "orders"
          ? await purchasingApi.pos(filters, { signal })
          : kind === "receipts"
            ? await purchasingApi.receipts(filters, { signal })
            : kind === "invoices"
              ? await purchasingApi.invoices(filters, { signal })
              : await purchasingApi.returns(filters, { signal });
      return response as ApiResponse<DocumentPage<Row>>;
    },
    placeholderData: (p) => p,
  });
  const pageData = query.data?.data;
  const mutation = useMutation({
    mutationFn: async () => {
      if (!confirm) throw new Error("Select an action");
      if (kind === "orders")
        return confirm.action === "open"
          ? purchasingApi.open(confirm.row.id)
          : purchasingApi.cancel(confirm.row.id);
      if (kind === "receipts") return purchasingApi.post(confirm.row.id);
      if (kind === "invoices") return purchasingApi.postInvoice(confirm.row.id);
      return confirm.action === "post"
        ? purchasingApi.postReturn(confirm.row.id)
        : purchasingApi.cancelReturn(confirm.row.id);
    },
    onSuccess: async () => {
      showToast("Document updated", "success");
      setConfirm(null);
      await qc.invalidateQueries({ queryKey: purchasingKeys.all });
    },
    onError: (e: Error) => showToast(e.message, "error"),
  });
  if (query.isLoading && !query.data)
    return <LoadingScreen text={`Loading ${c.title.toLowerCase()}...`} />;
  const create = () =>
    kind === "invoices" ? onCreateInvoice?.() : nav(c.create);
  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title={c.title}
        subtitle={c.subtitle}
        icon={<RefreshCw className="h-6 w-6" />}
        actions={
          canCreate ? (
            <Button onClick={create}>
              <Plus className="h-4 w-4" />
              {c.label}
            </Button>
          ) : undefined
        }
      />
      <Card padding="none" className="overflow-hidden">
        <div className="grid gap-3 border-b border-border p-4 sm:grid-cols-[1fr_200px_auto]">
          <Input
            placeholder="Search reference or supplier..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            leftIcon={<Search className="h-4 w-4" />}
          />
          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
            className="h-10 rounded-md border border-border bg-surface px-3 text-sm text-foreground"
          >
            <option value="">All statuses</option>
            {statusOptions[kind].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
          <Button variant="outline" onClick={() => query.refetch()}>
            <RefreshCw
              className={`h-4 w-4 ${query.isFetching ? "animate-spin" : ""}`}
            />
          </Button>
        </div>
        {!pageData?.data.length ? (
          <div className="p-8">
            <EmptyState
              title={`No ${c.title.toLowerCase()} found`}
              description="Create a document or adjust your filters."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <SortableTable className="w-full min-w-[960px]">
              <thead className="bg-surface-secondary text-left text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-5 py-3">Reference</th>
                  <th className="px-5 py-3">Supplier</th>
                  <th className="px-5 py-3">Branch</th>
                  <th className="px-5 py-3">Date</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Total</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {pageData.data.map((row: Row) => (
                  <tr key={row.id} className="hover:bg-surface-secondary/40">
                    <td className="px-5 py-4 font-mono text-sm font-semibold">
                      {row.document_number}
                    </td>
                    <td className="px-5 py-4 text-sm">
                      {row.supplier_name ?? "—"}
                    </td>
                    <td className="px-5 py-4 text-sm">
                      {row.branch_name ?? "—"}
                    </td>
                    <td className="px-5 py-4 text-sm">
                      {formatDate(
                        "order_date" in row
                          ? row.order_date
                          : "receipt_date" in row
                            ? row.receipt_date
                            : "invoice_date" in row
                              ? row.invoice_date
                              : row.return_date,
                      )}
                    </td>
                    <td className="px-5 py-4">
                      <span
                        className={`rounded-full px-2.5 py-1 text-xs font-semibold ${row.status === "POSTED" || row.status === "RECEIVED" ? "bg-success/10 text-success" : row.status === "CANCELLED" ? "bg-destructive/10 text-destructive" : "bg-primary/10 text-primary"}`}
                      >
                        {row.status.replaceAll("_", " ")}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-right font-semibold">
                      {formatCurrency(
                        "total_amount" in row
                          ? row.total_amount
                          : "original_amount" in row
                            ? row.original_amount
                            : 0,
                      )}
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex justify-end gap-1.5">
                        {c.detail && (
                          <Action
                            title="View"
                            icon={Eye}
                            onClick={() => nav(`${c.detail}/${row.id}`)}
                          />
                        )}{" "}
                        {kind === "returns" && (
                          <Action
                            title="View"
                            icon={Eye}
                            onClick={() =>
                              nav(`/purchasing/returns?view=${row.id}`)
                            }
                          />
                        )}{" "}
                        {kind === "orders" &&
                          row.status === "DRAFT" &&
                          canManage && (
                            <>
                              <Action
                                title="Edit"
                                icon={FilePenLine}
                                onClick={() =>
                                  nav(`/purchasing/orders/${row.id}/edit`)
                                }
                              />
                              <Action
                                title="Open order"
                                icon={Send}
                                primary
                                onClick={() =>
                                  setConfirm({ row, action: "open" })
                                }
                              />
                              <Action
                                title="Cancel"
                                icon={XCircle}
                                danger
                                onClick={() =>
                                  setConfirm({ row, action: "cancel" })
                                }
                              />
                            </>
                          )}{" "}
                        {kind !== "orders" &&
                          row.status === "DRAFT" &&
                          canPost && (
                            <Action
                              title="Post"
                              icon={Send}
                              primary
                              onClick={() =>
                                setConfirm({ row, action: "post" })
                              }
                            />
                          )}{" "}
                        {kind === "returns" &&
                          row.status === "DRAFT" &&
                          canManage && (
                            <Action
                              title="Cancel"
                              icon={XCircle}
                              danger
                              onClick={() =>
                                setConfirm({ row, action: "cancel" })
                              }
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
      {pageData && pageData.total > pageData.limit && (
        <div className="flex justify-between">
          <p className="text-sm text-muted-foreground">
            Page {page} of {Math.ceil(pageData.total / pageData.limit)}
          </p>
          <div className="flex gap-2">
            <Button
              variant="outline"
              disabled={page === 1}
              onClick={() => setPage((p) => p - 1)}
            >
              Previous
            </Button>
            <Button
              variant="outline"
              disabled={page >= Math.ceil(pageData.total / pageData.limit)}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      )}
      <Modal
        isOpen={!!confirm}
        onClose={() => setConfirm(null)}
        title={`${confirm?.action === "post" ? "Post" : confirm?.action === "open" ? "Open" : "Cancel"} document?`}
      >
        <p className="text-sm text-muted-foreground">
          {confirm?.action === "post" && kind === "receipts"
            ? "Posting will add these goods to stock. Posted receipts cannot be edited."
            : confirm?.action === "post" && kind === "invoices"
              ? "Posting creates the supplier payable and does not receive stock again."
              : "The server will enforce the document's current status and business rules."}
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="outline" onClick={() => setConfirm(null)}>
            Back
          </Button>
          <Button
            variant={confirm?.action === "cancel" ? "danger" : "primary"}
            isLoading={mutation.isPending}
            onClick={() => mutation.mutate()}
          >
            Confirm
          </Button>
        </div>
      </Modal>
    </div>
  );
}
function Action({
  title,
  icon: Icon,
  onClick,
  primary,
  danger,
}: {
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  onClick: () => void;
  primary?: boolean;
  danger?: boolean;
}) {
  return (
    <button
      title={title}
      aria-label={title}
      onClick={onClick}
      className={`flex h-9 w-9 items-center justify-center rounded-lg border transition ${primary ? "border-primary bg-primary text-primary-foreground" : danger ? "border-destructive/30 text-destructive hover:bg-destructive/10" : "border-border text-muted-foreground hover:bg-surface-secondary hover:text-foreground"}`}
    >
      <Icon className="h-4 w-4" />
    </button>
  );
}
