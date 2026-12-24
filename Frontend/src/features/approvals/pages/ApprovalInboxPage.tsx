import { SortableTable } from "@/components/common/SortableTable";
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Check,
  ClipboardCheck,
  Eye,
  FileClock,
  ListFilter,
  RefreshCw,
  RotateCcw,
  Search,
  Settings2,
  X,
} from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { EmptyState } from "@/components/common/EmptyState";
import { LoadingScreen } from "@/components/common/LoadingScreen";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { Pagination } from "@/components/common/Pagination";
import { useToast } from "@/components/ui/Toast";
import { usePermissions } from "@/hooks/usePermissions";
import { approvalsApi } from "../api/approvals.api";

type Approval = Record<string, any>;
type Mode = "view" | "approve" | "reject" | "return" | "cancel" | null;
const PAGE_SIZE = 10;
const statusOptions = [
  "ALL",
  "PENDING",
  "IN_REVIEW",
  "RETURNED",
  "APPROVED",
  "REJECTED",
  "CANCELLED",
];
const unwrap = (value: any): Approval[] =>
  value?.data?.items ?? value?.data ?? value?.items ?? value ?? [];
const pretty = (value?: string) =>
  (value ?? "—").replaceAll("_", " ").replace(/\b\w/g, (x) => x.toUpperCase());
