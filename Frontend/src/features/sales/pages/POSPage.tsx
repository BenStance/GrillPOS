import { createId } from "@/lib/random-id";
// /features/sales/pages/POSPage.tsx
import { useCallback, useMemo, useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useSearchParams, useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  CreditCard,
  ShoppingCart,
  Plus,
  X,
  Receipt,
  Percent,
  Ban,
  Bookmark,
  Search,
  Filter,
  Grid2X2,
  LayoutList,
  Layers,
  Coffee,
  Flame,
  Beer,
  Wine,
  UtensilsCrossed,
  CheckCircle2,
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Trash2,
  Minus,
  Clock,
  TrendingUp,
  Sparkles,
} from "lucide-react";

// Contexts
import { useAuth } from "@/hooks/useAuth";

// API
import { posApi } from "@/features/sales/api/pos.api";
import { posKeys } from "@/features/sales/api/pos.keys";

// Components
import {
  CategoryTabs,
  OrderCart,
  OrderTypeSelector,
  POSConnectionStatus,
  POSHeader,
  ProductGrid,
  ProductSearch,
  ShiftStatus,
  TableSelector,
} from "@/features/sales/components";
import { DiscountDialog } from "@/features/sales/components/DiscountDialog";
import { VoidDialog } from "@/features/sales/components/VoidDialog";
import { TabDialog } from "@/features/sales/components/TabDialog";
import { PaymentDialog } from "@/features/sales/components/PaymentDialog";
import { ReceiptDialog } from "@/features/sales/components/ReceiptDialog";
import { PaymentForm } from "@/features/sales/components/PaymentForm";
import { DiscountForm } from "@/features/sales/components/DiscountForm";
import { ReceiptView } from "@/features/sales/components/ReceiptView";

// Hooks
import { usePOSInitialization } from "@/features/sales/hooks/usePOSInitialization";
import { usePOSMenu } from "@/features/sales/hooks/usePOSMenu";
import { usePOSOrder, usePOSReceipt } from "@/features/sales/hooks/usePOSOrder";
import { usePOSRealtime } from "@/features/sales/hooks/usePOSRealtime";

// UI
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Drawer } from "@/components/ui/Drawer";
import { Modal } from "@/components/ui/Modal";
import { EmptyState } from "@/components/common/EmptyState";
import { LoadingScreen } from "@/components/common/LoadingScreen";
import { useToast } from "@/components/ui/Toast";
import { Input } from "@/components/ui/Input";
import { useTheme } from "@/app/providers/ThemeProvider";

// Types
import type {
  PosCartLine,
  PosMenuItem,
  PosOrderType,
  PosPaymentMethod,
  PosDiscountInput,
  PosPaymentInput,
  PosStation,
} from "@/features/sales/types/pos.types";

// ============================================================================
// CONSTANTS
// ============================================================================

const DEFAULT_ORDER_TYPE: PosOrderType = "BAR_COUNTER";

const STATION_ICON: Record<
  PosStation,
  React.ComponentType<{ className?: string }>
> = {
  BAR: Beer,
  KITCHEN: UtensilsCrossed,
  GRILL: Flame,
};

// ============================================================================
// MAIN PAGE
// ============================================================================

