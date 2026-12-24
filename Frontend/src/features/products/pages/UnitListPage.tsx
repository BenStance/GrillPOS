import { SortableTable } from "@/components/common/SortableTable";
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus, Ruler, Search } from "lucide-react";
import { EmptyState } from "@/components/common/EmptyState";
import { LoadingScreen } from "@/components/common/LoadingScreen";
import { PageHeader } from "@/components/common/PageHeader";
import { Button, IconButton } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { AutoNumberInput } from "@/features/settings/components/AutoNumberInput";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { usePermissions } from "@/hooks/usePermissions";
import { productKeys } from "../api/products.keys";
import { unitsApi } from "../api/units.api";
import type { UnitInput, UnitOfMeasure, UnitType } from "../products.types";
export default function UnitListPage() {
  const { hasPermission } = usePermissions();
  const canManage = hasPermission("units.manage");
  const client = useQueryClient();
  const { showToast } = useToast();
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<UnitOfMeasure | "new" | null>(null);
  const query = useQuery({
    queryKey: productKeys.units,
    queryFn: () => unitsApi.list(),
  });
  const units = query.data?.data ?? [];
  const visible = useMemo(
    () =>
      units.filter((x) =>
        `${x.name} ${x.code} ${x.symbol}`
          .toLowerCase()
          .includes(search.toLowerCase()),
      ),
    [search, units],
  );
  const save = useMutation({
    mutationFn: (input: UnitInput) =>
      editing === "new"
        ? unitsApi.create(input)
        : unitsApi.update((editing as UnitOfMeasure).id, input),
    onSuccess: () => {
      showToast("Unit saved", "success");
      setEditing(null);
      void client.invalidateQueries({ queryKey: productKeys.units });
    },
    onError: (e: Error) => showToast(e.message, "error"),
  });
  if (query.isLoading) return <LoadingScreen text="Loading units..." />;
  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title="Units of Measure"
        subtitle="Configure count, weight and volume units used across GrillQ."
        icon={<Ruler className="h-6 w-6" />}
        actions={
          canManage ? (
            <Button size="sm" onClick={() => setEditing("new")}>
              <Plus className="h-4 w-4" />
              Add Unit
            </Button>
          ) : undefined
        }
      />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Metric label="All units" value={units.length} />
        <Metric
          label="Count"
          value={units.filter((x) => x.unitType === "COUNT").length}
        />
        <Metric
          label="Weight"
          value={units.filter((x) => x.unitType === "WEIGHT").length}
        />
        <Metric
          label="Volume"
          value={units.filter((x) => x.unitType === "VOLUME").length}
        />
      </div>
      <Card padding="none">
        <div className="p-4">
          <Input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search units..."
            leftIcon={<Search className="h-4 w-4" />}
          />
        </div>
        {!visible.length ? (
          <div className="p-8">
            <EmptyState
              title="No units found"
              description="Create a unit or adjust your search."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <SortableTable className="w-full min-w-[680px]">
              <thead className="bg-surface-secondary text-left text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-5 py-3">Unit</th>
                  <th className="px-5 py-3">Symbol</th>
                  <th className="px-5 py-3">Type</th>
                  <th className="px-5 py-3">Precision</th>
                  <th className="px-5 py-3">Scope</th>
                  <th className="px-5 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {visible.map((unit) => (
                  <tr key={unit.id}>
                    <td className="px-5 py-4">
                      <p className="font-semibold">{unit.name}</p>
                      <p className="font-mono text-xs text-muted-foreground">
                        {unit.code}
                      </p>
                    </td>
                    <td className="px-5 py-4 font-semibold">{unit.symbol}</td>
                    <td className="px-5 py-4 text-sm capitalize">
                      {unit.unitType.toLowerCase()}
                    </td>
                    <td className="px-5 py-4 text-sm">
                      {unit.decimalPrecision}
                    </td>
                    <td className="px-5 py-4">
                      <span className="rounded-full bg-surface-secondary px-2 py-1 text-xs">
                        {unit.isSystemUnit ? "System" : "Business"}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-right">
                      {canManage && !unit.isSystemUnit && (
                        <IconButton
                          title="Edit"
                          onClick={() => setEditing(unit)}
                        >
                          <Pencil className="h-4 w-4" />
                        </IconButton>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </SortableTable>
          </div>
        )}
      </Card>
      <Modal
        isOpen={!!editing}
        onClose={() => setEditing(null)}
        title={editing === "new" ? "Add Unit" : "Edit Unit"}
        size="lg"
      >
        {editing && (
          <UnitForm
            key={editing === "new" ? "new" : editing.id}
            unit={editing === "new" ? undefined : editing}
            busy={save.isPending}
            onCancel={() => setEditing(null)}
            onSubmit={(value) => save.mutate(value)}
          />
        )}
      </Modal>
    </div>
  );
}
function UnitForm({
  unit,
  busy,
  onCancel,
  onSubmit,
}: {
  unit?: UnitOfMeasure;
  busy: boolean;
  onCancel: () => void;
  onSubmit: (v: UnitInput) => void;
}) {
  const [value, setValue] = useState<UnitInput>({
    code: unit?.code ?? "",
    name: unit?.name ?? "",
    symbol: unit?.symbol ?? "",
    unitType: unit?.unitType ?? "COUNT",
    decimalPrecision: unit?.decimalPrecision ?? 4,
  });
  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <AutoNumberInput
          label="Code"
          documentType="UNIT_OF_MEASURE"
          editing={!!unit}
          required
          value={value.code}
          onValueChange={(code) => setValue((current) => ({ ...current, code: code.toUpperCase() }))}
        />
        <Input
          label="Name"
          required
          value={value.name}
          onChange={(e) => setValue({ ...value, name: e.target.value })}
        />
        <Input
          label="Symbol"
          required
          value={value.symbol}
          onChange={(e) => setValue({ ...value, symbol: e.target.value })}
        />
        <label>
          <span className="mb-1 block text-sm font-medium">Unit type</span>
          <select
            value={value.unitType}
            onChange={(e) =>
              setValue({ ...value, unitType: e.target.value as UnitType })
            }
            className="h-10 w-full rounded-md border border-border bg-surface px-3"
          >
            <option value="COUNT">Count</option>
            <option value="WEIGHT">Weight</option>
            <option value="VOLUME">Volume</option>
          </select>
        </label>
        <Input
          label="Decimal precision"
          type="number"
          min="0"
          max="6"
          value={value.decimalPrecision}
          onChange={(e) =>
            setValue({ ...value, decimalPrecision: Number(e.target.value) })
          }
        />
      </div>
      <div className="flex justify-end gap-2 border-t border-border pt-4">
        <Button variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button
          isLoading={busy}
          disabled={!value.code || !value.name || !value.symbol}
          onClick={() => onSubmit(value)}
        >
          Save Unit
        </Button>
      </div>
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
