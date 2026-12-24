import { SortableTable } from "@/components/common/SortableTable";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle,
  ClipboardList,
  Eye,
  Plus,
  RefreshCw,
  Search,
  Send,
  XCircle,
} from "lucide-react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { EmptyState } from "@/components/common/EmptyState";
import { LoadingScreen } from "@/components/common/LoadingScreen";
import { PageHeader } from "@/components/common/PageHeader";
import { Pagination } from "@/components/common/Pagination";
import { Button, IconButton } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { usePermissions } from "@/hooks/usePermissions";
import { useAuth } from "@/hooks/useAuth";
import type { ApiError } from "@/types/api.types";
import { inventoryApi } from "../api/inventory.api";
import { inventoryKeys } from "../api/inventory.keys";
import type { InventoryDocument, InventoryList } from "../inventory.types";

type Kind = "adjustments" | "transfers" | "stock-counts" | "requisitions";
const labels: Record<Kind, string> = {
  adjustments: "Stock Adjustments",
  transfers: "Stock Transfers",
  "stock-counts": "Stock Counts",
  requisitions: "Stock Requisitions",
};
const descriptions: Record<Kind, string> = {
  adjustments: "Controlled inventory corrections and their approval status.",
  transfers: "Track stock dispatched and received between locations.",
  "stock-counts": "Physical count sessions and authorised differences.",
  requisitions: "Internal requests for stock from another location.",
};

