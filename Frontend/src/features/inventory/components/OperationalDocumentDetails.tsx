import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRightLeft,
  ClipboardList,
  RefreshCw,
  Send,
  Truck,
  Undo2,
} from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";
import { LoadingScreen } from "@/components/common/LoadingScreen";
import { PageHeader } from "@/components/common/PageHeader";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { useToast } from "@/components/ui/Toast";
import { usePermissions } from "@/hooks/usePermissions";
import type { ApiError } from "@/types/api.types";
import { inventoryApi } from "../api/inventory.api";
import { inventoryKeys } from "../api/inventory.keys";
import { DocumentDetails, Status } from "./InventoryDocumentList";

export function OperationalDocumentDetails({
  kind,
}: {
  kind: "transfers" | "requisitions";
}) {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const client = useQueryClient();
  const { showToast } = useToast();
  const { hasPermission } = usePermissions();
  const fetcher =
    kind === "transfers" ? inventoryApi.transfer : inventoryApi.requisition;
  const query = useQuery({
    queryKey: inventoryKeys.document(kind, id),
    queryFn: ({ signal }) => fetcher(id, { signal }),
    enabled: !!id,
  });
  const doc = query.data?.data;
  const action = useMutation({
    mutationFn: async (name: string) => {
      if (kind === "transfers") {
        if (name === "dispatch") return inventoryApi.dispatchTransfer(id);
        if (name === "receive") return inventoryApi.receiveTransfer(id);
        return inventoryApi.cancelTransfer(id);
      }
      if (name === "submit") return inventoryApi.submitRequisition(id);
      if (name === "fulfil") return inventoryApi.fulfilRequisition(id);
      return inventoryApi.cancelRequisition(id);
    },
    onSuccess: async () => {
      showToast("Document updated", "success");
      await client.invalidateQueries({
        queryKey: inventoryKeys.document(kind, id),
      });
      await client.invalidateQueries({
        queryKey: inventoryKeys.documents(kind),
      });
    },
    onError: (e: ApiError) => showToast(e.message, "error"),
  });
  if (query.isLoading) return <LoadingScreen text="Loading document…" />;
  if (!doc)
    return (
      <Alert variant="error">Inventory document could not be found.</Alert>
    );
  const canManage = hasPermission(
    kind === "transfers"
      ? "stock_transfers.manage"
      : "stock_requisitions.manage",
  );
  const canPost = hasPermission(
    kind === "transfers" ? "stock_transfers.post" : "stock_requisitions.issue",
  );
  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title={
          kind === "transfers" ? "Transfer Details" : "Requisition Details"
        }
        subtitle={doc.documentNumber}
        icon={
          kind === "transfers" ? (
            <ArrowRightLeft className="h-6 w-6" />
          ) : (
            <ClipboardList className="h-6 w-6" />
          )
        }
        actions={
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                navigate(
                  kind === "transfers"
                    ? "/inventory/transfers"
                    : "/inventory/requisitions",
                )
              }
            >
              <Undo2 className="h-4 w-4" />
              Back
            </Button>
            <Button variant="outline" size="sm" onClick={() => query.refetch()}>
              <RefreshCw
                className={`h-4 w-4 ${query.isFetching ? "animate-spin" : ""}`}
              />
            </Button>
            {kind === "transfers" && canPost && doc.status === "DRAFT" && (
              <Button
                size="sm"
                onClick={() => action.mutate("dispatch")}
                disabled={action.isPending}
              >
                <Send className="h-4 w-4" />
                Dispatch
              </Button>
            )}
            {kind === "transfers" && canPost && doc.status === "DISPATCHED" && (
              <Button
                size="sm"
                onClick={() => action.mutate("receive")}
                disabled={action.isPending}
              >
                <Truck className="h-4 w-4" />
                Receive
              </Button>
            )}
            {kind === "requisitions" && canManage && doc.status === "DRAFT" && (
              <Button
                size="sm"
                onClick={() => action.mutate("submit")}
                disabled={action.isPending}
              >
                <Send className="h-4 w-4" />
                Submit
              </Button>
            )}
            {kind === "requisitions" &&
              canPost &&
              doc.status === "SUBMITTED" && (
                <Button
                  size="sm"
                  onClick={() => action.mutate("fulfil")}
                  disabled={action.isPending}
                >
                  <Truck className="h-4 w-4" />
                  Create Transfer
                </Button>
              )}
            {canManage && doc.status === "DRAFT" && (
              <Button
                variant="danger"
                size="sm"
                onClick={() => action.mutate("cancel")}
                disabled={action.isPending}
              >
                Cancel
              </Button>
            )}
          </div>
        }
      />
      <Card>
        <div className="mb-5 flex flex-col gap-3 rounded-xl bg-surface-secondary p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs uppercase text-muted-foreground">Movement</p>
            <p className="font-semibold">
              {kind === "transfers"
                ? `${doc.sourceLocationName ?? "Source"} → ${doc.destinationLocationName ?? "Destination"}`
                : `${doc.supplyingLocationName ?? "Supplying"} → ${doc.requestingLocationName ?? "Requesting"}`}
            </p>
          </div>
          <Status value={doc.status} />
        </div>
        <DocumentDetails document={doc} />
        {kind === "requisitions" && doc.linked_transfer_id && (
          <Alert variant="success" title="Fulfilment transfer created">
            Linked transfer: {doc.linked_transfer_id}
          </Alert>
        )}
      </Card>
    </div>
  );
}
