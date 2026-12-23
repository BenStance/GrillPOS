import { useQuery } from "@tanstack/react-query";
import { CreditCard } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { EmptyState } from "@/components/common/EmptyState";
import { LoadingScreen } from "@/components/common/LoadingScreen";
import { Card } from "@/components/ui/Card";
import { subscriptionsApi } from "@/features/subscriptions/api/subscriptions.api";
export default function SubscriptionPage() {
  const query = useQuery({
    queryKey: ["subscriptions", "current"],
    queryFn: ({ signal }) => subscriptionsApi.current({ signal }),
  });
  if (query.isLoading) return <LoadingScreen text="Loading subscription..." />;
  const subscription: any = query.data?.data;
  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title="Subscription"
        subtitle="View your plan, access period and included business capabilities."
        icon={<CreditCard className="h-6 w-6" />}
      />
      {!subscription ? (
        <Card>
          <EmptyState
            icon={<CreditCard className="h-12 w-12" />}
            title="No active subscription"
            description="Choose a plan to activate business access."
          />
        </Card>
      ) : (
        <Card>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            <Info
              label="Plan"
              value={subscription.planName ?? subscription.plan?.name ?? "—"}
            />
            <Info label="Status" value={subscription.status ?? "—"} />
            <Info
              label="Billing cycle"
              value={subscription.billingCycle ?? "—"}
            />
            <Info
              label="Ends"
              value={
                subscription.endsAt
                  ? new Date(subscription.endsAt).toLocaleDateString()
                  : "—"
              }
            />
          </div>
          <pre className="mt-6 max-h-64 overflow-auto rounded-lg bg-surface-secondary p-4 text-xs">
            {JSON.stringify(
              subscription.features ?? subscription.plan?.features ?? {},
              null,
              2,
            )}
          </pre>
        </Card>
      )}
    </div>
  );
}
function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs uppercase text-muted-foreground">{label}</p>
      <p className="mt-1 font-bold text-foreground">{value}</p>
    </div>
  );
}
