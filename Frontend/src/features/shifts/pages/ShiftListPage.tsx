import { SortableTable } from "@/components/common/SortableTable";
import { createId } from "@/lib/random-id";
import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate, useParams } from "react-router-dom";
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Banknote,
  Clock3,
  Eye,
  Plus,
  Printer,
  RefreshCw,
  WalletCards,
} from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { EmptyState } from "@/components/common/EmptyState";
import { LoadingScreen } from "@/components/common/LoadingScreen";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { useTranslation } from "@/app/providers/LanguageProvider";
import { useAuth } from "@/hooks/useAuth";
import { usePermissions } from "@/hooks/usePermissions";
import { formatCurrency } from "@/utils/currency";
import type { ApiError } from "@/types/api.types";
import { posKeys } from "@/features/sales/api/pos.keys";
import { shiftsApi } from "../api/shifts.api";
import { shiftsKeys } from "../api/shifts.keys";
import {
  isValidShiftCounts,
  ShiftClosingCounts,
} from "../components/ShiftClosingCounts";
import type {
  CashMovement,
  CashMovementType,
  CashierShift,
  ShiftClosingPreview,
  ShiftPaymentSummary,
  ShiftStatus,
} from "../shifts.types";

type Dialog = "open" | "detail" | "movement" | "close" | null;
const PAGE_SIZE = 12;
const money = (value: number | string | null | undefined) =>
  value == null ? "—" : formatCurrency(Number(value));
const dateTime = (value?: string | null) =>
  value
    ? new Intl.DateTimeFormat("en-TZ", {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: "Africa/Dar_es_Salaam",
      }).format(new Date(value))
    : "—";
const shiftCashier = (shift: CashierShift) =>
  shift.cashier_name ||
  [shift.cashier_first_name, shift.cashier_last_name]
    .filter(Boolean)
    .join(" ") ||
  "—";

