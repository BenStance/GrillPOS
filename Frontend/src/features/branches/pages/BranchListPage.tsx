import { SortableTable } from "@/components/common/SortableTable";
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Building2,
  Eye,
  MapPin,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Star,
  ToggleLeft,
  Warehouse,
} from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { EmptyState } from "@/components/common/EmptyState";
import { LoadingScreen } from "@/components/common/LoadingScreen";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { AutoNumberInput } from "@/features/settings/components/AutoNumberInput";
import { Modal } from "@/components/ui/Modal";
import { Pagination } from "@/components/common/Pagination";
import { useToast } from "@/components/ui/Toast";
import { usePermissions } from "@/hooks/usePermissions";
import { useAuthContext } from "@/features/auth/context/AuthContext";
import { branchesApi } from "../api/branches.api";
type Row = Record<string, any>;
type Mode = "create" | "edit" | "view" | "location" | "location-edit" | null;
const pageSize = 10;
const blank = {
  code: "",
  name: "",
  phone: "",
  email: "",
  address: "",
  city: "",
  region: "",
  timezone: "Africa/Dar_es_Salaam",
  createDefaultLocations: true,
};
const blankLocation = {
  code: "",
  name: "",
  locationType: "STORE",
  description: "",
  isDefault: false,
  allowReceiving: true,
  allowSales: false,
  allowNegativeStock: false,
};
const unwrap = (value: any): Row[] => {
  const data = value?.data ?? value;
  if (Array.isArray(data)) {
    // Nest wraps TypeORM findAndCount() as [rows, total].
    return Array.isArray(data[0]) ? data[0] : data;
  }
  return Array.isArray(data?.items) ? data.items : [];
};
export default function BranchListPage() {
  const { showToast } = useToast();
  const { hasPermission } = usePermissions();
  const { user, refreshProfile } = useAuthContext();
  const canManage = hasPermission("branches.manage");
  const canManageLocations = hasPermission("stock_locations.manage");
  const client = useQueryClient();
  const [mode, setMode] = useState<Mode>(null);
  const [selected, setSelected] = useState<Row | null>(null);
  const [location, setLocation] = useState<Row | null>(null);
  const [form, setForm] = useState<Row>(blank);
  const [locationForm, setLocationForm] = useState<Row>(blankLocation);
  const [status, setStatus] = useState("ALL");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const branches = useQuery({
    queryKey: ["branches"],
    queryFn: ({ signal }) => branchesApi.list({ signal }),
  });
  const detail = useQuery({
    queryKey: ["branch", selected?.id],
    queryFn: ({ signal }) => branchesApi.get(selected!.id, { signal }),
    enabled: mode === "view" && !!selected,
  });
  const locations = useQuery({
    queryKey: ["branch-locations", selected?.id],
    queryFn: ({ signal }) =>
      branchesApi.stockLocationList(selected!.id, { signal }),
    enabled: mode === "view" && !!selected,
  });
  const all = useMemo(() => unwrap(branches.data), [branches.data]);
  const activeBranchCount = all.filter((item) => item.status === "ACTIVE").length;
  const branchLimit = user?.subscription?.plan?.maximumBranches;
  const atBranchLimit = typeof branchLimit === "number" && activeBranchCount >= branchLimit;
  const filtered = useMemo(
    () =>
      all.filter(
        (x) =>
          (status === "ALL" || x.status === status) &&
          [x.name, x.code, x.city, x.region]
            .filter(Boolean)
            .join(" ")
            .toLowerCase()
            .includes(search.toLowerCase()),
      ),
    [all, status, search],
  );
  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const rows = filtered.slice((page - 1) * pageSize, page * pageSize);
  const locationRows = unwrap(locations.data);
  const refresh = () =>
    Promise.all([
      client.invalidateQueries({ queryKey: ["branches"] }),
      client.invalidateQueries({ queryKey: ["branch"] }),
      client.invalidateQueries({ queryKey: ["branch-locations"] }),
    ]);
  const save = useMutation({
    mutationFn: () => {
      // The server assigns the authoritative code when a branch number series
      // is configured. Do not submit an empty/whitespace preview as a code.
      const payload = {
        ...form,
        code: String(form.code ?? "").trim() || undefined,
        name: String(form.name ?? "").trim(),
        phone: String(form.phone ?? "").trim() || undefined,
        email: String(form.email ?? "").trim() || undefined,
        address: String(form.address ?? "").trim() || undefined,
        city: String(form.city ?? "").trim() || undefined,
        region: String(form.region ?? "").trim() || undefined,
        createDefaultLocations: Boolean(form.createDefaultLocations),
      };
      if (selected && mode === "edit") {
        const { createDefaultLocations: _ignored, ...update } = payload;
        return branchesApi.update(selected.id, update);
      }
      return branchesApi.create(payload);
    },
    onSuccess: async () => {
      showToast(selected ? "Branch updated" : "Branch created", "success");
      close();
      await Promise.all([refresh(), refreshProfile().catch(() => undefined)]);
    },
    onError: (e: any) =>
      showToast(e?.message ?? "Could not save branch", "error"),
  });
  const branchAction = useMutation({
    mutationFn: ({ kind, item }: any) =>
      kind === "main"
        ? branchesApi.main(item.id)
        : branchesApi.status(item.id, {
            status: item.status === "ACTIVE" ? "INACTIVE" : "ACTIVE",
          }),
    onSuccess: async () => {
      showToast("Branch updated", "success");
      await Promise.all([refresh(), refreshProfile().catch(() => undefined)]);
    },
    onError: (e: any) =>
      showToast(e?.message ?? "Could not update branch", "error"),
  });
  const saveLocation = useMutation({
    mutationFn: () =>
      mode === "location-edit" && location
        ? branchesApi.stockLocationUpdate(location.id, locationForm)
        : branchesApi.stockLocationCreate(selected!.id, locationForm),
    onSuccess: async () => {
      showToast(
        location ? "Stock location updated" : "Stock location created",
        "success",
      );
      setLocation(null);
      setMode("view");
      await refresh();
    },
    onError: (e: any) =>
      showToast(e?.message ?? "Could not save stock location", "error"),
  });
  const locationAction = useMutation({
    mutationFn: ({ kind, item }: any) =>
      kind === "default"
        ? branchesApi.stockLocationSetDefault(item.id)
        : branchesApi.stockLocationStatus(item.id, {
            status: item.status === "ACTIVE" ? "INACTIVE" : "ACTIVE",
          }),
    onSuccess: async () => {
      showToast("Stock location updated", "success");
      await refresh();
    },
    onError: (e: any) =>
      showToast(e?.message ?? "Could not update stock location", "error"),
  });
  const close = () => {
    setMode(null);
    setSelected(null);
    setLocation(null);
  };
  const open = (next: Mode, item?: Row) => {
    setSelected(item ?? null);
    setForm(
      item ? { ...blank, ...item, createDefaultLocations: false } : blank,
    );
    setMode(next);
  };
  const openLocation = (next: "location" | "location-edit", item?: Row) => {
    setLocation(item ?? null);
    setLocationForm(item ? { ...blankLocation, ...item } : blankLocation);
    setMode(next);
  };
  if (branches.isLoading) return <LoadingScreen text="Loading branches..." />;
  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title="Branches & Stock Locations"
        subtitle="Configure each operating location, its contacts, availability and stock areas."
        icon={<Building2 className="h-6 w-6" />}
        actions={
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => void Promise.all([branches.refetch(), refreshProfile().catch(() => undefined)])}
            >
              <RefreshCw className="h-4 w-4" /> Refresh
            </Button>
            {canManage && (
              <Button disabled={atBranchLimit} onClick={() => open("create")}>
                <Plus className="h-4 w-4" /> New branch
              </Button>
            )}
          </div>
        }
      />
      {canManage && atBranchLimit && (
        <Alert variant="warning">
          Your {user?.subscription?.plan?.name} subscription allows {branchLimit} active {branchLimit === 1 ? "branch" : "branches"}. You have reached this limit.
        </Alert>
      )}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Metric icon={Building2} label="Total branches" value={all.length} />
        <Metric
          icon={ToggleLeft}
          label="Active branches"
          value={typeof branchLimit === "number" ? `${activeBranchCount} / ${branchLimit}` : activeBranchCount}
        />
        <Metric
          icon={Star}
          label="Main branch"
          value={
            all.find((x) => x.isMainBranch || x.is_main_branch)?.name ??
            "Not set"
          }
        />
        <Metric
          icon={Warehouse}
          label="Stock locations"
          value={all.reduce(
            (sum, x) => sum + Number(x.stock_location_count ?? 0),
            0,
          )}
        />
      </div>
      <Card padding="none" className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-border p-4 lg:flex-row">
          <div className="min-w-0 flex-1">
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search branch, code, city or region..."
              leftIcon={<Search className="h-4 w-4" />}
            />
          </div>
          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
            className="h-10 rounded-lg border border-border bg-background px-3 text-sm"
          >
            <option value="ALL">All statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Inactive</option>
          </select>
        </div>
        {!rows.length ? (
          <div className="p-10">
            <EmptyState
              icon={<Building2 className="h-12 w-12" />}
              title="No branches found"
              description="Create a branch to begin configuring your operating locations."
              action={
                canManage && !atBranchLimit
                  ? { label: "Create branch", onClick: () => open("create") }
                  : undefined
              }
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <SortableTable className="w-full min-w-[850px]">
              <thead className="bg-surface-secondary/70 text-left text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-5 py-3.5">Branch</th>
                  <th className="px-5 py-3.5">Location</th>
                  <th className="px-5 py-3.5">Stock areas</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5">Contact</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((item) => (
                  <tr key={item.id} className="hover:bg-surface-secondary/40">
                    <td className="px-5 py-4">
                      <p className="font-semibold">
                        {item.name}{" "}
                        {(item.isMainBranch || item.is_main_branch) && (
                          <Star className="ml-1 inline h-3.5 w-3.5 fill-warning text-warning" />
                        )}
                      </p>
                      <p className="font-mono text-xs text-muted-foreground">
                        {item.code}
                      </p>
                    </td>
                    <td className="px-5 py-4 text-sm">
                      <MapPin className="mr-1 inline h-3.5 w-3.5 text-muted-foreground" />
                      {[item.city, item.region].filter(Boolean).join(", ") ||
                        "—"}
                    </td>
                    <td className="px-5 py-4 text-sm font-semibold">
                      {item.stock_location_count ?? "—"}
                    </td>
                    <td className="px-5 py-4">
                      <Badge value={item.status} />
                    </td>
                    <td className="px-5 py-4 text-sm text-muted-foreground">
                      {item.phone || item.email || "—"}
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex justify-end gap-1.5">
                        <Icon
                          icon={Eye}
                          label="Open workspace"
                          onClick={() => open("view", item)}
                        />
                        {canManage && (
                          <>
                            <Icon
                              icon={Pencil}
                              label="Edit branch"
                              onClick={() => open("edit", item)}
                            />
                            <Icon
                              icon={Star}
                              label="Set main branch"
                              onClick={() =>
                                branchAction.mutate({ kind: "main", item })
                              }
                            />
                            <Icon
                              icon={ToggleLeft}
                              label="Change status"
                              onClick={() =>
                                branchAction.mutate({ kind: "status", item })
                              }
                            />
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
        {filtered.length > pageSize && (
          <div className="flex flex-col gap-3 border-t border-border p-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-muted-foreground">
              Showing {(page - 1) * pageSize + 1}–
              {Math.min(page * pageSize, filtered.length)} of {filtered.length}{" "}
              branches
            </p>
            <Pagination
              currentPage={page}
              totalPages={pages}
              onPageChange={setPage}
            />
          </div>
        )}
      </Card>
      {branches.error && (
        <Alert variant="error">
          {(branches.error as any)?.message ?? "Could not load branches."}
        </Alert>
      )}
      <Modal
        isOpen={mode === "create" || mode === "edit"}
        onClose={close}
        title={mode === "edit" ? "Edit branch" : "Create branch"}
        size="lg"
      >
        <BranchForm
          value={form}
          setValue={setForm}
          create={mode === "create"}
          close={close}
          save={() => save.mutate()}
          pending={save.isPending}
        />
      </Modal>
      <Modal
        isOpen={mode === "view"}
        onClose={close}
        title={"Branch workspace · " + (selected?.name ?? "")}
        size="xl"
      >
        {detail.isLoading ? (
          <LoadingScreen text="Loading branch workspace..." />
        ) : (
          <div className="space-y-5">
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <Small label="Branch code" value={selected?.code ?? "—"} />
              <Small label="Status" value={selected?.status ?? "—"} />
              <Small
                label="Timezone"
                value={selected?.timezone ?? "Africa/Dar_es_Salaam"}
              />
              <Small
                label="Stock locations"
                value={String(locationRows.length)}
              />
            </div>
            <section className="rounded-xl border border-border">
              <div className="border-b border-border bg-surface-secondary px-4 py-3">
                <h3 className="font-bold">Contact & location</h3>
              </div>
              <dl className="grid gap-4 p-4 sm:grid-cols-2">
                <Small label="Address" value={selected?.address ?? "—"} />
                <Small
                  label="City / region"
                  value={
                    [selected?.city, selected?.region]
                      .filter(Boolean)
                      .join(", ") || "—"
                  }
                />
                <Small label="Phone" value={selected?.phone ?? "—"} />
                <Small label="Email" value={selected?.email ?? "—"} />
              </dl>
            </section>
            <section className="overflow-hidden rounded-xl border border-border">
              <div className="flex items-center justify-between border-b border-border bg-surface-secondary px-4 py-3">
                <div>
                  <h3 className="font-bold">Stock locations</h3>
                  <p className="text-xs text-muted-foreground">
                    Receiving, sales and storage permissions are controlled per
                    location.
                  </p>
                </div>
                {canManageLocations && (
                  <Button size="sm" onClick={() => openLocation("location")}>
                    <Plus className="h-4 w-4" /> Add location
                  </Button>
                )}
              </div>
              {locations.isLoading ? (
                <div className="p-6">
                  <LoadingScreen text="Loading stock locations..." />
                </div>
              ) : locationRows.length ? (
                <div className="divide-y divide-border">
                  {locationRows.map((item) => (
                    <div
                      key={item.id}
                      className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div>
                        <p className="font-semibold">
                          {item.name}{" "}
                          {(item.isDefault || item.is_default) && (
                            <span className="ml-2 rounded-full bg-primary/10 px-2 py-0.5 text-xs text-primary">
                              Default
                            </span>
                          )}
                        </p>
                        <p className="font-mono text-xs text-muted-foreground">
                          {item.code} ·{" "}
                          {(
                            item.location_type ??
                            item.locationType ??
                            "STORE"
                          ).replaceAll("_", " ")}
                        </p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {item.allow_receiving || item.allowReceiving
                            ? "Receives stock"
                            : "No receiving"}{" "}
                          ·{" "}
                          {item.allow_sales || item.allowSales
                            ? "Sales enabled"
                            : "No sales"}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Badge value={item.status} />
                        {canManageLocations && (
                          <>
                            <Icon
                              icon={Pencil}
                              label="Edit location"
                              onClick={() =>
                                openLocation("location-edit", item)
                              }
                            />
                            <Icon
                              icon={Star}
                              label="Set default"
                              onClick={() =>
                                locationAction.mutate({ kind: "default", item })
                              }
                            />
                            <Icon
                              icon={ToggleLeft}
                              label="Change status"
                              onClick={() =>
                                locationAction.mutate({ kind: "status", item })
                              }
                            />
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-6">
                  <EmptyState
                    icon={<Warehouse className="h-10 w-10" />}
                    title="No stock locations"
                    description="Add a storage, bar, kitchen or receiving location for this branch."
                  />
                </div>
              )}
            </section>
          </div>
        )}
      </Modal>
      <Modal
        isOpen={mode === "location" || mode === "location-edit"}
        onClose={() => {
          setMode("view");
          setLocation(null);
        }}
        title={
          mode === "location-edit"
            ? "Edit stock location"
            : "Add stock location"
        }
        size="lg"
      >
        <LocationForm
          value={locationForm}
          branchId={selected?.id}
          editing={mode === "location-edit"}
          setValue={setLocationForm}
          close={() => {
            setMode("view");
            setLocation(null);
          }}
          save={() => saveLocation.mutate()}
          pending={saveLocation.isPending}
        />
      </Modal>
    </div>
  );
}
function BranchForm({ value, setValue, create, close, save, pending }: any) {
  const set = (key: string, next: any) => setValue({ ...value, [key]: next });
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <AutoNumberInput
          label="Branch code"
          documentType="BRANCH"
          editing={!create}
          disabled={!create}
          value={value.code}
          onValueChange={(code) => setValue((current: Row) => ({ ...current, code: code.toUpperCase() }))}
        />
        <Input
          label="Branch name"
          value={value.name}
          onChange={(e) => set("name", e.target.value)}
        />
        <Input
          label="Phone"
          value={value.phone ?? ""}
          onChange={(e) => set("phone", e.target.value)}
        />
        <Input
          label="Email"
          value={value.email ?? ""}
          onChange={(e) => set("email", e.target.value)}
        />
        <Input
          label="City"
          value={value.city ?? ""}
          onChange={(e) => set("city", e.target.value)}
        />
        <Input
          label="Region"
          value={value.region ?? ""}
          onChange={(e) => set("region", e.target.value)}
        />
      </div>
      <Input
        label="Address"
        value={value.address ?? ""}
        onChange={(e) => set("address", e.target.value)}
      />
      {create && (
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={!!value.createDefaultLocations}
            onChange={(e) => set("createDefaultLocations", e.target.checked)}
          />{" "}
          Create default stock locations
        </label>
      )}
      <Actions
        close={close}
        save={save}
        pending={pending}
        disabled={!String(value.name ?? "").trim()}
        label="Save branch"
      />
    </div>
  );
}
function LocationForm({ value, setValue, branchId, editing, close, save, pending }: any) {
  const set = (key: string, next: any) => setValue({ ...value, [key]: next });
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <AutoNumberInput
          label="Location code"
          documentType="STOCK_LOCATION"
          branchId={branchId}
          editing={editing}
          value={value.code}
          onValueChange={(code) => setValue((current: Row) => ({ ...current, code: code.toUpperCase() }))}
        />
        <Input
          label="Location name"
          value={value.name}
          onChange={(e) => set("name", e.target.value)}
        />
        <label className="space-y-2 text-sm font-semibold">
          Location type
          <select
            value={value.locationType}
            onChange={(e) => set("locationType", e.target.value)}
            className="mt-1 h-11 w-full rounded-lg border border-border bg-background px-3 font-normal"
          >
            <option value="STORE">Store</option>
            <option value="BAR">Bar</option>
            <option value="KITCHEN">Kitchen</option>
            <option value="RECEIVING">Receiving</option>
            <option value="OTHER">Other</option>
          </select>
        </label>
      </div>
      <Input
        label="Description"
        value={value.description ?? ""}
        onChange={(e) => set("description", e.target.value)}
      />
      <div className="grid gap-2 sm:grid-cols-2">
        {[
          ["isDefault", "Set as default"],
          ["allowReceiving", "Allow receiving"],
          ["allowSales", "Allow sales"],
          ["allowNegativeStock", "Allow negative stock"],
        ].map(([key, text]) => (
          <label
            key={key}
            className="flex items-center gap-2 rounded-lg border border-border p-3 text-sm"
          >
            <input
              type="checkbox"
              checked={!!value[key]}
              onChange={(e) => set(key, e.target.checked)}
            />
            {text}
          </label>
        ))}
      </div>
      <Actions
        close={close}
        save={save}
        pending={pending}
        disabled={!value.code || !value.name}
        label="Save location"
      />
    </div>
  );
}
function Actions({ close, save, pending, disabled, label }: any) {
  return (
    <div className="flex justify-end gap-2 border-t border-border pt-4">
      <Button variant="outline" onClick={close}>
        Cancel
      </Button>
      <Button disabled={pending || disabled} onClick={save}>
        {pending ? "Saving..." : label}
      </Button>
    </div>
  );
}
function Metric({ icon: Icon, label, value }: any) {
  return (
    <Card>
      <div className="flex items-center gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <Icon className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <p className="text-xs text-muted-foreground">{label}</p>
          <p className="truncate text-xl font-bold">{value}</p>
        </div>
      </div>
    </Card>
  );
}
function Badge({ value }: { value?: string }) {
  return (
    <span
      className={
        "inline-flex rounded-full px-2.5 py-1 text-xs font-bold " +
        (value === "ACTIVE"
          ? "bg-success/10 text-success"
          : "bg-surface-secondary text-muted-foreground")
      }
    >
      {value ?? "—"}
    </span>
  );
}
function Small({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
        {label}
      </dt>
      <dd className="mt-1 break-words text-sm font-semibold">{value}</dd>
    </div>
  );
}
function Icon({ icon: IconComponent, label, onClick }: any) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      onClick={onClick}
      className="flex h-9 w-9 items-center justify-center rounded-lg border border-border text-muted-foreground transition hover:bg-surface-secondary hover:text-foreground"
    >
      <IconComponent className="h-4 w-4" />
    </button>
  );
}
