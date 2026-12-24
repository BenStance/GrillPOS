import { SortableTable } from "@/components/common/SortableTable";
import { createId } from "@/lib/random-id";
import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Banknote,
  Clock3,
  CreditCard,
  ExternalLink,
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
  CashMovementType,
  CashierShift,
  ShiftPaymentHistory,
  ShiftPaymentSummary,
} from "../shifts.types";

type Dialog = "open" | "movement" | "close" | null;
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
const differenceText = (value: number) =>
  Math.abs(value) < 0.005
    ? "Balanced"
    : value < 0
      ? `Short by ${formatCurrency(Math.abs(value))}`
      : `Over by ${formatCurrency(value)}`;

export default function CurrentShiftPage() {
  const { t } = useTranslation();
  const { user, business, branch } = useAuth();
  const { hasPermission } = usePermissions();
  const { showToast } = useToast();
  const client = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();
  const { id: legacyShiftId } = useParams();
  const [dialog, setDialog] = useState<Dialog>(null);
  const [openingCash, setOpeningCash] = useState("");
  const [movementType, setMovementType] = useState<CashMovementType>("CASH_IN");
  const [movementAmount, setMovementAmount] = useState("");
  const [movementReason, setMovementReason] = useState("");
  const [counts, setCounts] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState("");
  const [closedResult, setClosedResult] = useState<CashierShift | null>(null);
  const [paymentPage, setPaymentPage] = useState(1);
  const actionKey = useRef(createId());

  const currentQuery = useQuery({
    queryKey: [...shiftsKeys.current(), business?.id, branch?.id],
    queryFn: ({ signal }) => shiftsApi.current({ signal }),
    enabled: !!business?.id && !!branch?.id,
    retry: false,
    refetchInterval: (query) =>
      document.visibilityState === "visible" &&
      (query.state.error as ApiError | null)?.statusCode !== 404
        ? 30_000
        : false,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: false,
  });
  const noCurrentShift =
    currentQuery.isError && (currentQuery.error as ApiError).statusCode === 404;
  const shift =
    !noCurrentShift && currentQuery.data?.data?.status === "OPEN"
      ? currentQuery.data.data
      : undefined;
  const movementsQuery = useQuery({
    queryKey: shiftsKeys.movements(shift?.id ?? ""),
    queryFn: ({ signal }) => shiftsApi.movements(shift!.id, { signal }),
    enabled: !!shift?.id,
    refetchInterval: () =>
      document.visibilityState === "visible" ? 30_000 : false,
  });
  const paymentsQuery = useQuery({
    queryKey: shiftsKeys.payments(shift?.id ?? "", paymentPage),
    queryFn: ({ signal }) =>
      shiftsApi.payments(shift!.id, paymentPage, 20, { signal }),
    enabled: !!shift?.id,
    refetchInterval: () =>
      document.visibilityState === "visible" ? 30_000 : false,
  });
  const canClose =
    !!shift &&
    (hasPermission("shifts.close_own") || hasPermission("shifts.close_any"));
  const previewQuery = useQuery({
    queryKey: shiftsKeys.preview(shift?.id ?? ""),
    queryFn: ({ signal }) => shiftsApi.preview(shift!.id, { signal }),
    enabled: !!shift?.id && canClose,
    staleTime: 0,
    retry: false,
  });
  const preview = previewQuery.data?.data;

  useEffect(() => {
    const requested = new URLSearchParams(location.search).get("action");
    const legacyAction =
      location.pathname === "/shifts/open"
        ? "open"
        : location.pathname.endsWith("/cash-movement")
          ? "movement"
          : location.pathname.endsWith("/close")
            ? "close"
            : null;
    const action = requested ?? legacyAction;
    if (!action) return;
    if (legacyShiftId && shift && legacyShiftId !== shift.id) {
      navigate(`/shifts/${legacyShiftId}`, { replace: true });
      return;
    }
    if (action === "open" && hasPermission("shifts.open")) setDialog("open");
    if (
      action === "movement" &&
      shift &&
      hasPermission("shifts.cash_movements.create")
    )
      setDialog("movement");
    if (action === "close" && shift && canClose) setDialog("close");
  }, [
    canClose,
    hasPermission,
    legacyShiftId,
    location.pathname,
    location.search,
    navigate,
    shift,
  ]);

  const refresh = async (id?: string) => {
    const tasks = [
      client.invalidateQueries({ queryKey: shiftsKeys.current() }),
      client.invalidateQueries({ queryKey: shiftsKeys.lists() }),
      client.invalidateQueries({ queryKey: posKeys.all }),
    ];
    if (id)
      tasks.push(
        client.invalidateQueries({ queryKey: shiftsKeys.detail(id) }),
        client.invalidateQueries({ queryKey: shiftsKeys.movements(id) }),
        client.invalidateQueries({
          queryKey: ["shifts", "detail", id, "payments"],
        }),
        client.invalidateQueries({ queryKey: shiftsKeys.preview(id) }),
      );
    await Promise.all(tasks);
  };
  const closeDialog = () => {
    setDialog(null);
    setOpeningCash("");
    setMovementAmount("");
    setMovementReason("");
    setCounts({});
    setNotes("");
    actionKey.current = createId();
    if (location.pathname !== "/shifts/current" || location.search)
      navigate("/shifts/current", { replace: true });
  };
  const showDialog = (next: Exclude<Dialog, null>) => {
    setDialog(next);
    setCounts({});
    actionKey.current = createId();
    if (next === "close") void previewQuery.refetch();
  };

  const openMutation = useMutation({
    mutationFn: () =>
      shiftsApi.open(
        { openingFloat: Number(openingCash) },
        { idempotencyKey: actionKey.current },
      ),
    onSuccess: async () => {
      showToast("Shift opened successfully.", "success");
      closeDialog();
      await refresh();
    },
    onError: async (error: ApiError) => {
      showToast(error.message || "Unable to open shift.", "error");
      await refresh();
    },
  });
  const movementMutation = useMutation({
    mutationFn: () =>
      shiftsApi.movement(
        shift!.id,
        {
          movementType,
          amount: Number(movementAmount),
          reason: movementReason.trim(),
        },
        { idempotencyKey: actionKey.current },
      ),
    onSuccess: async () => {
      const id = shift!.id;
      showToast("Cash movement recorded.", "success");
      closeDialog();
      await refresh(id);
    },
    onError: async (error: ApiError) => {
      showToast(error.message || "Unable to record cash movement.", "error");
      await refresh(shift?.id);
    },
  });
  const closeMutation = useMutation({
    mutationFn: () =>
      shiftsApi.close(
        shift!.id,
        {
          paymentCounts: (preview?.paymentSummaries ?? []).map((item) => ({
            paymentMethodId: item.payment_method_id,
            countedAmount: Number(counts[item.payment_method_id]),
          })),
          closingNotes: notes.trim() || undefined,
        },
        { idempotencyKey: actionKey.current },
      ),
    onSuccess: async (response) => {
      setClosedResult(response.data);
      showToast(`Shift ${response.data.shift_number} closed.`, "success");
      closeDialog();
      await refresh(response.data.id);
    },
    onError: async (error: ApiError) => {
      showToast(error.message || "Unable to close shift.", "error");
      await refresh(shift?.id);
      void previewQuery.refetch();
    },
  });

  if (currentQuery.isLoading)
    return (
      <LoadingScreen text={t("shifts.loading", "Loading current shift...")} />
    );
  if (currentQuery.isError && !noCurrentShift)
    return (
      <div className="space-y-6 pb-10">
        <PageHeader
          title="Current Shift"
          icon={<Clock3 className="h-6 w-6" />}
        />
        <Alert variant="error" title="Current shift could not be loaded">
          {(currentQuery.error as ApiError).message}
        </Alert>
        <Button variant="outline" onClick={() => currentQuery.refetch()}>
          <RefreshCw className="h-4 w-4" />
          Try Again
        </Button>
      </div>
    );

  const openingValue = Number(openingCash);
  const openingValid =
    openingCash !== "" && Number.isFinite(openingValue) && openingValue >= 0;
  const movementValid =
    Number(movementAmount) > 0 &&
    Number.isFinite(Number(movementAmount)) &&
    !!movementReason.trim();
  // /shifts/current already includes live totals. Keep the summary visible
  // even when the separate closing-preview request fails or is unavailable.
  const summaries = shift?.paymentSummaries?.length
    ? shift.paymentSummaries
    : (preview?.paymentSummaries ?? []);
  const countsValid = isValidShiftCounts(
    preview?.paymentSummaries ?? [],
    counts,
  );

  if (!shift)
    return (
      <div className="space-y-6 pb-10">
        <PageHeader
          title="Current Shift"
          subtitle="Manage your active cashier shift."
          icon={<Clock3 className="h-6 w-6" />}
          actions={
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate("/shifts")}
            >
              View Branch Shifts
            </Button>
          }
        />
        <Card>
          <EmptyState
            icon={<WalletCards className="h-12 w-12" />}
            title="No shift under your account"
            description={
              hasPermission("shifts.close_any")
                ? "A shift opened by another cashier or owner appears on the Shifts page, where you can review and close it."
                : "Open a shift before recording sales or receiving payments."
            }
            action={
              hasPermission("shifts.close_any")
                ? {
                    label: "Manage Branch Shifts",
                    onClick: () => navigate("/shifts"),
                  }
                : hasPermission("shifts.open")
                  ? { label: "Open Shift", onClick: () => showDialog("open") }
                  : undefined
            }
          />
        </Card>
        <OpenModal
          open={dialog === "open"}
          onClose={closeDialog}
          branchName={branch?.name}
          value={openingCash}
          setValue={setOpeningCash}
          valid={openingValid}
          pending={openMutation.isPending}
          onSubmit={() => openMutation.mutate()}
        />
        <ClosedResultModal
          shift={closedResult}
          businessName={business?.name}
          branchName={branch?.name}
          onClose={() => setClosedResult(null)}
        />
      </div>
    );

  const cashier =
    shift.cashier_name ||
    `${user?.firstName ?? ""} ${user?.lastName ?? ""}`.trim() ||
    "Current user";
  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title="Current Shift"
        subtitle={`${shift.shift_number} · Opened ${dateTime(shift.opened_at)}`}
        icon={<Clock3 className="h-6 w-6" />}
        actions={
          <div className="flex flex-wrap justify-end gap-2">
            <Button size="sm" onClick={() => navigate("/pos")}>
              <ExternalLink className="h-4 w-4" />
              Open POS
            </Button>
            {hasPermission("shifts.cash_movements.create") && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => showDialog("movement")}
              >
                <Banknote className="h-4 w-4" />
                Add / Remove Cash
              </Button>
            )}
            {canClose && (
              <Button
                size="sm"
                variant="warning"
                onClick={() => showDialog("close")}
              >
                <WalletCards className="h-4 w-4" />
                Close Shift
              </Button>
            )}
            <Button
              size="sm"
              variant="outline"
              onClick={() => refresh(shift.id)}
              disabled={currentQuery.isFetching}
            >
              <RefreshCw
                className={`h-4 w-4 ${currentQuery.isFetching ? "animate-spin" : ""}`}
              />
              Refresh
            </Button>
          </div>
        }
      />
      <Card>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <Identity label="Shift Number" value={shift.shift_number} />
          <Identity label="Cashier" value={cashier} />
          <Identity
            label="Branch"
            value={shift.branch_name || branch?.name || "Current branch"}
          />
          <Identity label="Opened" value={dateTime(shift.opened_at)} />
          <Identity label="Status" value={shift.status} />
        </div>
      </Card>
      {previewQuery.isError && (
        <Alert variant="warning" title="Live closing totals unavailable">
          {(previewQuery.error as ApiError).message}
        </Alert>
      )}
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-5">
        <Metric
          label="Opening cash"
          value={money(shift.opening_float)}
          icon={WalletCards}
        />
        <Metric
          label="Cash added"
          value={money(preview?.cashIn ?? shift.cashIn)}
          icon={ArrowDownToLine}
          tone="success"
        />
        <Metric
          label="Cash removed"
          value={money(preview?.cashOut ?? shift.cashOut)}
          icon={ArrowUpFromLine}
          tone="warning"
        />
        <Metric
          label="Payment collections"
          value={money(preview?.totalSales ?? shift.totalSales)}
          icon={CreditCard}
        />
        <Metric
          label="Expected cash"
          value={money(
            preview?.expectedCash ?? shift.expectedCash ?? shift.expected_cash,
          )}
          icon={Banknote}
          tone="success"
        />
      </div>
      <Card padding="none">
        <div className="border-b border-border px-5 py-4">
          <h2 className="font-bold">Payment Summary</h2>
          <p className="text-xs text-muted-foreground">
            Collections by payment method. Cash expected includes the opening
            float and drawer movements.
          </p>
        </div>
        {previewQuery.isLoading && !summaries.length ? (
          <LoadingScreen text="Calculating payment totals..." />
        ) : previewQuery.isError && !summaries.length ? (
          <div className="p-5">
            <Alert variant="error">
              Payment totals could not be loaded. Refresh the shift to try
              again.
            </Alert>
          </div>
        ) : (
          <PaymentSummary summaries={summaries} />
        )}
      </Card>
      <Card padding="none">
        <div className="border-b border-border px-5 py-4">
          <h2 className="font-bold">Payment History</h2>
          <p className="text-xs text-muted-foreground">
            POS payments recorded against this shift, including reversals.
          </p>
        </div>
        {paymentsQuery.isLoading ? (
          <LoadingScreen text="Loading shift payments..." />
        ) : paymentsQuery.isError ? (
          <div className="p-5">
            <Alert variant="error">
              {(paymentsQuery.error as ApiError).message}
            </Alert>
          </div>
        ) : (
          <PaymentHistory
            history={paymentsQuery.data?.data}
            page={paymentPage}
            setPage={setPaymentPage}
          />
        )}
      </Card>
      <Card padding="none">
        <div className="border-b border-border px-5 py-4">
          <h2 className="font-bold">Cash-Movement History</h2>
          <p className="text-xs text-muted-foreground">
            Manual drawer additions and removals only. POS payments appear in
            Payment History above; the opening float is shown separately.
          </p>
        </div>
        {movementsQuery.isLoading ? (
          <LoadingScreen text="Loading cash movements..." />
        ) : movementsQuery.isError ? (
          <div className="p-5">
            <Alert variant="error">
              {(movementsQuery.error as ApiError).message}
            </Alert>
          </div>
        ) : !movementsQuery.data?.data.length ? (
          <div className="p-8">
            <EmptyState
              title="No manual cash movements"
              description="No cash was manually added to or removed from this drawer."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <SortableTable className="w-full min-w-[760px]">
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
                {movementsQuery.data.data.map((item) => (
                  <tr key={item.id}>
                    <td className="px-5 py-4 text-sm">
                      {dateTime(item.created_at)}
                    </td>
                    <td className="px-5 py-4 font-semibold">
                      {item.movement_type === "CASH_IN"
                        ? "Cash Added"
                        : "Cash Removed"}
                    </td>
                    <td className="px-5 py-4 text-right font-semibold">
                      {money(item.amount)}
                    </td>
                    <td className="px-5 py-4 text-sm">{item.reason}</td>
                    <td className="px-5 py-4 text-sm text-muted-foreground">
                      {item.recorded_by_name || cashier}
                    </td>
                  </tr>
                ))}
              </tbody>
            </SortableTable>
          </div>
        )}
      </Card>
      <Modal
        isOpen={dialog === "movement"}
        onClose={closeDialog}
        title={`Cash Movement · ${shift.shift_number}`}
        description="Use this for transfers between petty cash and the drawer."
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
                key={type}
                type="button"
                onClick={() => setMovementType(type)}
                className={`rounded-xl border p-4 text-left ${movementType === type ? "border-primary bg-primary/10 text-primary" : "border-border bg-surface"}`}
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
            required
          />
          <p className="text-xs text-muted-foreground">
            This posts a transfer between Cash on Hand and Petty Cash. Record
            purchases as Expenses instead; never duplicate supplier payments.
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
        title={`Close Shift · ${shift.shift_number}`}
        description="Enter the cash physically counted in the drawer and confirm any other payment totals."
        size="full"
      >
        {previewQuery.isFetching ? (
          <LoadingScreen text="Refreshing closing preview..." />
        ) : previewQuery.isError || !preview ? (
          <Alert variant="error" title="Closing preview unavailable">
            {(previewQuery.error as ApiError | null)?.message ||
              "Refresh and try again."}
          </Alert>
        ) : (
          <form
            className="space-y-5"
            onSubmit={(event) => {
              event.preventDefault();
              if (countsValid && !closeMutation.isPending)
                closeMutation.mutate();
            }}
          >
            <Alert variant="warning" title="Final shift action">
              Closing this shift stops new sales and cash movements under it.
              All counted totals must match expected amounts.
            </Alert>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
              <Identity
                label="Opening cash"
                value={money(preview.shift.opening_float)}
              />
              <Identity label="Cash added" value={money(preview.cashIn)} />
              <Identity label="Cash removed" value={money(preview.cashOut)} />
              <Identity label="Cash drops" value={money(preview.cashDrops)} />
              <Identity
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
                placeholder="Optional closing notes"
                className="w-full rounded-lg border border-border bg-background p-3 text-sm outline-none focus:ring-2 focus:ring-primary/20"
              />
            </label>
            <Actions
              onCancel={closeDialog}
              onSubmit={() => closeMutation.mutate()}
              pending={closeMutation.isPending}
              disabled={!countsValid}
              label="Close Shift"
            />
          </form>
        )}
      </Modal>
      <section className="hidden print:block">
        <h1>Shift Closing Summary</h1>
        <p>{branch?.name}</p>
        <dl>
          <dt>Shift</dt>
          <dd>{shift.shift_number}</dd>
          <dt>Cashier</dt>
          <dd>{cashier}</dd>
          <dt>Opened</dt>
          <dd>{dateTime(shift.opened_at)}</dd>
          <dt>Opening cash</dt>
          <dd>{money(shift.opening_float)}</dd>
          <dt>Expected cash</dt>
          <dd>{money(preview?.expectedCash)}</dd>
        </dl>
      </section>
    </div>
  );
}

