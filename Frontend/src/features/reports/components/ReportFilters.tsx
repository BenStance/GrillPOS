import { CalendarDays, RotateCcw, Search } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import type { ReportFilters as Filters, ReportGroupBy } from "../reports.types";

const groups: Array<{ value: ReportGroupBy; label: string }> = [
  { value: "DAY", label: "Daily" },
  { value: "WEEK", label: "Weekly" },
  { value: "MONTH", label: "Monthly" },
  { value: "HOUR", label: "Hourly" },
];

export function ReportFilters({
  value,
  onChange,
  onApply,
  onReset,
  showGrouping = false,
}: {
  value: Filters;
  onChange: (value: Filters) => void;
  onApply: () => void;
  onReset: () => void;
  showGrouping?: boolean;
}) {
  const today = new Date().toISOString().slice(0, 10);
  return (
    <Card>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_auto_auto_auto] lg:items-end">
        <Input
          label="From date"
          type="date"
          value={value.dateFrom ?? ""}
          max={value.dateTo ?? today}
          onChange={(event) =>
            onChange({ ...value, dateFrom: event.target.value })
          }
          leftIcon={<CalendarDays className="h-4 w-4" />}
        />
        <Input
          label="To date"
          type="date"
          value={value.dateTo ?? ""}
          min={value.dateFrom}
          max={today}
          onChange={(event) =>
            onChange({ ...value, dateTo: event.target.value })
          }
          leftIcon={<CalendarDays className="h-4 w-4" />}
        />
        {showGrouping && (
          <label className="space-y-2">
            <span className="block text-sm font-semibold text-foreground">
              Grouping
            </span>
            <select
              className="h-11 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground outline-none focus:ring-2 focus:ring-primary/20"
              value={value.groupBy}
              onChange={(event) =>
                onChange({
                  ...value,
                  groupBy: event.target.value as ReportGroupBy,
                })
              }
            >
              {groups.map((group) => (
                <option key={group.value} value={group.value}>
                  {group.label}
                </option>
              ))}
            </select>
          </label>
        )}
        <Button onClick={onApply}>
          <Search className="h-4 w-4" />
          Apply
        </Button>
        <Button variant="outline" onClick={onReset}>
          <RotateCcw className="h-4 w-4" />
          Reset
        </Button>
      </div>
    </Card>
  );
}
