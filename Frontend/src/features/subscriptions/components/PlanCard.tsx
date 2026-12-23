import type { BillingCycle, PublicPlan } from "../api/subscriptions.api";
import { Card } from "@/components/ui/Card";
export function PlanCard({
  plan,
  cycle = "MONTHLY",
  selected,
  onClick,
}: {
  plan: PublicPlan;
  cycle?: BillingCycle;
  selected?: boolean;
  onClick?: () => void;
}) {
  const price = cycle === "MONTHLY" ? plan.monthlyPrice : plan.annualPrice;
  return (
    <Card
      hoverable={Boolean(onClick)}
      onClick={onClick}
      className={selected ? "border-primary ring-2 ring-primary/20" : ""}
    >
      <h3 className="font-semibold">{plan.name}</h3>
      <p className="mt-1 text-sm text-muted-foreground">{plan.description}</p>
      <p className="mt-4 text-xl font-bold">
        TZS {Number(price || 0).toLocaleString()}
      </p>
    </Card>
  );
}