export function InventoryDocumentList({
  kind,
  createPath,
  detailsBase,
  canCreate,
  popupDetails = false,
}: {
  kind: Kind;
  createPath: string;
  detailsBase?: string;
  canCreate: boolean;
  popupDetails?: boolean;
}) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const { hasPermission } = usePermissions();
  const { branch, user } = useAuth();
  const [params, setParams] = useSearchParams();
  const countBranch = params.get("branchId") ?? "";
  const createUrl = kind === "stock-counts" && countBranch ? `${createPath}?branchId=${encodeURIComponent(countBranch)}` : createPath;
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<InventoryDocument | null>(null);
  const filters = {
    page,
    limit: 20,
    status: status || undefined,
    branchId: kind === "stock-counts" ? countBranch || branch?.id : undefined,
  };
  const listFn = {
    adjustments: inventoryApi.adjustments,
    transfers: inventoryApi.transfers,
    "stock-counts": inventoryApi.counts,
    requisitions: inventoryApi.requisitions,
  }[kind];
  const query = useQuery({
    queryKey: inventoryKeys.documents(kind, filters),
    queryFn: ({ signal }) => listFn(filters, { signal }),
    placeholderData: (old) => old,
  });
  const response = query.data?.data as
    InventoryList<InventoryDocument> | undefined;
  const items = (response?.data ?? []).filter(
    (item) =>
      !search.trim() ||
      [
        item.documentNumber,
        item.document_number,
        item.reason,
        item.stockLocationName,
        item.sourceLocationName,
        item.requestingLocationName,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(search.toLowerCase()),
  );
  const meta = response?.meta;
  const detailQuery = useQuery({
    queryKey: inventoryKeys.document(kind, selected?.id ?? ""),
    queryFn: ({ signal }) => inventoryApi.adjustment(selected!.id, { signal }),
    enabled: popupDetails && !!selected,
  });
  const cancelMutation = useMutation({
    mutationFn: (doc: InventoryDocument) =>
      ({
        adjustments: inventoryApi.cancelAdjustment,
        transfers: inventoryApi.cancelTransfer,
        "stock-counts": inventoryApi.cancelCount,
        requisitions: inventoryApi.cancelRequisition,
      })[kind](doc.id),
    onSuccess: async () => {
      showToast("Draft cancelled", "success");
      await queryClient.invalidateQueries({
        queryKey: inventoryKeys.documents(kind),
      });
    },
    onError: (error: ApiError) => showToast(error.message, "error"),
  });
  const adjustmentMutation = useMutation({
    mutationFn: ({
      name,
      doc,
    }: {
      name: "submit" | "post";
      doc: InventoryDocument;
    }) =>
      name === "submit"
        ? inventoryApi.submitAdjustment(doc.id)
        : inventoryApi.postAdjustment(doc.id),
    onSuccess: async () => {
      showToast("Adjustment lifecycle updated", "success");
      await queryClient.invalidateQueries({
        queryKey: inventoryKeys.documents(kind),
      });
    },
    onError: (error: ApiError) => showToast(error.message, "error"),
  });
  if (query.isLoading && !query.data)
    return <LoadingScreen text={`Loading ${labels[kind].toLowerCase()}…`} />;
  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title={labels[kind]}
        subtitle={descriptions[kind]}
        icon={<ClipboardList className="h-6 w-6" />}
        actions={
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={() => query.refetch()}>
              <RefreshCw
                className={`h-4 w-4 ${query.isFetching ? "animate-spin" : ""}`}
              />
            </Button>
            {canCreate && (
              <Button size="sm" onClick={() => navigate(createUrl)}>
                <Plus className="h-4 w-4" />
                Create
              </Button>
            )}
          </div>
        }
      />
      <div
        className="flex flex-wrap gap-2"
        aria-label="Inventory document pages"
      >
        {hasPermission("stock_adjustments.view") && (
          <Button
            size="sm"
            variant={kind === "adjustments" ? "primary" : "outline"}
            onClick={() => navigate("/inventory/adjustments")}
          >
            Adjustments
          </Button>
        )}
        {hasPermission("stock_transfers.view") && (
          <Button
            size="sm"
            variant={kind === "transfers" ? "primary" : "outline"}
            onClick={() => navigate("/inventory/transfers")}
          >
            Transfers
          </Button>
        )}
        {hasPermission("stock_counts.view") && (
          <Button
            size="sm"
            variant={kind === "stock-counts" ? "primary" : "outline"}
            onClick={() => navigate("/inventory/stock-counts")}
          >
            Stock counts
          </Button>
        )}
      </div>
      {query.error && (
        <Card>
          <p className="text-sm text-destructive">
            Could not load saved documents: {(query.error as ApiError).message}
          </p>
        </Card>
      )}
      <Card padding="none">
        <div
          className={`grid gap-3 p-4 ${kind === "stock-counts" ? "md:grid-cols-[1fr_220px_220px]" : "md:grid-cols-[1fr_220px]"}`}
        >
          <Input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search reference, location or reason…"
            leftIcon={<Search className="h-4 w-4" />}
          />
          {kind === "stock-counts" && (
            <select
              aria-label="Stock count branch"
              className="h-10 rounded-md border border-border bg-surface px-3 text-sm"
              value={countBranch || branch?.id || ""}
              onChange={(e) => {
                setParams(current => { const next = new URLSearchParams(current); next.set("branchId", e.target.value); return next; });
                setPage(1);
              }}
            >
              {(user?.branches ?? []).map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          )}
          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
            className="h-10 rounded-md border border-border bg-surface px-3 text-sm"
          >
            <option value="">All statuses</option>
            {[
              "DRAFT",
              "SUBMITTED",
              "DISPATCHED",
              "RECEIVED",
              "FULFILLED",
              "POSTED",
              "CANCELLED",
            ].map((value) => (
              <option key={value}>{value}</option>
            ))}
          </select>
        </div>
        <div className="flex flex-wrap gap-2 border-t border-border px-4 pb-4">
          <Button
            size="sm"
            variant={status === "" ? "secondary" : "ghost"}
            onClick={() => {
              setStatus("");
              setPage(1);
            }}
          >
            All documents
          </Button>
          <Button
            size="sm"
            variant={status === "DRAFT" ? "secondary" : "ghost"}
            onClick={() => {
              setStatus("DRAFT");
              setPage(1);
            }}
          >
            Saved drafts
          </Button>
        </div>
      </Card>
      {!items.length ? (
        <Card>
          <EmptyState
            icon={<ClipboardList className="h-12 w-12" />}
            title={`No ${labels[kind].toLowerCase()}`}
            description="Create a document or adjust the selected filters."
            action={
              canCreate
                ? { label: "Create", onClick: () => navigate(createUrl) }
                : undefined
            }
          />
        </Card>
      ) : (
        <Card padding="none" className="overflow-hidden">
          <div className="overflow-x-auto">
            <SortableTable className="w-full min-w-[850px]">
              <thead className="bg-surface-secondary text-left text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-5 py-3">Reference</th>
                  <th className="px-5 py-3">Date</th>
                  <th className="px-5 py-3">Location / route</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3">Reason</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {items.map((doc) => (
                  <tr key={doc.id} className="hover:bg-surface-secondary/40">
                    <td className="px-5 py-4 font-mono text-sm font-bold">
                      {doc.documentNumber ?? doc.document_number}
                    </td>
                    <td className="px-5 py-4 text-sm">
                      {new Date(
                        doc.document_date ??
                          doc.transfer_date ??
                          doc.count_date ??
                          doc.request_date ??
                          doc.createdAt,
                      ).toLocaleDateString()}
                    </td>
                    <td className="px-5 py-4 text-sm">
                      {doc.stockLocationName ??
                        (doc.sourceLocationName && doc.destinationLocationName
                          ? `${doc.sourceLocationName} → ${doc.destinationLocationName}`
                          : undefined) ??
                        (doc.supplyingLocationName && doc.requestingLocationName
                          ? `${doc.supplyingLocationName} → ${doc.requestingLocationName}`
                          : "—")}
                    </td>
                    <td className="px-5 py-4">
                      <Status value={doc.status} />
                    </td>
                    <td className="max-w-[220px] truncate px-5 py-4 text-sm text-muted-foreground">
                      {doc.reason ?? doc.notes ?? "—"}
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex justify-end gap-1">
                        <IconButton
                          title="View"
                          aria-label="View"
                          onClick={() =>
                            popupDetails
                              ? setSelected(doc)
                              : navigate(`${detailsBase}/${doc.id}`)
                          }
                        >
                          <Eye className="h-4 w-4" />
                        </IconButton>
                        {kind === "adjustments" &&
                          doc.status === "DRAFT" &&
                          doc.approval_status === "NOT_REQUIRED" &&
                          hasPermission("approvals.submit") && (
                            <IconButton
                              title="Submit for approval"
                              aria-label="Submit for approval"
                              onClick={() =>
                                adjustmentMutation.mutate({
                                  name: "submit",
                                  doc,
                                })
                              }
                              disabled={adjustmentMutation.isPending}
                            >
                              <Send className="h-4 w-4" />
                            </IconButton>
                          )}
                        {kind === "adjustments" &&
                          doc.status === "DRAFT" &&
                          ["NOT_REQUIRED", "APPROVED"].includes(
                            doc.approval_status ?? "NOT_REQUIRED",
                          ) &&
                          hasPermission("stock_adjustments.post") && (
                            <IconButton
                              title="Post adjustment"
                              aria-label="Post adjustment"
                              onClick={() =>
                                adjustmentMutation.mutate({ name: "post", doc })
                              }
                              disabled={adjustmentMutation.isPending}
                            >
                              <CheckCircle className="h-4 w-4 text-success" />
                            </IconButton>
                          )}
                        {canCreate && doc.status === "DRAFT" && (
                          <IconButton
                            title="Cancel"
                            aria-label="Cancel"
                            onClick={() => cancelMutation.mutate(doc)}
                            disabled={cancelMutation.isPending}
                          >
                            <XCircle className="h-4 w-4 text-destructive" />
                          </IconButton>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </SortableTable>
          </div>
        </Card>
      )}
      {meta && Math.ceil(meta.total / meta.limit) > 1 && (
        <Card>
          <div className="flex flex-col items-center justify-between gap-3 sm:flex-row">
            <p className="text-sm text-muted-foreground">
              {meta.total} records · page {page}
            </p>
            <Pagination
              currentPage={page}
              totalPages={Math.ceil(meta.total / meta.limit)}
              onPageChange={setPage}
            />
          </div>
        </Card>
      )}
      <Modal
        isOpen={!!selected}
        onClose={() => setSelected(null)}
        title={`Adjustment · ${selected?.documentNumber ?? ""}`}
        size="xl"
      >
        {detailQuery.isLoading ? (
          <LoadingScreen text="Loading adjustment…" />
        ) : (
          <DocumentDetails document={detailQuery.data?.data} />
        )}
      </Modal>
    </div>
  );
}
export function Status({ value }: { value: string }) {
  const color =
    value === "POSTED" || value === "RECEIVED" || value === "FULFILLED"
      ? "bg-success/10 text-success"
      : value === "CANCELLED"
        ? "bg-destructive/10 text-destructive"
        : value === "DRAFT"
          ? "bg-warning/10 text-warning"
          : "bg-primary/10 text-primary";
  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-1 text-xs font-bold ${color}`}
    >
      {value.replaceAll("_", " ")}
    </span>
  );
}
export function DocumentDetails({
  document,
}: {
  document?: InventoryDocument;
}) {
  if (!document)
    return (
      <p className="py-8 text-center text-muted-foreground">
        Document not found.
      </p>
    );
  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Info label="Status" value={document.status} />
        <Info
          label="Approval"
          value={document.approval_status ?? "Not required"}
        />
        <Info
          label="Created"
          value={new Date(document.createdAt).toLocaleString()}
        />
        <Info label="Notes" value={document.notes ?? document.reason ?? "—"} />
      </div>
      <div className="overflow-x-auto rounded-xl border border-border">
        <SortableTable className="w-full min-w-[600px]">
          <thead className="bg-surface-secondary text-left text-xs uppercase text-muted-foreground">
            <tr>
              <th className="px-4 py-3">Product</th>
              <th className="px-4 py-3">SKU</th>
              <th className="px-4 py-3 text-right">Quantity</th>
              <th className="px-4 py-3">Unit</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {(document.lines ?? []).map((line) => (
              <tr key={line.id}>
                <td className="px-4 py-3 font-medium">{line.productName}</td>
                <td className="px-4 py-3 font-mono text-sm">{line.sku}</td>
                <td className="px-4 py-3 text-right">
                  {line.quantity ?? line.requested_quantity ?? "—"}
                </td>
                <td className="px-4 py-3">{line.unitSymbol}</td>
              </tr>
            ))}
          </tbody>
        </SortableTable>
      </div>
    </div>
  );
}
function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-surface-secondary p-3">
      <p className="text-xs uppercase text-muted-foreground">{label}</p>
      <p className="mt-1 font-semibold text-foreground">{value}</p>
    </div>
  );
}