const displayDate = (value?: string) =>
  value
    ? new Intl.DateTimeFormat("en-TZ", {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(new Date(value))
    : "—";

export default function ApprovalInboxPage() {
  const { hasPermission } = usePermissions();
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const [status, setStatus] = useState("PENDING");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Approval | null>(null);
  const [mode, setMode] = useState<Mode>(null);
  const [comments, setComments] = useState("");
  const requestsQuery = useQuery({
    queryKey: ["approvals"],
    queryFn: ({ signal }) => approvalsApi.list({ signal }),
  });
  const workflowsQuery = useQuery({
    queryKey: ["approval-workflows"],
    queryFn: ({ signal }) => approvalsApi.workflows({ signal }),
  });
  const detailQuery = useQuery({
    queryKey: ["approval", selected?.id],
    queryFn: ({ signal }) => approvalsApi.detail(selected!.id, { signal }),
    enabled: mode === "view" && !!selected,
  });
  const all = useMemo(() => unwrap(requestsQuery.data), [requestsQuery.data]);
  const filtered = useMemo(
    () =>
      all.filter((item) => {
        const haystack = [
          item.request_number,
          item.document_type,
          item.reference_number,
          item.notes,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        return (
          (status === "ALL" || item.status === status) &&
          haystack.includes(search.trim().toLowerCase())
        );
      }),
    [all, search, status],
  );
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const rows = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const counts = useMemo(
    () => ({
      pending: all.filter((x) =>
        ["PENDING", "IN_REVIEW", "RETURNED"].includes(x.status),
      ).length,
      approved: all.filter((x) => x.status === "APPROVED").length,
      declined: all.filter((x) => ["REJECTED", "CANCELLED"].includes(x.status))
        .length,
    }),
    [all],
  );
  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ["approvals"] }),
      queryClient.invalidateQueries({ queryKey: ["approval-workflows"] }),
    ]);
  const mutation = useMutation({
    mutationFn: () => {
      if (!selected || !mode) throw new Error("Select an approval request.");
      const body = { comments: comments.trim() || undefined };
      if (mode === "approve") return approvalsApi.approve(selected.id, body);
      if (mode === "reject") return approvalsApi.reject(selected.id, body);
      if (mode === "return") return approvalsApi.ret(selected.id, body);
      return approvalsApi.cancel(selected.id, body);
    },
    onSuccess: async () => {
      showToast("Approval request updated", "success");
      close();
      await refresh();
    },
    onError: (error: any) =>
      showToast(error?.message ?? "The action could not be completed", "error"),
  });
  const close = () => {
    setMode(null);
    setSelected(null);
    setComments("");
  };
  const open = (next: Mode, item: Approval) => {
    setSelected(item);
    setComments("");
    setMode(next);
  };
  const active = (item: Approval) =>
    ["PENDING", "IN_REVIEW", "RETURNED"].includes(item.status);
  if (requestsQuery.isLoading)
    return <LoadingScreen text="Loading approval workspace..." />;
  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title="Approvals"
        subtitle="Review controlled business actions, maintain maker-checker separation, and track every decision."
        icon={<ClipboardCheck className="h-6 w-6" />}
        actions={
          <Button variant="outline" size="sm" onClick={() => void refresh()}>
            <RefreshCw className="h-4 w-4" /> Refresh
          </Button>
        }
      />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Metric
          icon={FileClock}
          tone="warning"
          label="Awaiting action"
          value={counts.pending}
        />
        <Metric
          icon={Check}
          tone="success"
          label="Approved"
          value={counts.approved}
        />
        <Metric
          icon={X}
          tone="danger"
          label="Rejected / cancelled"
          value={counts.declined}
        />
        <Metric
          icon={Settings2}
          tone="primary"
          label="Active workflows"
          value={
            unwrap(workflowsQuery.data).filter((x) => x.is_active !== false)
              .length
          }
        />
      </div>
      <Card padding="none" className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-border p-4 lg:flex-row">
          <div className="min-w-0 flex-1">
            <Input
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              placeholder="Search request number, document or reference..."
              leftIcon={<Search className="h-4 w-4" />}
            />
          </div>
          <label className="flex items-center gap-2 text-sm text-muted-foreground">
            <ListFilter className="h-4 w-4" />
            <select
              value={status}
              onChange={(event) => {
                setStatus(event.target.value);
                setPage(1);
              }}
              className="h-10 rounded-lg border border-border bg-background px-3 text-foreground"
            >
              {statusOptions.map((item) => (
                <option key={item} value={item}>
                  {pretty(item)}
                </option>
              ))}
            </select>
          </label>
        </div>
        {!rows.length ? (
          <div className="p-10">
            <EmptyState
              icon={<ClipboardCheck className="h-12 w-12" />}
              title="No approval requests found"
              description="Submitted purchase, expense, discount and inventory controls appear here."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <SortableTable className="w-full min-w-[900px]">
              <thead className="bg-surface-secondary/70 text-left text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-5 py-3.5">Request</th>
                  <th className="px-5 py-3.5">Document</th>
                  <th className="px-5 py-3.5">Workflow step</th>
                  <th className="px-5 py-3.5">Submitted</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((item) => (
                  <tr key={item.id} className="hover:bg-surface-secondary/40">
                    <td className="px-5 py-4">
                      <p className="font-mono text-sm font-bold">
                        {item.request_number ?? item.id?.slice(0, 8)}
                      </p>
                      <p className="max-w-[230px] truncate text-xs text-muted-foreground">
                        {item.reference_number ??
                          item.notes ??
                          "No reference supplied"}
                      </p>
                    </td>
                    <td className="px-5 py-4 text-sm font-medium">
                      {pretty(item.document_type)}
                    </td>
                    <td className="px-5 py-4 text-sm">
                      <p className="font-semibold">
                        Step {item.current_step_number ?? 1}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {item.workflow_name ?? "Approval workflow"}
                      </p>
                    </td>
                    <td className="px-5 py-4 text-sm text-muted-foreground">
                      {displayDate(item.submitted_at)}
                    </td>
                    <td className="px-5 py-4">
                      <Status value={item.status} />
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex justify-end gap-1.5">
                        <IconButton
                          label="View details"
                          icon={Eye}
                          onClick={() => open("view", item)}
                        />
                        {hasPermission("approvals.approve") && active(item) && (
                          <IconButton
                            label="Approve"
                            icon={Check}
                            success
                            onClick={() => open("approve", item)}
                          />
                        )}
                        {hasPermission("approvals.return") && active(item) && (
                          <IconButton
                            label="Return"
                            icon={RotateCcw}
                            onClick={() => open("return", item)}
                          />
                        )}
                        {hasPermission("approvals.reject") && active(item) && (
                          <IconButton
                            label="Reject"
                            icon={X}
                            danger
                            onClick={() => open("reject", item)}
                          />
                        )}
                        {hasPermission("approvals.cancel") && active(item) && (
                          <IconButton
                            label="Cancel"
                            icon={X}
                            danger
                            onClick={() => open("cancel", item)}
                          />
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </SortableTable>
          </div>
        )}
        {filtered.length > PAGE_SIZE && (
          <div className="flex flex-col gap-3 border-t border-border p-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-muted-foreground">
              Showing {(page - 1) * PAGE_SIZE + 1}–
              {Math.min(page * PAGE_SIZE, filtered.length)} of {filtered.length}{" "}
              requests
            </p>
            <Pagination
              currentPage={page}
              totalPages={totalPages}
              onPageChange={setPage}
            />
          </div>
        )}
      </Card>
      {requestsQuery.error && (
        <Alert variant="error">
          {(requestsQuery.error as any)?.message ??
            "Could not load approval requests."}
        </Alert>
      )}
      <WorkflowSummary rows={unwrap(workflowsQuery.data)} />
      <Modal
        isOpen={!!mode}
        onClose={close}
        title={
          mode === "view"
            ? "Approval request " + (selected?.request_number ?? "")
            : pretty(mode) + " request"
        }
        size={mode === "view" ? "xl" : "lg"}
      >
        {mode === "view" ? (
          <Details
            request={(detailQuery.data as any)?.data ?? detailQuery.data}
            loading={detailQuery.isLoading}
          />
        ) : (
          <ActionForm
            mode={mode}
            comments={comments}
            setComments={setComments}
            close={close}
            submit={() => mutation.mutate()}
            pending={mutation.isPending}
          />
        )}
      </Modal>
    </div>
  );
}
function WorkflowSummary({ rows }: { rows: Approval[] }) {
  return (
    <Card padding="none" className="overflow-hidden">
      <div className="border-b border-border px-5 py-4">
        <h2 className="font-bold">Configured approval workflows</h2>
        <p className="text-sm text-muted-foreground">
          Workflow rules decide which documents are sent to the approval queue.
        </p>
      </div>
      {rows.length ? (
        <div className="grid gap-3 p-4 md:grid-cols-2 xl:grid-cols-3">
          {rows.map((item) => (
            <div key={item.id} className="rounded-xl border border-border p-4">
              <div className="flex justify-between gap-3">
                <div>
                  <p className="font-mono text-xs text-muted-foreground">
                    {item.code}
                  </p>
                  <h3 className="mt-1 font-bold">{item.name}</h3>
                </div>
                <Status value={item.is_active ? "ACTIVE" : "INACTIVE"} />
              </div>
              <p className="mt-3 text-sm text-muted-foreground">
                {item.description || "No description provided."}
              </p>
              <p className="mt-3 text-xs font-semibold text-primary">
                {pretty(item.document_type)} · {item.steps?.length ?? 0} steps
              </p>
            </div>
          ))}
        </div>
      ) : (
        <p className="p-5 text-sm text-muted-foreground">
          No approval workflows have been configured.
        </p>
      )}
    </Card>
  );
}
function Details({ request, loading }: any) {
  if (loading) return <LoadingScreen text="Loading approval details..." />;
  if (!request)
    return <Alert variant="error">Approval details are unavailable.</Alert>;
  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Small label="Document" value={pretty(request.document_type)} />
        <Small
          label="Current step"
          value={"Step " + (request.current_step_number ?? 1)}
        />
        <Small label="Submitted" value={displayDate(request.submitted_at)} />
        <Small label="Status" value={pretty(request.status)} />
      </div>
      <section className="rounded-xl border border-border">
        <h3 className="border-b border-border bg-surface-secondary px-4 py-3 text-sm font-bold">
          Request information
        </h3>
        <dl className="grid gap-4 p-4 sm:grid-cols-2">
          <Small
            label="Reference"
            value={request.reference_number ?? request.document_id ?? "—"}
          />
          <Small label="Notes" value={request.notes ?? "—"} />
          <Small label="Completed" value={displayDate(request.completed_at)} />
        </dl>
      </section>
      <section className="rounded-xl border border-border">
        <h3 className="border-b border-border bg-surface-secondary px-4 py-3 text-sm font-bold">
          Decision history
        </h3>
        <div className="divide-y divide-border">
          {request.actions?.length ? (
            request.actions.map((item: Approval) => (
              <div
                key={item.id}
                className="flex flex-col gap-1 p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <p className="font-semibold">{pretty(item.action)}</p>
                  <p className="text-sm text-muted-foreground">
                    {item.comments || "No comments recorded"}
                  </p>
                </div>
                <p className="text-xs text-muted-foreground">
                  {displayDate(item.action_at)}
                </p>
              </div>
            ))
          ) : (
            <p className="p-5 text-center text-sm text-muted-foreground">
              No decision has been recorded.
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
function ActionForm({
  mode,
  comments,
  setComments,
  close,
  submit,
  pending,
}: any) {
  const needsComment = mode === "reject" || mode === "return";
  return (
    <div className="space-y-5">
      <Alert
        variant={
          mode === "approve" ? "info" : mode === "return" ? "warning" : "error"
        }
        title={pretty(mode) + " this request?"}
      >
        {mode === "approve"
          ? "Your decision moves this request to the next configured step."
          : "Comments are recorded in the approval and audit history."}
      </Alert>
      <label className="block space-y-2">
        <span className="text-sm font-semibold">
          Comments {needsComment && <span className="text-destructive">*</span>}
        </span>
        <textarea
          value={comments}
          onChange={(event) => setComments(event.target.value)}
          rows={4}
          className="w-full rounded-lg border border-border bg-background p-3 text-sm outline-none focus:ring-2 focus:ring-primary/20"
          placeholder={
            needsComment
              ? "Provide a clear reason..."
              : "Optional decision note"
          }
        />
      </label>
      <div className="flex justify-end gap-2 border-t border-border pt-4">
        <Button variant="outline" onClick={close} disabled={pending}>
          Cancel
        </Button>
        <Button
          onClick={submit}
          disabled={pending || (needsComment && !comments.trim())}
        >
          {pending ? "Saving..." : pretty(mode) + " request"}
        </Button>
      </div>
    </div>
  );
}
function Metric({ icon: Icon, label, value, tone }: any) {
  const colors: any = {
    primary: "bg-primary/10 text-primary",
    warning: "bg-warning/10 text-warning",
    success: "bg-success/10 text-success",
    danger: "bg-destructive/10 text-destructive",
  };
  return (
    <Card>
      <div className="flex items-center gap-3">
        <div
          className={
            "flex h-11 w-11 items-center justify-center rounded-xl " +
            colors[tone]
          }
        >
          <Icon className="h-5 w-5" />
        </div>
        <div>
          <p className="text-xs text-muted-foreground">{label}</p>
          <p className="text-xl font-bold">{value}</p>
        </div>
      </div>
    </Card>
  );
}
function Status({ value }: { value?: string }) {
  const colors: any = {
    APPROVED: "bg-success/10 text-success",
    ACTIVE: "bg-success/10 text-success",
    PENDING: "bg-warning/10 text-warning",
    IN_REVIEW: "bg-warning/10 text-warning",
    RETURNED: "bg-primary/10 text-primary",
    REJECTED: "bg-destructive/10 text-destructive",
    CANCELLED: "bg-destructive/10 text-destructive",
    INACTIVE: "bg-surface-secondary text-muted-foreground",
  };
  return (
    <span
      className={
        "inline-flex rounded-full px-2.5 py-1 text-xs font-bold " +
        (colors[value ?? ""] ?? "bg-surface-secondary text-muted-foreground")
      }
    >
      {pretty(value)}
    </span>
  );
}
function Small({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
        {label}
      </dt>
      <dd className="mt-1 break-words text-sm font-semibold">{value}</dd>
    </div>
  );
}
function IconButton({ label, icon: Icon, onClick, success, danger }: any) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      onClick={onClick}
      className={
        "flex h-9 w-9 items-center justify-center rounded-lg border transition " +
        (success
          ? "border-success/30 text-success hover:bg-success/10"
          : danger
            ? "border-destructive/30 text-destructive hover:bg-destructive/10"
            : "border-border text-muted-foreground hover:bg-surface-secondary hover:text-foreground")
      }
    >
      <Icon className="h-4 w-4" />
    </button>
  );
}
