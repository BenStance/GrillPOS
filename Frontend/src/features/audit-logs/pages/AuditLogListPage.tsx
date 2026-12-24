import { SortableTable } from "@/components/common/SortableTable";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Activity, Eye, RefreshCw, Search, ShieldAlert } from "lucide-react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { EmptyState } from "@/components/common/EmptyState";
import { LoadingScreen } from "@/components/common/LoadingScreen";
import { PageHeader } from "@/components/common/PageHeader";
import { Pagination } from "@/components/common/Pagination";
import { useDebounce } from "@/hooks/useDebounce";
import { auditLogsApi, type AuditLogFilters } from "../api/audit-logs.api";
import type { ApiError } from "@/types/api.types";

const PAGE_SIZES = [10, 20, 50, 100];
const formatDate = (value: string) =>
  new Intl.DateTimeFormat("en-TZ", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Africa/Dar_es_Salaam",
  }).format(new Date(value));
const label = (value: string) => value.replaceAll("_", " ");
const localDate = (date: Date) => {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Africa/Dar_es_Salaam",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const part = (name: string) =>
    parts.find((entry) => entry.type === name)?.value;
  return `${part("year")}-${part("month")}-${part("day")}`;
};
const initialFrom = () => localDate(new Date(Date.now() - 90 * 86_400_000));

