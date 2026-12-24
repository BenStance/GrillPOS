import { SortableTable } from "@/components/common/SortableTable";
import type { ReactNode } from "react";
import { Inbox } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/common/EmptyState";
import { LoadingScreen } from "@/components/common/LoadingScreen";
import { Button } from "@/components/ui/Button";

export type ReportColumn<T> = {
  key: string;
  label: string;
  align?: "left" | "right";
  render: (row: T) => ReactNode;
};
export function ReportTable<T>({
  title,
  rows,
  columns,
  loading,
  empty = "No records matched the selected period.",
  keyFor,
  pagination,
}: {
  title?: string;
  rows: T[];
  columns: ReportColumn<T>[];
  loading?: boolean;
  empty?: string;
  keyFor: (row: T, index: number) => string;
  pagination?: {
    page: number;
    pageSize: number;
    onPage: (page: number) => void;
  };
}) {
  return (
    <Card padding="none" className="overflow-hidden">
      {title && (
        <div className="border-b border-border px-5 py-4">
          <h2 className="font-bold text-foreground">{title}</h2>
        </div>
      )}
      {loading ? (
        <LoadingScreen text="Loading report data..." />
      ) : !rows.length ? (
        <div className="p-8">
          <EmptyState
            icon={<Inbox className="h-10 w-10" />}
            title="No report data"
            description={empty}
          />
        </div>
      ) : (
        <div className="overflow-x-auto">
          <SortableTable className="w-full min-w-[760px]">
            <thead className="bg-surface-secondary/70 text-left text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                {columns.map((column) => (
                  <th
                    key={column.key}
                    className={`px-5 py-3.5 ${column.align === "right" ? "text-right" : ""}`}
                  >
                    {column.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.map((row, index) => (
                <tr
                  key={keyFor(row, index)}
                  className="hover:bg-surface-secondary/40"
                >
                  {columns.map((column) => (
                    <td
                      key={column.key}
                      className={`px-5 py-3.5 text-sm ${column.align === "right" ? "text-right" : ""}`}
                    >
                      {column.render(row)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </SortableTable>
        </div>
      )}
      {pagination &&
        (pagination.page > 1 || rows.length >= pagination.pageSize) && (
          <div className="flex items-center justify-between border-t border-border px-5 py-4">
            <p className="text-sm text-muted-foreground">
              Page {pagination.page}
            </p>
            <div className="flex gap-2">
              <Button
                size="sm"
                variant="outline"
                disabled={pagination.page <= 1 || loading}
                onClick={() => pagination.onPage(pagination.page - 1)}
              >
                Previous
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={rows.length < pagination.pageSize || loading}
                onClick={() => pagination.onPage(pagination.page + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        )}
    </Card>
  );
}