function ClosedResultModal({
  shift,
  businessName,
  branchName,
  onClose,
}: {
  shift: CashierShift | null;
  businessName?: string;
  branchName?: string;
  onClose: () => void;
}) {
  return (
    <>
      <Modal
        isOpen={!!shift}
        onClose={onClose}
        title={`Shift Closed · ${shift?.shift_number ?? ""}`}
        description="The confirmed closing values have been saved."
        size="xl"
      >
        {shift && (
          <div className="space-y-5">
            <Alert variant="success" title="Closing completed">
              This shift is now read-only.
            </Alert>
            <div className="grid gap-3 sm:grid-cols-2">
              <Identity
                label="Expected cash"
                value={money(shift.expected_cash)}
              />
              <Identity
                label="Counted cash"
                value={money(shift.counted_cash)}
              />
              <Identity
                label="Closing difference"
                value={differenceText(Number(shift.cash_variance ?? 0))}
              />
              <Identity label="Closed" value={dateTime(shift.closed_at)} />
            </div>
            <PaymentSummary summaries={shift.paymentSummaries ?? []} />
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={onClose}>
                Done
              </Button>
              <Button onClick={() => window.print()}>
                <PrinterIcon />
                Print Summary
              </Button>
            </div>
          </div>
        )}
      </Modal>
      {shift && (
        <section className="hidden print:block">
          <h1>Shift Closing Summary</h1>
          <p>
            {businessName || "Business"} ·{" "}
            {branchName || shift.branch_name || "Branch"}
          </p>
          <dl>
            <dt>Shift</dt>
            <dd>{shift.shift_number}</dd>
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
      )}
    </>
  );
}
function PrinterIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="h-4 w-4"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
    >
      <path d="M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2M6 14h12v8H6z" />
    </svg>
  );
}
function OpenModal({
  open,
  onClose,
  branchName,
  value,
  setValue,
  valid,
  pending,
  onSubmit,
}: {
  open: boolean;
  onClose: () => void;
  branchName?: string;
  value: string;
  setValue: (value: string) => void;
  valid: boolean;
  pending: boolean;
  onSubmit: () => void;
}) {
  return (
    <Modal
      isOpen={open}
      onClose={onClose}
      title="Open Shift"
      description="Start a cashier shift for the active branch."
      size="md"
    >
      <form
        className="space-y-5"
        onSubmit={(event) => {
          event.preventDefault();
          if (valid) onSubmit();
        }}
      >
        <div className="rounded-xl bg-primary/5 p-4">
          <p className="text-xs font-semibold uppercase text-muted-foreground">
            Active branch
          </p>
          <p className="font-bold">{branchName || "Selected branch"}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            The authenticated branch context determines where this shift is
            opened.
          </p>
        </div>
        <Input
          label="Opening Cash"
          type="number"
          min="0"
          step="0.01"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          placeholder="0.00"
          required
        />
        <p className="text-xs text-muted-foreground">
          Enter the cash already in the drawer before sales begin. Zero is
          allowed.
        </p>
        <Actions
          onCancel={onClose}
          onSubmit={onSubmit}
          pending={pending}
          disabled={!valid}
          label="Open Shift"
        />
      </form>
    </Modal>
  );
}
function PaymentSummary({ summaries }: { summaries: ShiftPaymentSummary[] }) {
  if (!summaries.length)
    return (
      <div className="p-8">
        <EmptyState
          title="No payment activity"
          description="Payment method totals will appear after collections are recorded."
        />
      </div>
    );
  return (
    <div className="overflow-x-auto">
      <SortableTable className="w-full min-w-[520px]">
        <thead className="bg-surface-secondary text-left text-xs uppercase text-muted-foreground">
          <tr>
            <th className="px-5 py-3">Payment Method</th>
            <th className="px-5 py-3 text-right">Expected Amount</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {summaries.map((item) => (
            <tr key={item.payment_method_id}>
              <td className="px-5 py-4 font-semibold">{item.name}</td>
              <td className="px-5 py-4 text-right font-semibold">
                {money(item.expected_amount)}
              </td>
            </tr>
          ))}
        </tbody>
      </SortableTable>
    </div>
  );
}
function PaymentHistory({
  history,
  page,
  setPage,
}: {
  history?: ShiftPaymentHistory;
  page: number;
  setPage: React.Dispatch<React.SetStateAction<number>>;
}) {
  if (!history?.items.length)
    return (
      <div className="p-8">
        <EmptyState
          title="No payments on this shift"
          description="Completed POS payments will appear here once recorded against this cashier shift."
        />
      </div>
    );
  return (
    <>
      <div className="overflow-x-auto">
        <SortableTable className="w-full min-w-[850px]">
          <thead className="bg-surface-secondary text-left text-xs uppercase text-muted-foreground">
            <tr>
              <th className="px-5 py-3">Received</th>
              <th className="px-5 py-3">Tab</th>
              <th className="px-5 py-3">Method</th>
              <th className="px-5 py-3">Received By</th>
              <th className="px-5 py-3">Status</th>
              <th className="px-5 py-3 text-right">Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {history.items.map((item) => (
              <tr key={item.id}>
                <td className="px-5 py-4 text-sm">
                  {dateTime(item.received_at)}
                </td>
                <td className="px-5 py-4 font-mono text-sm">
                  {item.tab_number}
                </td>
                <td className="px-5 py-4 text-sm font-semibold">
                  {item.payment_method_name}
                </td>
                <td className="px-5 py-4 text-sm">{item.received_by_name}</td>
                <td className="px-5 py-4 text-xs font-semibold">
                  {item.status}
                </td>
                <td className="px-5 py-4 text-right font-semibold">
                  {money(item.amount)}
                </td>
              </tr>
            ))}
          </tbody>
        </SortableTable>
      </div>
      {history.pagination.totalPages > 1 && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-5 py-3">
          <span className="text-sm text-muted-foreground">
            Page {history.pagination.page} of {history.pagination.totalPages} ·{" "}
            {history.pagination.total} payments
          </span>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage((value) => value - 1)}
            >
              Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= history.pagination.totalPages}
              onClick={() => setPage((value) => value + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </>
  );
}
function Identity({ label, value }: { label: string; value: string }) {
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
  value: string;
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
          <p className="truncate text-lg font-bold">{value}</p>
        </div>
      </div>
    </Card>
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
