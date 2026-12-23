import type { ComponentType } from "react";
import { Card } from "@/components/ui/Card";

export type SummaryItem = {
  label: string;
  value: string | number;
  hint?: string;
  icon?: ComponentType<{ className?: string }>;
  tone?: "primary" | "success" | "warning" | "danger";
};
export function ReportSummary({ items }: { items: SummaryItem[] }) {
  const colors = {
    primary: "bg-primary/10 text-primary",
    success: "bg-success/10 text-success",
    warning: "bg-warning/10 text-warning",
    danger: "bg-destructive/10 text-destructive",
  };
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {items.map(({ label, value, hint, icon: Icon, tone = "primary" }) => (
        <Card key={label}>
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {label}
              </p>
              <p className="mt-1 truncate text-xl font-bold text-foreground">
                {value}
              </p>
              {hint && (
                <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
              )}
            </div>
            {Icon && (
              <span
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${colors[tone]}`}
              >
                <Icon className="h-5 w-5" />
              </span>
            )}
          </div>
        </Card>
      ))}
    </div>
  );
}
