import { Card } from "@/components/ui/Card";
export function SubscriptionStatusCard({
  status,
  message,
}: {
  status: string;
  message?: string;
}) {
  return (
    <Card>
      <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
        {status.replaceAll("_", " ")}
      </span>
      {message && (
        <p className="mt-3 text-sm text-muted-foreground">{message}</p>
      )}
    </Card>
  );
}
