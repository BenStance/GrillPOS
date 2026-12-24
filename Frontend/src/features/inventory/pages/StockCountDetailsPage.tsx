import { SortableTable } from "@/components/common/SortableTable";
import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ClipboardCheck, Save, Send, Undo2 } from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";
import { LoadingScreen } from "@/components/common/LoadingScreen";
import { PageHeader } from "@/components/common/PageHeader";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { useToast } from "@/components/ui/Toast";
import { usePermissions } from "@/hooks/usePermissions";
import type { ApiError } from "@/types/api.types";
import { inventoryApi } from "../api/inventory.api";
import { inventoryKeys } from "../api/inventory.keys";
import { Status } from "../components/InventoryDocumentList";
export default function StockCountDetailsPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const client = useQueryClient();
  const { showToast } = useToast();
  const { hasPermission } = usePermissions();
  const [values, setValues] = useState<Record<string, string>>({});
  const query = useQuery({
    queryKey: inventoryKeys.document("stock-counts", id),
    queryFn: ({ signal }) => inventoryApi.count(id, { signal }),
    enabled: !!id,
  });
  const doc = query.data?.data;
  useEffect(() => {
    if (doc)
      setValues(
        Object.fromEntries(
          (doc.lines ?? []).map((line) => [
            line.id,
            line.counted_quantity ?? "",
          ]),
        ),
      );
  }, [doc]);
  const refresh = async () => {
    await client.invalidateQueries({
      queryKey: inventoryKeys.document("stock-counts", id),
    });
    await client.invalidateQueries({
      queryKey: inventoryKeys.documents("stock-counts"),
    });
  };
  const save = useMutation({
    mutationFn: () =>
      inventoryApi.saveCount(
        id,
        Object.entries(values).map(([lineId, value]) => ({
          lineId,
          countedQuantity: value === "" ? null : Number(value),
        })),
      ),
    onSuccess: async () => {
      showToast("Counted quantities saved", "success");
      await refresh();
    },
    onError: (e: ApiError) => showToast(e.message, "error"),
  });
  const post = useMutation({
    mutationFn: () => inventoryApi.postCount(id),
    onSuccess: async () => {
      showToast("Count differences posted once to inventory", "success");
      await refresh();
    },
    onError: (e: ApiError) => showToast(e.message, "error"),
  });
  const canManage = hasPermission("stock_counts.manage");
  const canPost = hasPermission("stock_counts.post");
  if (query.isLoading) return <LoadingScreen text="Loading stock count…" />;
  if (!doc) return <Alert variant="error">Stock count not found.</Alert>;
  const uncounted = (doc.lines ?? []).filter(
    (line) => (values[line.id] ?? "") === "",
  ).length;
  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title="Stock Count"
        subtitle={`${doc.documentNumber} · ${doc.branchName ?? "Branch"} · ${doc.stockLocationName ?? "Stock location"}`}
        icon={<ClipboardCheck className="h-6 w-6" />}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate(`/inventory/stock-counts${doc.branch_id ? `?branchId=${encodeURIComponent(doc.branch_id)}` : ""}`)}
            >
              <Undo2 className="h-4 w-4" />
              Back
            </Button>
            {canManage && doc.status === "DRAFT" && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => save.mutate()}
                disabled={save.isPending}
              >
                <Save className="h-4 w-4" />
                Save Counts
              </Button>
            )}
            {canPost && doc.status === "DRAFT" && (
              <Button
                size="sm"
                onClick={() => post.mutate()}
                disabled={
                  post.isPending ||
                  save.isPending ||
                  uncounted > 0 ||
                  (doc.lines ?? []).some(
                    (line) =>
                      Number(values[line.id]) !==
                        Number(line.counted_quantity) ||
                      line.counted_quantity == null,
                  )
                }
              >
                <Send className="h-4 w-4" />
                Post Differences
              </Button>
            )}
          </div>
        }
      />
      <div className="grid gap-3 sm:grid-cols-3">
        <Metric label="Products in snapshot" value={doc.lines?.length ?? 0} />
        <Metric label="Counted" value={(doc.lines?.length ?? 0) - uncounted} />
        <Metric label="Not counted" value={uncounted} />
      </div>
      <Card>
        {!!doc.lines?.length &&
          doc.lines.every((line) => Number(line.expected_quantity) === 0) && (
            <Alert variant="info" className="mb-4">
              This location had zero recorded stock when the count started.
              Confirm that receipts and transfers into this location have been
              posted before counting.
            </Alert>
          )}
        <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-semibold">Physical quantities</h2>
            <p className="text-sm text-muted-foreground">
              Leave a field blank for not counted. Enter 0 only when physically
              counted as zero.
            </p>
          </div>
          <Status value={doc.status} />
        </div>
        <div className="overflow-x-auto">
          <SortableTable className="w-full min-w-[700px]">
            <thead className="bg-surface-secondary text-left text-xs uppercase text-muted-foreground">
              <tr>
                <th className="px-4 py-3">Product</th>
                <th className="px-4 py-3 text-right">Expected</th>
                <th className="px-4 py-3">Counted quantity</th>
                <th className="px-4 py-3 text-right">Stock difference</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {(doc.lines ?? []).map((line) => {
                const counted = values[line.id] ?? "";
                const expected = Number(line.expected_quantity ?? 0);
                const difference =
                  counted === "" ? null : Number(counted) - expected;
                return (
                  <tr key={line.id}>
                    <td className="px-4 py-3">
                      <p className="font-medium">{line.productName}</p>
                      <p className="text-xs text-muted-foreground">
                        {line.sku} · {line.unitSymbol}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      {expected.toLocaleString()}
                    </td>
                    <td className="w-48 px-4 py-3">
                      <Input
                        aria-label={`Counted quantity for ${line.productName}`}
                        type="number"
                        min="0"
                        step="0.0001"
                        value={counted ?? ""}
                        disabled={!canManage || doc.status !== "DRAFT"}
                        onChange={(e) =>
                          setValues((current) => ({
                            ...current,
                            [line.id]: e.target.value,
                          }))
                        }
                        placeholder="Not counted"
                      />
                    </td>
                    <td
                      className={`px-4 py-3 text-right font-bold tabular-nums ${difference === null ? "text-muted-foreground" : difference === 0 ? "text-success" : "text-warning"}`}
                    >
                      {difference === null
                        ? "Not counted"
                        : difference.toLocaleString()}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </SortableTable>
        </div>
        {uncounted > 0 && doc.status === "DRAFT" && (
          <Alert className="mt-4" variant="warning">
            Count every product before posting. Blank values are not treated as
            zero.
          </Alert>
        )}
      </Card>
    </div>
  );
}
function Metric({ label, value }: { label: string; value: number }) {
  return (
    <Card>
      <p className="text-xs uppercase text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-bold">{value.toLocaleString()}</p>
    </Card>
  );
}
