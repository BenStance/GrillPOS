import { SortableTable } from "@/components/common/SortableTable";
import { createId } from "@/lib/random-id";
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  FilePlus2,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Settings2,
  XCircle,
} from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { EmptyState } from "@/components/common/EmptyState";
import { LoadingScreen } from "@/components/common/LoadingScreen";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { NumberSeriesPreview } from "@/features/settings/components/AutoNumberInput";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { useAuth } from "@/hooks/useAuth";
import { usePermissions } from "@/hooks/usePermissions";
import { formatCurrency } from "@/utils/currency";
import {
  LineEditor,
  SelectField,
  locationOptions,
  useInventoryLookups,
} from "@/features/inventory/components/InventoryFields";
import type { InventoryLineInput } from "@/features/inventory/inventory.types";
import type { ApiError } from "@/types/api.types";
import { lossesApi } from "../api/losses.api";

type Record = {
  id: string;
  document_number: string;
  transaction_date: string;
  status: string;
  approval_status: string;
  consumption_type: string;
  reason_id: string;
  reason_code: string;
  reason_name: string;
  stock_location_id: string;
  total_quantity: string | number;
  total_cost: string | number;
  notes?: string | null;
  recipient_type?: string | null;
  event_reference?: string | null;
};
type Detail = Record & {
  lines: Array<{
    id: string;
    product_id: string;
    unit_id: string;
    quantity: string | number;
    unit_cost: string | number;
    total_cost: string | number;
    notes?: string | null;
  }>;
};
type Reason = {
  id: string;
  code: string;
  name: string;
  consumption_type: string;
  description?: string | null;
  default_approval_required: boolean;
  requires_notes: boolean;
  requires_recipient: boolean;
  is_active: boolean;
};
type Mode = "create" | "view" | "edit" | "reasons" | null;
const types = [
  "WASTAGE",
  "BREAKAGE",
  "SPILLAGE",
  "SPOILAGE",
  "EXPIRY",
  "STAFF_MEAL",
  "COMPLIMENTARY",
  "PROMOTION",
  "PREPARATION_LOSS",
  "OTHER_AUTHORIZED_LOSS",
];
const pretty = (v: string) =>
  v
    .replaceAll("_", " ")
    .toLowerCase()
    .replace(/\b\w/g, (x) => x.toUpperCase());
const statusClass = (v: string) =>
  v === "POSTED" || v === "APPROVED" || v === "ACTIVE"
    ? "bg-success/10 text-success"
    : v === "PENDING_APPROVAL"
      ? "bg-warning/10 text-warning"
      : v === "CANCELLED" || v === "REJECTED" || v === "INACTIVE"
        ? "bg-destructive/10 text-destructive"
        : "bg-primary/10 text-primary";

