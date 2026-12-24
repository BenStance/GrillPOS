import { SortableTable } from "@/components/common/SortableTable";
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Eye, Pencil, Plus, Search, ToggleLeft, Workflow } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { EmptyState } from "@/components/common/EmptyState";
import { LoadingScreen } from "@/components/common/LoadingScreen";
import { Alert } from "@/components/ui/Alert";
import { Button, IconButton } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { useAuth } from "@/hooks/useAuth";
import { usePermissions } from "@/hooks/usePermissions";
import type { ApiError } from "@/types/api.types";
import { posKeys } from "@/features/sales/api/pos.keys";
import { StationForm } from "../components/StationForm";
import { menusApi } from "../api/menus.api";
import { menuKeys } from "../api/menus.keys";
import type { PreparationStation, StationInput } from "../menus.types";
type Dialog = "create" | "view" | "edit" | "status" | null;
export default function PreparationStationsPage() {
  const client = useQueryClient();
  const { showToast } = useToast();
  const { user } = useAuth();
  const { hasPermission } = usePermissions();
  const canManage = hasPermission("preparation_stations.manage");
  const [search, setSearch] = useState("");
  const [branch, setBranch] = useState("ALL");
  const [dialog, setDialog] = useState<Dialog>(null);
  const [selected, setSelected] = useState<PreparationStation | null>(null);
  const query = useQuery({
    queryKey: menuKeys.stations,
    queryFn: ({ signal }) => menusApi.stations({ signal }),
  });
  const stations = query.data?.data ?? [];
  const visible = useMemo(
    () =>
      stations.filter(
        (x) =>
          (branch === "ALL" || x.branchId === branch) &&
          `${x.name} ${x.code} ${x.stationType} ${x.branchName}`
            .toLowerCase()
            .includes(search.toLowerCase()),
      ),
    [stations, branch, search],
  );
  const open = (mode: Exclude<Dialog, null>, station?: PreparationStation) => {
    setSelected(station ?? null);
    setDialog(mode);
  };
  const close = () => {
    setDialog(null);
    setSelected(null);
  };
  const save = useMutation({
    mutationFn: (input: StationInput) =>
      selected
        ? menusApi.updateStation(selected.id, input)
        : menusApi.createStation(input),
    onSuccess: async () => {
      showToast(selected ? "Station updated" : "Station created", "success");
      close();
      await Promise.all([
        client.invalidateQueries({ queryKey: menuKeys.stations }),
        client.invalidateQueries({ queryKey: posKeys.all }),
      ]);
    },
    onError: (e: ApiError) => showToast(e.message, "error"),
  });
  const status = useMutation({
    mutationFn: () =>
      menusApi.stationStatus(selected!.id, { value: !selected!.isActive }),
    onSuccess: async () => {
      showToast("Station status updated", "success");
      close();
      await Promise.all([
        client.invalidateQueries({ queryKey: menuKeys.stations }),
        client.invalidateQueries({ queryKey: posKeys.all }),
      ]);
    },
    onError: (e: ApiError) => showToast(e.message, "error"),
  });
  if (query.isLoading)
    return <LoadingScreen text="Loading preparation stations..." />;
  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title="Preparation Stations"
        subtitle="Route kitchen, grill and bar tickets to the right operational destination."
        icon={<Workflow className="h-6 w-6" />}
        actions={
          canManage ? (
            <Button size="sm" onClick={() => open("create")}>
              <Plus className="h-4 w-4" />
              Create Station
            </Button>
          ) : undefined
        }
      />
      {query.error && (
        <Alert variant="error">{(query.error as ApiError).message}</Alert>
      )}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Metric label="Stations" value={stations.length} />
        <Metric
          label="Active"
          value={stations.filter((x) => x.isActive).length}
        />
        <Metric
          label="Kitchen / Grill"
          value={stations.filter((x) => x.stationType !== "BAR").length}
        />
        <Metric
          label="Bar"
          value={stations.filter((x) => x.stationType === "BAR").length}
        />
      </div>
      <Card padding="none" className="overflow-hidden">
        <div className="grid gap-3 border-b border-border p-4 sm:grid-cols-[1fr_220px]">
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search station, code or branch..."
            leftIcon={<Search className="h-4 w-4" />}
          />
          <select
            aria-label="Filter by branch"
            className="h-10 rounded-md border border-border bg-surface px-3 text-sm"
            value={branch}
            onChange={(e) => setBranch(e.target.value)}
          >
            <option value="ALL">All accessible branches</option>
            {(user?.branches ?? []).map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </div>
        {!visible.length ? (
          <div className="p-10">
            <EmptyState
              title="No stations found"
              description="Create a station or adjust the filters."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <SortableTable className="w-full min-w-[820px]">
              <thead className="bg-surface-secondary text-left text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-5 py-3">Station</th>
                  <th className="px-5 py-3">Type</th>
                  <th className="px-5 py-3">Branch</th>
                  <th className="px-5 py-3">Stock location</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {visible.map((x) => (
                  <tr key={x.id} className="hover:bg-surface-secondary/40">
                    <td className="px-5 py-4">
                      <p className="font-semibold">{x.name}</p>
                      <p className="font-mono text-xs text-muted-foreground">
                        {x.code} · order {x.displayOrder}
                      </p>
                    </td>
                    <td className="px-5 py-4">
                      <span className="rounded-full bg-primary/10 px-2 py-1 text-xs font-bold text-primary">
                        {x.stationType}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-sm">{x.branchName}</td>
                    <td className="px-5 py-4 text-sm">
                      {x.stockLocationName || "Not linked"}
                    </td>
                    <td className="px-5 py-4">
                      <span
                        className={`rounded-full px-2 py-1 text-xs font-bold ${x.isActive ? "bg-success/10 text-success" : "bg-surface-secondary text-muted-foreground"}`}
                      >
                        {x.isActive ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex justify-end gap-1">
                        <IconButton
                          title="View"
                          onClick={() => open("view", x)}
                        >
                          <Eye className="h-4 w-4" />
                        </IconButton>
                        {canManage && (
                          <>
                            <IconButton
                              title="Edit"
                              onClick={() => open("edit", x)}
                            >
                              <Pencil className="h-4 w-4" />
                            </IconButton>
                            <IconButton
                              title={x.isActive ? "Deactivate" : "Activate"}
                              onClick={() => open("status", x)}
                            >
                              <ToggleLeft className="h-4 w-4" />
                            </IconButton>
                          </>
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
        isOpen={dialog === "create" || dialog === "edit"}
        onClose={close}
        title={
          selected ? "Edit preparation station" : "Create preparation station"
        }
        size="lg"
      >
        <StationForm
          key={selected?.id ?? "new"}
          station={selected ?? undefined}
          branches={user?.branches ?? []}
          busy={save.isPending}
          onCancel={close}
          onSubmit={(v) => save.mutate(v)}
        />
      </Modal>
      <Modal
        isOpen={dialog === "view"}
        onClose={close}
        title="Station details"
        size="md"
      >
        {selected && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Detail label="Name" value={selected.name} />
            <Detail label="Code" value={selected.code} />
            <Detail label="Type" value={selected.stationType} />
            <Detail label="Branch" value={selected.branchName} />
            <Detail
              label="Stock location"
              value={selected.stockLocationName || "Not linked"}
            />
            <Detail
              label="Display order"
              value={String(selected.displayOrder)}
            />
          </div>
        )}
      </Modal>
      <Modal
        isOpen={dialog === "status"}
        onClose={close}
        title={`${selected?.isActive ? "Deactivate" : "Activate"} station`}
        size="sm"
      >
        <Alert variant="warning">
          Deactivation is blocked while active menu items still route to this
          station. Reassign or deactivate those items first.
        </Alert>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="outline" onClick={close}>
            Cancel
          </Button>
          <Button isLoading={status.isPending} onClick={() => status.mutate()}>
            Confirm
          </Button>
        </div>
      </Modal>
    </div>
  );
}
function Metric({ label, value }: { label: string; value: number }) {
  return (
    <Card>
      <p className="text-xs uppercase text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-bold">{value}</p>
    </Card>
  );
}
function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs uppercase text-muted-foreground">{label}</p>
      <p className="mt-1 font-semibold">{value}</p>
    </div>
  );
}
