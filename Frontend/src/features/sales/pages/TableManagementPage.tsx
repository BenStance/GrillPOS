import { SortableTable } from "@/components/common/SortableTable";
import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Ban,
  CheckCircle2,
  Grid2X2,
  List,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Table2,
  Users,
  UtensilsCrossed,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { PageHeader } from "@/components/common/PageHeader";
import { EmptyState } from "@/components/common/EmptyState";
import { LoadingScreen } from "@/components/common/LoadingScreen";
import { Alert } from "@/components/ui/Alert";
import { Button, IconButton } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { AutoNumberInput } from "@/features/settings/components/AutoNumberInput";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { useAuth } from "@/hooks/useAuth";
import { usePermissions } from "@/hooks/usePermissions";
import { posApi } from "../api/pos.api";
import { posKeys } from "../api/pos.keys";
import type {
  ServiceTable,
  ServiceTableInput,
  ServiceTableOperationalStatus,
} from "../types/pos.types";

type EditorMode = "create" | "edit" | null;
type TableDraft = {
  code: string;
  name: string;
  section: string;
  capacity: string;
  displayOrder: string;
};
const EMPTY_DRAFT: TableDraft = {
  code: "",
  name: "",
  section: "",
  capacity: "",
  displayOrder: "0",
};
const STATUS = {
  AVAILABLE: {
    label: "Available",
    icon: CheckCircle2,
    className: "border-success/30 bg-success/5 text-success",
  },
  OCCUPIED: {
    label: "Occupied",
    icon: UtensilsCrossed,
    className: "border-primary/30 bg-primary/5 text-primary",
  },
  ACTIVE: {
    label: "Available",
    icon: CheckCircle2,
    className: "border-success/30 bg-success/5 text-success",
  },
  OUT_OF_SERVICE: {
    label: "Out of service",
    icon: Sparkles,
    className: "border-warning/30 bg-warning/5 text-warning",
  },
  INACTIVE: {
    label: "Inactive",
    icon: Ban,
    className: "border-border bg-surface-secondary text-muted-foreground",
  },
} as const;