export default function ShiftListPage() {
  const { t } = useTranslation();
  const { user, business, branch } = useAuth();
  const { hasPermission } = usePermissions();
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { id: routeShiftId } = useParams();
  const [status, setStatus] = useState<ShiftStatus | "">("");
  const [page, setPage] = useState(1);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [selected, setSelected] = useState<CashierShift | null>(null);
  const [openingCash, setOpeningCash] = useState("");
  const [movementType, setMovementType] = useState<CashMovementType>("CASH_IN");
  const [movementAmount, setMovementAmount] = useState("");
  const [movementReason, setMovementReason] = useState("");
  const [counts, setCounts] = useState<Record<string, string>>({});
  const [closingNotes, setClosingNotes] = useState("");
  const actionKey = useRef(createId());

  const filters = useMemo(
    () => ({ page, limit: PAGE_SIZE, status: status || undefined }),
    [page, status],
  );
  const listQuery = useQuery({
    queryKey: [...shiftsKeys.list(filters), business?.id, branch?.id],
    queryFn: ({ signal }) => shiftsApi.list(filters, { signal }),
    enabled: !!business?.id && !!branch?.id,
    placeholderData: (previous) => previous,
  });
  const shifts = listQuery.data?.data ?? [];
  const currentQuery = useQuery({
    queryKey: [...shiftsKeys.current(), business?.id, branch?.id],
    queryFn: ({ signal }) => shiftsApi.current({ signal }),
    enabled: !!branch?.id,
    retry: false,
  });
  const currentShift =
    currentQuery.isError && (currentQuery.error as ApiError).statusCode === 404
      ? undefined
      : currentQuery.data?.data?.status === "OPEN"
        ? currentQuery.data.data
        : undefined;
  const selectedId = selected?.id ?? routeShiftId ?? "";
  const detailQuery = useQuery({
    queryKey: shiftsKeys.detail(selectedId),
    queryFn: ({ signal }) => shiftsApi.get(selectedId, { signal }),
    enabled: (dialog === "detail" || dialog === "close") && !!selectedId,
    staleTime: 0,
  });
  const activeDetail = detailQuery.data?.data ?? selected;
  const movementsQuery = useQuery({
    queryKey: shiftsKeys.movements(selectedId),
    queryFn: ({ signal }) => shiftsApi.movements(selectedId, { signal }),
    enabled: dialog === "detail" && !!selectedId,
  });
  const previewQuery = useQuery({
    queryKey: shiftsKeys.preview(selected?.id ?? ""),
    queryFn: ({ signal }) => shiftsApi.preview(selected!.id, { signal }),
    enabled:
      !!selected &&
      selected.status === "OPEN" &&
      activeDetail?.status === "OPEN" &&
      (dialog === "close" || dialog === "detail") &&
      ((selected.user_id === user?.id && hasPermission("shifts.close_own")) ||
        hasPermission("shifts.close_any")),
    staleTime: 0,
    retry: false,
  });

  useEffect(() => {
    if (routeShiftId) {
      setDialog("detail");
      setSelected(null);
    }
  }, [routeShiftId]);

  const refreshAffected = async (shiftId?: string) => {
    const jobs = [
      queryClient.invalidateQueries({ queryKey: shiftsKeys.lists() }),
      queryClient.invalidateQueries({ queryKey: shiftsKeys.current() }),
      queryClient.invalidateQueries({ queryKey: posKeys.all }),
    ];
    if (shiftId)
      jobs.push(
        queryClient.invalidateQueries({ queryKey: shiftsKeys.detail(shiftId) }),
        queryClient.invalidateQueries({
          queryKey: shiftsKeys.movements(shiftId),
        }),
        queryClient.invalidateQueries({
          queryKey: shiftsKeys.preview(shiftId),
        }),
      );
    await Promise.all(jobs);
  };
  const closeDialog = () => {
    setDialog(null);
    setSelected(null);
    setOpeningCash("");
    setMovementAmount("");
    setMovementReason("");
    setCounts({});
    setClosingNotes("");
    actionKey.current = createId();
    if (routeShiftId) navigate("/shifts", { replace: true });
  };
  const openDialog = (mode: Exclude<Dialog, null>, shift?: CashierShift) => {
    setSelected(shift ?? null);
    setDialog(mode);
    setCounts({});
    actionKey.current = createId();
  };
  const openMutation = useMutation({
    mutationFn: () =>
      shiftsApi.open(
        { openingFloat: Number(openingCash) },
        { idempotencyKey: actionKey.current },
      ),
    onSuccess: async () => {
      showToast(
        t("shifts.openSuccess", "Shift opened successfully."),
        "success",
      );
      closeDialog();
      await refreshAffected();
      navigate("/shifts/current");
    },
    onError: async (error: ApiError) => {
      showToast(error.message || "Unable to open shift.", "error");
      await refreshAffected();
    },
  });
  const movementMutation = useMutation({
    mutationFn: () =>
      shiftsApi.movement(
        selected!.id,
        {
          movementType,
          amount: Number(movementAmount),
          reason: movementReason.trim(),
        },
        { idempotencyKey: actionKey.current },
      ),
    onSuccess: async () => {
      const id = selected!.id;
      showToast("Cash movement recorded.", "success");
      closeDialog();
      await refreshAffected(id);
    },
    onError: async (error: ApiError) => {
      showToast(error.message || "Unable to record cash movement.", "error");
      await refreshAffected(selected?.id);
    },
  });
  const closeMutation = useMutation({
    mutationFn: () =>
      shiftsApi.close(
        selected!.id,
        {
          paymentCounts: (previewQuery.data?.data.paymentSummaries ?? []).map(
            (summary) => ({
              paymentMethodId: summary.payment_method_id,
              countedAmount: Number(counts[summary.payment_method_id]),
            }),
          ),
          closingNotes: closingNotes.trim() || undefined,
        },
        { idempotencyKey: actionKey.current },
      ),
    onSuccess: async () => {
      const id = selected!.id;
      showToast("Shift closed and counts saved.", "success");
      closeDialog();
      await refreshAffected(id);
    },
    onError: async (error: ApiError) => {
      showToast(error.message || "Unable to close shift.", "error");
      await refreshAffected(selected?.id);
      void previewQuery.refetch();
    },
  });

  const totals = useMemo(() => {
    const closed = shifts.filter(
      (shift) => shift.status === "CLOSED" && shift.cash_variance != null,
    );
    return {
      open: shifts.filter((shift) => shift.status === "OPEN").length,
      closed: shifts.filter((shift) => shift.status === "CLOSED").length,
      variance: closed.length
        ? closed.reduce((sum, shift) => sum + Number(shift.cash_variance), 0)
        : null,
    };
  }, [shifts]);
  const canOpen = hasPermission("shifts.open");
  const canMove = (shift: CashierShift) =>
    shift.status === "OPEN" &&
    hasPermission("shifts.cash_movements.create") &&
    (shift.user_id === user?.id || hasPermission("shifts.close_any"));
  const canClose = (shift: CashierShift) =>
    shift.status === "OPEN" &&
    ((shift.user_id === user?.id && hasPermission("shifts.close_own")) ||
      hasPermission("shifts.close_any"));
  const openingValue = Number(openingCash);
  const openingValid =
    openingCash !== "" && Number.isFinite(openingValue) && openingValue >= 0;
  const movementValid =
    Number.isFinite(Number(movementAmount)) &&
    Number(movementAmount) > 0 &&
    !!movementReason.trim();
  const summaries = previewQuery.data?.data.paymentSummaries ?? [];
  const countsValid = isValidShiftCounts(summaries, counts);

  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title={t("shifts.title", "Shifts")}
        subtitle={t(
          "shifts.subtitle",
          "View cashier shifts, cash movements and closing results.",
        )}
        icon={<Clock3 className="h-6 w-6" />}
        actions={
          <div className="flex flex-wrap justify-end gap-2">
            {canOpen && (
              <Button
                size="sm"
                onClick={() => openDialog("open")}
                disabled={!!currentShift}
              >
                <Plus className="h-4 w-4" />
                Open Shift
              </Button>
            )}
            <Button
              size="sm"
              variant="outline"
              onClick={() => listQuery.refetch()}
              disabled={listQuery.isFetching}
            >
              <RefreshCw
                className={`h-4 w-4 ${listQuery.isFetching ? "animate-spin" : ""}`}
              />
              Refresh
            </Button>
          </div>
        }
      />
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Metric
          label="Shifts on this page"
          value={shifts.length}
          icon={Clock3}
        />
        <Metric
          label="Open shifts on this page"
          value={totals.open}
          icon={WalletCards}
          tone="success"
        />
        <Metric
          label="Closed shifts on this page"
          value={totals.closed}
          icon={Banknote}
        />
        <Metric
          label="Closing difference on this page"
          value={
            totals.variance == null ? "—" : formatCurrency(totals.variance)
          }
          icon={Banknote}
          tone={totals.variance === 0 ? "success" : "warning"}
        />
      </div>
      <Card padding="none">
        <div className="flex flex-col gap-3 border-b border-border p-4 sm:flex-row sm:items-end sm:justify-between">
          <label className="block w-full sm:max-w-xs">
            <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Status
            </span>
            <select
              value={status}
              onChange={(event) => {
                setStatus(event.target.value as ShiftStatus | "");
                setPage(1);
              }}
              className="h-11 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground outline-none focus:ring-2 focus:ring-primary/20"
            >
              <option value="">All statuses</option>
              <option value="OPEN">Open</option>
              <option value="CLOSING">Closing</option>
              <option value="CLOSED">Closed</option>
            </select>
          </label>
          <p className="text-xs text-muted-foreground">
            Showing up to {PAGE_SIZE} shifts from the selected branch.
          </p>
        </div>
        {listQuery.isLoading ? (
          <LoadingScreen text="Loading shifts..." />
        ) : listQuery.isError ? (
          <div className="p-5">
            <Alert variant="error">
              {(listQuery.error as ApiError).message}
            </Alert>
          </div>
        ) : !shifts.length ? (
          <div className="p-8">
            <EmptyState
              title="No shifts found"
              description="No shift matches the selected status on this page."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <SortableTable className="w-full min-w-[1180px]">
              <thead className="bg-surface-secondary/70 text-left text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-5 py-3.5">Shift Number</th>
                  <th className="px-5 py-3.5">Cashier</th>
                  <th className="px-5 py-3.5">Branch / Register</th>
                  <th className="px-5 py-3.5">Opened</th>
                  <th className="px-5 py-3.5">Closed</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Opening Cash</th>
                  <th className="px-5 py-3.5 text-right">Closing Difference</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {shifts.map((shift) => (
                  <tr key={shift.id} className="hover:bg-surface-secondary/40">
                    <td className="px-5 py-4 font-mono text-sm font-bold text-foreground">
                      {shift.shift_number}
                    </td>
                    <td className="px-5 py-4 text-sm font-semibold text-foreground">
                      {shiftCashier(shift)}
                    </td>
                    <td className="px-5 py-4 text-sm text-muted-foreground">
                      {shift.branch_name || branch?.name || "Current branch"}
                    </td>
                    <td className="px-5 py-4 text-sm">
                      {dateTime(shift.opened_at)}
                    </td>
                    <td className="px-5 py-4 text-sm">
                      {shift.status === "CLOSED"
                        ? dateTime(shift.closed_at)
                        : "—"}
                    </td>
                    <td className="px-5 py-4">
                      <Status status={shift.status} />
                    </td>
                    <td className="px-5 py-4 text-right text-sm font-semibold">
                      {money(shift.opening_float)}
                    </td>
                    <td
                      className={`px-5 py-4 text-right text-sm font-bold ${Number(shift.cash_variance) < 0 ? "text-destructive" : Number(shift.cash_variance) > 0 ? "text-warning" : "text-foreground"}`}
                    >
                      {shift.status === "CLOSED"
                        ? money(shift.cash_variance)
                        : "—"}
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex justify-end gap-1.5">
                        <Action
                          label="View Details"
                          icon={Eye}
                          onClick={() => openDialog("detail", shift)}
                        />
                        {canMove(shift) && (
                          <Action
                            label="Cash Movement"
                            icon={ArrowDownToLine}
                            onClick={() => openDialog("movement", shift)}
                          />
                        )}
                        {canClose(shift) && (
                          <Action
                            label="Close Shift"
                            icon={WalletCards}
                            primary
                            onClick={() => openDialog("close", shift)}
                          />
                        )}
                        {shift.status === "CLOSED" && (
                          <Action
                            label="Print Summary"
                            icon={Printer}
                            onClick={() => openDialog("detail", shift)}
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
      </Card>
      <div className="flex flex-col items-center justify-between gap-3 rounded-xl border border-border bg-surface p-4 sm:flex-row">
        <p className="text-sm text-muted-foreground">
          Page {page}. The API does not provide a total record count.
        </p>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={page === 1}
            onClick={() => setPage((value) => value - 1)}
          >
            Previous
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={shifts.length < PAGE_SIZE}
            onClick={() => setPage((value) => value + 1)}
          >
            Next
          </Button>
        </div>
      </div>
      <Modal
        isOpen={dialog === "open"}
        onClose={closeDialog}
        title="Open Shift"
        description="Start a cashier shift for the active branch."
        size="md"
      >
        {currentShift ? (
          <Alert variant="warning" title="Shift already open">
            Close {currentShift.shift_number} before starting another shift.
          </Alert>
        ) : (
          <form
            className="space-y-5"
            onSubmit={(event) => {
              event.preventDefault();
              if (openingValid) openMutation.mutate();
            }}
          >
            <Scope branchName={branch?.name} />
            <Input
              label="Opening Cash"
              type="number"
              min="0"
              step="0.01"
              value={openingCash}
              onChange={(event) => setOpeningCash(event.target.value)}
              placeholder="0.00"
              required
            />
            <p className="text-xs text-muted-foreground">
              Enter the cash already in the drawer before sales begin. Zero is
              allowed.
            </p>
            <Actions
              onCancel={closeDialog}
              onSubmit={() => openMutation.mutate()}
              pending={openMutation.isPending}
              disabled={!openingValid}
              label="Open Shift"
            />
          </form>
        )}
      </Modal>
      <Modal
        isOpen={dialog === "movement"}
        onClose={closeDialog}
        title={`Cash Movement · ${selected?.shift_number ?? ""}`}
        description="Use this for cash physically added to or removed from the drawer."
        size="lg"
      >
        <form
          className="space-y-5"
          onSubmit={(event) => {
            event.preventDefault();
            if (movementValid) movementMutation.mutate();
          }}
        >
          <div className="grid grid-cols-2 gap-3">
            {(["CASH_IN", "CASH_OUT"] as CashMovementType[]).map((type) => (
              <button
                type="button"
                key={type}
                onClick={() => setMovementType(type)}
                className={`rounded-xl border p-4 text-left transition ${movementType === type ? "border-primary bg-primary/10 text-primary" : "border-border bg-surface hover:bg-surface-secondary"}`}
              >
                {type === "CASH_IN" ? (
                  <ArrowDownToLine className="mb-2 h-5 w-5" />
                ) : (
                  <ArrowUpFromLine className="mb-2 h-5 w-5" />
                )}
                <span className="text-sm font-bold">
                  {type === "CASH_IN" ? "Add Cash" : "Remove Cash"}
                </span>
              </button>
            ))}
          </div>
          <Input
            label="Amount"
            type="number"
            min="0.01"
            step="0.01"
            value={movementAmount}
            onChange={(event) => setMovementAmount(event.target.value)}
            required
          />
          <Input
            label="Reason"
            value={movementReason}
            onChange={(event) => setMovementReason(event.target.value)}
            maxLength={255}
            placeholder="Why is drawer cash changing?"
            required
          />
          <p className="text-xs text-muted-foreground">
            Do not record an expense or supplier payment here if that
            transaction already changes drawer cash.
          </p>
          <Actions
            onCancel={closeDialog}
            onSubmit={() => movementMutation.mutate()}
            pending={movementMutation.isPending}
            disabled={!movementValid}
            label={movementType === "CASH_IN" ? "Add Cash" : "Remove Cash"}
          />
        </form>
      </Modal>
      <Modal
        isOpen={dialog === "close"}
        onClose={closeDialog}
        title={`Close Shift · ${selected?.shift_number ?? ""}`}
        description="Enter the cash physically counted in the drawer and confirm any other payment totals."
        size="full"
      >
        {detailQuery.isFetching ? (
          <LoadingScreen text="Checking shift status..." />
        ) : detailQuery.isError || detailQuery.data?.data.status !== "OPEN" ? (
          <Alert variant="warning" title="Shift is no longer open">
            This shift is already closed or unavailable. Refresh the shift list.
          </Alert>
        ) : (
          <CloseContent
            preview={previewQuery.data?.data}
            loading={previewQuery.isFetching}
            error={previewQuery.error as ApiError | null}
            counts={counts}
            setCounts={setCounts}
            notes={closingNotes}
            setNotes={setClosingNotes}
            onCancel={closeDialog}
            onSubmit={() => closeMutation.mutate()}
            pending={closeMutation.isPending}
            valid={countsValid}
          />
        )}
      </Modal>
      <Modal
        isOpen={dialog === "detail"}
        onClose={closeDialog}
        title={`Shift Details · ${activeDetail?.shift_number ?? ""}`}
        size="full"
      >
        <DetailContent
          shift={activeDetail}
          loading={detailQuery.isLoading}
          error={detailQuery.error as ApiError | null}
          movements={movementsQuery.data?.data ?? []}
          movementsLoading={movementsQuery.isLoading}
          preview={previewQuery.data?.data}
          onPrint={() => window.print()}
        />
      </Modal>
      {activeDetail?.status === "CLOSED" && (
        <PrintableSummary shift={activeDetail} businessName={business?.name} />
      )}
    </div>
  );
}

function CloseContent({
  preview,
  loading,
  error,
  counts,
  setCounts,
  notes,
  setNotes,
  onCancel,
  onSubmit,
  pending,
  valid,
}: {
  preview?: ShiftClosingPreview;
  loading: boolean;
  error: ApiError | null;
  counts: Record<string, string>;
  setCounts: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  notes: string;
  setNotes: (value: string) => void;
  onCancel: () => void;
  onSubmit: () => void;
  pending: boolean;
  valid: boolean;
}) {
  if (loading) return <LoadingScreen text="Calculating closing totals..." />;
  if (error || !preview)
    return (
      <Alert variant="error" title="Closing preview unavailable">
        {error?.message || "Refresh and try again."}
      </Alert>
    );
  return (
    <form
      className="space-y-5"
      onSubmit={(event) => {
        event.preventDefault();
        if (valid && !pending) onSubmit();
      }}
    >
      <Alert variant="warning" title="Final shift action">
        Closing this shift stops new sales and cash movements under it. Unpaid
        orders and tabs are not cancelled automatically.
      </Alert>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <SmallMetric
          label="Opening cash"
          value={money(preview.shift.opening_float)}
        />
        <SmallMetric label="Cash added" value={money(preview.cashIn)} />
        <SmallMetric label="Cash removed" value={money(preview.cashOut)} />
        <SmallMetric label="Cash drops" value={money(preview.cashDrops)} />
        <SmallMetric
          label="Expected cash"
          value={money(preview.expectedCash)}
        />
      </div>
      <ShiftClosingCounts
        summaries={preview.paymentSummaries}
        counts={counts}
        setCounts={setCounts}
      />
      <label className="block space-y-2">
        <span className="text-sm font-semibold">Closing Notes</span>
        <textarea
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          rows={3}
          maxLength={1000}
          placeholder="Explain shortages, overages or anything the next manager should know."
          className="w-full rounded-lg border border-border bg-background p-3 text-sm outline-none focus:ring-2 focus:ring-primary/20"
        />
      </label>
      <Actions
        onCancel={onCancel}
        onSubmit={onSubmit}
        pending={pending}
        disabled={!valid}
        label="Close Shift"
      />
    </form>
  );
}

function DetailContent({
  shift,
  loading,
  error,
  movements,
  movementsLoading,
  preview,
  onPrint,
}: {
  shift: CashierShift | null | undefined;
  loading: boolean;
  error: ApiError | null;
  movements: CashMovement[];
  movementsLoading: boolean;
  preview?: ShiftClosingPreview;
  onPrint: () => void;
}) {
  if (loading) return <LoadingScreen text="Loading shift details..." />;
  if (error || !shift)
    return (
      <Alert variant="error" title="Shift unavailable">
        {error?.message || "Shift not found."}
      </Alert>
    );
  const summaries =
    shift.status === "CLOSED"
      ? (shift.paymentSummaries ?? [])
      : (preview?.paymentSummaries ?? []);
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Status status={shift.status} />
        {shift.status === "CLOSED" && (
          <Button size="sm" variant="outline" onClick={onPrint}>
            <Printer className="h-4 w-4" />
            Print Summary
          </Button>
        )}
      </div>
      {shift.status === "CLOSED" && shift.counted_cash == null && (
        <Alert variant="warning" title="Unverified closing">
          This historical test shift was administratively closed without a
          physical count. No cash variance was measured or posted.
        </Alert>
      )}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <SmallMetric label="Cashier" value={shiftCashier(shift)} />
        <SmallMetric
          label="Branch"
          value={shift.branch_name || "Current branch"}
        />
        <SmallMetric label="Opened" value={dateTime(shift.opened_at)} />
        <SmallMetric label="Closed" value={dateTime(shift.closed_at)} />
        <SmallMetric label="Opening cash" value={money(shift.opening_float)} />
        <SmallMetric
          label="Expected cash"
          value={money(shift.expected_cash ?? preview?.expectedCash)}
        />
        <SmallMetric
          label="Counted cash"
          value={shift.status === "CLOSED" ? money(shift.counted_cash) : "—"}
        />
        <SmallMetric
          label="Closing difference"
          value={
            shift.status === "CLOSED"
              ? shift.cash_variance == null
                ? "Not measured"
                : differenceText(Number(shift.cash_variance))
              : "—"
          }
        />
      </div>
      <section>
        <h3 className="mb-3 font-bold">Payment Summary</h3>
        <PaymentSummaryTable
          summaries={summaries}
          closed={shift.status === "CLOSED"}
        />
      </section>
      <section>
        <h3 className="mb-3 font-bold">Cash-Movement History</h3>
        {movementsLoading ? (
          <LoadingScreen text="Loading movements..." />
        ) : !movements.length ? (
          <EmptyState
            title="No cash movements"
            description="No manual drawer adjustments were recorded."
          />
        ) : (
          <div className="overflow-x-auto rounded-xl border border-border">
            <SortableTable className="w-full min-w-[720px]">
              <thead className="bg-surface-secondary text-left text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-5 py-3">Date / Time</th>
                  <th className="px-5 py-3">Type</th>
                  <th className="px-5 py-3 text-right">Amount</th>
                  <th className="px-5 py-3">Reason</th>
                  <th className="px-5 py-3">Recorded By</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {movements.map((item) => (
                  <tr key={item.id}>
                    <td className="px-5 py-4 text-sm">
                      {dateTime(item.created_at)}
                    </td>
                    <td className="px-5 py-4 text-sm font-semibold">
                      {item.movement_type === "CASH_IN"
                        ? "Cash Added"
                        : "Cash Removed"}
                    </td>
                    <td className="px-5 py-4 text-right font-semibold">
                      {money(item.amount)}
                    </td>
                    <td className="px-5 py-4 text-sm">{item.reason}</td>
                    <td className="px-5 py-4 text-sm text-muted-foreground">
                      {item.recorded_by_name || "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </SortableTable>
          </div>
        )}
      </section>
      {shift.closing_notes && (
        <Alert variant="info" title="Closing Notes">
          {shift.closing_notes}
        </Alert>
      )}
    </div>
  );
}

function PaymentSummaryTable({
  summaries,
  closed,
}: {
  summaries: ShiftPaymentSummary[];
  closed: boolean;
}) {
  if (!summaries.length)
    return (
      <EmptyState
        title="No payment summary"
        description="No payment methods were returned for this shift."
      />
    );
  return (
    <div className="overflow-x-auto rounded-xl border border-border">
      <SortableTable className="w-full min-w-[640px]">
        <thead className="bg-surface-secondary text-left text-xs uppercase text-muted-foreground">
          <tr>
            <th className="px-5 py-3">Payment Method</th>
            <th className="px-5 py-3 text-right">Expected Amount</th>
            {closed && (
              <>
                <th className="px-5 py-3 text-right">Counted Amount</th>
                <th className="px-5 py-3 text-right">Difference</th>
              </>
            )}
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {summaries.map((item) => (
            <tr key={item.payment_method_id}>
              <td className="px-5 py-4 font-semibold">{item.name}</td>
              <td className="px-5 py-4 text-right">
                {money(item.expected_amount)}
              </td>
              {closed && (
                <>
                  <td className="px-5 py-4 text-right">
                    {money(item.counted_amount)}
                  </td>
                  <td className="px-5 py-4 text-right font-semibold">
                    {item.variance_amount == null
                      ? "—"
                      : differenceText(Number(item.variance_amount))}
                  </td>
                </>
              )}
            </tr>
          ))}
        </tbody>
      </SortableTable>
    </div>
  );
}
function PrintableSummary({
  shift,
  businessName,
}: {
  shift: CashierShift;
  businessName?: string;
}) {
  return (
    <section className="hidden print:block">
      <h1>Shift Closing Summary</h1>
      <p>
        {businessName || "Business"} · {shift.branch_name || "Branch"}
      </p>
      <dl>
        <dt>Shift</dt>
        <dd>{shift.shift_number}</dd>
        <dt>Cashier</dt>
        <dd>{shiftCashier(shift)}</dd>
        <dt>Opened</dt>
        <dd>{dateTime(shift.opened_at)}</dd>
        <dt>Closed</dt>
        <dd>{dateTime(shift.closed_at)}</dd>
        <dt>Opening cash</dt>
        <dd>{money(shift.opening_float)}</dd>
        <dt>Expected cash</dt>
        <dd>{money(shift.expected_cash)}</dd>
        <dt>Counted cash</dt>
        <dd>{money(shift.counted_cash)}</dd>
        <dt>Difference</dt>
        <dd>{money(shift.cash_variance)}</dd>
        <dt>Notes</dt>
        <dd>{shift.closing_notes || "—"}</dd>
      </dl>
      <h2>Payment Counts</h2>
      <SortableTable>
        <thead>
          <tr>
            <th>Method</th>
            <th>Expected</th>
            <th>Counted</th>
            <th>Difference</th>
          </tr>
        </thead>
        <tbody>
          {(shift.paymentSummaries ?? []).map((item) => (
            <tr key={item.payment_method_id}>
              <td>{item.name}</td>
              <td>{money(item.expected_amount)}</td>
              <td>{money(item.counted_amount)}</td>
              <td>{money(item.variance_amount)}</td>
            </tr>
          ))}
        </tbody>
      </SortableTable>
    </section>
  );
}
function Scope({ branchName }: { branchName?: string }) {
  return (
    <div className="rounded-xl bg-primary/5 p-4">
      <p className="text-xs font-semibold uppercase text-muted-foreground">
        Active branch
      </p>
      <p className="font-bold text-foreground">
        {branchName || "Selected branch"}
      </p>
      <p className="mt-1 text-xs text-muted-foreground">
        The authenticated branch context determines where this shift is opened.
      </p>
    </div>
  );
}
function Status({ status }: { status: ShiftStatus }) {
  const style =
    status === "OPEN"
      ? "bg-success/10 text-success"
      : status === "CLOSING"
        ? "bg-warning/10 text-warning"
        : "bg-surface-secondary text-muted-foreground";
  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-1 text-xs font-bold ${style}`}
    >
      {status}
    </span>
  );
}
function differenceText(value: number) {
  if (Math.abs(value) < 0.005) return "Balanced";
  return value < 0
    ? `Short by ${formatCurrency(Math.abs(value))}`
    : `Over by ${formatCurrency(value)}`;
}
function SmallMetric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-surface-secondary p-4">
      <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
      <p className="mt-1 text-sm font-bold text-foreground">{value}</p>
    </div>
  );
}
function Metric({
  label,
  value,
  icon: Icon,
  tone = "primary",
}: {
  label: string;
  value: string | number;
  icon: React.ComponentType<{ className?: string }>;
  tone?: "primary" | "success" | "warning";
}) {
  const color =
    tone === "success"
      ? "bg-success/10 text-success"
      : tone === "warning"
        ? "bg-warning/10 text-warning"
        : "bg-primary/10 text-primary";
  return (
    <Card>
      <div className="flex items-center gap-3">
        <div
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${color}`}
        >
          <Icon className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <p className="text-xs text-muted-foreground">{label}</p>
          <p className="truncate text-xl font-bold text-foreground">
            {typeof value === "number" ? value.toLocaleString() : value}
          </p>
        </div>
      </div>
    </Card>
  );
}
function Action({
  label,
  icon: Icon,
  onClick,
  primary,
}: {
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  onClick: () => void;
  primary?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-label={label}
      className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition ${primary ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground hover:bg-surface-secondary hover:text-foreground"}`}
    >
      <Icon className="h-3.5 w-3.5" />
      <span className="hidden 2xl:inline">{label}</span>
    </button>
  );
}
function Actions({
  onCancel,
  onSubmit,
  pending,
  disabled,
  label,
}: {
  onCancel: () => void;
  onSubmit: () => void;
  pending: boolean;
  disabled: boolean;
  label: string;
}) {
  return (
    <div className="flex justify-end gap-2 border-t border-border pt-4">
      <Button variant="outline" onClick={onCancel} disabled={pending}>
        Cancel
      </Button>
      <Button onClick={onSubmit} isLoading={pending} disabled={disabled}>
        {label}
      </Button>
    </div>
  );
}
