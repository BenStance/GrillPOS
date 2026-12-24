import { SortableTable } from "@/components/common/SortableTable";
import { createId } from "@/lib/random-id";
// /features/sales/pages/OrderListPage.tsx
import { useState, useMemo, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Receipt,
  Search,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Sliders,
  X,
  Filter,
  Eye,
  Clock,
  CheckCircle2,
  XCircle,
  Timer,
  UtensilsCrossed,
  CreditCard,
  Building2,
  Table,
  Inbox,
  Pencil,
  Package,
} from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Alert } from "@/components/ui/Alert";
import { EmptyState } from "@/components/common/EmptyState";
import { LoadingScreen } from "@/components/common/LoadingScreen";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { useTheme } from "@/app/providers/ThemeProvider";
import { useDebounce } from "@/hooks/useDebounce";
import { useAuth } from "@/hooks/useAuth";
import { usePermissions } from "@/hooks/usePermissions";
import { formatCurrency } from "@/utils/currency";
import { posApi } from "@/features/sales/api/pos.api";
import { posKeys } from "@/features/sales/api/pos.keys";
import { usePOSInitialization } from "@/features/sales/hooks/usePOSInitialization";
import type {
  PosOrder,
  PosOrderStatus,
} from "@/features/sales/types/pos.types";
import type { ApiError } from "@/types/api.types";

// ============================================================================
// CONSTANTS
// ============================================================================

const PAGE_SIZE_OPTIONS = [10, 20, 50, 100];

const STATUS_CONFIG: Record<
  PosOrderStatus,
  {
    color: string;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }
> = {
  DRAFT: { color: "#8A7A6E", label: "Draft", icon: Clock },
  OPEN: { color: "#3A6B8C", label: "Open", icon: Clock },
  SENT: { color: "#D4893B", label: "Sent", icon: UtensilsCrossed },
  IN_PREPARATION: { color: "#D4893B", label: "In Preparation", icon: Timer },
  READY: { color: "#2D7D46", label: "Ready", icon: CheckCircle2 },
  SERVED: { color: "#2D7D46", label: "Served", icon: CheckCircle2 },
  PARTIALLY_PAID: {
    color: "#D4893B",
    label: "Partially Paid",
    icon: CreditCard,
  },
  PAID: { color: "#2D7D46", label: "Paid", icon: CheckCircle2 },
  CLOSED: { color: "#8A7A6E", label: "Closed", icon: CheckCircle2 },
  VOIDED: { color: "#B22222", label: "Voided", icon: XCircle },
  CANCELLED: { color: "#B22222", label: "Cancelled", icon: XCircle },
};

const STATUS_FILTERS: Array<{ value: PosOrderStatus | ""; label: string }> = [
  { value: "", label: "All" },
  { value: "OPEN", label: "Open" },
  { value: "SENT", label: "Sent" },
  { value: "IN_PREPARATION", label: "In Prep" },
  { value: "READY", label: "Ready" },
  { value: "SERVED", label: "Served" },
  { value: "PARTIALLY_PAID", label: "Partial" },
  { value: "PAID", label: "Paid" },
  { value: "CLOSED", label: "Closed" },
  { value: "VOIDED", label: "Voided" },
];

// ============================================================================
// HELPERS
// ============================================================================