function Badge({
  value,
  tone,
}: {
  value: string;
  tone: "success" | "warning" | "danger" | "neutral";
}) {
  const colors = {
    success: "bg-success/10 text-success",
    warning: "bg-warning/10 text-warning",
    danger: "bg-destructive/10 text-destructive",
    neutral: "bg-surface-secondary text-muted-foreground",
  };
  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-semibold ${colors[tone]}`}
    >
      {label(value)}
    </span>
  );
}

function Select({
  title,
  value,
  onChange,
  options,
}: {
  title: string;
  value: string;
  onChange: (value: string) => void;
  options: string[];
}) {
  return (
    <label className="flex flex-col gap-1.5 text-sm font-medium text-foreground">
      {title}
      <select
        className="h-10 rounded-md border border-border bg-surface px-3 text-foreground"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        <option value="">
          All{" "}
          {title.toLowerCase() === "category"
            ? "categories"
            : `${title.toLowerCase()}s`}
        </option>
        {options.map((option) => (
          <option key={option} value={option}>
            {label(option)}
          </option>
        ))}
      </select>
    </label>
  );
}

function DetailField({
  title,
  value,
}: {
  title: string;
  value: string | null | undefined;
}) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        {title}
      </dt>
      <dd className="mt-1 break-all text-sm text-foreground">{value || "—"}</dd>
    </div>
  );
}

function JsonField({ title, value }: { title: string; value: unknown }) {
  if (value == null) return null;
  return (
    <div>
      <p className="mb-2 text-sm font-semibold text-foreground">{title}</p>
      <pre className="max-h-64 overflow-auto whitespace-pre-wrap break-all rounded-xl border border-border bg-surface-secondary p-3 text-xs text-foreground">
        {JSON.stringify(value, null, 2)}
      </pre>
    </div>
  );
}

export default function AuditLogListPage() {
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [search, setSearch] = useState("");
  const [module, setModule] = useState("");
  const [category, setCategory] = useState("");
  const [outcome, setOutcome] = useState("");
  const [severity, setSeverity] = useState("");
  const [dateFrom, setDateFrom] = useState(initialFrom);
  const [dateTo, setDateTo] = useState(() => localDate(new Date()));
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const debouncedSearch = useDebounce(search.trim(), 350);
  const from = new Date(`${dateFrom}T00:00:00+03:00`);
  const to = new Date(`${dateTo}T23:59:59.999+03:00`);
  const invalidRange =
    !dateFrom ||
    !dateTo ||
    Number.isNaN(from.getTime()) ||
    Number.isNaN(to.getTime()) ||
    from > to ||
    to.getTime() - from.getTime() > 366 * 86_400_000;
  const filters = useMemo<AuditLogFilters>(
    () => ({
      page,
      limit,
      dateFrom: invalidRange ? undefined : from.toISOString(),
      dateTo: invalidRange ? undefined : to.toISOString(),
      search: debouncedSearch || undefined,
      module: module.trim() || undefined,
      category: (category || undefined) as AuditLogFilters["category"],
      outcome: (outcome || undefined) as AuditLogFilters["outcome"],
      severity: (severity || undefined) as AuditLogFilters["severity"],
    }),
    [
      page,
      limit,
      dateFrom,
      dateTo,
      debouncedSearch,
      module,
      category,
      outcome,
      severity,
      invalidRange,
    ],
  );
  const logs = useQuery({
    queryKey: ["audit-logs", "list", filters],
    queryFn: ({ signal }) => auditLogsApi.list(filters, { signal }),
    enabled: !invalidRange,
    placeholderData: (previous) => previous,
  });
  const detail = useQuery({
    queryKey: ["audit-logs", "detail", selectedId],
    queryFn: ({ signal }) => auditLogsApi.get(selectedId!, { signal }),
    enabled: !!selectedId,
  });
  const result = invalidRange ? undefined : logs.data?.data;
  const rows = result?.data ?? [];
  const selected = detail.data?.data;
  const totalPages = Math.max(1, Math.ceil((result?.total ?? 0) / limit));
  const change = (setter: (value: string) => void, value: string) => {
    setter(value);
    setPage(1);
  };
  const clear = () => {
    setSearch("");
    setModule("");
    setCategory("");
    setOutcome("");
    setSeverity("");
    setDateFrom(initialFrom());
    setDateTo(localDate(new Date()));
    setPage(1);
  };
  const outcomeTone = (value: string) =>
    value === "SUCCESS" ? ("success" as const) : ("danger" as const);
  const severityTone = (value: string) =>
    value === "CRITICAL"
      ? ("danger" as const)
      : value === "WARNING"
        ? ("warning" as const)
        : ("neutral" as const);

  if (logs.isLoading && !result && !invalidRange)
    return <LoadingScreen text="Loading audit trail..." />;
  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title="Audit Logs"
        subtitle="Search the immutable record of business, security and system events."
        icon={<Activity className="h-6 w-6" />}
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={() => void logs.refetch()}
            disabled={invalidRange || logs.isFetching}
          >
            <RefreshCw
              className={`h-4 w-4 ${logs.isFetching ? "animate-spin" : ""}`}
            />
            Refresh
          </Button>
        }
      />
      {invalidRange && (
        <Alert variant="warning" title="Invalid date range">
          Choose a start date before the end date, with no more than 366 days
          between them.
        </Alert>
      )}
      {logs.isError && (
        <Alert variant="error" title="Audit logs could not be loaded">
          {(logs.error as ApiError).message}
        </Alert>
      )}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          ["Matching events", result?.total ?? 0, "text-primary bg-primary/10"],
          [
            "Successful on page",
            rows.filter((row) => row.outcome === "SUCCESS").length,
            "text-success bg-success/10",
          ],
          [
            "Denied or failed on page",
            rows.filter((row) => row.outcome !== "SUCCESS").length,
            "text-destructive bg-destructive/10",
          ],
          [
            "Warnings on page",
            rows.filter((row) => row.severity !== "INFO").length,
            "text-warning bg-warning/10",
          ],
        ].map(([title, value, color]) => (
          <Card key={String(title)}>
            <div className="flex items-center gap-3">
              <span className={`rounded-xl p-3 ${color}`}>
                <ShieldAlert className="h-5 w-5" />
              </span>
              <div>
                <p className="text-xs text-muted-foreground">{title}</p>
                <p className="text-2xl font-bold text-foreground">
                  {Number(value).toLocaleString()}
                </p>
              </div>
            </div>
          </Card>
        ))}
      </div>
      <Card padding="none" className="overflow-hidden">
        <div className="grid gap-3 border-b border-border p-4 sm:grid-cols-2 xl:grid-cols-5">
          <Input
            label="Search action or reference"
            type="search"
            value={search}
            onChange={(event) => change(setSearch, event.target.value)}
            placeholder="e.g. ORDER_PAID"
            leftIcon={<Search className="h-4 w-4" />}
          />
          <Input
            label="Module"
            value={module}
            onChange={(event) => change(setModule, event.target.value)}
            placeholder="e.g. sales"
          />
          <Select
            title="Category"
            value={category}
            onChange={(value) => change(setCategory, value)}
            options={[
              "SECURITY",
              "MASTER_DATA",
              "TRANSACTION",
              "CONFIGURATION",
              "SYSTEM",
            ]}
          />
          <Select
            title="Outcome"
            value={outcome}
            onChange={(value) => change(setOutcome, value)}
            options={["SUCCESS", "FAILURE", "DENIED"]}
          />
          <Select
            title="Severity"
            value={severity}
            onChange={(value) => change(setSeverity, value)}
            options={["INFO", "WARNING", "CRITICAL"]}
          />
          <label className="flex flex-col gap-1.5 text-sm font-medium text-foreground">
            From
            <input
              className="h-10 rounded-md border border-border bg-surface px-3 text-foreground"
              type="date"
              value={dateFrom}
              onChange={(event) => change(setDateFrom, event.target.value)}
            />
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-medium text-foreground">
            To
            <input
              className="h-10 rounded-md border border-border bg-surface px-3 text-foreground"
              type="date"
              value={dateTo}
              onChange={(event) => change(setDateTo, event.target.value)}
            />
          </label>
          <div className="flex items-end sm:col-span-2 xl:col-span-3">
            <Button variant="ghost" size="sm" onClick={clear}>
              Clear filters
            </Button>
          </div>
        </div>
        {!rows.length ? (
          <div className="p-8">
            <EmptyState
              icon={<Activity className="h-12 w-12" />}
              title="No audit events found"
              description="Try another date range or filter."
            />
          </div>
        ) : (
          <>
            <div className="hidden overflow-x-auto lg:block">
              <SortableTable className="w-full min-w-[920px] text-left">
                <thead className="bg-surface-secondary/70 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="px-5 py-3.5">Action / Reference</th>
                    <th className="px-5 py-3.5">Module / Category</th>
                    <th className="px-5 py-3.5">Outcome</th>
                    <th className="px-5 py-3.5">Severity</th>
                    <th className="px-5 py-3.5">Date & time</th>
                    <th className="px-5 py-3.5">User</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {rows.map((row) => (
                    <tr key={row.id} className="hover:bg-surface-secondary/40">
                      <td className="max-w-[260px] px-5 py-4">
                        <p className="truncate text-sm font-semibold text-foreground">
                          {label(row.action)}
                        </p>
                        <p className="truncate text-xs text-muted-foreground">
                          {row.entity_reference || row.entity_type || "—"}
                        </p>
                      </td>
                      <td className="px-5 py-4">
                        <p className="text-sm text-foreground">
                          {label(row.module)}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {label(row.event_category)}
                        </p>
                      </td>
                      <td className="px-5 py-4">
                        <Badge
                          value={row.outcome}
                          tone={outcomeTone(row.outcome)}
                        />
                      </td>
                      <td className="px-5 py-4">
                        <Badge
                          value={row.severity}
                          tone={severityTone(row.severity)}
                        />
                      </td>
                      <td className="whitespace-nowrap px-5 py-4 text-xs text-muted-foreground">
                        {formatDate(row.created_at)}
                      </td>
                      <td
                        className="px-5 py-4 font-mono text-xs text-muted-foreground"
                        title={row.user_id || "System"}
                      >
                        {row.user_id ? `${row.user_id.slice(0, 8)}…` : "System"}
                      </td>
                      <td className="px-5 py-4 text-right">
                        <button
                          type="button"
                          title="View details"
                          aria-label="View details"
                          onClick={() => setSelectedId(row.id)}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border text-muted-foreground transition hover:border-primary/40 hover:bg-primary/5 hover:text-primary"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </SortableTable>
            </div>
            <div className="divide-y divide-border lg:hidden">
              {rows.map((row) => (
                <article key={row.id} className="space-y-3 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="break-words font-semibold text-foreground">
                        {label(row.action)}
                      </p>
                      <p className="mt-1 truncate text-xs text-muted-foreground">
                        {row.entity_reference || row.entity_type || "—"}
                      </p>
                    </div>
                    <Badge
                      value={row.outcome}
                      tone={outcomeTone(row.outcome)}
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    <span>{label(row.module)}</span>
                    <span>·</span>
                    <span>{formatDate(row.created_at)}</span>
                    <Badge
                      value={row.severity}
                      tone={severityTone(row.severity)}
                    />
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setSelectedId(row.id)}
                  >
                    <Eye className="h-4 w-4" />
                    View details
                  </Button>
                </article>
              ))}
            </div>
          </>
        )}
      </Card>
      {result && result.total > 0 && (
        <div className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-muted-foreground">
            Showing {(page - 1) * limit + 1}–
            {Math.min(page * limit, result.total)} of {result.total} events
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-sm text-muted-foreground">
              Rows
              <select
                value={limit}
                onChange={(event) => {
                  setLimit(Number(event.target.value));
                  setPage(1);
                }}
                className="rounded-md border border-border bg-surface px-2 py-1.5 text-foreground"
              >
                {PAGE_SIZES.map((size) => (
                  <option key={size} value={size}>
                    {size}
                  </option>
                ))}
              </select>
            </label>
            {totalPages > 1 && (
              <Pagination
                currentPage={page}
                totalPages={totalPages}
                onPageChange={setPage}
              />
            )}
          </div>
        </div>
      )}
      <Modal
        isOpen={!!selectedId}
        onClose={() => setSelectedId(null)}
        title={selected ? label(selected.action) : "Audit event"}
        description={selected ? formatDate(selected.created_at) : undefined}
        size="full"
      >
        {detail.isLoading ? (
          <LoadingScreen text="Loading audit details..." />
        ) : detail.isError ? (
          <Alert variant="error">{(detail.error as ApiError).message}</Alert>
        ) : (
          selected && (
            <div className="space-y-5">
              <div className="flex flex-wrap gap-2">
                <Badge
                  value={selected.outcome}
                  tone={outcomeTone(selected.outcome)}
                />
                <Badge
                  value={selected.severity}
                  tone={severityTone(selected.severity)}
                />
                <Badge value={selected.event_category} tone="neutral" />
              </div>
              <dl className="grid gap-4 rounded-xl border border-border bg-surface-secondary p-4 sm:grid-cols-2 xl:grid-cols-3">
                <DetailField title="Module" value={selected.module} />
                <DetailField title="Entity" value={selected.entity_type} />
                <DetailField
                  title="Reference"
                  value={selected.entity_reference}
                />
                <DetailField title="User ID" value={selected.user_id} />
                <DetailField title="Branch ID" value={selected.branch_id} />
                <DetailField title="Request ID" value={selected.request_id} />
                <DetailField
                  title="Correlation ID"
                  value={selected.correlation_id}
                />
                <DetailField title="IP address" value={selected.ip_address} />
                <DetailField title="Reason" value={selected.reason} />
              </dl>
              <JsonField title="Previous values" value={selected.old_values} />
              <JsonField title="New values" value={selected.new_values} />
              <JsonField title="Metadata" value={selected.metadata} />
              <p className="text-xs text-muted-foreground">
                Audit events are read-only. Sensitive changes are shown only
                when your account has permission.
              </p>
            </div>
          )
        )}
      </Modal>
    </div>
  );
}
