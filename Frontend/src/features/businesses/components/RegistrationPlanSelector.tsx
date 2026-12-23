import { CheckCircle2 } from "lucide-react";
import type {
  BillingCycle,
  PublicPlan,
} from "@/features/subscriptions/api/subscriptions.api";
import { cn } from "@/utils/cn";

export function RegistrationPlanSelector({
  plans,
  selectedId,
  cycle,
  onSelect,
  onCycle,
}: {
  plans: PublicPlan[];
  selectedId: string;
  cycle: BillingCycle;
  onSelect: (id: string) => void;
  onCycle: (cycle: BillingCycle) => void;
}) {
  return (
    <div className="space-y-4">
      <div className="inline-flex rounded-lg border border-border bg-surface p-1">
        {(["MONTHLY", "ANNUAL"] as BillingCycle[]).map((value) => (
          <button
            key={value}
            type="button"
            onClick={() => onCycle(value)}
            className={cn(
              "rounded-md px-4 py-2 text-sm font-medium",
              cycle === value
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground",
            )}
          >
            {value === "MONTHLY" ? "Monthly" : "Annual"}
          </button>
        ))}
      </div>
      <div className="grid gap-3 md:grid-cols-3">
        {plans.map((plan) => {
          const selected = plan.id === selectedId;
          const price =
            cycle === "MONTHLY" ? plan.monthlyPrice : plan.annualPrice;
          const unavailable = price === null;
          return (
            <button
              key={plan.id}
              type="button"
              onClick={() => onSelect(plan.id)}
              disabled={unavailable}
              className={cn(
                "relative rounded-xl border p-4 text-left transition disabled:cursor-not-allowed disabled:opacity-50",
                selected
                  ? "border-primary bg-primary/5 ring-2 ring-primary/20"
                  : "border-border bg-card hover:border-primary/60",
              )}
            >
              {selected && (
                <CheckCircle2 className="absolute right-3 top-3 h-5 w-5 text-primary" />
              )}
              <div className="font-semibold text-foreground">{plan.name}</div>
              <div className="mt-1 min-h-10 text-sm text-muted-foreground">
                {plan.description || "Complete GrillQ business tools"}
              </div>
              <div className="mt-4 text-xl font-bold text-foreground">
                {unavailable
                  ? "Not available"
                  : new Intl.NumberFormat("en-TZ", {
                      style: "currency",
                      currency: plan.currency,
                      maximumFractionDigits: 0,
                    }).format(Number(price))}
                {!unavailable && (
                  <span className="text-xs font-normal text-muted-foreground">
                    /{cycle === "MONTHLY" ? "month" : "year"}
                  </span>
                )}
              </div>
              <div className="mt-2 text-xs text-muted-foreground">
                Up to {plan.maximumUsers ?? "unlimited"} users ·{" "}
                {plan.maximumBranches ?? "unlimited"} branches
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