export default function POSPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, business, selectBusinessBranch } = useAuth();
  const accessibleBranches = user?.branches ?? [];
  const [branchId, setPosBranchId] = useState<string | null>(null);
  const [pendingBranchId, setPendingBranchId] = useState("");
  const [selectingBranch, setSelectingBranch] = useState(false);
  const { showToast } = useToast();
  const { colorPalette } = useTheme();

  const primaryColor = colorPalette?.primary || "#C73A2B";
  const accentColor = colorPalette?.accent || "#D4A843";

  // ---- Local UI state ----
  const [orderType, setOrderType] = useState<PosOrderType>(DEFAULT_ORDER_TYPE);
  const [selectedTableId, setSelectedTableId] = useState<string | undefined>();
  const [cart, setCart] = useState<PosCartLine[]>([]);
  const [activeOrderId, setActiveOrderId] = useState<string | null>(
    searchParams.get("order"),
  );

  // ---- Dialog state ----
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [discountOpen, setDiscountOpen] = useState(false);
  const [voidOpen, setVoidOpen] = useState(false);
  const [tabOpen, setTabOpen] = useState(false);
  const [receiptOpen, setReceiptOpen] = useState(false);
  const [receiptOrderId, setReceiptOrderId] = useState<string | null>(null);
  const [paymentMethod, setPaymentMethod] = useState("");
  const [paymentReference, setPaymentReference] = useState("");
  const [cashTendered, setCashTendered] = useState("");
  const [discountDraft, setDiscountDraft] = useState<PosDiscountInput>({
    discountType: "PERCENTAGE",
    discountValue: 0,
    reason: "",
  });
  const [voidReason, setVoidReason] = useState("");

  // ---- Mobile cart drawer ----
  const [cartDrawerOpen, setCartDrawerOpen] = useState(false);

  // ---- Auto-select branch if only one ----
  useEffect(() => {
    if (!pendingBranchId && accessibleBranches.length === 1) {
      setPendingBranchId(accessibleBranches[0].id);
    }
  }, [accessibleBranches, pendingBranchId]);

  // ---- Hooks ----
  const scope = useMemo(() => (branchId ? { branchId } : null), [branchId]);

  const init = usePOSInitialization({ scope, enabled: !!scope });
  const menu = usePOSMenu({ scope, enabled: init.isReady });

  const realtime = usePOSRealtime({
    branchId: branchId ?? null,
    enabled: !!branchId,
    pollingInterval: 30_000,
  });

  const orderState = usePOSOrder({
    orderId: activeOrderId,
    onCreateSuccess: (order) => {
      setActiveOrderId(order.id);
      setSearchParams({ order: order.id });
    },
    onChange: (order) => {
      if (order.status === "PAID" || order.status === "CLOSED") {
        setReceiptOrderId(order.id);
        setReceiptOpen(true);
      }
    },
  });

  const receiptState = usePOSReceipt({
    orderId: receiptOrderId,
    enabled: receiptOpen,
  });

  const tablesQuery = useQuery({
    queryKey: posKeys.tables(branchId ?? undefined),
    queryFn: ({ signal }) => posApi.tables(branchId!, { signal }),
    enabled: init.isReady && orderType === "DINE_IN" && !!branchId,
    staleTime: 30_000,
  });

  // ---- Derived ----
  const subtotal = cart.reduce(
    (sum, line) => sum + line.sellingPrice * line.quantity,
    0,
  );
  const tax = cart.reduce(
    (sum, line) =>
      sum + (line.sellingPrice * line.quantity * line.taxRate) / 100,
    0,
  );
  const total = subtotal + tax;

  const currentOrder = orderState.order;
  const currentOrderLines = Array.isArray(currentOrder?.lines)
    ? currentOrder.lines
    : [];
  const displayedLines: PosCartLine[] = currentOrder
    ? currentOrderLines
        .filter((line) => line.status === "ACTIVE")
        .map((line) => ({
          menuItemId: line.menuItemId,
          productId: line.productId,
          name: line.name,
          description: null,
          categoryId: "",
          sellingPrice: line.unitPrice,
          taxRate: line.taxRate,
          imageUrl: null,
          station: line.station,
          available: true,
          availableQuantity: 0,
          trackStock: false,
          quantity: line.quantity,
          localId: line.id,
        }))
    : cart;

  const displayedSubtotal = currentOrder?.subtotal ?? subtotal;
  const displayedTax = currentOrder?.taxTotal ?? tax;
  const displayedTotal = currentOrder?.total ?? total;
  const currency = init.data?.branch.currency ?? "TZS";

  const tables = tablesQuery.data?.data.items ?? [];
  const paymentMethods: PosPaymentMethod[] = init.paymentMethods;
  const selectedPaymentMethod = paymentMethods.find(
    (method) => method.code === paymentMethod,
  );
  const paymentAmount = currentOrder?.amountDue ?? 0;
  const cashTenderedAmount = Number(cashTendered || paymentAmount);
  const paymentInvalid =
    !init.shift ||
    !paymentMethod ||
    paymentAmount <= 0 ||
    (!!selectedPaymentMethod?.requiresReference && !paymentReference.trim()) ||
    (!!selectedPaymentMethod?.isCash && cashTenderedAmount < paymentAmount);

  // ---- Cart item count (badge) ----
  const cartItemCount = displayedLines.reduce(
    (sum, line) => sum + line.quantity,
    0,
  );

  // ---- Sync URL ↔ activeOrderId ----
  const urlOrderId = searchParams.get("order");
  useEffect(() => {
    setActiveOrderId(urlOrderId);
    if (urlOrderId) setCart([]);
  }, [urlOrderId]);

  // ---- Warn before leaving with unsent cart ----
  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (cart.length > 0) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [cart.length]);

  // ============================================================================
  // CART HANDLERS
  // ============================================================================

  const addToCart = useCallback(
    (item: PosMenuItem) => {
      if (!init.canCreateOrder) {
        showToast("Open a shift before adding items", "warning");
        return;
      }
      if (!item.available) {
        showToast("This item is currently unavailable", "warning");
        return;
      }

      setCart((current) => {
        const existing = current.find(
          (line) => line.menuItemId === item.menuItemId,
        );
        return existing
          ? current.map((line) =>
              line.menuItemId === item.menuItemId
                ? { ...line, quantity: line.quantity + 1 }
                : line,
            )
          : [...current, { ...item, quantity: 1, localId: createId() }];
      });
    },
    [init.canCreateOrder, showToast],
  );

  const updateCart = useCallback((menuItemId: string, delta: number) => {
    setCart((current) =>
      current
        .map((line) =>
          line.menuItemId === menuItemId
            ? { ...line, quantity: line.quantity + delta }
            : line,
        )
        .filter((line) => line.quantity > 0),
    );
  }, []);

  const removeFromCart = useCallback((menuItemId: string) => {
    setCart((current) =>
      current.filter((line) => line.menuItemId !== menuItemId),
    );
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
  }, []);

  // ============================================================================
  // ORDER HANDLERS
  // ============================================================================

  const sendOrder = async () => {
    if (!cart.length) return;
    if (!init.canCreateOrder || !scope) {
      showToast("Open a shift before creating an order", "error");
      return;
    }
    if (orderType === "DINE_IN" && !selectedTableId) {
      showToast("Select a table for a dine-in order", "error");
      return;
    }

    try {
      let orderId = activeOrderId;

      if (!orderId) {
        const response = await orderState.createOrder.mutateAsync({
          ...scope,
          stockLocationId: init.data!.stockLocation.id,
          shiftId: init.shift?.id,
          orderType,
          tableId: selectedTableId,
        });
        orderId = response.data.id;
        setActiveOrderId(orderId);
        setSearchParams({ order: orderId });
      }

      await orderState.addLines.mutateAsync({
        orderId,
        lines: cart.map((line) => ({
          menuItemId: line.menuItemId,
          quantity: line.quantity,
        })),
      });

      await orderState.send.mutateAsync(orderId);

      setCart([]);
      setActiveOrderId(null);
      setSearchParams({}, { replace: true });
      setSelectedTableId(undefined);
      showToast("Order sent to preparation", "success");
    } catch (error) {
      console.error("sendOrder failed:", error);
    }
  };

  const submitPayment = async (payload: PosPaymentInput) => {
    if (!currentOrder) return;
    try {
      await orderState.pay.mutateAsync(payload);
      setPaymentOpen(false);
    } catch {
      /* handled by hook */
    }
  };

  const submitDiscount = async (payload: PosDiscountInput) => {
    try {
      await orderState.applyDiscount.mutateAsync(payload);
      setDiscountOpen(false);
    } catch {
      /* handled by hook */
    }
  };

  const submitVoid = async (reason: string) => {
    try {
      await orderState.voidOrder.mutateAsync(reason);
      setVoidOpen(false);
      setCart([]);
      setActiveOrderId(null);
      setSearchParams({});
    } catch {
      /* handled by hook */
    }
  };

  const submitOpenTab = async () => {
    try {
      await orderState.openTab.mutateAsync();
      setTabOpen(false);
      setCart([]);
      setActiveOrderId(null);
      setSearchParams({});
      showToast("Tab opened", "success");
    } catch {
      /* handled by hook */
    }
  };

  const handleStartNewOrder = () => {
    setCart([]);
    setActiveOrderId(null);
    setSearchParams({});
    setSelectedTableId(undefined);
    setOrderType(DEFAULT_ORDER_TYPE);
  };

  // ============================================================================
  // GUARD: BRANCH SELECTION
  // ============================================================================

  if (!branchId) {
    return (
      <div className="min-h-[60vh] bg-background">
        <Modal
          isOpen
          onClose={() => navigate("/dashboard/owner")}
          title="Select a branch"
          description="Choose a branch before opening the point of sale."
          closeOnOverlayClick={false}
          closeOnEsc={false}
          size="md"
        >
          <div className="space-y-5">
            {accessibleBranches.length ? (
              <>
                <label className="block space-y-2">
                  <span className="text-sm font-semibold text-foreground">
                    Branch
                  </span>
                  <select
                    autoFocus
                    value={pendingBranchId}
                    onChange={(event) => setPendingBranchId(event.target.value)}
                    className="h-11 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground outline-none focus:ring-2 focus:ring-primary"
                  >
                    <option value="">Choose a branch</option>
                    {accessibleBranches.map((branch) => (
                      <option key={branch.id} value={branch.id}>
                        {branch.name}
                      </option>
                    ))}
                  </select>
                </label>
                <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                  <Button
                    variant="outline"
                    onClick={() => navigate("/dashboard/owner")}
                  >
                    Cancel
                  </Button>
                  <Button
                    disabled={
                      !pendingBranchId || !business?.id || selectingBranch
                    }
                    onClick={async () => {
                      if (!business?.id || !pendingBranchId) return;
                      setSelectingBranch(true);
                      try {
                        await selectBusinessBranch(
                          business.id,
                          pendingBranchId,
                        );
                        setPosBranchId(pendingBranchId);
                      } catch (error) {
                        showToast(
                          error instanceof Error
                            ? error.message
                            : "Unable to select this branch",
                          "error",
                        );
                      } finally {
                        setSelectingBranch(false);
                      }
                    }}
                  >
                    {selectingBranch
                      ? "Selecting branch..."
                      : "Continue to POS"}
                  </Button>
                </div>
              </>
            ) : (
              <Alert variant="warning" title="No accessible branches">
                Your account has not been assigned to an active branch.
              </Alert>
            )}
          </div>
        </Modal>
      </div>
    );
  }

  // ============================================================================
  // GUARD: INITIALIZATION
  // ============================================================================

  if (init.isLoading && !init.data) {
    return <LoadingScreen fullScreen text="Preparing your point of sale..." />;
  }

  if (init.isError || !init.data) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center p-6 bg-background">
        <div className="max-w-md w-full">
          <Alert variant="error" title="POS unavailable">
            {init.error?.message ?? "Unable to initialize the point of sale."}
          </Alert>
          <div className="flex gap-2 mt-4">
            <Button variant="outline" onClick={init.refetch} className="flex-1">
              Retry
            </Button>
            <Button onClick={() => navigate("/dashboard")} className="flex-1">
              Go to Dashboard
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // ============================================================================
  // SHARED CART CONTENT
  // ============================================================================

  const cartContent = (
    <OrderCart
      lines={displayedLines}
      subtotal={displayedSubtotal}
      tax={displayedTax}
      total={displayedTotal}
      onChange={(menuItemId, delta) => {
        if (!currentOrder) return updateCart(menuItemId, delta);
        const line = currentOrderLines.find(
          (item) => item.menuItemId === menuItemId && item.status === "ACTIVE",
        );
        if (line && line.quantity + delta > 0) {
          orderState.updateLine.mutate({
            lineId: line.id,
            quantity: line.quantity + delta,
          });
        }
      }}
      onRemove={(menuItemId) => {
        if (!currentOrder) return removeFromCart(menuItemId);
        const line = currentOrderLines.find(
          (item) => item.menuItemId === menuItemId && item.status === "ACTIVE",
        );
        if (line) orderState.deleteLine.mutate(line.id);
      }}
      onSubmit={sendOrder}
      submitting={orderState.isMutating}
    />
  );

  const orderActions = currentOrder ? (
    <div className="border-t border-border p-3 sm:p-4 space-y-3">
      <div className="flex items-center justify-between text-xs">
        <span className="font-mono text-muted-foreground">
          {currentOrder.orderNumber}
        </span>
        <span className="text-muted-foreground">
          Balance:{" "}
          <span className="font-bold text-foreground">
            {currentOrder.amountDue.toLocaleString()} {currency}
          </span>
        </span>
      </div>

      {init.permissions?.canProcessPayment && <Button
        className="w-full"
        disabled={!init.canProcessPayment || currentOrder.amountDue <= 0}
        onClick={() => {
          setCartDrawerOpen(false);
          setPaymentOpen(true);
        }}
      >
        <CreditCard className="h-4 w-4" />
        <span className="ml-2">Receive Payment</span>
      </Button>}

      <div className="grid grid-cols-4 gap-2">
        {init.permissions?.canApplyDiscount && <ActionTile
          icon={Percent}
          label="Discount"
          onClick={() => {
            setCartDrawerOpen(false);
            setDiscountOpen(true);
          }}
          disabled={!init.canApplyDiscount}
        />}
        {init.permissions?.canOpenTab && <ActionTile
          icon={Bookmark}
          label="Tab"
          onClick={() => {
            setCartDrawerOpen(false);
            setTabOpen(true);
          }}
          disabled={!init.canOpenTab}
        />}
        {currentOrder.status === "PAID" || currentOrder.status === "CLOSED" ? <ActionTile
          icon={Receipt}
          label="Receipt"
          onClick={() => {
            setCartDrawerOpen(false);
            setReceiptOpen(true);
          }}
        /> : null}
        {init.permissions?.canVoidOrder && <ActionTile
          icon={Ban}
          label="Void"
          tone="destructive"
          onClick={() => {
            setCartDrawerOpen(false);
            setVoidOpen(true);
          }}
          disabled={!init.canVoidOrder}
        />}
      </div>
    </div>
  ) : null;

  // ============================================================================
  // MAIN RENDER
  // ============================================================================

  return (
    <div className="-mx-4 -my-6 flex h-[calc(100dvh-4rem)] min-h-[42rem] flex-col overflow-hidden bg-background sm:-mx-6 lg:-mx-8">
      {/* ================================================================
          HEADER
      ================================================================ */}
      <POSHeader
        branchName={init.data.branch.name}
        shiftNumber={init.shift?.shiftNumber}
      >
        <div className="flex items-center gap-2 sm:gap-3">
          <POSConnectionStatus status={realtime.status} />
          {init.requiresOrderShift && <ShiftStatus
            open={init.hasOpenShift}
            shiftNumber={init.shift?.shiftNumber}
          />}
          {currentOrder && (
            <Button
              variant="outline"
              size="sm"
              onClick={handleStartNewOrder}
              className="hidden lg:inline-flex"
            >
              <Plus className="h-3.5 w-3.5" />
              <span className="ml-1.5 hidden xl:inline">New Order</span>
            </Button>
          )}
        </div>
      </POSHeader>

      {/* ================================================================
          SHIFT WARNING
      ================================================================ */}
      {init.requiresOrderShift && !init.hasOpenShift && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center gap-3 px-4 py-2 bg-warning/10 border-b border-warning/20 flex-shrink-0"
        >
          <AlertCircle className="h-4 w-4 text-warning flex-shrink-0" />
          <span className="text-xs text-foreground flex-1 truncate">
            Open a shift before recording sales. You can still browse the menu.
          </span>
          <Button
            size="sm"
            variant="outline"
            onClick={() => navigate("/shifts/open")}
            className="flex-shrink-0"
          >
            Open Shift
          </Button>
        </motion.div>
      )}

      {/* ================================================================
          MAIN LAYOUT
      ================================================================ */}
      <div className="flex-1 grid grid-cols-1 xl:grid-cols-[1fr_25rem] overflow-hidden min-h-0">
        {/* ==================== LEFT: MENU BROWSER ==================== */}
        <section className="flex flex-col min-h-0 min-w-0 overflow-hidden">
          <div className="flex-1 overflow-y-auto">
            {/* ---- Sticky top bar: order type + search ---- */}
            <div className="sticky top-0 z-10 bg-background/95 backdrop-blur border-b border-border px-3 sm:px-4 lg:px-6 py-3 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                <OrderTypeSelector
                  value={orderType}
                  onChange={(value) => {
                    setOrderType(value);
                    setSelectedTableId(undefined);
                  }}
                />
                <div className="flex-1 min-w-0">
                  <ProductSearch
                    value={menu.searchTerm}
                    onChange={menu.setSearchTerm}
                  />
                </div>
              </div>

              {orderType === "DINE_IN" && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  className="overflow-hidden"
                >
                  <TableSelector
                    tables={tables}
                    value={selectedTableId}
                    onChange={(table) => setSelectedTableId(table.id)}
                  />
                </motion.div>
              )}

              <CategoryTabs
                categories={menu.categories}
                value={menu.categoryId ?? ""}
                onChange={(id) => menu.setCategoryId(id || null)}
              />
            </div>

            {/* ---- Product area ---- */}
            <div className="p-3 sm:p-4 lg:p-6">
              {menu.isLoading && !menu.items.length ? (
                <ProductGridSkeleton />
              ) : menu.hasNoResults || menu.isEmpty ? (
                <EmptyState
                  title="No menu items"
                  description="No products match the current menu filter."
                />
              ) : (
                <ProductGrid items={menu.items} onAdd={addToCart} />
              )}
            </div>
          </div>
        </section>

        {/* ==================== RIGHT: CART (desktop) ==================== */}
        <aside className="hidden xl:flex flex-col border-l border-border bg-card min-h-0 overflow-hidden">
          {/* Cart header */}
          <div className="flex items-center justify-between border-b border-border px-4 py-3 flex-shrink-0">
            <div className="flex items-center gap-2">
              <div
                className="flex h-8 w-8 items-center justify-center rounded-lg"
                style={{
                  background: `${primaryColor}15`,
                  color: primaryColor,
                }}
              >
                <ShoppingCart className="h-4 w-4" />
              </div>
              <div>
                <h1 className="font-bold text-sm text-foreground leading-tight">
                  Current Order
                </h1>
                {cartItemCount > 0 && (
                  <p className="text-[10px] text-muted-foreground">
                    {cartItemCount} {cartItemCount === 1 ? "item" : "items"}
                  </p>
                )}
              </div>
            </div>
            {cart.length > 0 && (
              <button
                onClick={clearCart}
                className="text-[11px] text-muted-foreground hover:text-destructive transition-colors px-2 py-1 rounded-md hover:bg-destructive/5"
              >
                Clear
              </button>
            )}
          </div>

          {/* Scrollable cart */}
          <div className="flex-1 min-h-0 overflow-y-auto">{cartContent}</div>

          {/* Order actions */}
          {orderActions && <div className="flex-shrink-0">{orderActions}</div>}
        </aside>
      </div>

      {/* ================================================================
          MOBILE CART FAB
      ================================================================ */}
      <AnimatePresence>
        {cart.length > 0 && (
          <motion.button
            initial={{ opacity: 0, y: 20, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.9 }}
            onClick={() => setCartDrawerOpen(true)}
            className="xl:hidden fixed bottom-4 right-4 z-40 flex items-center gap-3 px-4 py-3 rounded-2xl bg-primary text-primary-foreground shadow-2xl hover:scale-105 transition-transform"
            aria-label="Open cart"
          >
            <div className="relative">
              <ShoppingCart className="h-5 w-5" />
              <span className="absolute -top-2 -right-2 min-w-5 h-5 flex items-center justify-center rounded-full bg-destructive text-destructive-foreground text-[10px] font-bold px-1 shadow-lg">
                {cartItemCount}
              </span>
            </div>
            <div className="text-left">
              <p className="text-[10px] font-medium opacity-90 leading-none">
                View Cart
              </p>
              <p className="text-sm font-bold leading-tight mt-0.5">
                {total.toLocaleString()} {currency}
              </p>
            </div>
          </motion.button>
        )}
      </AnimatePresence>

      {/* ================================================================
          MOBILE CART DRAWER
      ================================================================ */}
      <Drawer
        isOpen={cartDrawerOpen}
        onClose={() => setCartDrawerOpen(false)}
        size="md"
      >
        <div className="h-full flex flex-col">
          <div className="flex items-center justify-between border-b border-border px-4 py-3 flex-shrink-0">
            <h1 className="font-bold text-sm text-foreground flex items-center gap-2">
              <ShoppingCart className="h-4 w-4" />
              Current Order
            </h1>
            <div className="flex items-center gap-1">
              {cart.length > 0 && (
                <button
                  onClick={clearCart}
                  className="text-[11px] text-muted-foreground hover:text-destructive transition-colors px-2 py-1 rounded-md hover:bg-destructive/5"
                >
                  Clear
                </button>
              )}
              <button
                onClick={() => setCartDrawerOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-lg hover:bg-surface-secondary transition-colors"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto">{cartContent}</div>

          {orderActions && <div className="flex-shrink-0">{orderActions}</div>}
        </div>
      </Drawer>

      {/* ================================================================
          DIALOGS
      ================================================================ */}

      {currentOrder && (
        <PaymentDialog open={paymentOpen} onClose={() => setPaymentOpen(false)}>
          <div className="space-y-4">
            <div className="p-3 rounded-lg bg-muted-background/50 flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Amount due</span>
              <span className="text-lg font-bold text-foreground">
                {currentOrder.amountDue.toLocaleString()} {currency}
              </span>
            </div>
            <PaymentForm
              methods={paymentMethods.filter((method) => method.isActive)}
              value={paymentMethod}
              onChange={(method) => {
                setPaymentMethod(method);
                setPaymentReference("");
                setCashTendered("");
              }}
            />
            {selectedPaymentMethod?.requiresReference && (
              <Input
                label="Payment reference"
                value={paymentReference}
                onChange={(event) => setPaymentReference(event.target.value)}
                placeholder="Transaction or authorization reference"
              />
            )}
            {selectedPaymentMethod?.isCash && (
              <Input
                label="Cash tendered"
                type="number"
                min={paymentAmount}
                step="0.01"
                value={cashTendered}
                onChange={(event) => setCashTendered(event.target.value)}
                placeholder={String(paymentAmount)}
              />
            )}
            {selectedPaymentMethod?.isCash &&
              cashTenderedAmount > paymentAmount && (
                <div className="flex items-center justify-between rounded-lg bg-success/10 px-3 py-2 text-sm">
                  <span className="text-muted-foreground">Change due</span>
                  <span className="font-bold text-success">
                    {(cashTenderedAmount - paymentAmount).toLocaleString()}{" "}
                    {currency}
                  </span>
                </div>
              )}
            <Button
              className="w-full"
              disabled={paymentInvalid || orderState.pay.isPending}
              onClick={() =>
                submitPayment({
                  shiftId: init.shift!.id,
                  payments: [
                    {
                      method: paymentMethod,
                      amount: paymentAmount,
                      reference: paymentReference.trim() || undefined,
                    },
                  ],
                  amountTendered: selectedPaymentMethod?.isCash
                    ? cashTenderedAmount
                    : undefined,
                })
              }
            >
              {orderState.pay.isPending ? "Processing..." : "Record Payment"}
            </Button>
          </div>
        </PaymentDialog>
      )}

      {currentOrder && (
        <DiscountDialog
          open={discountOpen}
          onClose={() => setDiscountOpen(false)}
        >
          <div className="space-y-4">
            <DiscountForm value={discountDraft} onChange={setDiscountDraft} />
            <Button
              className="w-full"
              disabled={
                !discountDraft.reason.trim() ||
                discountDraft.discountValue <= 0 ||
                (discountDraft.discountType === "PERCENTAGE" &&
                  discountDraft.discountValue > 100) ||
                orderState.applyDiscount.isPending
              }
              onClick={() =>
                submitDiscount({
                  ...discountDraft,
                  version: currentOrder.version,
                  reason: discountDraft.reason.trim(),
                })
              }
            >
              Apply Discount
            </Button>
          </div>
        </DiscountDialog>
      )}

      {currentOrder && (
        <VoidDialog open={voidOpen} onClose={() => setVoidOpen(false)}>
          <div className="space-y-4">
            <Input
              label="Reason"
              value={voidReason}
              onChange={(event) => setVoidReason(event.target.value)}
              required
            />
            <Button
              variant="danger"
              className="w-full"
              disabled={!voidReason.trim() || orderState.voidOrder.isPending}
              onClick={() => submitVoid(voidReason.trim())}
            >
              Void Order
            </Button>
          </div>
        </VoidDialog>
      )}

      {currentOrder && (
        <TabDialog open={tabOpen} onClose={() => setTabOpen(false)}>
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              This order will remain open for later payment.
            </p>
            <Button
              className="w-full"
              disabled={orderState.openTab.isPending}
              onClick={submitOpenTab}
            >
              Open Tab
            </Button>
          </div>
        </TabDialog>
      )}

      {receiptOrderId && (
        <ReceiptDialog
          open={receiptOpen}
          onClose={() => {
            setReceiptOpen(false);
            setCart([]);
            setActiveOrderId(null);
            setReceiptOrderId(null);
            setSearchParams({});
          }}
        >
          {receiptState.isLoading ? (
            <LoadingScreen text="Loading official receipt..." />
          ) : receiptState.receipt ? (
            <div className="space-y-4">
              <ReceiptView receipt={receiptState.receipt} />
              <Button className="w-full" onClick={() => window.print()}>
                Print Receipt
              </Button>
            </div>
          ) : (
            <Alert variant="error" title="Receipt unavailable">
              The payment was recorded. Retry loading the official receipt.
            </Alert>
          )}
        </ReceiptDialog>
      )}
    </div>
  );
}

// ============================================================================
// SUB-COMPONENTS
// ============================================================================

interface ActionTileProps {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  onClick: () => void;
  disabled?: boolean;
  tone?: "default" | "destructive";
}

function ActionTile({
  icon: Icon,
  label,
  onClick,
  disabled,
  tone = "default",
}: ActionTileProps) {
  const isDestructive = tone === "destructive";
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className="flex flex-col items-center justify-center gap-1 py-2.5 rounded-lg border border-border bg-surface hover:bg-surface-secondary transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
      title={label}
    >
      <Icon
        className={`h-4 w-4 ${
          isDestructive ? "text-destructive" : "text-muted-foreground"
        }`}
      />
      <span className="text-[10px] font-medium text-muted-foreground">
        {label}
      </span>
    </button>
  );
}

// ============================================================================
// PRODUCT GRID SKELETON
// ============================================================================

function ProductGridSkeleton() {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-5 gap-3">
      {Array.from({ length: 15 }).map((_, i) => (
        <div
          key={i}
          className="aspect-[4/5] rounded-2xl bg-surface-secondary animate-pulse"
        />
      ))}
    </div>
  );
}