export default function LossRecordListPage() {
  const { branch } = useAuth();
  const { hasPermission } = usePermissions();
  const { showToast } = useToast();
  const client = useQueryClient();
  const lookup = useInventoryLookups();
  const [mode, setMode] = useState<Mode>(null),
    [selected, setSelected] = useState<Record | null>(null),
    [search, setSearch] = useState(""),
    [status, setStatus] = useState("ALL"),
    [locationId, setLocationId] = useState(""),
    [reasonId, setReasonId] = useState(""),
    [notes, setNotes] = useState(""),
    [recipientType, setRecipientType] = useState("NONE"),
    [eventReference, setEventReference] = useState(""),
    [lines, setLines] = useState<InventoryLineInput[]>([
      { productId: "", unitId: "", quantity: 1 },
    ]);
  const [reasonForm, setReasonForm] = useState({
    code: "",
    name: "",
    consumptionType: "WASTAGE",
    description: "",
    defaultApprovalRequired: true,
    requiresNotes: true,
    requiresRecipient: false,
  });
  const [editingReason, setEditingReason] = useState<Reason | null>(null);
  const recordsQuery = useQuery({
    queryKey: ["loss-control", "records", branch?.id],
    queryFn: ({ signal }) => lossesApi.list({ signal }),
    refetchInterval: 30_000,
  });
  const reasonsQuery = useQuery({
    queryKey: ["loss-control", "reasons"],
    queryFn: ({ signal }) =>
      lossesApi.reasons(
        hasPermission("controlled_consumption_reasons.manage"),
        { signal },
      ),
  });
  const detailQuery = useQuery({
    queryKey: ["loss-control", "detail", selected?.id],
    queryFn: ({ signal }) => lossesApi.get(selected!.id, { signal }),
    enabled: mode === "view" && !!selected,
  });
  const records = (recordsQuery.data?.data ?? []) as Record[];
  const reasons = (reasonsQuery.data?.data ?? []) as Reason[];
  const activeReasons = reasons.filter((x) => x.is_active);
  const activeLocations = lookup.locations.filter(
    (x) => !branch?.id || x.branchId === branch.id,
  );
  const filtered = useMemo(
    () =>
      records.filter(
        (x) =>
          (status === "ALL" || x.status === status) &&
          (!search.trim() ||
            `${x.document_number} ${x.reason_name} ${x.consumption_type}`
              .toLowerCase()
              .includes(search.toLowerCase())),
      ),
    [records, search, status],
  );
  const refresh = () =>
    client.invalidateQueries({ queryKey: ["loss-control"] });
  const close = () => {
    setMode(null);
    setSelected(null);
    setLocationId("");
    setReasonId("");
    setNotes("");
    setRecipientType("NONE");
    setEventReference("");
    setLines([{ productId: "", unitId: "", quantity: 1 }]);
    setEditingReason(null);
  };
  const create = useMutation({
    mutationFn: () =>
      lossesApi.create(
        {
          stockLocationId: locationId,
          reasonId,
          recipientType,
          eventReference: eventReference.trim() || undefined,
          notes: notes.trim() || undefined,
          lines,
        },
        { idempotencyKey: createId() },
      ),
    onSuccess: async () => {
      showToast("Loss record saved as a draft.", "success");
      close();
      await refresh();
    },
    onError: (e: ApiError) =>
      showToast(e.message || "Could not save loss record.", "error"),
  });
  const update = useMutation({
    mutationFn: () =>
      lossesApi.update(selected!.id, {
        notes: notes.trim() || undefined,
        recipientType,
        eventReference: eventReference.trim() || undefined,
      }),
    onSuccess: async () => {
      showToast("Loss record updated.", "success");
      close();
      await refresh();
    },
    onError: (e: ApiError) =>
      showToast(e.message || "Could not update loss record.", "error"),
  });
  const action = useMutation({
    mutationFn: ({
      kind,
      row,
    }: {
      kind: "submit" | "post" | "cancel";
      row: Record;
    }) =>
      kind === "submit"
        ? lossesApi.submit(row.id, { idempotencyKey: createId() })
        : kind === "post"
          ? lossesApi.post(row.id, { idempotencyKey: createId() })
          : lossesApi.cancel(row.id, { idempotencyKey: createId() }),
    onSuccess: async () => {
      showToast("Loss record updated.", "success");
      await refresh();
    },
    onError: (e: ApiError) => showToast(e.message || "Action failed.", "error"),
  });
  const reasonSave = useMutation({
    mutationFn: () =>
      editingReason
        ? lossesApi.updateReason(editingReason.id, reasonForm)
        : lossesApi.createReason(reasonForm),
    onSuccess: async () => {
      showToast("Loss reason saved.", "success");
      setEditingReason(null);
      setReasonForm({
        code: "",
        name: "",
        consumptionType: "WASTAGE",
        description: "",
        defaultApprovalRequired: true,
        requiresNotes: true,
        requiresRecipient: false,
      });
      await refresh();
    },
    onError: (e: ApiError) =>
      showToast(e.message || "Could not save reason.", "error"),
  });
  const reasonStatus = useMutation({
    mutationFn: (reason: Reason) =>
      lossesApi.setReasonStatus(reason.id, { isActive: !reason.is_active }),
    onSuccess: refresh,
    onError: (e: ApiError) =>
      showToast(e.message || "Could not update reason.", "error"),
  });
  const canCreate = hasPermission("controlled_consumption.create"),
    canSubmit = hasPermission("controlled_consumption.submit"),
    canPost = hasPermission("controlled_consumption.post"),
    canCancel = hasPermission("controlled_consumption.cancel"),
    canReasons = hasPermission("controlled_consumption_reasons.manage");
  const valid =
    !!locationId &&
    !!reasonId &&
    lines.every((x) => x.productId && x.unitId && Number(x.quantity) > 0);
  if (recordsQuery.isLoading)
    return <LoadingScreen text="Loading loss control..." />;
  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title="Loss Control"
        subtitle="Track wastage, breakage, spoilage and other authorised inventory losses."
        icon={<AlertTriangle className="h-6 w-6" />}
        actions={
          <div className="flex gap-2">
            {canReasons && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => setMode("reasons")}
              >
                <Settings2 className="h-4 w-4" />
                Reasons
              </Button>
            )}
            <Button
              size="sm"
              variant="outline"
              onClick={() => recordsQuery.refetch()}
            >
              <RefreshCw
                className={`h-4 w-4 ${recordsQuery.isFetching ? "animate-spin" : ""}`}
              />
            </Button>
            {canCreate && (
              <Button size="sm" onClick={() => setMode("create")}>
                <Plus className="h-4 w-4" />
                Record loss
              </Button>
            )}
          </div>
        }
      />
      {recordsQuery.error && (
        <Alert variant="error">
          {(recordsQuery.error as ApiError).message}
        </Alert>
      )}
      <div className="grid gap-3 sm:grid-cols-3">
        <Metric label="Records" value={records.length} />
        <Metric
          label="Awaiting approval"
          value={records.filter((x) => x.status === "PENDING_APPROVAL").length}
        />
        <Metric
          label="Posted loss value"
          value={formatCurrency(
            records
              .filter((x) => x.status === "POSTED")
              .reduce((sum, x) => sum + Number(x.total_cost || 0), 0),
          )}
        />
      </div>
      <Card padding="none" className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-border p-4 sm:flex-row">
          <div className="flex-1">
            <Input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search document or reason..."
              leftIcon={<Search className="h-4 w-4" />}
            />
          </div>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="h-10 rounded-lg border border-border bg-surface px-3 text-sm text-foreground"
          >
            <option value="ALL">All statuses</option>
            {[
              "DRAFT",
              "PENDING_APPROVAL",
              "APPROVED",
              "POSTED",
              "RETURNED",
              "REJECTED",
              "CANCELLED",
            ].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </div>
        {!filtered.length ? (
          <div className="p-10">
            <EmptyState
              icon={<AlertTriangle className="h-12 w-12" />}
              title="No loss records"
              description="Record your first controlled inventory loss."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <SortableTable className="w-full min-w-[1000px]">
              <thead className="bg-surface-secondary text-left text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-5 py-3">Document</th>
                  <th className="px-5 py-3">Reason</th>
                  <th className="px-5 py-3">Date</th>
                  <th className="px-5 py-3 text-right">Quantity</th>
                  <th className="px-5 py-3 text-right">Value</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.map((row) => (
                  <tr key={row.id} className="hover:bg-surface-secondary/40">
                    <td className="px-5 py-4">
                      <p className="font-mono font-bold text-primary">
                        {row.document_number}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {pretty(row.consumption_type)}
                      </p>
                    </td>
                    <td className="px-5 py-4">
                      <p className="font-semibold">{row.reason_name}</p>
                      <p className="text-xs text-muted-foreground">
                        {row.reason_code}
                      </p>
                    </td>
                    <td className="px-5 py-4 text-sm">
                      {new Date(row.transaction_date).toLocaleDateString(
                        "en-TZ",
                        { day: "2-digit", month: "short", year: "numeric" },
                      )}
                    </td>
                    <td className="px-5 py-4 text-right tabular-nums">
                      {Number(row.total_quantity).toLocaleString()}
                    </td>
                    <td className="px-5 py-4 text-right font-bold tabular-nums">
                      {formatCurrency(row.total_cost)}
                    </td>
                    <td className="px-5 py-4">
                      <Badge value={row.status} />
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex justify-end gap-1.5">
                        <Action
                          title="View"
                          icon={Eye}
                          onClick={() => {
                            setSelected(row);
                            setMode("view");
                          }}
                        />
                        {canCreate &&
                          ["DRAFT", "RETURNED"].includes(row.status) && (
                            <Action
                              title="Edit"
                              icon={Pencil}
                              onClick={() => {
                                setSelected(row);
                                setNotes(row.notes ?? "");
                                setRecipientType(row.recipient_type ?? "NONE");
                                setEventReference(row.event_reference ?? "");
                                setMode("edit");
                              }}
                            />
                          )}
                        {canSubmit &&
                          ["DRAFT", "RETURNED"].includes(row.status) && (
                            <Action
                              title="Submit"
                              icon={FilePlus2}
                              primary
                              onClick={() =>
                                action.mutate({ kind: "submit", row })
                              }
                            />
                          )}{" "}
                        {canPost && row.status === "APPROVED" && (
                          <Action
                            title="Post"
                            icon={CheckCircle2}
                            primary
                            onClick={() => action.mutate({ kind: "post", row })}
                          />
                        )}{" "}
                        {canCancel &&
                          !["POSTED", "CANCELLED"].includes(row.status) && (
                            <Action
                              title="Cancel"
                              icon={XCircle}
                              danger
                              onClick={() =>
                                action.mutate({ kind: "cancel", row })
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
      <Modal
        isOpen={mode === "create"}
        onClose={close}
        title="Record stock loss"
        size="xl"
      >
        <form
          className="space-y-5"
          onSubmit={(e) => {
            e.preventDefault();
            if (valid) create.mutate();
          }}
        >
          <Alert variant="info" title="Controlled stock loss">
            This saves a draft. Inventory changes only after approval and
            posting.
          </Alert>
          <NumberSeriesPreview
            documentType="CONTROLLED_CONSUMPTION"
            branchId={
              activeLocations.find((item) => item.id === locationId)?.branchId
            }
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <SelectField
              label="Stock location"
              value={locationId}
              onChange={setLocationId}
              options={locationOptions(activeLocations, lookup.branches)}
              required
            />
            <SelectField
              label="Loss reason"
              value={reasonId}
              onChange={setReasonId}
              options={activeReasons.map((x) => ({
                value: x.id,
                label: `${x.name} · ${pretty(x.consumption_type)}`,
              }))}
              required
            />
            <SelectField
              label="Recipient type"
              value={recipientType}
              onChange={setRecipientType}
              options={["NONE", "STAFF", "CUSTOMER_GROUP", "EVENT"].map(
                (x) => ({ value: x, label: pretty(x) }),
              )}
            />
            <Input
              label="Event / reference"
              value={eventReference}
              onChange={(e) => setEventReference(e.target.value)}
            />
            <label className="sm:col-span-2 flex flex-col gap-1.5">
              <span className="text-sm font-medium">Notes</span>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={3}
                className="rounded-lg border border-border bg-surface px-3 py-2 text-sm"
              />
            </label>
          </div>
          <LineEditor
            lines={lines}
            onChange={setLines}
            products={lookup.products}
            units={lookup.units}
          />
          <DialogActions
            close={close}
            pending={create.isPending}
            disabled={!valid || lookup.isLoading}
            label="Save draft"
          />
        </form>
      </Modal>
      <Modal
        isOpen={mode === "view"}
        onClose={close}
        title={
          selected
            ? `${selected.document_number} · Loss details`
            : "Loss details"
        }
        size="xl"
      >
        {detailQuery.isLoading ? (
          <LoadingScreen text="Loading loss details..." />
        ) : (
          <LossDetail
            detail={detailQuery.data?.data as Detail | undefined}
            products={lookup.products}
            units={lookup.units}
          />
        )}
      </Modal>
      <Modal
        isOpen={mode === "edit"}
        onClose={close}
        title="Edit loss record"
        size="lg"
      >
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            update.mutate();
          }}
        >
          <Alert variant="info">
            Only notes and reference data may be edited after draft creation;
            product lines remain immutable for audit integrity.
          </Alert>
          <SelectField
            label="Recipient type"
            value={recipientType}
            onChange={setRecipientType}
            options={["NONE", "STAFF", "CUSTOMER_GROUP", "EVENT"].map((x) => ({
              value: x,
              label: pretty(x),
            }))}
          />
          <Input
            label="Event / reference"
            value={eventReference}
            onChange={(e) => setEventReference(e.target.value)}
          />
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-medium">Notes</span>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={4}
              className="rounded-lg border border-border bg-surface px-3 py-2 text-sm"
            />
          </label>
          <DialogActions
            close={close}
            pending={update.isPending}
            label="Save changes"
          />
        </form>
      </Modal>
      <Modal
        isOpen={mode === "reasons"}
        onClose={close}
        title="Loss reasons"
        size="xl"
      >
        <div className="space-y-5">
          <form
            className="grid gap-3 sm:grid-cols-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (reasonForm.code && reasonForm.name) reasonSave.mutate();
            }}
          >
            <Input
              label="Code"
              value={reasonForm.code}
              onChange={(e) =>
                setReasonForm({
                  ...reasonForm,
                  code: e.target.value.toUpperCase().replace(/[^A-Z0-9_]/g, ""),
                })
              }
              disabled={!!editingReason}
              required
            />
            <Input
              label="Reason name"
              value={reasonForm.name}
              onChange={(e) =>
                setReasonForm({ ...reasonForm, name: e.target.value })
              }
              required
            />
            <SelectField
              label="Loss type"
              value={reasonForm.consumptionType}
              onChange={(consumptionType) =>
                setReasonForm({ ...reasonForm, consumptionType })
              }
              options={types.map((x) => ({ value: x, label: pretty(x) }))}
            />
            <Input
              label="Description"
              value={reasonForm.description}
              onChange={(e) =>
                setReasonForm({ ...reasonForm, description: e.target.value })
              }
            />
            <div className="sm:col-span-2 flex flex-wrap gap-4">
              {[
                ["Require approval", "defaultApprovalRequired"],
                ["Require notes", "requiresNotes"],
                ["Require recipient", "requiresRecipient"] as const,
              ].map(([name, key]) => (
                <label key={key} className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={reasonForm[key]}
                    onChange={(e) =>
                      setReasonForm({ ...reasonForm, [key]: e.target.checked })
                    }
                    className="accent-primary"
                  />
                  {name}
                </label>
              ))}
            </div>
            <div className="sm:col-span-2 flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setEditingReason(null);
                  setReasonForm({
                    code: "",
                    name: "",
                    consumptionType: "WASTAGE",
                    description: "",
                    defaultApprovalRequired: true,
                    requiresNotes: true,
                    requiresRecipient: false,
                  });
                }}
              >
                Clear
              </Button>
              <Button type="submit" disabled={reasonSave.isPending}>
                {editingReason ? "Save reason" : "Add reason"}
              </Button>
            </div>
          </form>
          <div className="overflow-x-auto rounded-xl border border-border">
            <SortableTable className="w-full min-w-[760px]">
              <thead className="bg-surface-secondary text-left text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Code</th>
                  <th className="px-4 py-3">Reason</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Approval</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {reasons.map((reason) => (
                  <tr key={reason.id}>
                    <td className="px-4 py-3 font-mono">{reason.code}</td>
                    <td className="px-4 py-3">
                      <p className="font-semibold">{reason.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {reason.description || "—"}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-sm">
                      {pretty(reason.consumption_type)}
                    </td>
                    <td className="px-4 py-3 text-sm">
                      {reason.default_approval_required
                        ? "Required"
                        : "Not required"}
                    </td>
                    <td className="px-4 py-3">
                      <Badge value={reason.is_active ? "ACTIVE" : "INACTIVE"} />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1.5">
                        <Action
                          title="Edit"
                          icon={Pencil}
                          onClick={() => {
                            setEditingReason(reason);
                            setReasonForm({
                              code: reason.code,
                              name: reason.name,
                              consumptionType: reason.consumption_type,
                              description: reason.description ?? "",
                              defaultApprovalRequired:
                                reason.default_approval_required,
                              requiresNotes: reason.requires_notes,
                              requiresRecipient: reason.requires_recipient,
                            });
                          }}
                        />
                        <Action
                          title={reason.is_active ? "Deactivate" : "Activate"}
                          icon={reason.is_active ? XCircle : CheckCircle2}
                          danger={reason.is_active}
                          onClick={() => reasonStatus.mutate(reason)}
                        />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </SortableTable>
          </div>
        </div>
      </Modal>
    </div>
  );
}
function Metric({ label, value }: { label: string; value: string | number }) {
  return (
    <Card>
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-bold tabular-nums">{value}</p>
    </Card>
  );
}
function Badge({ value }: { value: string }) {
  return (
    <span
      className={`rounded-full px-2.5 py-1 text-xs font-bold ${statusClass(value)}`}
    >
      {pretty(value)}
    </span>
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
      type="button"
      title={title}
      onClick={onClick}
      className={`flex h-9 w-9 items-center justify-center rounded-lg border ${primary ? "border-primary bg-primary text-primary-foreground" : danger ? "border-destructive/30 text-destructive" : "border-border text-muted-foreground hover:bg-surface-secondary"}`}
    >
      <Icon className="h-4 w-4" />
    </button>
  );
}
function DialogActions({
  close,
  pending,
  disabled,
  label,
}: {
  close: () => void;
  pending: boolean;
  disabled?: boolean;
  label: string;
}) {
  return (
    <div className="flex justify-end gap-2 border-t border-border pt-4">
      <Button
        type="button"
        variant="outline"
        onClick={close}
        disabled={pending}
      >
        Cancel
      </Button>
      <Button type="submit" disabled={pending || disabled}>
        {pending ? "Working..." : label}
      </Button>
    </div>
  );
}
function LossDetail({
  detail,
  products,
  units,
}: {
  detail?: Detail;
  products: Array<{ id: string; name: string }>;
  units: Array<{ id: string; symbol: string }>;
}) {
  if (!detail)
    return (
      <EmptyState
        icon={<AlertTriangle className="h-10 w-10" />}
        title="Record unavailable"
        description="Refresh and try again."
      />
    );
  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-3">
        <Metric label="Status" value={pretty(detail.status)} />
        <Metric
          label="Total quantity"
          value={Number(detail.total_quantity).toLocaleString()}
        />
        <Metric label="Loss value" value={formatCurrency(detail.total_cost)} />
      </div>
      <div className="overflow-x-auto rounded-xl border border-border">
        <SortableTable className="w-full min-w-[600px]">
          <thead className="bg-surface-secondary text-left text-xs uppercase tracking-wide text-muted-foreground">
            <tr>
              <th className="px-4 py-3">Product</th>
              <th className="px-4 py-3">Quantity</th>
              <th className="px-4 py-3 text-right">Unit cost</th>
              <th className="px-4 py-3 text-right">Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {detail.lines.map((line) => (
              <tr key={line.id}>
                <td className="px-4 py-3 font-medium">
                  {products.find((x) => x.id === line.product_id)?.name ??
                    line.product_id}
                </td>
                <td className="px-4 py-3">
                  {line.quantity}{" "}
                  {units.find((x) => x.id === line.unit_id)?.symbol ?? ""}
                </td>
                <td className="px-4 py-3 text-right">
                  {formatCurrency(line.unit_cost)}
                </td>
                <td className="px-4 py-3 text-right font-bold">
                  {formatCurrency(line.total_cost)}
                </td>
              </tr>
            ))}
          </tbody>
        </SortableTable>
      </div>
      <div className="rounded-xl bg-surface-secondary p-4 text-sm">
        <p className="font-semibold">Notes</p>
        <p className="mt-1 text-muted-foreground">
          {detail.notes || "No notes recorded."}
        </p>
      </div>
    </div>
  );
}
