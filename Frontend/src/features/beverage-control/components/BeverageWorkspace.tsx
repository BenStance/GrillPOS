import { SortableTable } from "@/components/common/SortableTable";
import { useMemo, useState } from "react";
import {
  useMutation,
  useQueries,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { Link } from "react-router-dom";
import {
  Activity,
  GlassWater,
  PackageOpen,
  Plus,
  Pencil,
  Power,
  Ruler,
  Scale,
  XCircle,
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
import { useAuth } from "@/hooks/useAuth";
import { usePermissions } from "@/hooks/usePermissions";
import { branchesApi } from "@/features/branches/api/branches.api";
import { productsApi } from "@/features/products/api/products.api";
import { beverageControlApi } from "../api/beverage-control.api";
import { unitsApi } from "@/features/products/api/units.api";
import { unwrapLocations } from "@/features/inventory/components/InventoryFields";
import { menusApi } from "@/features/menus/api/menus.api";
import { menuKeys } from "@/features/menus/api/menus.keys";

type View = "overview" | "open" | "opening" | "pours" | "consumption";
type Mode =
  | "open"
  | "config"
  | "config-edit"
  | "pour"
  | "measure"
  | "usage"
  | "close"
  | null;
type Row = Record<string, any>;

export function BeverageWorkspace({ view = "overview" }: { view?: View }) {
  const { branch, user } = useAuth();
  const { hasPermission } = usePermissions();
  const { showToast } = useToast();
  const client = useQueryClient();
  const branchId = branch?.id ?? user?.branches?.[0]?.id;
  const [mode, setMode] = useState<Mode>(null);
  const [selected, setSelected] = useState<Row | null>(null);
  const [form, setForm] = useState<Record<string, string>>({});
  const [section, setSection] = useState<
    "service" | "stock" | "setup" | "checks" | "history"
  >("service");
  const [search, setSearch] = useState("");
  const menuQuery = useQuery({
    queryKey: menuKeys.list,
    queryFn: ({ signal }) => menusApi.menus({ signal }),
    enabled: mode === "pour" && hasPermission("menus.view"),
  });
  const menus = menuQuery.data?.data ?? [];
  const menuQueries = useQueries({
    queries: menus.map((menu) => ({
      queryKey: menuKeys.items(menu.id),
      queryFn: ({ signal }: { signal: AbortSignal }) =>
        menusApi.items(menu.id, { signal }),
      enabled: mode === "pour",
    })),
  });
  const menuItems = menuQueries.flatMap((query, index) =>
    (query.data?.data ?? [])
      .filter((item) => item.isActive)
      .map((item) => ({ ...item, menuName: menus[index].name })),
  );
  const stock = useQuery({
    queryKey: ["beverage", "stock", branchId],
    queryFn: ({ signal }) => beverageControlApi.stock({ signal }),
    enabled: !!branchId && view === "overview",
  });
  const measurements = useQuery({
    queryKey: ["beverage", "measurements", branchId],
    queryFn: ({ signal }) => beverageControlApi.measurements({ signal }),
    enabled: !!branchId && view === "overview",
  });
  const configs = useQuery({
    queryKey: ["beverage", "configs"],
    queryFn: ({ signal }) => beverageControlApi.configs({ signal }),
  });
  const containers = useQuery({
    queryKey: ["beverage", "open", branchId],
    queryFn: ({ signal }) => beverageControlApi.openList({ signal }),
    enabled: !!branchId,
    refetchInterval: 30_000,
  });
  const consumption = useQuery({
    queryKey: ["beverage", "consumption", branchId],
    queryFn: ({ signal }) => beverageControlApi.consumption({ signal }),
    enabled: !!branchId,
  });
  const products = useQuery({
    queryKey: ["beverage", "products"],
    queryFn: ({ signal }) =>
      productsApi.list({ page: 1, limit: 100, isActive: true }, { signal }),
  });
  const locations = useQuery({
    queryKey: ["beverage", "locations", branchId],
    queryFn: ({ signal }) =>
      branchesApi.stockLocationList(branchId!, { signal }),
    enabled: !!branchId,
  });
  const units = useQuery({
    queryKey: ["beverage", "units"],
    queryFn: ({ signal }) => unitsApi.list({ signal }),
  });
  const beverageProducts = useMemo(
    () =>
      (products.data?.data.data ?? []).filter(
        (p) => p.itemNature === "BEVERAGE" && p.trackInventory,
      ),
    [products.data],
  );
  const activeConfigs = (configs.data?.data ?? []).filter(
    (c) => c.is_active !== false,
  );
  const activeLocations = unwrapLocations(locations.data?.data).filter(
    (location) => !location.status || location.status === "ACTIVE",
  );
  const rows = containers.data?.data ?? [];
  const entries = consumption.data?.data ?? [];
  const openRows = rows.filter((row) => row.status === "OPEN");
  const matches = (row: Row) =>
    [row.product_name, row.container_reference, row.location_name].some(
      (value) =>
        String(value ?? "")
          .toLowerCase()
          .includes(search.toLowerCase()),
    );
  const invalidate = () => client.invalidateQueries({ queryKey: ["beverage"] });
  const action = useMutation({
    mutationFn: async () => {
      if (mode === "config" || mode === "config-edit") {
        const payload = {
          productId: form.productId,
          volumeUnitId:
            form.volumeUnitId ||
            beverageProducts.find((product) => product.id === form.productId)
              ?.baseUnitId,
          containerVolume: Number(form.containerVolume),
          containerType: form.containerType || "BOTTLE",
          controlType: form.controlType || "POUR_CONTROLLED",
          measurementMethod: form.measurementMethod || "EXACT_VOLUME",
          emptyContainerWeight: form.emptyContainerWeight
            ? Number(form.emptyContainerWeight)
            : undefined,
          fullContainerWeight: form.fullContainerWeight
            ? Number(form.fullContainerWeight)
            : undefined,
          liquidDensityGPerMl: form.liquidDensityGPerMl
            ? Number(form.liquidDensityGPerMl)
            : undefined,
          expiryAfterOpeningHours: form.expiryAfterOpeningHours
            ? Number(form.expiryAfterOpeningHours)
            : undefined,
          allowMultipleOpenContainers:
            form.allowMultipleOpenContainers !== "false",
          defaultOpenLocationId: form.stockLocationId || undefined,
        };
        return mode === "config-edit" && selected?.id
          ? beverageControlApi.updateConfig(selected.id, payload)
          : beverageControlApi.createConfig(payload);
      }
      if (mode === "open")
        return beverageControlApi.open({
          productId: form.productId,
          stockLocationId: form.stockLocationId,
          containerReference: form.containerReference || undefined,
          batchNumber: form.batchNumber || undefined,
        });
      if (mode === "pour") {
        const payload = {
          code: form.code,
          name: form.name,
          volume: Number(form.volume),
          volumeUnitId:
            form.volumeUnitId ||
            beverageProducts.find((product) => product.id === form.productId)
              ?.baseUnitId,
          baseVolumeMl: Number(form.baseVolumeMl),
          isDefault: form.isDefault === "true",
          menuItemId: form.menuItemId || null,
        };
        return selected?.id
          ? beverageControlApi.editPour(form.productId, selected.id, payload)
          : beverageControlApi.createPour(form.productId, payload);
      }
      if (mode === "measure")
        return beverageControlApi.measure(selected!.id, {
          measurementMethod:
            form.measurementMethod || selected!.config_method || "EXACT_VOLUME",
          measuredPercentage: form.measuredPercentage
            ? Number(form.measuredPercentage)
            : undefined,
          measuredWeight: form.measuredWeight
            ? Number(form.measuredWeight)
            : undefined,
          actualVolumeMl: form.actualVolumeMl
            ? Number(form.actualVolumeMl)
            : undefined,
          notes: form.notes || undefined,
        });
      if (mode === "close")
        return beverageControlApi.close(selected!.id, {
          status: form.status || "EMPTY",
          reason: form.reason || undefined,
        });
      if (mode === "usage")
        return beverageControlApi.recordUsage(selected!.id, {
          volumeMl: Number(form.volumeMl),
          consumptionType: form.consumptionType || "SPILLAGE",
          reason: form.reason,
        });
    },
    onSuccess: async () => {
      showToast("Beverage control updated", "success");
      close();
      await invalidate();
    },
    onError: (error: any) =>
      showToast(
        error?.message ?? "Could not complete beverage action",
        "error",
      ),
  });
  const configStatus = useMutation({
    mutationFn: (record: Row) =>
      beverageControlApi.setConfigStatus(record.id, {
        isActive: !record.is_active,
      }),
    onSuccess: async () => {
      showToast("Beverage configuration status updated", "success");
      await invalidate();
    },
    onError: (error: any) =>
      showToast(error?.message ?? "Could not update beverage status", "error"),
  });
  const open = (next: Exclude<Mode, null>, record: Row | null = null) => {
    setSelected(record);
    setForm(
      next === "config-edit" && record
        ? {
            productId: record.product_id,
            volumeUnitId: record.volume_unit_id,
            containerVolume: String(record.container_volume ?? ""),
            containerType: record.container_type ?? "BOTTLE",
            controlType: record.control_type ?? "POUR_CONTROLLED",
            measurementMethod: record.measurement_method ?? "EXACT_VOLUME",
            emptyContainerWeight: String(record.empty_container_weight ?? ""),
            fullContainerWeight: String(record.full_container_weight ?? ""),
            liquidDensityGPerMl: String(record.liquid_density_g_per_ml ?? ""),
            expiryAfterOpeningHours: String(
              record.expiry_after_opening_hours ?? "",
            ),
            allowMultipleOpenContainers: String(
              record.allow_multiple_open_containers !== false,
            ),
            stockLocationId: record.default_open_location_id ?? "",
          }
        : next === "pour" && record
          ? {
              productId: record.product_id,
              code: record.code ?? "",
              name: record.name ?? "",
              volume: String(record.volume ?? ""),
              volumeUnitId: record.volume_unit_id ?? "",
              baseVolumeMl: String(record.base_volume_ml ?? ""),
              menuItemId: record.menu_item_id ?? "",
              isDefault: String(record.is_default === true),
            }
          : next === "open" && record
            ? {
                productId: record.product_id,
                stockLocationId: record.stock_location_id,
              }
            : record
              ? { measurementMethod: record.config_method ?? "EXACT_VOLUME" }
              : {},
    );
    setMode(next);
  };
  const close = () => {
    setMode(null);
    setSelected(null);
    setForm({});
  };
  const title =
    view === "open"
      ? "Bottles in Service"
      : view === "pours"
        ? "Pour Sizes"
        : view === "opening"
          ? "Open a Beverage Container"
          : view === "consumption"
            ? "Beverage Consumption"
            : "Beverage Control";
  if (!branchId)
    return (
      <div className="space-y-6">
        <PageHeader title={title} icon={<GlassWater className="h-6 w-6" />} />
        <Card>
          <EmptyState
            icon={<GlassWater className="h-12 w-12" />}
            title="Select a branch"
            description="Choose a branch to manage its beverage controls."
          />
        </Card>
      </div>
    );
  if (
    (configs.isLoading && !configs.data) ||
    (containers.isLoading && !containers.data)
  )
    return <LoadingScreen text="Loading beverage controls..." />;
  const content =
    view === "pours" ? (
      <PourList
        configs={activeConfigs}
        canManage={hasPermission("beverage_control.manage")}
        onCreate={(productId) => open("pour", { product_id: productId })}
        onEdit={(record) => open("pour", record)}
      />
    ) : view === "consumption" ? (
      <ConsumptionList entries={entries} />
    ) : view === "opening" ? null : (
      <ContainerList
        rows={openRows.filter(matches)}
        onMeasure={(row) => open("measure", row)}
        onClose={(row) => open("close", row)}
        canMeasure={hasPermission("beverage_control.measure")}
        canClose={hasPermission("beverage_control.close")}
        canConsume={hasPermission("beverage_control.consume")}
        onUsage={(row) => open("usage", row)}
      />
    );
  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title={title}
        subtitle={`${branch?.name ?? "Selected branch"} · Manage sealed stock, containers, serving sizes and physical checks.`}
        icon={<GlassWater className="h-6 w-6" />}
        actions={
          <div className="flex gap-2">
            {view === "overview" &&
              hasPermission("beverage_control.manage") && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => open("config")}
                >
                  <Plus className="h-4 w-4" />
                  Configure product
                </Button>
              )}
            {view === "overview" && hasPermission("beverage_control.open") && (
              <Button size="sm" onClick={() => open("open")}>
                <PackageOpen className="h-4 w-4" />
                Open container
              </Button>
            )}
            {view === "open" && hasPermission("beverage_control.open") && (
              <Link to="/beverage-control/open">
                <Button size="sm">
                  <PackageOpen className="h-4 w-4" />
                  Open a bottle
                </Button>
              </Link>
            )}
          </div>
        }
      />
      {view === "overview" && (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Metric
            label="Sealed units available"
            value={(stock.data?.data ?? []).reduce(
              (sum, row) => sum + Number(row.sealed_available),
              0,
            )}
          />
          <Metric
            label="Open containers"
            value={rows.filter((row: Row) => row.status === "OPEN").length}
          />
          <Metric
            label="Expected open volume (ml)"
            value={openRows.reduce(
              (sum, row) => sum + Number(row.expected_remaining_volume_ml),
              0,
            )}
          />
          <Metric
            label="Open containers with measured shortage"
            value={
              openRows.filter(
                (row) => Number((row as Row).variance_volume_ml) < 0,
              ).length
            }
          />
        </div>
      )}
      {view === "overview" && (
        <Card className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {(
              [
                ["service", "In service"],
                ["stock", "Sealed stock"],
                ["setup", "Product setup & pours"],
                ["checks", "Measurement history"],
                ["history", "Closed containers"],
              ] as const
            ).map(([id, label]) => (
              <Button
                key={id}
                variant={section === id ? "primary" : "outline"}
                size="sm"
                onClick={() => {
                  setSection(id);
                  setSearch("");
                }}
              >
                {label}
              </Button>
            ))}
            <Link to="/beverage-control/consumption">
              <Button variant="outline" size="sm">
                Consumption log
              </Button>
            </Link>
          </div>
          <Input
            label="Search beverage, reference or location"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </Card>
      )}
      {view === "overview" && section === "setup" && (
        <ConfigurationList
          configs={(configs.data?.data ?? []).filter(matches)}
          canManage={hasPermission("beverage_control.manage")}
          onEdit={(record) => open("config-edit", record)}
          onToggle={(record) => configStatus.mutate(record)}
          pending={configStatus.isPending}
        />
      )}
      {view === "overview" && section === "setup" && (
        <PourList
          configs={activeConfigs.filter(matches)}
          canManage={hasPermission("beverage_control.manage")}
          onCreate={(productId) => open("pour", { product_id: productId })}
          onEdit={(record) => open("pour", record)}
        />
      )}
      {view === "overview" && section === "stock" && (
        <StockTable
          rows={(stock.data?.data ?? []).filter(matches)}
          onOpen={(row) => open("open", row)}
          canOpen={hasPermission("beverage_control.open")}
          loading={stock.isLoading}
        />
      )}
      {view === "overview" && section === "checks" && (
        <MeasurementTable
          rows={(measurements.data?.data ?? []).filter(matches)}
          loading={measurements.isLoading}
        />
      )}
      {view === "overview" && section === "history" && (
        <ClosedTable
          rows={rows.filter((row) => row.status !== "OPEN" && matches(row))}
        />
      )}
      {view === "opening" && (
        <Card className="space-y-5 border-primary/20 bg-primary/5">
          <div>
            <p className="text-lg font-bold text-foreground">
              Simple bottle-opening workflow
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              Opening a container deducts one sealed unit from the selected
              stock location and starts volume tracking.
            </p>
          </div>
          <ol className="grid gap-3 sm:grid-cols-3">
            <Step
              number="1"
              title="Choose the beverage"
              detail="Only an active pour-controlled beverage can be opened."
            />
            <Step
              number="2"
              title="Choose its stock location"
              detail="Select the bar/store location where the sealed unit is held."
            />
            <Step
              number="3"
              title="Identify the bottle"
              detail="Add a reference or batch number when one is available."
            />
          </ol>
          {!activeConfigs.length ? (
            <Alert variant="warning" title="Configure a beverage first">
              {hasPermission("beverage_control.manage") ? (
                <>
                  <span>Configure the product on the </span>
                  <Link
                    className="font-semibold underline"
                    to="/beverage-control"
                  >
                    Beverage Dashboard
                  </Link>
                  <span> before opening stock.</span>
                </>
              ) : (
                "Ask a user with beverage-management permission to configure a beverage product."
              )}
            </Alert>
          ) : (
            <Button onClick={() => open("open")}>
              <PackageOpen className="h-4 w-4" />
              Start bottle opening
            </Button>
          )}
          <p className="text-xs text-muted-foreground">
            After saving, manage remaining volume from the Open Bottles page.
          </p>
        </Card>
      )}
      {(configs.error ||
        containers.error ||
        consumption.error ||
        products.error ||
        locations.error ||
        stock.error ||
        measurements.error) && (
        <Alert variant="error">
          Some beverage data could not be loaded. Refresh the page and try
          again.
        </Alert>
      )}
      {(view !== "overview" || section === "service") && content}
      <BeverageModal
        mode={mode}
        form={form}
        setForm={setForm}
        selected={selected}
        products={beverageProducts.filter(
          (product) =>
            !(configs.data?.data ?? []).some(
              (config) => config.product_id === product.id,
            ) || product.id === selected?.product_id,
        )}
        locations={activeLocations}
        units={units.data?.data ?? []}
        configs={
          mode === "open"
            ? activeConfigs.filter(
                (config) => config.control_type === "POUR_CONTROLLED",
              )
            : activeConfigs
        }
        menuItems={menuItems}
        pending={action.isPending}
        onClose={close}
        onSave={() => action.mutate()}
      />
    </div>
  );
}