function formatDateTime(date: string): string {
  return new Date(date).toLocaleString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function relativeTime(date: string): string {
  const diff = Date.now() - new Date(date).getTime();
  const minutes = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;
  if (hours < 24) return `${hours}h ago`;
  if (days < 30) return `${days}d ago`;
  return formatDateTime(date);
}

// ============================================================================
// MAIN PAGE
// ============================================================================

export default function OrderListPage() {
  const { colorPalette } = useTheme();
  const { user, branch } = useAuth();
  const { hasPermission } = usePermissions();
  const { showToast } = useToast();
  const queryClient = useQueryClient();

  const primaryColor = colorPalette?.primary || "#C73A2B";
  const accentColor = colorPalette?.accent || "#D4A843";
  const canManageOrders = hasPermission("sales.orders.create");
  const canReceivePayment = hasPermission("sales.payments.create");

  const branchId = branch?.id ?? user?.branches?.[0]?.id;

  // ---- Filters state ----
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<PosOrderStatus | "">("");
  const [showFilters, setShowFilters] = useState(false);
  const [dialog, setDialog] = useState<"view" | "edit" | "payment" | null>(
    null,
  );
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [editNotes, setEditNotes] = useState("");
  const [editQuantities, setEditQuantities] = useState<Record<string, number>>(
    {},
  );
  const [paymentMethod, setPaymentMethod] = useState("");
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentReference, setPaymentReference] = useState("");
  const [cashTendered, setCashTendered] = useState("");
  const paymentKey = useRef(createId());

  const debouncedSearch = useDebounce(search.trim(), 400);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, status, limit]);

  // ---- Query ----
  const filters = useMemo(
    () => ({
      branchId: branchId ?? "",
      search: debouncedSearch || undefined,
      status: status || undefined,
      page,
      limit,
    }),
    [branchId, debouncedSearch, status, page, limit],
  );

  const query = useQuery({
    queryKey: [...posKeys.all, "orders", filters],
    queryFn: ({ signal }) => posApi.orders(filters, { signal }),
    enabled: !!branchId,
    placeholderData: (prev) => prev,
    refetchInterval: 30_000,
  });

  const data = query.data?.data;
  const orders = data?.items ?? [];
  const pagination = data?.pagination;

  const isLoading = query.isLoading;
  const isFetching = query.isFetching;
  const error = query.error as ApiError | null;

  const detailQuery = useQuery({
    queryKey: posKeys.order(selectedOrderId ?? undefined),
    queryFn: ({ signal }) => posApi.order(selectedOrderId!, { signal }),
    enabled: !!selectedOrderId && !!dialog,
    staleTime: 10_000,
  });
  const selectedOrder = detailQuery.data?.data as PosOrder | undefined;
  const paymentScope = useMemo(
    () =>
      selectedOrder
        ? {
            branchId: selectedOrder.branchId,
            stockLocationId: selectedOrder.stockLocationId || undefined,
          }
        : null,
    [selectedOrder],
  );
  const paymentInitialization = usePOSInitialization({
    scope: paymentScope,
    enabled: dialog === "payment" && !!paymentScope,
  });

  useEffect(() => {
    if (dialog === "edit" && selectedOrder) {
      setEditNotes(selectedOrder.notes ?? "");
      setEditQuantities(
        Object.fromEntries(
          (selectedOrder.lines ?? []).map((line) => [line.id, line.quantity]),
        ),
      );
    }
  }, [dialog, selectedOrder]);

  useEffect(() => {
    if (dialog === "payment" && selectedOrder)
      setPaymentAmount(String(selectedOrder.amountDue));
  }, [dialog, selectedOrder?.id]);

  const closeDialog = () => {
    setDialog(null);
    setSelectedOrderId(null);
    setPaymentMethod("");
    setPaymentAmount("");
    setPaymentReference("");
    setCashTendered("");
  };

  const openDialog = (mode: "view" | "edit" | "payment", orderId: string) => {
    if (mode === "payment") paymentKey.current = createId();
    setSelectedOrderId(orderId);
    setDialog(mode);
  };

  const updateOrderMutation = useMutation({
    mutationFn: async () => {
      if (!selectedOrder) throw new Error("Order is not loaded");
      await posApi.updateOrder(selectedOrder.id, {
        version: selectedOrder.version,
        notes: editNotes.trim() || undefined,
      });
      for (const line of selectedOrder.lines ?? []) {
        const quantity = editQuantities[line.id] ?? line.quantity;
        if (quantity !== line.quantity) {
          await posApi.updateLine(selectedOrder.id, line.id, {
            quantity,
          });
        }
      }
      return posApi.order(selectedOrder.id);
    },
    onSuccess: (response) => {
      queryClient.setQueryData(posKeys.order(response.data.id), response);
      queryClient.invalidateQueries({ queryKey: posKeys.all });
      showToast("Order updated", "success");
      closeDialog();
    },
    onError: (mutationError: ApiError) =>
      showToast(mutationError.message || "Unable to update the order", "error"),
  });

  const selectedMethod = paymentInitialization.paymentMethods.find(
    (method) => method.code === paymentMethod && method.isActive,
  );
  const paymentValue = Number(paymentAmount);
  const amountValid =
    /^\d+(?:\.\d{1,2})?$/.test(paymentAmount) &&
    Number.isFinite(paymentValue) &&
    paymentValue > 0 &&
    Math.round(paymentValue * 100) <=
      Math.round((selectedOrder?.amountDue ?? 0) * 100);
  const tenderedValue =
    cashTendered === "" ? paymentValue : Number(cashTendered);
  const cashValid =
    !selectedMethod?.isCash ||
    ((cashTendered === "" || /^\d+(?:\.\d{1,2})?$/.test(cashTendered)) &&
      Number.isFinite(tenderedValue) &&
      tenderedValue >= paymentValue);
  const paymentInvalid =
    !selectedMethod ||
    !amountValid ||
    !cashValid ||
    (selectedMethod.requiresReference && !paymentReference.trim());
  const expectedChange =
    selectedMethod?.isCash && amountValid && cashValid
      ? Math.max(0, tenderedValue - paymentValue)
      : 0;

  const paymentMutation = useMutation({
    mutationFn: () => {
      if (!selectedOrder || !paymentInitialization.shift || paymentInvalid) {
        throw new Error("An open cashier shift and valid payment are required");
      }
      return posApi.pay(
        selectedOrder.id,
        {
          shiftId: paymentInitialization.shift.id,
          payments: [
            {
              method: selectedMethod!.code,
              amount: paymentValue,
              reference: paymentReference.trim() || undefined,
            },
          ],
          amountTendered:
            selectedMethod!.isCash && cashTendered !== ""
              ? tenderedValue
              : undefined,
        },
        { idempotencyKey: paymentKey.current },
      );
    },
    onSuccess: (response) => {
      queryClient.setQueryData(posKeys.order(response.data.order.id), {
        success: true,
        data: response.data.order,
        meta: null,
      });
      queryClient.invalidateQueries({ queryKey: posKeys.all });
      showToast(
        response.data.change > 0
          ? `Payment recorded. Change: ${formatCurrency(response.data.change)}`
          : "Payment recorded",
        "success",
      );
      closeDialog();
    },
    onError: (mutationError: ApiError) =>
      showToast(mutationError.message || "Unable to record payment", "error"),
  });

  // ---- Stats ----
  const stats = useMemo(() => {
    const open = orders.filter((o) =>
      [
        "OPEN",
        "SENT",
        "IN_PREPARATION",
        "READY",
        "SERVED",
        "PARTIALLY_PAID",
      ].includes(o.status),
    ).length;
    const paid = orders.filter((o) => o.status === "PAID").length;
    const closed = orders.filter((o) => o.status === "CLOSED").length;
    const paidRevenue = orders
      .filter((o) => o.status === "PAID" || o.status === "CLOSED")
      .reduce((sum, o) => sum + o.total, 0);
    return { open, paid, closed, paidRevenue };
  }, [orders]);

  const clearFilters = () => {
    setSearch("");
    setStatus("");
    setPage(1);
  };

  const hasActiveFilters = search !== "" || status !== "";

  const startIndex = pagination
    ? (pagination.page - 1) * pagination.limit + 1
    : 0;
  const endIndex = pagination
    ? Math.min(pagination.page * pagination.limit, pagination.total)
    : 0;

  if (!branchId) {
    return (
      <div className="space-y-6 pb-10">
        <PageHeader
          title="Orders"
          subtitle="Today's orders, payments, and outstanding balances."
          icon={<Receipt className="h-6 w-6" />}
        />
        <Card>
          <EmptyState
            icon={<Building2 className="h-12 w-12" />}
            title="No branch selected"
            description="Select a branch to view its orders."
          />
        </Card>
      </div>
    );
  }

  if (isLoading && !data) {
    return <LoadingScreen fullScreen text="Loading orders..." />;
  }

  return (
    <div className="space-y-6 pb-10">
      {/* HEADER */}
      <PageHeader
        title="Orders"
        subtitle="Today's orders, payments, and outstanding balances."
        icon={<Receipt className="h-6 w-6" />}
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={() => query.refetch()}
            disabled={isFetching}
          >
            <RefreshCw
              className={`h-4 w-4 ${isFetching ? "animate-spin" : ""}`}
            />
            <span className="hidden sm:inline ml-1.5">Refresh</span>
          </Button>
        }
      />

      {error && (
        <Alert variant="error" dismissible onDismiss={() => query.refetch()}>
          {error.message || "Failed to load orders"}
        </Alert>
      )}

      {/* STATS */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="grid gap-3 grid-cols-2 lg:grid-cols-4"
      >
        <StatCard
          label="Total Orders"
          value={pagination?.total ?? 0}
          icon={Receipt}
          color={primaryColor}
          isNumber
        />
        <StatCard
          label="Open"
          value={stats.open}
          icon={Clock}
          color="#D4893B"
          isNumber
        />
        <StatCard
          label="Paid"
          value={stats.paid}
          icon={CheckCircle2}
          color="#2D7D46"
          isNumber
        />
        <StatCard
          label="Revenue"
          value={formatCurrency(stats.paidRevenue)}
          icon={CreditCard}
          color={accentColor}
        />
      </motion.div>

      {/* FILTERS */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="rounded-xl border border-border bg-surface"
      >
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 p-4">
          <div className="flex-1">
            <Input
              type="search"
              placeholder="Search order number..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              leftIcon={<Search className="h-4 w-4" />}
            />
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant={showFilters || hasActiveFilters ? "primary" : "outline"}
              size="sm"
              onClick={() => setShowFilters((v) => !v)}
              className="relative"
            >
              <Sliders className="h-4 w-4" />
              <span className="ml-1.5 hidden sm:inline">Filters</span>
              {hasActiveFilters && (
                <span className="absolute -top-1 -right-1 h-2 w-2 rounded-full bg-destructive" />
              )}
            </Button>
            {hasActiveFilters && (
              <Button variant="ghost" size="sm" onClick={clearFilters}>
                <X className="h-4 w-4" />
                <span className="ml-1.5 hidden sm:inline">Clear</span>
              </Button>
            )}
          </div>
        </div>

        <AnimatePresence>
          {showFilters && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="border-t border-border px-4 py-4 overflow-hidden"
            >
              <div className="flex items-center gap-2 mb-2">
                <Filter className="h-4 w-4 text-muted-foreground" />
                <span className="text-xs font-medium text-muted-foreground">
                  Status:
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {STATUS_FILTERS.map((option) => (
                  <button
                    key={option.value || "all"}
                    onClick={() => setStatus(option.value)}
                    className={`px-3 py-1 text-xs font-medium rounded-md transition-all ${
                      status === option.value
                        ? "bg-primary text-primary-foreground shadow-sm"
                        : "text-muted-foreground hover:text-foreground bg-background border border-border"
                    }`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>

      {/* MAIN CONTENT */}
      {orders.length === 0 && !isLoading ? (
        <Card>
          <EmptyState
            icon={<Inbox className="h-12 w-12" />}
            title={hasActiveFilters ? "No matching orders" : "No orders found"}
            description={
              hasActiveFilters
                ? "Try adjusting your filters to find what you're looking for."
                : "There are no orders for this branch yet."
            }
            action={
              hasActiveFilters
                ? { label: "Clear Filters", onClick: clearFilters }
                : {
                    label: "Open POS",
                    onClick: () => (window.location.href = "/pos"),
                  }
            }
          />
        </Card>
      ) : (
        <>
          {/* DESKTOP TABLE */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15 }}
            className="hidden lg:block"
          >
            <Card padding="none" className="overflow-hidden">
              <div className="overflow-x-auto">
                <SortableTable className="w-full">
                  <thead>
                    <tr className="border-b border-border bg-surface-secondary/50">
                      <th className="text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide px-5 py-3.5">
                        Order
                      </th>
                      <th className="text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide px-5 py-3.5">
                        Type / Table
                      </th>
                      <th className="text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide px-5 py-3.5">
                        Status
                      </th>
                      <th className="text-right text-xs font-semibold text-muted-foreground uppercase tracking-wide px-5 py-3.5">
                        Total
                      </th>
                      <th className="text-right text-xs font-semibold text-muted-foreground uppercase tracking-wide px-5 py-3.5">
                        Balance
                      </th>
                      <th className="text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide px-5 py-3.5">
                        Time
                      </th>
                      <th className="text-right text-xs font-semibold text-muted-foreground uppercase tracking-wide px-5 py-3.5">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {orders.map((order, idx) => {
                      const statusConfig =
                        STATUS_CONFIG[order.status] || STATUS_CONFIG.OPEN;
                      const StatusIcon = statusConfig.icon;
                      const hasBalance = order.amountDue > 0;
                      const itemCount =
                        order.itemCount ??
                        (Array.isArray(order.lines) ? order.lines.length : 0);

                      return (
                        <motion.tr
                          key={order.id}
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          transition={{ delay: idx * 0.02 }}
                          className="border-b border-border last:border-0 hover:bg-surface-secondary/50 transition-colors"
                        >
                          <td className="px-5 py-4">
                            <div className="flex items-center gap-3">
                              <div
                                className="flex h-9 w-9 items-center justify-center rounded-lg flex-shrink-0"
                                style={{
                                  background: `${primaryColor}15`,
                                  color: primaryColor,
                                }}
                              >
                                <Receipt className="h-4 w-4" />
                              </div>
                              <div className="min-w-0">
                                <p className="text-sm font-semibold text-foreground font-mono">
                                  {order.orderNumber}
                                </p>
                                <p className="text-[11px] text-muted-foreground">
                                  {itemCount}{" "}
                                  {itemCount === 1 ? "item" : "items"}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="px-5 py-4">
                            <div className="flex items-center gap-1.5 text-xs">
                              {order.table ? (
                                <>
                                  <Table className="h-3 w-3 text-muted-foreground" />
                                  <span className="font-medium text-foreground">
                                    {order.table.name || order.table.number}
                                  </span>
                                </>
                              ) : (
                                <>
                                  <UtensilsCrossed className="h-3 w-3 text-muted-foreground" />
                                  <span className="text-muted-foreground">
                                    {order.orderType.replace("_", " ")}
                                  </span>
                                </>
                              )}
                            </div>
                          </td>
                          <td className="px-5 py-4">
                            <span
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium whitespace-nowrap"
                              style={{
                                background: `${statusConfig.color}15`,
                                color: statusConfig.color,
                              }}
                            >
                              <StatusIcon className="h-3 w-3" />
                              {statusConfig.label}
                            </span>
                          </td>
                          <td className="px-5 py-4 text-right">
                            <p className="text-sm font-bold text-foreground whitespace-nowrap">
                              {formatCurrency(order.total)}
                            </p>
                          </td>
                          <td className="px-5 py-4 text-right">
                            <p
                              className="text-sm font-bold whitespace-nowrap"
                              style={{
                                color: hasBalance ? "#B22222" : "#2D7D46",
                              }}
                            >
                              {formatCurrency(order.amountDue)}
                            </p>
                          </td>
                          <td className="px-5 py-4">
                            <p className="text-xs text-foreground whitespace-nowrap">
                              {relativeTime(order.createdAt)}
                            </p>
                          </td>
                          <td className="px-5 py-4 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => openDialog("view", order.id)}
                                title="View order"
                              >
                                <Eye className="h-3.5 w-3.5" />
                                <span className="ml-1.5">View</span>
                              </Button>
                              {canManageOrders && order.status === "DRAFT" && (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => openDialog("edit", order.id)}
                                  title="Edit order"
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                  <span className="sr-only">Edit</span>
                                </Button>
                              )}
                              {canReceivePayment &&
                                order.amountDue > 0 &&
                                !["VOIDED", "CANCELLED", "CLOSED"].includes(
                                  order.status,
                                ) && (
                                  <Button
                                    size="sm"
                                    onClick={() =>
                                      openDialog("payment", order.id)
                                    }
                                    title="Receive payment"
                                  >
                                    <CreditCard className="h-3.5 w-3.5" />
                                    <span className="sr-only">
                                      Receive payment
                                    </span>
                                  </Button>
                                )}
                            </div>
                          </td>
                        </motion.tr>
                      );
                    })}
                  </tbody>
                </SortableTable>
              </div>
            </Card>
          </motion.div>

          {/* MOBILE CARDS */}
          <div className="lg:hidden space-y-3">
            {orders.map((order, idx) => {
              const statusConfig =
                STATUS_CONFIG[order.status] || STATUS_CONFIG.OPEN;
              const StatusIcon = statusConfig.icon;

              return (
                <motion.div
                  key={order.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.03 }}
                >
                  <Card hoverable>
                    <div className="flex items-start justify-between gap-3 mb-3">
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <div
                          className="flex h-10 w-10 items-center justify-center rounded-lg flex-shrink-0"
                          style={{
                            background: `${primaryColor}15`,
                            color: primaryColor,
                          }}
                        >
                          <Receipt className="h-5 w-5" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold text-foreground font-mono truncate">
                            {order.orderNumber}
                          </p>
                          <p className="text-[11px] text-muted-foreground truncate flex items-center gap-1">
                            {order.table ? (
                              <>
                                <Table className="h-3 w-3" />
                                {order.table.name || order.table.number}
                              </>
                            ) : (
                              <>
                                <UtensilsCrossed className="h-3 w-3" />
                                {order.orderType.replace("_", " ")}
                              </>
                            )}
                          </p>
                        </div>
                      </div>
                      <span
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium flex-shrink-0 whitespace-nowrap"
                        style={{
                          background: `${statusConfig.color}15`,
                          color: statusConfig.color,
                        }}
                      >
                        <StatusIcon className="h-3 w-3" />
                        {statusConfig.label}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-3 pt-3 border-t border-border">
                      <div>
                        <p className="text-[10px] uppercase tracking-wide text-muted-foreground mb-0.5">
                          Total
                        </p>
                        <p className="text-sm font-bold text-foreground">
                          {formatCurrency(order.total)}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] uppercase tracking-wide text-muted-foreground mb-0.5">
                          Balance
                        </p>
                        <p
                          className="text-sm font-bold"
                          style={{
                            color: order.amountDue > 0 ? "#B22222" : "#2D7D46",
                          }}
                        >
                          {formatCurrency(order.amountDue)}
                        </p>
                      </div>
                    </div>

                    <div className="mt-3 pt-3 border-t border-border flex items-center justify-between gap-2">
                      <p className="text-[11px] text-muted-foreground flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {relativeTime(order.createdAt)}
                      </p>
                      <div className="flex items-center gap-1.5">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => openDialog("view", order.id)}
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </Button>
                        {canManageOrders && order.status === "DRAFT" && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => openDialog("edit", order.id)}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                        )}
                        {canReceivePayment &&
                          order.amountDue > 0 &&
                          !["VOIDED", "CANCELLED", "CLOSED"].includes(
                            order.status,
                          ) && (
                            <Button
                              size="sm"
                              onClick={() => openDialog("payment", order.id)}
                            >
                              <CreditCard className="h-3.5 w-3.5" />
                            </Button>
                          )}
                      </div>
                    </div>
                  </Card>
                </motion.div>
              );
            })}
          </div>

          {/* PAGINATION */}
          {pagination && pagination.total > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
              className="flex flex-col sm:flex-row items-center justify-between gap-4 p-4 rounded-xl border border-border bg-surface"
            >
              <div className="flex flex-col sm:flex-row items-center gap-4 text-xs text-muted-foreground">
                <span className="whitespace-nowrap">
                  Showing{" "}
                  <span className="font-semibold text-foreground">
                    {startIndex}-{endIndex}
                  </span>{" "}
                  of{" "}
                  <span className="font-semibold text-foreground">
                    {pagination.total}
                  </span>
                </span>
                <div className="flex items-center gap-2">
                  <span className="whitespace-nowrap">Per page:</span>
                  <div className="flex items-center gap-1 p-0.5 rounded-lg border border-border bg-background">
                    {PAGE_SIZE_OPTIONS.map((size) => (
                      <button
                        key={size}
                        onClick={() => setLimit(size)}
                        className={`px-2.5 py-1 text-xs font-medium rounded-md transition-all ${
                          limit === size
                            ? "bg-primary text-primary-foreground shadow-sm"
                            : "text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        {size}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1">
                <button
                  onClick={() => setPage(1)}
                  disabled={page === 1}
                  className="p-2 rounded-lg border border-border bg-surface hover:bg-surface-secondary disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                  aria-label="First page"
                >
                  <ChevronsLeft className="h-4 w-4" />
                </button>
                <button
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page === 1}
                  className="p-2 rounded-lg border border-border bg-surface hover:bg-surface-secondary disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                  aria-label="Previous page"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>

                <div className="px-3 py-1.5 text-sm font-medium text-foreground whitespace-nowrap">
                  Page <span className="font-bold">{pagination.page}</span> of{" "}
                  <span className="font-bold">{pagination.totalPages}</span>
                </div>

                <button
                  onClick={() =>
                    setPage((p) => Math.min(pagination.totalPages, p + 1))
                  }
                  disabled={page === pagination.totalPages}
                  className="p-2 rounded-lg border border-border bg-surface hover:bg-surface-secondary disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                  aria-label="Next page"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
                <button
                  onClick={() => setPage(pagination.totalPages)}
                  disabled={page === pagination.totalPages}
                  className="p-2 rounded-lg border border-border bg-surface hover:bg-surface-secondary disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                  aria-label="Last page"
                >
                  <ChevronsRight className="h-4 w-4" />
                </button>
              </div>
            </motion.div>
          )}
        </>
      )}

      <Modal
        isOpen={dialog === "view"}
        onClose={closeDialog}
        title={
          selectedOrder ? `Order ${selectedOrder.orderNumber}` : "Order details"
        }
        description="Review the order, items and outstanding balance."
        size="xl"
      >
        {detailQuery.isLoading || !selectedOrder ? (
          <LoadingScreen text="Loading order details..." />
        ) : (
          <div className="space-y-5">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <OrderMetric
                label="Status"
                value={selectedOrder.status.replaceAll("_", " ")}
              />
              <OrderMetric
                label="Type"
                value={selectedOrder.orderType.replaceAll("_", " ")}
              />
              <OrderMetric
                label="Total"
                value={formatCurrency(selectedOrder.total)}
              />
              <OrderMetric
                label="Balance"
                value={formatCurrency(selectedOrder.amountDue)}
                danger={selectedOrder.amountDue > 0}
              />
            </div>

            <div className="overflow-hidden rounded-xl border border-border">
              <div className="flex items-center gap-2 border-b border-border bg-surface-secondary px-4 py-3">
                <Package className="h-4 w-4 text-primary" />
                <h3 className="text-sm font-semibold text-foreground">
                  Order items
                </h3>
              </div>
              {(selectedOrder.lines ?? []).length ? (
                <div className="divide-y divide-border">
                  {(selectedOrder.lines ?? []).map((line) => (
                    <div
                      key={line.id}
                      className="grid grid-cols-[1fr_auto] gap-4 px-4 py-3"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-foreground">
                          {line.name}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {line.quantity} × {formatCurrency(line.unitPrice)}
                        </p>
                      </div>
                      <p className="text-sm font-bold text-foreground">
                        {formatCurrency(line.lineTotal)}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="px-4 py-8 text-center text-sm text-muted-foreground">
                  No items recorded.
                </p>
              )}
            </div>

            {selectedOrder.notes && (
              <div className="rounded-xl bg-surface-secondary p-4">
                <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Notes
                </p>
                <p className="text-sm text-foreground">{selectedOrder.notes}</p>
              </div>
            )}

            <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-4">
              {canManageOrders && selectedOrder.status === "DRAFT" && (
                <Button variant="outline" onClick={() => setDialog("edit")}>
                  <Pencil className="h-4 w-4" />
                  <span className="ml-1.5">Edit Order</span>
                </Button>
              )}
              {canReceivePayment &&
                selectedOrder.amountDue > 0 &&
                !["VOIDED", "CANCELLED", "CLOSED"].includes(
                  selectedOrder.status,
                ) && (
                  <Button
                    onClick={() => {
                      paymentKey.current = createId();
                      setDialog("payment");
                    }}
                  >
                    <CreditCard className="h-4 w-4" />
                    <span className="ml-1.5">Receive Payment</span>
                  </Button>
                )}
            </div>
          </div>
        )}
      </Modal>

      <Modal
        isOpen={dialog === "edit"}
        onClose={closeDialog}
        title={
          selectedOrder ? `Edit ${selectedOrder.orderNumber}` : "Edit order"
        }
        description="Draft orders can be updated before they are sent for preparation."
        size="lg"
      >
        {detailQuery.isLoading || !selectedOrder ? (
          <LoadingScreen text="Loading order..." />
        ) : selectedOrder.status !== "DRAFT" ? (
          <Alert variant="warning" title="Order can no longer be edited">
            Only draft orders may be changed. Sent orders must follow the
            controlled void workflow.
          </Alert>
        ) : (
          <div className="space-y-5">
            <label className="block space-y-2">
              <span className="text-sm font-semibold text-foreground">
                Order notes
              </span>
              <textarea
                rows={5}
                maxLength={500}
                value={editNotes}
                onChange={(event) => setEditNotes(event.target.value)}
                className="w-full resize-none rounded-xl border border-border bg-background px-3 py-2.5 text-sm text-foreground outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20"
                placeholder="Add preparation or service notes..."
              />
              <span className="block text-right text-xs text-muted-foreground">
                {editNotes.length}/500
              </span>
            </label>
            <div className="space-y-2">
              <p className="text-sm font-semibold text-foreground">
                Item quantities
              </p>
              <div className="divide-y divide-border overflow-hidden rounded-xl border border-border">
                {(selectedOrder.lines ?? []).map((line) => (
                  <div
                    key={line.id}
                    className="flex items-center justify-between gap-4 px-4 py-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-foreground">
                        {line.name}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {formatCurrency(line.unitPrice)} each
                      </p>
                    </div>
                    <Input
                      aria-label={`Quantity for ${line.name}`}
                      type="number"
                      min="0.0001"
                      step="1"
                      value={editQuantities[line.id] ?? line.quantity}
                      onChange={(event) =>
                        setEditQuantities((current) => ({
                          ...current,
                          [line.id]: Math.max(
                            0.0001,
                            Number(event.target.value),
                          ),
                        }))
                      }
                      className="w-24"
                    />
                  </div>
                ))}
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t border-border pt-4">
              <Button variant="outline" onClick={closeDialog}>
                Cancel
              </Button>
              <Button
                onClick={() => updateOrderMutation.mutate()}
                disabled={updateOrderMutation.isPending}
              >
                {updateOrderMutation.isPending ? "Saving..." : "Save Changes"}
              </Button>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        isOpen={dialog === "payment"}
        onClose={closeDialog}
        title={
          selectedOrder
            ? `Receive Payment · ${selectedOrder.orderNumber}`
            : "Receive payment"
        }
        description="Record a full or partial payment against the outstanding balance."
        size="lg"
      >
        {detailQuery.isError ? (
          <Alert variant="error" title="Order unavailable">
            {(detailQuery.error as ApiError).message}
          </Alert>
        ) : paymentInitialization.isError ? (
          <Alert variant="error" title="Payment options unavailable">
            {paymentInitialization.error?.message || "Please try again."}
          </Alert>
        ) : detailQuery.isLoading ||
          paymentInitialization.isLoading ||
          !selectedOrder ? (
          <LoadingScreen text="Preparing payment..." />
        ) : !paymentInitialization.shift ? (
          <Alert variant="warning" title="Open shift required">
            Open a cashier shift for this branch before receiving payment.
          </Alert>
        ) : (
          <div className="space-y-5">
            <div className="grid grid-cols-3 gap-2 rounded-xl bg-surface-secondary p-4 text-center">
              <OrderMetric
                label="Total"
                value={formatCurrency(selectedOrder.total)}
              />
              <OrderMetric
                label="Paid"
                value={formatCurrency(selectedOrder.amountPaid)}
              />
              <OrderMetric
                label="Due"
                value={formatCurrency(selectedOrder.amountDue)}
                danger
              />
            </div>

            <div className="space-y-3">
              <label className="block space-y-2">
                <span className="text-sm font-semibold text-foreground">
                  Payment method
                </span>
                <select
                  className="h-11 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground outline-none focus:ring-2 focus:ring-primary/20"
                  value={paymentMethod}
                  onChange={(event) => {
                    setPaymentMethod(event.target.value);
                    setPaymentReference("");
                    setCashTendered("");
                  }}
                >
                  <option value="">Select payment method</option>
                  {paymentInitialization.paymentMethods
                    .filter((method) => method.isActive)
                    .map((method) => (
                      <option key={method.code} value={method.code}>
                        {method.name}
                      </option>
                    ))}
                </select>
              </label>
              <Input
                label="Amount"
                type="number"
                min="0.01"
                max={selectedOrder.amountDue}
                step="0.01"
                value={paymentAmount}
                onChange={(event) => setPaymentAmount(event.target.value)}
              />
              {selectedMethod?.requiresReference && (
                <Input
                  label="Payment reference"
                  value={paymentReference}
                  onChange={(event) => setPaymentReference(event.target.value)}
                />
              )}
            </div>

            {selectedMethod?.isCash && (
              <Input
                label="Cash tendered"
                type="number"
                min={paymentAmount || "0.01"}
                step="0.01"
                value={cashTendered}
                onChange={(event) => setCashTendered(event.target.value)}
              />
            )}

            <div className="grid grid-cols-2 gap-3 rounded-xl border border-border p-4">
              <OrderMetric
                label="Payment"
                value={formatCurrency(amountValid ? paymentValue : 0)}
              />
              <OrderMetric
                label="Expected change"
                value={formatCurrency(expectedChange)}
              />
            </div>

            {paymentAmount && !amountValid && (
              <Alert variant="warning">
                Enter an amount greater than zero and no more than the
                outstanding balance.
              </Alert>
            )}
            {selectedMethod?.isCash && cashTendered && !cashValid && (
              <Alert variant="warning">
                Cash tendered must cover the payment amount.
              </Alert>
            )}

            <div className="flex justify-end gap-2 border-t border-border pt-4">
              <Button variant="outline" onClick={closeDialog}>
                Cancel
              </Button>
              <Button
                onClick={() => paymentMutation.mutate()}
                disabled={paymentMutation.isPending || paymentInvalid}
              >
                {paymentMutation.isPending ? "Recording..." : "Record Payment"}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

// ============================================================================
// STAT CARD
// ============================================================================

interface StatCardProps {
  label: string;
  value: number | string;
  icon: React.ComponentType<{ className?: string }>;
  color: string;
  isNumber?: boolean;
}

function StatCard({
  label,
  value,
  icon: Icon,
  color,
  isNumber,
}: StatCardProps) {
  return (
    <Card className="relative overflow-hidden">
      <div
        className="absolute -top-8 -right-8 w-24 h-24 rounded-full blur-2xl opacity-20"
        style={{ background: color }}
      />
      <div className="relative flex items-center gap-3">
        <div
          className="flex h-10 w-10 items-center justify-center rounded-lg flex-shrink-0"
          style={{ background: `${color}15`, color }}
        >
          <Icon className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wide truncate">
            {label}
          </p>
          <p className="text-xl font-bold text-foreground truncate">
            {isNumber ? (value as number).toLocaleString() : value}
          </p>
        </div>
      </div>
    </Card>
  );
}

function OrderMetric({
  label,
  value,
  danger = false,
}: {
  label: string;
  value: string;
  danger?: boolean;
}) {
  return (
    <div className="min-w-0">
      <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
      <p
        className={
          danger
            ? "truncate text-sm font-bold text-destructive"
            : "truncate text-sm font-bold text-foreground"
        }
      >
        {value}
      </p>
    </div>
  );
}