export default function TableManagementPage() {
  const { user, branch } = useAuth();
  const { hasPermission } = usePermissions();
  const { showToast } = useToast();
  const client = useQueryClient();
  const navigate = useNavigate();
  const branchId = branch?.id ?? user?.branches?.[0]?.id;
  const canManage = hasPermission("service_tables.manage");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("ALL");
  const [view, setView] = useState<"grid" | "list">("grid");
  const [selected, setSelected] = useState<ServiceTable | null>(null);
  const [editor, setEditor] = useState<EditorMode>(null);
  const [draft, setDraft] = useState<TableDraft>(EMPTY_DRAFT);

  const query = useQuery({
    queryKey: [...posKeys.tables(branchId), "management"],
    queryFn: ({ signal }) =>
      posApi.list({ branchId: branchId!, page: 1, limit: 100 }, { signal }),
    enabled: !!branchId,
    refetchInterval: 20_000,
  });
  const tables = query.data?.data ?? [];
  const refresh = () =>
    client.invalidateQueries({ queryKey: posKeys.tables(branchId) });
  const save = useMutation({
    mutationFn: (input: ServiceTableInput) =>
      editor === "edit" && selected
        ? posApi.update(selected.id, input)
        : posApi.create(input),
    onSuccess: () => {
      showToast(
        editor === "edit" ? "Table updated" : "Table created",
        "success",
      );
      setEditor(null);
      setSelected(null);
      void refresh();
    },
    onError: (error: Error) => showToast(error.message, "error"),
  });
  const updateStatus = useMutation({
    mutationFn: ({
      table,
      next,
    }: {
      table: ServiceTable;
      next: ServiceTableOperationalStatus;
    }) => posApi.status(table.id, { status: next }),
    onSuccess: () => {
      showToast("Table status updated", "success");
      setSelected(null);
      void refresh();
    },
    onError: (error: Error) => showToast(error.message, "error"),
  });
  const visible = useMemo(
    () =>
      tables.filter((table) => {
        const needle = search.trim().toLowerCase();
        const matchesSearch =
          !needle ||
          [table.code, table.name, table.section, table.tab_number].some(
            (value) => value?.toLowerCase().includes(needle),
          );
        const matchesStatus =
          status === "ALL" ||
          table.occupancy_status === status ||
          table.operational_status === status;
        return matchesSearch && matchesStatus;
      }),
    [search, status, tables],
  );
  const stats = useMemo(
    () => ({
      total: tables.length,
      available: tables.filter(
        (table) => table.occupancy_status === "AVAILABLE",
      ).length,
      occupied: tables.filter((table) => table.occupancy_status === "OCCUPIED")
        .length,
      unavailable: tables.filter(
        (table) => table.operational_status !== "ACTIVE",
      ).length,
      seats: tables.reduce(
        (sum, table) => sum + Number(table.capacity ?? 0),
        0,
      ),
    }),
    [tables],
  );
  const openCreate = () => {
    setSelected(null);
    setDraft(EMPTY_DRAFT);
    setEditor("create");
  };
  const openEdit = (table: ServiceTable) => {
    setSelected(table);
    setDraft({
      code: table.code,
      name: table.name,
      section: table.section ?? "",
      capacity: table.capacity?.toString() ?? "",
      displayOrder: table.display_order.toString(),
    });
    setEditor("edit");
  };
  const submit = () => {
    if (!branchId || !draft.code.trim() || !draft.name.trim()) return;
    save.mutate({
      branchId,
      code: draft.code.trim(),
      name: draft.name.trim(),
      section: draft.section.trim() || undefined,
      capacity: draft.capacity ? Number(draft.capacity) : undefined,
      displayOrder: Number(draft.displayOrder || 0),
    });
  };

  if (!branchId)
    return (
      <Card>
        <EmptyState
          title="Select a branch"
          description="Choose a branch before managing its dining tables."
        />
      </Card>
    );
  if (query.isLoading)
    return <LoadingScreen text="Loading the dining floor..." />;

  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title="Table Management"
        subtitle="Configure the floor and monitor live table occupancy."
        icon={<Table2 className="h-6 w-6" />}
        actions={
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => query.refetch()}
              disabled={query.isFetching}
            >
              <RefreshCw
                className={`h-4 w-4 ${query.isFetching ? "animate-spin" : ""}`}
              />
              <span className="hidden sm:inline">Refresh</span>
            </Button>
            {canManage && (
              <Button size="sm" onClick={openCreate}>
                <Plus className="h-4 w-4" />
                Add Table
              </Button>
            )}
          </div>
        }
      />
      {query.isError && (
        <Alert variant="error" title="Tables could not be loaded">
          {(query.error as Error).message}
        </Alert>
      )}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Metric
          label="Tables"
          value={stats.total}
          hint={`${stats.seats} seats`}
          icon={Table2}
        />
        <Metric
          label="Available"
          value={stats.available}
          hint="Ready for service"
          icon={CheckCircle2}
          tone="success"
        />
        <Metric
          label="Occupied"
          value={stats.occupied}
          hint="Active customer tabs"
          icon={UtensilsCrossed}
          tone="primary"
        />
        <Metric
          label="Unavailable"
          value={stats.unavailable}
          hint="Inactive or maintenance"
          icon={Ban}
          tone="warning"
        />
      </div>
      <Card padding="none">
        <div className="flex flex-col gap-3 p-4 md:flex-row md:items-center">
          <Input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search table, section or tab..."
            leftIcon={<Search className="h-4 w-4" />}
            containerClassName="flex-1"
          />
          <select
            value={status}
            onChange={(event) => setStatus(event.target.value)}
            className="h-10 rounded-md border border-border bg-surface px-3 text-sm text-foreground outline-none focus:ring-2 focus:ring-primary"
          >
            <option value="ALL">All statuses</option>
            <option value="AVAILABLE">Available</option>
            <option value="OCCUPIED">Occupied</option>
            <option value="OUT_OF_SERVICE">Out of service</option>
            <option value="INACTIVE">Inactive</option>
          </select>
          <div className="flex rounded-lg border border-border p-1">
            <IconButton
              size="sm"
              aria-label="Grid view"
              onClick={() => setView("grid")}
              className={
                view === "grid" ? "bg-primary text-primary-foreground" : ""
              }
            >
              <Grid2X2 className="h-4 w-4" />
            </IconButton>
            <IconButton
              size="sm"
              aria-label="List view"
              onClick={() => setView("list")}
              className={
                view === "list" ? "bg-primary text-primary-foreground" : ""
              }
            >
              <List className="h-4 w-4" />
            </IconButton>
          </div>
        </div>
      </Card>
      {!visible.length ? (
        <Card>
          <EmptyState
            icon={<Table2 className="h-12 w-12" />}
            title="No tables found"
            description={
              tables.length
                ? "Adjust your filters to see more tables."
                : "Add the first service table for this branch."
            }
            action={
              canManage && !tables.length
                ? { label: "Add Table", onClick: openCreate }
                : undefined
            }
          />
        </Card>
      ) : view === "grid" ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {visible.map((table, index) => (
            <motion.button
              key={table.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.025 }}
              onClick={() => setSelected(table)}
              className={`rounded-2xl border p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md ${STATUS[table.occupancy_status]?.className ?? STATUS.INACTIVE.className}`}
            >
              <TableSummary table={table} />
            </motion.button>
          ))}
        </div>
      ) : (
        <Card padding="none" className="overflow-hidden">
          <div className="overflow-x-auto">
            <SortableTable className="w-full min-w-[720px]">
              <thead className="bg-surface-secondary text-left text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-5 py-3">Table</th>
                  <th className="px-5 py-3">Section</th>
                  <th className="px-5 py-3">Capacity</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3">Current tab</th>
                  <th className="px-5 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {visible.map((table) => (
                  <tr key={table.id} className="hover:bg-surface-secondary/50">
                    <td className="px-5 py-4">
                      <p className="font-semibold">{table.name}</p>
                      <p className="font-mono text-xs text-muted-foreground">
                        {table.code}
                      </p>
                    </td>
                    <td className="px-5 py-4 text-sm">
                      {table.section || "—"}
                    </td>
                    <td className="px-5 py-4 text-sm">
                      {table.capacity ?? "—"}
                    </td>
                    <td className="px-5 py-4">
                      <StatusPill table={table} />
                    </td>
                    <td className="px-5 py-4 text-sm font-mono">
                      {table.tab_number || "—"}
                    </td>
                    <td className="px-5 py-4 text-right">
                      <Button
                        variant="outline"
                        size="xs"
                        onClick={() => setSelected(table)}
                      >
                        Manage
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </SortableTable>
          </div>
        </Card>
      )}
      <Modal
        isOpen={!!selected && !editor}
        onClose={() => setSelected(null)}
        title={selected?.name ?? "Table"}
        description={
          selected
            ? `${selected.code}${selected.section ? ` · ${selected.section}` : ""}`
            : undefined
        }
        size="lg"
      >
        {selected && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 gap-3">
              <Info
                label="Capacity"
                value={
                  selected.capacity
                    ? `${selected.capacity} seats`
                    : "Not specified"
                }
              />
              <Info
                label="Display order"
                value={String(selected.display_order)}
              />
              <Info
                label="Operational status"
                value={selected.operational_status.replaceAll("_", " ")}
              />
              <Info label="Current tab" value={selected.tab_number ?? "None"} />
            </div>
            {selected.active_tab_id && (
              <Alert variant="warning" title="Table is occupied">
                Status changes are locked until the current tab is closed or
                cancelled.
              </Alert>
            )}
            <div className="flex flex-col gap-2 border-t border-border pt-4 sm:flex-row sm:flex-wrap">
              {selected.active_tab_id && (
                <Button onClick={() => navigate("/pos/open-tabs")}>
                  Manage Current Tab
                </Button>
              )}
              {canManage && (
                <Button variant="outline" onClick={() => openEdit(selected)}>
                  <Pencil className="h-4 w-4" />
                  Edit Details
                </Button>
              )}
              {canManage &&
                !selected.active_tab_id &&
                selected.operational_status !== "ACTIVE" && (
                  <Button
                    variant="success"
                    onClick={() =>
                      updateStatus.mutate({ table: selected, next: "ACTIVE" })
                    }
                  >
                    Mark Active
                  </Button>
                )}
              {canManage &&
                !selected.active_tab_id &&
                selected.operational_status !== "OUT_OF_SERVICE" && (
                  <Button
                    variant="warning"
                    onClick={() =>
                      updateStatus.mutate({
                        table: selected,
                        next: "OUT_OF_SERVICE",
                      })
                    }
                  >
                    Out of Service
                  </Button>
                )}
              {canManage &&
                !selected.active_tab_id &&
                selected.operational_status !== "INACTIVE" && (
                  <Button
                    variant="danger"
                    onClick={() =>
                      updateStatus.mutate({ table: selected, next: "INACTIVE" })
                    }
                  >
                    Deactivate
                  </Button>
                )}
            </div>
          </div>
        )}
      </Modal>
      <Modal
        isOpen={!!editor}
        onClose={() => {
          setEditor(null);
          setSelected(null);
        }}
        title={editor === "edit" ? "Edit Table" : "Add Service Table"}
        description="Configure how this table appears on the dining floor."
        size="lg"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <AutoNumberInput
            label="Table code"
            documentType="SERVICE_TABLE"
            branchId={branchId}
            editing={editor === "edit"}
            required
            value={draft.code}
            onValueChange={(code) => setDraft((current) => ({ ...current, code: code.toUpperCase() }))}
            placeholder="T01"
          />
          <Input
            label="Display name"
            required
            value={draft.name}
            onChange={(event) =>
              setDraft({ ...draft, name: event.target.value })
            }
            placeholder="Garden Table 1"
          />
          <Input
            label="Section"
            value={draft.section}
            onChange={(event) =>
              setDraft({ ...draft, section: event.target.value })
            }
            placeholder="Garden, VIP, Main hall"
          />
          <Input
            label="Capacity"
            type="number"
            min="1"
            value={draft.capacity}
            onChange={(event) =>
              setDraft({ ...draft, capacity: event.target.value })
            }
          />
          <Input
            label="Display order"
            type="number"
            value={draft.displayOrder}
            onChange={(event) =>
              setDraft({ ...draft, displayOrder: event.target.value })
            }
          />
        </div>
        <div className="mt-6 flex justify-end gap-2 border-t border-border pt-4">
          <Button
            variant="outline"
            onClick={() => {
              setEditor(null);
              setSelected(null);
            }}
          >
            Cancel
          </Button>
          <Button
            onClick={submit}
            disabled={!draft.code.trim() || !draft.name.trim()}
            isLoading={save.isPending}
          >
            {editor === "edit" ? "Save Changes" : "Create Table"}
          </Button>
        </div>
      </Modal>
    </div>
  );
}