function ConfigurationList({
  configs,
  canManage,
  onEdit,
  onToggle,
  pending,
}: {
  configs: Row[];
  canManage: boolean;
  onEdit: (record: Row) => void;
  onToggle: (record: Row) => void;
  pending: boolean;
}) {
  return (
    <Card padding="none" className="overflow-hidden">
      <div className="flex items-center justify-between border-b border-border p-4">
        <div>
          <h2 className="font-semibold">Beverage setup</h2>
          <p className="text-sm text-muted-foreground">
            Bottle size, measurement method and usual stock location.
          </p>
        </div>
      </div>
      {!configs.length ? (
        <div className="p-6">
          <EmptyState
            title="No beverages configured"
            description="Configure a tracked beverage before opening bottles or recording pour sizes."
          />
        </div>
      ) : (
        <div className="overflow-x-auto">
          <SortableTable className="w-full min-w-[720px] text-sm">
            <thead className="bg-surface-secondary text-left text-xs uppercase text-muted-foreground">
              <tr>
                <th className="px-4 py-3">Beverage</th>
                <th className="px-4 py-3">Container</th>
                <th className="px-4 py-3">Measurement</th>
                <th className="px-4 py-3">Status</th>
                {canManage && <th className="px-4 py-3 text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {configs.map((config) => (
                <tr key={config.id}>
                  <td className="px-4 py-3 font-medium">
                    {config.product_name}
                  </td>
                  <td className="px-4 py-3">
                    {config.container_type} · {config.container_volume} ml
                  </td>
                  <td className="px-4 py-3">
                    {String(config.measurement_method).replaceAll("_", " ")}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2.5 py-1 text-xs font-semibold ${config.is_active ? "bg-success/10 text-success" : "bg-surface-secondary text-muted-foreground"}`}
                    >
                      {config.is_active ? "Active" : "Inactive"}
                    </span>
                  </td>
                  {canManage && (
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-2">
                        <Button
                          size="xs"
                          variant="outline"
                          onClick={() => onEdit(config)}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          Edit
                        </Button>
                        <Button
                          size="xs"
                          variant="ghost"
                          disabled={pending}
                          onClick={() => onToggle(config)}
                        >
                          <Power className="h-3.5 w-3.5" />
                          {config.is_active ? "Deactivate" : "Activate"}
                        </Button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </SortableTable>
        </div>
      )}
    </Card>
  );
}

function ContainerList({
  rows,
  onMeasure,
  onClose,
  canMeasure,
  canClose,
  canConsume,
  onUsage,
}: {
  rows: Row[];
  onMeasure: (row: Row) => void;
  onClose: (row: Row) => void;
  canMeasure: boolean;
  canClose: boolean;
  canConsume: boolean;
  onUsage: (row: Row) => void;
}) {
  return (
    <Card padding="none" className="overflow-hidden">
      {!rows.length ? (
        <div className="p-10">
          <EmptyState
            icon={<PackageOpen className="h-12 w-12" />}
            title="No open containers"
            description="Open a configured beverage container to start monitoring its expected volume."
          />
        </div>
      ) : (
        <div className="overflow-x-auto">
          <SortableTable className="w-full min-w-[760px]">
            <thead className="bg-surface-secondary text-left text-xs uppercase text-muted-foreground">
              <tr>
                <th className="px-5 py-3">Beverage</th>
                <th className="px-5 py-3">Reference</th>
                <th className="px-5 py-3 text-right">Expected ml</th>
                <th className="px-5 py-3 text-right">Last check</th>
                <th className="px-5 py-3 text-right">Check variance (ml)</th>
                <th className="px-5 py-3">Opened</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.map((row) => (
                <tr key={row.id}>
                  <td className="px-5 py-4 font-semibold">
                    {row.product_name}
                    <p className="text-xs text-muted-foreground">
                      {row.location_name}
                    </p>
                  </td>
                  <td className="px-5 py-4 font-mono text-sm text-muted-foreground">
                    {row.container_reference || "—"}
                  </td>
                  <td className="px-5 py-4 text-right">
                    {Number(row.expected_remaining_volume_ml).toFixed(1)}
                    <div className="mt-2 h-1.5 rounded-full bg-surface-secondary">
                      <div
                        className="h-full rounded-full bg-primary"
                        style={{
                          width: `${Math.min(100, (100 * Number(row.expected_remaining_volume_ml)) / Math.max(1, Number(row.original_volume_ml)))}%`,
                        }}
                      />
                    </div>
                  </td>
                  <td className="px-5 py-4 text-right">
                    {row.measured_at
                      ? `${Number(row.measured_volume_ml).toFixed(1)} ml`
                      : "Awaiting check"}
                    {row.measured_at && (
                      <p className="text-xs text-muted-foreground">
                        {new Date(row.measured_at).toLocaleString()}
                      </p>
                    )}
                  </td>
                  <td
                    className={`px-5 py-4 text-right ${Number(row.variance_volume_ml) < 0 ? "text-destructive font-semibold" : "text-muted-foreground"}`}
                  >
                    {row.measured_at
                      ? Number(row.variance_volume_ml).toFixed(1)
                      : "—"}
                  </td>
                  <td className="px-5 py-4 text-sm">
                    {new Date(row.opened_at).toLocaleString()}
                    {!!row.expiry_after_opening_hours &&
                      new Date(row.opened_at).getTime() +
                        Number(row.expiry_after_opening_hours) * 3600000 <=
                        Date.now() && (
                        <p className="text-xs font-semibold text-destructive">
                          Expired — check container
                        </p>
                      )}
                  </td>
                  <td className="px-5 py-4">
                    <div className="flex justify-end gap-2">
                      {canConsume && (
                        <Button
                          variant="outline"
                          size="xs"
                          onClick={() => onUsage(row)}
                        >
                          Record usage
                        </Button>
                      )}
                      {canMeasure && (
                        <Button
                          variant="outline"
                          size="xs"
                          onClick={() => onMeasure(row)}
                        >
                          <Scale className="h-3.5 w-3.5" />
                          Measure
                        </Button>
                      )}
                      {canClose && (
                        <Button
                          variant="ghost"
                          size="xs"
                          onClick={() => onClose(row)}
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          Close
                        </Button>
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
  );
}
function StockTable({
  rows,
  onOpen,
  canOpen,
  loading,
}: {
  rows: Row[];
  onOpen: (row: Row) => void;
  canOpen: boolean;
  loading: boolean;
}) {
  if (loading) return <LoadingScreen text="Loading beverage stock..." />;
  return (
    <Card padding="none">
      <div className="p-4">
        <h2 className="font-semibold">Stock by beverage and location</h2>
        <p className="text-sm text-muted-foreground">
          Available sealed units and the expected volume of containers already
          in service.
        </p>
      </div>
      {!rows.length ? (
        <EmptyState
          title="No beverage stock recorded"
          description="Post receipts or transfers into this branch and configure beverage products."
        />
      ) : (
        <div className="overflow-x-auto">
          <SortableTable className="w-full min-w-[700px] text-sm">
            <thead className="bg-surface-secondary text-left">
              <tr>
                <th className="p-3">Beverage</th>
                <th className="p-3">Location</th>
                <th className="p-3">Container (ml)</th>
                <th className="p-3">Sealed available</th>
                <th className="p-3">Open containers</th>
                <th className="p-3">Expected open ml</th>
                <th className="p-3">Reserved ml</th>
                <th className="p-3">Free ml</th>
                <th className="p-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.map((row) => (
                <tr key={`${row.product_id}-${row.stock_location_id}`}>
                  <td className="p-3 font-medium">{row.product_name}</td>
                  <td className="p-3">{row.location_name}</td>
                  <td className="p-3">
                    {Number(row.container_volume).toLocaleString()}
                  </td>
                  <td className="p-3">
                    {Number(row.sealed_available).toLocaleString()}
                  </td>
                  <td className="p-3">{Number(row.open_count)}</td>
                  <td className="p-3">
                    {Number(row.expected_ml).toLocaleString()}
                  </td>
                  <td className="p-3">
                    {Number(row.reserved_ml).toLocaleString()}
                  </td>
                  <td className="p-3">
                    {Math.max(
                      0,
                      Number(row.expected_ml) - Number(row.reserved_ml),
                    ).toLocaleString()}
                  </td>
                  <td className="p-3">
                    {canOpen && row.control_type === "POUR_CONTROLLED" && (
                      <Button
                        size="xs"
                        variant="outline"
                        disabled={Number(row.sealed_available) < 1}
                        onClick={() => onOpen(row)}
                      >
                        Open container
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </SortableTable>
        </div>
      )}
    </Card>
  );
}
function MeasurementTable({
  rows,
  loading,
}: {
  rows: Row[];
  loading: boolean;
}) {
  if (loading) return <LoadingScreen text="Loading measurement history..." />;
  return (
    <Card padding="none">
      <div className="p-4">
        <h2 className="font-semibold">Physical measurements</h2>
        <p className="text-sm text-muted-foreground">
          Compare actual remaining volume with expected volume at the time of
          each check. Negative variance indicates a shortage.
        </p>
      </div>
      {!rows.length ? (
        <EmptyState
          title="No measurements yet"
          description="Measure an open container during a shift or at closing."
        />
      ) : (
        <div className="overflow-x-auto">
          <SortableTable className="w-full min-w-[850px] text-sm">
            <thead className="bg-surface-secondary text-left">
              <tr>
                <th className="p-3">Checked</th>
                <th className="p-3">Beverage / reference</th>
                <th className="p-3">Location</th>
                <th className="p-3">Expected ml</th>
                <th className="p-3">Actual ml</th>
                <th className="p-3">Variance ml</th>
                <th className="p-3">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.map((row) => (
                <tr key={row.id}>
                  <td className="p-3">
                    {new Date(row.measured_at).toLocaleString()}
                  </td>
                  <td className="p-3 font-medium">
                    {row.product_name}
                    <p className="text-xs text-muted-foreground">
                      {row.container_reference}
                    </p>
                  </td>
                  <td className="p-3">{row.location_name}</td>
                  <td className="p-3">
                    {Number(row.expected_volume_ml).toFixed(1)}
                  </td>
                  <td className="p-3">
                    {Number(row.actual_volume_ml).toFixed(1)}
                  </td>
                  <td
                    className={`p-3 font-semibold ${Number(row.variance_volume_ml) < 0 ? "text-destructive" : "text-success"}`}
                  >
                    {Number(row.variance_volume_ml).toFixed(1)}
                  </td>
                  <td className="p-3">{row.notes || "—"}</td>
                </tr>
              ))}
            </tbody>
          </SortableTable>
        </div>
      )}
    </Card>
  );
}
function ClosedTable({ rows }: { rows: Row[] }) {
  return (
    <Card padding="none">
      <div className="p-4">
        <h2 className="font-semibold">Completed containers</h2>
      </div>
      {!rows.length ? (
        <EmptyState title="No completed containers" />
      ) : (
        <div className="overflow-x-auto">
          <SortableTable className="w-full min-w-[700px] text-sm">
            <thead className="bg-surface-secondary text-left">
              <tr>
                <th className="p-3">Beverage</th>
                <th className="p-3">Reference</th>
                <th className="p-3">Location</th>
                <th className="p-3">Status</th>
                <th className="p-3">Opened</th>
                <th className="p-3">Closed</th>
                <th className="p-3">Reason</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.map((row) => (
                <tr key={row.id}>
                  <td className="p-3 font-medium">{row.product_name}</td>
                  <td className="p-3">{row.container_reference}</td>
                  <td className="p-3">{row.location_name}</td>
                  <td className="p-3">{row.status}</td>
                  <td className="p-3">
                    {new Date(row.opened_at).toLocaleString()}
                  </td>
                  <td className="p-3">
                    {row.closed_at
                      ? new Date(row.closed_at).toLocaleString()
                      : "—"}
                  </td>
                  <td className="p-3">{row.close_reason || "—"}</td>
                </tr>
              ))}
            </tbody>
          </SortableTable>
        </div>
      )}
    </Card>
  );
}
function PourList({
  configs,
  onCreate,
  onEdit,
  canManage,
}: {
  configs: Row[];
  onCreate: (productId: string) => void;
  onEdit: (row: Row) => void;
  canManage: boolean;
}) {
  return (
    <Card>
      {!configs.length ? (
        <EmptyState
          icon={<Ruler className="h-12 w-12" />}
          title="Configure a beverage first"
          description="Pour sizes belong to a configured beverage product."
        />
      ) : (
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">
            Choose a beverage below to see its serving sizes. Add the glass or
            measure size staff use at the bar.
          </p>
          <div className="grid gap-3 lg:grid-cols-2">
            {configs.map((config) => (
              <div
                key={config.id}
                className="rounded-xl border border-border p-4"
              >
                <div className="mb-3 flex items-center justify-between gap-3">
                  <h3 className="font-semibold">{config.product_name}</h3>
                  {canManage && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => onCreate(config.product_id)}
                    >
                      <Plus className="h-4 w-4" />
                      Add size
                    </Button>
                  )}
                </div>
                <PourSizesList
                  productId={config.product_id}
                  canManage={canManage}
                  onEdit={onEdit}
                />
              </div>
            ))}
          </div>
        </div>
      )}
    </Card>
  );
}

function PourSizesList({
  productId,
  canManage,
  onEdit,
}: {
  productId: string;
  canManage: boolean;
  onEdit: (row: Row) => void;
}) {
  const client = useQueryClient();
  const { showToast } = useToast();
  const statusMutation = useMutation({
    mutationFn: (pour: Row) =>
      beverageControlApi.pourStatus(productId, pour.id, {
        isActive: !pour.is_active,
      }),
    onSuccess: () =>
      client.invalidateQueries({ queryKey: ["beverage", "pours", productId] }),
    onError: (error: any) =>
      showToast(error.message ?? "Could not update serving size", "error"),
  });
  const query = useQuery({
    queryKey: ["beverage", "pours", productId],
    queryFn: ({ signal }) => beverageControlApi.pours(productId, { signal }),
    enabled: !!productId,
  });
  const pours = query.data?.data ?? [];
  if (query.isLoading)
    return (
      <p className="text-sm text-muted-foreground">Loading serving sizes…</p>
    );
  if (query.isError)
    return (
      <p className="text-sm text-destructive">
        Could not load serving sizes. Refresh and try again.
      </p>
    );
  if (!pours.length)
    return (
      <p className="text-sm text-muted-foreground">
        No serving sizes added yet.
      </p>
    );
  return (
    <ul className="divide-y divide-border">
      {pours.map((pour) => (
        <li
          key={pour.id}
          className="flex items-center justify-between gap-3 py-2 text-sm"
        >
          <span className="font-medium">
            {pour.name}{" "}
            <span className="text-muted-foreground">({pour.code})</span>
            {pour.menu_item_name && (
              <p className="text-xs text-muted-foreground">
                POS: {pour.menu_item_name}
              </p>
            )}
          </span>
          <span className="text-right text-muted-foreground">
            {pour.volume} · {pour.base_volume_ml} ml
            {pour.is_active ? "" : " · Inactive"}
          </span>
          {canManage && (
            <div className="flex flex-wrap justify-end gap-1">
              <Button size="xs" variant="outline" onClick={() => onEdit(pour)}>
                Edit
              </Button>
              <Button
                size="xs"
                variant="ghost"
                disabled={statusMutation.isPending}
                onClick={() => statusMutation.mutate(pour)}
              >
                {pour.is_active ? "Deactivate" : "Activate"}
              </Button>
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}

function Step({
  number,
  title,
  detail,
}: {
  number: string;
  title: string;
  detail: string;
}) {
  return (
    <li className="rounded-xl border border-border bg-surface p-4">
      <span className="text-xs font-bold text-primary">STEP {number}</span>
      <p className="mt-1 font-semibold">{title}</p>
      <p className="mt-1 text-sm text-muted-foreground">{detail}</p>
    </li>
  );
}

function ConsumptionList({ entries }: { entries: Row[] }) {
  const [type, setType] = useState("");
  const [search, setSearch] = useState("");
  const visible = entries.filter(
    (entry) =>
      (!type || entry.consumption_type === type) &&
      [entry.product_name, entry.container_reference, entry.location_name].some(
        (value) =>
          String(value ?? "")
            .toLowerCase()
            .includes(search.toLowerCase()),
      ),
  );
  return (
    <Card padding="none" className="overflow-hidden">
      <div className="space-y-3 p-4">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">Latest 200 consumption entries</h2>
          <Link
            to="/beverage-control"
            className="text-sm font-medium text-primary"
          >
            Return to beverage control
          </Link>
        </div>
        <p className="text-sm text-muted-foreground">Sales volume follows configured serving sizes. Actual physical checks and their variance are available in Measurement history.</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <Input
            label="Search beverage, location or bottle"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <Select
            label="Usage type"
            value={type}
            onChange={setType}
            options={[
              "SALE",
              "COMPLIMENTARY",
              "SPILLAGE",
              "TASTING",
              "ADJUSTMENT",
            ].map((value) => ({ value, label: value.replaceAll("_", " ") }))}
          />
        </div>
        <p className="text-sm text-muted-foreground">
          {visible.length} entries ·{" "}
          {visible
            .reduce(
              (sum, entry) => sum + Number(entry.actual_volume_ml ?? 0),
              0,
            )
            .toLocaleString()}{" "}
          ml recorded
        </p>
      </div>
      {!visible.length ? (
        <div className="p-10">
          <EmptyState
            icon={<Activity className="h-12 w-12" />}
            title="No beverage consumption"
            description="Sales, measured adjustments and other consumption entries will appear here."
          />
        </div>
      ) : (
        <div className="overflow-x-auto">
          <SortableTable className="w-full min-w-[700px]">
            <thead className="bg-surface-secondary text-left text-xs uppercase text-muted-foreground">
              <tr>
                <th className="px-5 py-3">Consumed</th>
                <th className="px-5 py-3">Beverage / container</th>
                <th className="px-5 py-3">Location</th>
                <th className="px-5 py-3">Type</th>
                <th className="px-5 py-3 text-right">Expected ml</th>
                <th className="px-5 py-3 text-right">Recorded ml</th>
                <th className="px-5 py-3 text-right">Cost</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {visible.map((entry) => (
                <tr key={entry.id}>
                  <td className="px-5 py-4 text-sm">
                    {new Date(entry.consumed_at).toLocaleString()}
                  </td>
                  <td className="px-5 py-4 font-medium">
                    {entry.product_name}
                    <p className="text-xs text-muted-foreground">
                      {entry.container_reference}
                    </p>
                  </td>
                  <td className="px-5 py-4 text-sm">{entry.location_name}</td>
                  <td className="px-5 py-4 font-medium">
                    {entry.consumption_type}
                  </td>
                  <td className="px-5 py-4 text-right">
                    {Number(entry.expected_volume_ml).toFixed(1)}
                  </td>
                  <td className="px-5 py-4 text-right">
                    {Number(entry.actual_volume_ml).toFixed(1)}
                  </td>
                  <td className="px-5 py-4 text-right">
                    {Number(entry.cost_amount).toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </SortableTable>
        </div>
      )}
    </Card>
  );
}
function BeverageModal({
  mode,
  form,
  setForm,
  selected,
  products,
  locations,
  units,
  configs,
  menuItems,
  pending,
  onClose,
  onSave,
}: any) {
  const set = (key: string, value: string) =>
    setForm((old: any) => ({ ...old, [key]: value }));
  const volumeUnits = units.filter((unit: Row) => unit.unitType === "VOLUME");
  const fields =
    mode === "open" ? (
      <>
        <Select
          label="Beverage to open"
          value={form.productId ?? ""}
          onChange={(v: string) =>
            setForm((old: any) => ({
              ...old,
              productId: v,
              stockLocationId:
                locations.find(
                  (l: Row) =>
                    l.id ===
                    configs.find((c: Row) => c.product_id === v)
                      ?.default_open_location_id,
                )?.id ?? "",
            }))
          }
          options={configs.map((c: Row) => ({
            value: c.product_id,
            label: c.product_name,
          }))}
        />
        <Select
          label="Stock location"
          value={form.stockLocationId ?? ""}
          onChange={(v: string) => set("stockLocationId", v)}
          options={locations.map((l: Row) => ({ value: l.id, label: l.name }))}
        />
        <Input
          label="Bottle label / reference (optional)"
          value={form.containerReference ?? ""}
          onChange={(e) => set("containerReference", e.target.value)}
        />
        <Input
          label="Batch number (optional)"
          value={form.batchNumber ?? ""}
          onChange={(e) => set("batchNumber", e.target.value)}
        />
        <Alert variant="info">
          Saving this will deduct one sealed unit from the selected location.
        </Alert>
      </>
    ) : mode === "config" || mode === "config-edit" ? (
      <>
        <Select
          label="Beverage product"
          disabled={!!selected?.id}
          value={form.productId ?? ""}
          onChange={(v: string) => set("productId", v)}
          options={products.map((p: Row) => ({ value: p.id, label: p.name }))}
        />
        <Select
          label="Volume unit"
          value={form.volumeUnitId ?? ""}
          onChange={(v: string) => set("volumeUnitId", v)}
          options={volumeUnits.map((u: Row) => ({
            value: u.id,
            label: `${u.name} (${u.symbol})`,
          }))}
        />
        <Input
          label="Container volume in millilitres (ml)"
          type="number"
          min="1"
          step="1"
          value={form.containerVolume ?? ""}
          onChange={(e) => set("containerVolume", e.target.value)}
          helper="For example, enter 750 for a 750 ml bottle."
        />
        <Select
          label="Container type"
          value={form.containerType ?? "BOTTLE"}
          onChange={(v: string) => set("containerType", v)}
          options={[
            { value: "BOTTLE", label: "Bottle" },
            { value: "KEG", label: "Keg" },
            { value: "CASK", label: "Cask" },
            { value: "OTHER", label: "Other" },
          ]}
        />
        <Select
          label="Control mode"
          value={form.controlType ?? "POUR_CONTROLLED"}
          onChange={(v: string) => set("controlType", v)}
          options={[
            {
              value: "POUR_CONTROLLED",
              label: "Pour-controlled (track remaining ml)",
            },
            { value: "SEALED_ONLY", label: "Sealed stock only" },
          ]}
        />
        <Select
          label="Multiple open containers at a location"
          value={form.allowMultipleOpenContainers ?? "true"}
          onChange={(v: string) => set("allowMultipleOpenContainers", v)}
          options={[
            { value: "true", label: "Allow multiple" },
            { value: "false", label: "Finish one before opening another" },
          ]}
        />
        <Select
          label="How will remaining volume be checked?"
          value={form.measurementMethod ?? "EXACT_VOLUME"}
          onChange={(v: string) => set("measurementMethod", v)}
          options={[
            { value: "EXACT_VOLUME", label: "Enter measured volume (ml)" },
            {
              value: "PERCENTAGE_ESTIMATE",
              label: "Estimate percentage remaining",
            },
            { value: "WEIGHT_BASED", label: "Weigh the container" },
          ]}
        />
        {form.measurementMethod === "WEIGHT_BASED" && (
          <>
            <Input
              label="Empty container weight (g)"
              type="number"
              min="0"
              step="0.01"
              value={form.emptyContainerWeight ?? ""}
              onChange={(e) => set("emptyContainerWeight", e.target.value)}
            />
            <Input
              label="Full container weight (g)"
              type="number"
              min="0.01"
              step="0.01"
              value={form.fullContainerWeight ?? ""}
              onChange={(e) => set("fullContainerWeight", e.target.value)}
            />
            <Input
              label="Liquid density (g/ml)"
              type="number"
              min="0.000001"
              step="0.000001"
              value={form.liquidDensityGPerMl ?? ""}
              onChange={(e) => set("liquidDensityGPerMl", e.target.value)}
            />
          </>
        )}
        <Select
          label="Usual opening location (optional)"
          value={form.stockLocationId ?? ""}
          onChange={(v: string) => set("stockLocationId", v)}
          options={locations.map((l: Row) => ({ value: l.id, label: l.name }))}
        />
        <Input
          label="Hours before opened container expires (optional)"
          type="number"
          min="1"
          step="1"
          value={form.expiryAfterOpeningHours ?? ""}
          onChange={(e) => set("expiryAfterOpeningHours", e.target.value)}
        />
      </>
    ) : mode === "pour" ? (
      <>
        <Select
          label="Beverage product"
          disabled={!!selected?.id}
          value={form.productId ?? ""}
          onChange={(v: string) => set("productId", v)}
          options={configs.map((c: Row) => ({
            value: c.product_id,
            label: c.product_name,
          }))}
        />
        <Input
          label="Short code"
          disabled={!!selected?.id}
          value={form.code ?? ""}
          onChange={(e) => set("code", e.target.value.toUpperCase())}
          placeholder="e.g. SGL"
        />
        <Input
          label="Display name"
          value={form.name ?? ""}
          onChange={(e) => set("name", e.target.value)}
          placeholder="e.g. Single measure"
        />
        <div className="grid gap-3 sm:grid-cols-2">
          <Input
            label="Serving volume"
            type="number"
            min="0.01"
            step="0.01"
            value={form.volume ?? ""}
            onChange={(e) => set("volume", e.target.value)}
          />
          <Select
            label="Volume unit"
            value={form.volumeUnitId ?? ""}
            onChange={(v: string) => set("volumeUnitId", v)}
            options={volumeUnits.map((u: Row) => ({
              value: u.id,
              label: `${u.name} (${u.symbol})`,
            }))}
          />
        </div>
        <Input
          label="Equivalent volume in ml"
          type="number"
          min="0.01"
          step="0.01"
          value={form.baseVolumeMl ?? ""}
          onChange={(e) => set("baseVolumeMl", e.target.value)}
          helper="For a 30 ml serving, enter 30."
        />
        <Select
          label="Link to POS menu item (optional)"
          value={form.menuItemId ?? ""}
          onChange={(v: string) => set("menuItemId", v)}
          options={(menuItems ?? []).map((item: Row) => ({
            value: item.id,
            label: `${item.displayName} (${item.menuName})`,
          }))}
        />
        <p className="text-xs text-muted-foreground">
          A linked item without an active recipe reserves this serving volume
          when ordered and records consumption when the paid tab closes.
        </p>
      </>
    ) : mode === "measure" ? (
      <>
        <p className="rounded-lg bg-surface-secondary p-3 text-sm">
          Expected remaining volume:{" "}
          <strong>
            {Number(selected?.expected_remaining_volume_ml ?? 0).toFixed(1)} ml
          </strong>
        </p>
        <Select
          label="Measurement method"
          value={
            form.measurementMethod ?? selected?.config_method ?? "EXACT_VOLUME"
          }
          onChange={(v: string) => set("measurementMethod", v)}
          options={[
            { value: "EXACT_VOLUME", label: "Measure exact volume" },
            { value: "PERCENTAGE_ESTIMATE", label: "Estimate percentage" },
            { value: "WEIGHT_BASED", label: "Measure by weight" },
          ]}
        />
        {(form.measurementMethod ??
          selected?.config_method ??
          "EXACT_VOLUME") === "EXACT_VOLUME" && (
          <Input
            label="Volume remaining (ml)"
            type="number"
            min="0"
            max={selected?.original_volume_ml}
            step="0.1"
            value={form.actualVolumeMl ?? ""}
            onChange={(e) => set("actualVolumeMl", e.target.value)}
          />
        )}
        {(form.measurementMethod ?? selected?.config_method) ===
          "PERCENTAGE_ESTIMATE" && (
          <Input
            label="Percentage remaining"
            type="number"
            min="0"
            max="100"
            step="1"
            value={form.measuredPercentage ?? ""}
            onChange={(e) => set("measuredPercentage", e.target.value)}
          />
        )}
        {(form.measurementMethod ?? selected?.config_method) ===
          "WEIGHT_BASED" && (
          <Input
            label="Measured weight (g)"
            type="number"
            min="0"
            step="0.01"
            value={form.measuredWeight ?? ""}
            onChange={(e) => set("measuredWeight", e.target.value)}
          />
        )}
        <Input
          label="Notes (optional)"
          value={form.notes ?? ""}
          onChange={(e) => set("notes", e.target.value)}
        />
      </>
    ) : mode === "usage" ? (
      <>
        <p className="text-sm text-muted-foreground">
          {selected?.product_name} · {selected?.container_reference} ·{" "}
          {Number(selected?.expected_remaining_volume_ml ?? 0).toFixed(1)} ml
          expected remaining
        </p>
        <Select
          label="Usage type"
          value={form.consumptionType ?? "SPILLAGE"}
          onChange={(v: string) => set("consumptionType", v)}
          options={[
            { value: "SPILLAGE", label: "Spillage / waste" },
            { value: "TASTING", label: "Tasting" },
            { value: "COMPLIMENTARY", label: "Complimentary drink" },
          ]}
        />
        <Input
          label="Volume used (ml)"
          type="number"
          min="0.1"
          step="0.1"
          max={selected?.expected_remaining_volume_ml}
          value={form.volumeMl ?? ""}
          onChange={(e) => set("volumeMl", e.target.value)}
        />
        <Input
          label="Reason (required)"
          value={form.reason ?? ""}
          onChange={(e) => set("reason", e.target.value)}
        />
        <Alert variant="info">
          Record non-sale usage here. Drinks already entered in POS must not be
          recorded again.
        </Alert>
      </>
    ) : mode === "close" ? (
      <>
        <Select
          label="Closing status"
          value={form.status ?? "EMPTY"}
          onChange={(v: string) => set("status", v)}
          options={[
            { value: "EMPTY", label: "Empty" },
            { value: "DISCARDED", label: "Discarded / spoiled" },
          ]}
        />
        <Input
          label="Reason for closing (required)"
          value={form.reason ?? ""}
          onChange={(e) => set("reason", e.target.value)}
          placeholder="Explain why this container is being closed"
        />
      </>
    ) : null;
  const method =
    form.measurementMethod ?? selected?.config_method ?? "EXACT_VOLUME";
  const canSave =
    mode === "open"
      ? !!form.productId && !!form.stockLocationId
      : mode === "config" || mode === "config-edit"
        ? !!form.productId &&
          !!form.volumeUnitId &&
          Number(form.containerVolume) > 0 &&
          (method !== "WEIGHT_BASED" ||
            (Number(form.fullContainerWeight) >
              Number(form.emptyContainerWeight) &&
              Number(form.liquidDensityGPerMl) > 0))
        : mode === "pour"
          ? !!form.productId &&
            !!form.code?.trim() &&
            !!form.name?.trim() &&
            Number(form.volume) > 0 &&
            !!form.volumeUnitId &&
            Number(form.baseVolumeMl) > 0
          : mode === "measure"
            ? method === "EXACT_VOLUME"
              ? !!form.actualVolumeMl?.trim() &&
                Number(form.actualVolumeMl) >= 0 &&
                Number(form.actualVolumeMl) <=
                  Number(selected?.original_volume_ml)
              : method === "PERCENTAGE_ESTIMATE"
                ? !!form.measuredPercentage?.trim() &&
                  Number(form.measuredPercentage) >= 0 &&
                  Number(form.measuredPercentage) <= 100
                : !!form.measuredWeight?.trim() &&
                  Number(form.measuredWeight) >= 0
            : mode === "usage"
              ? Number(form.volumeMl) > 0 &&
                Number(form.volumeMl) <=
                  Number(selected?.expected_remaining_volume_ml) &&
                !!form.reason?.trim()
              : mode === "close"
                ? !!form.reason?.trim() &&
                  (form.status === "DISCARDED" ||
                    Number(selected?.expected_remaining_volume_ml) === 0)
                : false;
  return (
    <Modal
      isOpen={!!mode}
      onClose={onClose}
      title={
        mode === "open"
          ? "Open beverage container"
          : mode === "config-edit"
            ? "Edit beverage setup"
            : mode === "config"
              ? "Configure beverage product"
              : mode === "pour"
                ? selected?.id
                  ? "Edit pour size"
                  : "Add pour size"
                : mode === "measure"
                  ? `Measure ${selected?.product_name ?? "container"}`
                  : mode === "usage"
                    ? "Record non-sale usage"
                    : "Close container"
      }
      size="lg"
    >
      <div className="space-y-4">
        {mode === "open" && (
          <Alert variant="info">
            Opening deducts one sealed unit from stock. Confirm the product and
            location before continuing.
          </Alert>
        )}
        {fields}
        {mode === "close" &&
          Number(selected?.expected_remaining_volume_ml) > 0 && (
            <Alert variant="warning">
              Remaining volume must be recorded as usage or discarded.
              Discarding records the remaining expected volume as waste.
            </Alert>
          )}
        <div className="flex justify-end gap-2 border-t border-border pt-4">
          <Button variant="outline" onClick={onClose} disabled={pending}>
            Cancel
          </Button>
          <Button
            isLoading={pending}
            disabled={!canSave || pending}
            onClick={onSave}
          >
            {mode === "open"
              ? "Open container"
              : mode === "close"
                ? "Close container"
                : mode === "config-edit"
                  ? "Save setup"
                  : "Save"}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
function Select({ label, value, onChange, options, disabled }: any) {
  return (
    <label className="block space-y-1.5">
      <span className="text-sm font-medium">{label}</span>
      <select
        className="h-11 w-full rounded-md border border-border bg-background px-3"
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
      >
        <option value="">Select {label.toLowerCase()}</option>
        {options.map((option: any) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}
function Metric({ label, value }: { label: string; value: number }) {
  return (
    <Card>
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-bold">{value.toLocaleString()}</p>
    </Card>
  );
}
