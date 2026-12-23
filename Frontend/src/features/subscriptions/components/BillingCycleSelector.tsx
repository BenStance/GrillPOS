import type { BillingCycle } from "../api/subscriptions.api";
import { cn } from "@/utils/cn";
export function BillingCycleSelector({
  value,
  onChange,
}: {
  value: BillingCycle;
  onChange: (value: BillingCycle) => void;
}) {
  return (
    <div className="inline-flex rounded-lg border border-border p-1">
      {(["MONTHLY", "ANNUAL"] as BillingCycle[]).map((cycle) => (
        <button
          key={cycle}
          type="button"
          onClick={() => onChange(cycle)}
          className={cn(
            "rounded-md px-4 py-2 text-sm font-medium",
            value === cycle
              ? "bg-primary text-primary-foreground"
              : "text-muted-foreground",
          )}
        >
          {cycle === "MONTHLY" ? "Monthly" : "Annual"}
        </button>
      ))}
    </div>
  );
}
