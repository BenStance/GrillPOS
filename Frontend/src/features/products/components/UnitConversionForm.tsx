import { ArrowRightLeft, Info } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import type { Product, UnitConversion, UnitConversionInput, UnitOfMeasure } from "../products.types";

type Props = {
  product: Product;
  units: UnitOfMeasure[];
  conversion?: UnitConversion | null;
  busy: boolean;
  onCancel: () => void;
  onSubmit: (value: UnitConversionInput) => void;
};

export function UnitConversionForm({ product, units, conversion, busy, onCancel, onSubmit }: Props) {
  const [value, setValue] = useState<UnitConversionInput>({
    fromUnitId: conversion?.fromUnitId ?? "",
    toUnitId: product.baseUnitId,
    conversionFactor: conversion?.conversionFactor ?? "",
    isPurchaseUnit: conversion?.isPurchaseUnit ?? false,
    isSalesUnit: conversion?.isSalesUnit ?? false,
  });
  useEffect(() => {
    setValue({
      fromUnitId: conversion?.fromUnitId ?? "",
      toUnitId: conversion?.toUnitId ?? product.baseUnitId,
      conversionFactor: conversion?.conversionFactor ?? "",
      isPurchaseUnit: conversion?.isPurchaseUnit ?? false,
      isSalesUnit: conversion?.isSalesUnit ?? false,
    });
  }, [conversion, product.baseUnitId]);
  const base = units.find((unit) => unit.id === product.baseUnitId);
  const source = units.find((unit) => unit.id === value.fromUnitId);
  const sourceOptions = useMemo(
    () => units.filter((unit) => unit.id !== product.baseUnitId && unit.isActive && (!base || unit.unitType === base.unitType)),
    [base, product.baseUnitId, units],
  );
  const factor = Number(value.conversionFactor);
  const valid = !!source && Number.isFinite(factor) && factor > 0 && /^\d+(?:\.\d{1,6})?$/.test(value.conversionFactor);

  return (
    <form
      className="space-y-5"
      onSubmit={(event) => {
        event.preventDefault();
        if (valid && !busy) onSubmit(value);
      }}
    >
      <div className="rounded-xl border border-primary/20 bg-primary/5 p-4">
        <p className="text-sm font-bold text-foreground">What this conversion means</p>
        <p className="mt-1 text-sm text-muted-foreground">
          Choose the alternate unit used when buying or selling this product. Enter how many base units are inside one alternate unit.
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_auto_1fr] sm:items-center">
          <div className="rounded-lg border border-border bg-surface p-3">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Alternate / source unit</p>
            <p className="mt-1 font-bold text-foreground">{source ? `${source.name} (${source.symbol})` : "Select below"}</p>
          </div>
          <ArrowRightLeft className="mx-auto h-5 w-5 text-primary" />
          <div className="rounded-lg border border-border bg-surface p-3">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Product base unit</p>
            <p className="mt-1 font-bold text-foreground">{base ? `${base.name} (${base.symbol})` : "Base unit"}</p>
          </div>
        </div>
        <p className="mt-3 rounded-lg bg-surface px-3 py-2 text-center text-sm font-semibold text-foreground">
          1 {source?.symbol ?? "alternate unit"} = {valid ? factor.toLocaleString() : "…"} {base?.symbol ?? "base units"}
        </p>
      </div>

      <label className="block space-y-2">
        <span className="text-sm font-semibold text-foreground">Alternate / source unit</span>
        <select
          required
          value={value.fromUnitId}
          onChange={(event) => setValue((current) => ({ ...current, fromUnitId: event.target.value }))}
          className="h-11 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground outline-none focus:ring-2 focus:ring-primary/20"
        >
          <option value="">Select the unit used for a purchase or sale</option>
          {sourceOptions.map((unit) => <option key={unit.id} value={unit.id}>{unit.name} ({unit.symbol})</option>)}
        </select>
      </label>

      <div>
        <Input
          label={`How many ${base?.name ?? "base units"} are in 1 ${source?.name ?? "alternate unit"}?`}
          type="number"
          min="0.000001"
          step="0.000001"
          inputMode="decimal"
          value={value.conversionFactor}
          onChange={(event) => setValue((current) => ({ ...current, conversionFactor: event.target.value }))}
          placeholder="For example, 24"
          required
        />
        <div className="mt-2 flex items-start gap-2 text-xs text-muted-foreground">
          <Info className="mt-0.5 h-4 w-4 shrink-0" />
          <p>Example: if one crate contains 24 bottles and the product base unit is bottle, select Crate and enter 24.</p>
        </div>
      </div>

      {!sourceOptions.length && <Alert variant="warning" title="No compatible alternate units">Add an active unit with the same measurement type as the product base unit first.</Alert>}

      <div className="grid gap-2 sm:grid-cols-2">
        <Check label="Use for purchasing" checked={!!value.isPurchaseUnit} onChange={(checked) => setValue((current) => ({ ...current, isPurchaseUnit: checked }))} />
        <Check label="Use for sales" checked={!!value.isSalesUnit} onChange={(checked) => setValue((current) => ({ ...current, isSalesUnit: checked }))} />
      </div>

      <div className="flex flex-col-reverse gap-2 border-t border-border pt-4 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" onClick={onCancel} disabled={busy}>Cancel</Button>
        <Button type="submit" isLoading={busy} disabled={!valid || busy}>{conversion ? "Update Conversion" : "Save Conversion"}</Button>
      </div>
    </form>
  );
}

function Check({ label, checked, onChange }: { label: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <label className="flex min-h-11 items-center gap-2 rounded-lg border border-border bg-surface px-3 py-2 text-sm font-medium text-foreground">
      <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} className="accent-primary" />
      {label}
    </label>
  );
}
