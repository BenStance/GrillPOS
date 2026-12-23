import type { Dispatch, SetStateAction } from "react";
import { Input } from "@/components/ui/Input";
import { formatCurrency } from "@/utils/currency";
import type { ShiftPaymentSummary } from "../shifts.types";

type Props = {
  summaries: ShiftPaymentSummary[];
  counts: Record<string, string>;
  setCounts: Dispatch<SetStateAction<Record<string, string>>>;
};

export function isValidShiftCounts(summaries: ShiftPaymentSummary[], counts: Record<string, string>) {
  return summaries.some((item) => item.code === "CASH") && summaries.every((item) => {
    const raw = counts[item.payment_method_id]?.trim();
    if (!raw || !/^\d+(?:\.\d{1,2})?$/.test(raw)) return false;
    return Number.isFinite(Number(raw)) && Math.round(Number(raw) * 100) === Math.round(Number(item.expected_amount) * 100);
  });
}

export function ShiftClosingCounts({ summaries, counts, setCounts }: Props) {
  const cash = summaries.find((item) => item.code === "CASH");
  const otherMethods = summaries.filter((item) => item.code !== "CASH");
  const field = (item: ShiftPaymentSummary, label: string) => {
    const entered = counts[item.payment_method_id] ?? "";
    const difference = entered && /^\d+(?:\.\d{1,2})?$/.test(entered)
      ? Number(entered) - Number(item.expected_amount)
      : null;
    return <div key={item.payment_method_id} className="rounded-xl border border-border bg-surface p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm font-semibold text-foreground">{item.name}</span>
        <span className="text-xs text-muted-foreground">Expected: {formatCurrency(Number(item.expected_amount))}</span>
      </div>
      <Input
        label={label}
        aria-label={label}
        type="number"
        min="0"
        step="0.01"
        inputMode="decimal"
        placeholder="Enter the amount actually counted"
        value={entered}
        onChange={(event) => setCounts((current) => ({ ...current, [item.payment_method_id]: event.target.value }))}
        required
      />
      {difference !== null && <p className={`mt-2 text-xs ${Math.abs(difference) < 0.005 ? "text-success" : "text-destructive"}`}>
        {Math.abs(difference) < 0.005 ? "Balanced" : `${difference < 0 ? "Short" : "Over"} ${formatCurrency(Math.abs(difference))}. Reconcile before closing.`}
      </p>}
    </div>;
  };

  return <div className="space-y-4">
    {cash ? field(cash, "Cash physically counted in drawer (TZS)") : <p className="text-sm text-destructive">Cash payment method is unavailable; the shift cannot be closed.</p>}
    {otherMethods.length > 0 && <div>
      <h3 className="mb-2 text-sm font-semibold text-foreground">Other payment methods</h3>
      <p className="mb-3 text-xs text-muted-foreground">Confirm these totals against provider or bank records before closing.</p>
      <div className="grid gap-3 sm:grid-cols-2">{otherMethods.map((item) => field(item, `${item.name} confirmed amount (TZS)`))}</div>
    </div>}
  </div>;
}