function TableSummary({ table }: { table: ServiceTable }) {
  const config = STATUS[table.occupancy_status] ?? STATUS.INACTIVE;
  const Icon = config.icon;
  return (
    <>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-lg font-bold text-foreground">{table.name}</p>
          <p className="font-mono text-xs opacity-70">{table.code}</p>
        </div>
        <span className="rounded-xl bg-background/70 p-2">
          <Icon className="h-5 w-5" />
        </span>
      </div>
      <div className="mt-5 flex flex-wrap gap-2">
        <StatusPill table={table} />
        {table.section && (
          <span className="rounded-full bg-background/60 px-2.5 py-1 text-xs">
            {table.section}
          </span>
        )}
      </div>
      <div className="mt-4 flex items-center justify-between text-xs">
        <span className="flex items-center gap-1">
          <Users className="h-3.5 w-3.5" />
          {table.capacity ?? "—"} seats
        </span>
        <span className="font-mono">{table.tab_number ?? "No active tab"}</span>
      </div>
    </>
  );
}
function StatusPill({ table }: { table: ServiceTable }) {
  const config = STATUS[table.occupancy_status] ?? STATUS.INACTIVE;
  const Icon = config.icon;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-semibold ${config.className}`}
    >
      <Icon className="h-3 w-3" />
      {config.label}
    </span>
  );
}
function Metric({
  label,
  value,
  hint,
  icon: Icon,
  tone = "neutral",
}: {
  label: string;
  value: number;
  hint: string;
  icon: typeof Table2;
  tone?: "neutral" | "success" | "primary" | "warning";
}) {
  const tones = {
    neutral: "bg-surface-secondary text-foreground",
    success: "bg-success/10 text-success",
    primary: "bg-primary/10 text-primary",
    warning: "bg-warning/10 text-warning",
  };
  return (
    <Card className="relative overflow-hidden">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            {label}
          </p>
          <p className="mt-1 text-2xl font-bold">{value}</p>
          <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
        </div>
        <span className={`rounded-xl p-2.5 ${tones[tone]}`}>
          <Icon className="h-5 w-5" />
        </span>
      </div>
    </Card>
  );
}
function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-border bg-surface-secondary/50 p-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 font-semibold capitalize">{value.toLowerCase()}</p>
    </div>
  );
}
