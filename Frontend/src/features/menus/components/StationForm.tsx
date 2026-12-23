import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { AutoNumberInput } from "@/features/settings/components/AutoNumberInput";
import { branchesApi } from "@/features/branches/api/branches.api";
import type {
  PreparationStation,
  StationInput,
  StationType,
} from "../menus.types";

type Branch = { id: string; name: string; code: string };
type Location = { id: string; name: string; code?: string; status?: string };
export function StationForm({
  station,
  branches,
  busy,
  onCancel,
  onSubmit,
}: {
  station?: PreparationStation;
  branches: Branch[];
  busy: boolean;
  onCancel: () => void;
  onSubmit: (value: StationInput) => void;
}) {
  const [branchId, setBranchId] = useState(
    station?.branchId ?? branches[0]?.id ?? "",
  );
  const [code, setCode] = useState(station?.code ?? "");
  const [name, setName] = useState(station?.name ?? "");
  const [stationType, setStationType] = useState<StationType>(
    station?.stationType ?? "KITCHEN",
  );
  const [stockLocationId, setStockLocationId] = useState(
    station?.stockLocationId ?? "",
  );
  const [displayOrder, setDisplayOrder] = useState(
    String(station?.displayOrder ?? 0),
  );
  const [locations, setLocations] = useState<Location[]>([]);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!branchId) {
      setLocations([]);
      return;
    }
    const controller = new AbortController();
    void branchesApi
      .stockLocationList(branchId, { signal: controller.signal })
      .then((r) =>
        setLocations(
          (r.data as Location[]).filter(
            (x) => !x.status || x.status === "ACTIVE",
          ),
        ),
      )
      .catch(() => setLocations([]));
    return () => controller.abort();
  }, [branchId]);
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!branchId || !code.trim() || !name.trim())
      return setError("Branch, code and name are required.");
    onSubmit({
      branchId,
      code: code.trim(),
      name: name.trim(),
      stationType,
      stockLocationId: stockLocationId || undefined,
      displayOrder: Number(displayOrder || 0),
    });
  };
  return (
    <form className="space-y-4" onSubmit={submit}>
      <Select
        label="Branch"
        value={branchId}
        onChange={(v) => {
          setBranchId(v);
          setStockLocationId("");
        }}
        options={branches.map((x) => ({
          value: x.id,
          label: `${x.name} (${x.code})`,
        }))}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <AutoNumberInput
          label="Station code"
          documentType="PREPARATION_STATION"
          branchId={branchId}
          editing={!!station}
          required
          value={code}
          onValueChange={(next) => setCode(next.toUpperCase())}
        />
        <Input
          label="Station name"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Select
          label="Station type"
          value={stationType}
          onChange={(v) => setStationType(v as StationType)}
          options={["KITCHEN", "GRILL", "BAR"].map((x) => ({
            value: x,
            label: x,
          }))}
        />
        <Input
          label="Display order"
          type="number"
          min="0"
          step="1"
          value={displayOrder}
          onChange={(e) => setDisplayOrder(e.target.value)}
        />
      </div>
      <Select
        label="Stock location (optional)"
        value={stockLocationId}
        onChange={setStockLocationId}
        options={locations.map((x) => ({ value: x.id, label: x.name }))}
        allowEmpty
      />
      {error && <p className="text-sm text-destructive">{error}</p>}
      <div className="flex justify-end gap-2 border-t border-border pt-4">
        <Button variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" isLoading={busy}>
          Save Station
        </Button>
      </div>
    </form>
  );
}
function Select({
  label,
  value,
  onChange,
  options,
  allowEmpty,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: Array<{ value: string; label: string }>;
  allowEmpty?: boolean;
}) {
  return (
    <label className="block space-y-1.5">
      <span className="text-sm font-medium">{label}</span>
      <select
        className="h-10 w-full rounded-md border border-border bg-surface px-3 text-sm"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        {allowEmpty && <option value="">None</option>}
        {!value && !allowEmpty && <option value="">Select...</option>}
        {options.map((x) => (
          <option key={x.value} value={x.value}>
            {x.label}
          </option>
        ))}
      </select>
    </label>
  );
}
