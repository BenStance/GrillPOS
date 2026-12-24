import { SortableTable } from "@/components/common/SortableTable";
import { createId } from "@/lib/random-id";
import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRightLeft,
  Banknote,
  Bookmark,
  Building2,
  Clock,
  CreditCard,
  Eye,
  Inbox,
  Pencil,
  RefreshCw,
  Search,
  Table2,
  UserRoundCog,
  XCircle,
} from "lucide-react";
import { motion } from "framer-motion";
import { useAuth } from "@/hooks/useAuth";
import { usePermissions } from "@/hooks/usePermissions";
import { useDebounce } from "@/hooks/useDebounce";
import { PageHeader } from "@/components/common/PageHeader";
import { EmptyState } from "@/components/common/EmptyState";
import { LoadingScreen } from "@/components/common/LoadingScreen";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { formatCurrency } from "@/utils/currency";
import { posApi } from "../api/pos.api";
import { posKeys } from "../api/pos.keys";
import { salesApi } from "../api/sales.api";
import { usersApi } from "@/features/users/api/users.api";
import { usePOSInitialization } from "../hooks/usePOSInitialization";
import type { PosPaymentMethod, PosTab } from "../types/pos.types";
import type { ApiError } from "@/types/api.types";

type DialogMode =
  "view" | "edit" | "table" | "waiter" | "payment" | "cancel" | "close" | null;
const PAGE_SIZE = 12;

function relativeTime(value: string) {
  const minutes = Math.max(
    0,
    Math.floor((Date.now() - new Date(value).getTime()) / 60_000),
  );
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  return hours < 24 ? `${hours}h ago` : `${Math.floor(hours / 24)}d ago`;
}

export default function OpenTabsPage() {
  const { user, branch } = useAuth();
  const { hasPermission } = usePermissions();
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const branchId = branch?.id ?? user?.branches?.[0]?.id;
  const canManage = hasPermission("sales.tabs.manage");
  const canPay = hasPermission("sales.payments.create");

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [dialog, setDialog] = useState<DialogMode>(null);
  const [selected, setSelected] = useState<PosTab | null>(null);
  const [tabName, setTabName] = useState("");
  const [notes, setNotes] = useState("");
  const [targetTableId, setTargetTableId] = useState("");
  const [waiterId, setWaiterId] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("");
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentReference, setPaymentReference] = useState("");
  const [cashTendered, setCashTendered] = useState("");
  const debouncedSearch = useDebounce(search.trim().toLowerCase(), 250);

  const filters = useMemo(
    () => ({
      branchId: branchId ?? "",
      status: "ACTIVE",
      page,
      limit: PAGE_SIZE,
    }),
    [branchId, page],
  );
  const tabsQuery = useQuery({
    queryKey: posKeys.tabs(filters),
    queryFn: ({ signal }) => posApi.tabs(filters, { signal }),
    enabled: !!branchId,
    placeholderData: (previous) => previous,
    refetchInterval: 20_000,
  });
  const tabs = tabsQuery.data?.data.items ?? [];
  const pagination = tabsQuery.data?.data.pagination;
  const displayedTabs = useMemo(() => {
    if (!debouncedSearch) return tabs;
    return tabs.filter((tab) =>
      [
        tab.tabNumber,
        tab.tabName,
        tab.orderNumber,
        tab.table?.name,
        tab.table?.number,
        tab.waiter?.firstName,
        tab.waiter?.lastName,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(debouncedSearch),
    );
  }, [debouncedSearch, tabs]);
  const totals = useMemo(
    () => ({
      outstanding: tabs.reduce((sum, tab) => sum + tab.amountDue, 0),
      paid: tabs.reduce((sum, tab) => sum + tab.amountPaid, 0),
      occupied: tabs.filter((tab) => !!tab.tableId).length,
    }),
    [tabs],
  );

  const scope = useMemo(() => (branchId ? { branchId } : null), [branchId]);
  const initialization = usePOSInitialization({
    scope,
    enabled: dialog === "payment" && !!scope,
  });
  const tablesQuery = useQuery({
    queryKey: posKeys.tables(branchId),
    queryFn: ({ signal }) => posApi.tables(branchId!, { signal }),
    enabled: dialog === "table" && !!branchId,
  });
  const usersQuery = useQuery({
    queryKey: ["users", "tab-transfer"],
    queryFn: ({ signal }) =>
      usersApi.list({ page: 1, limit: 100, status: "ACTIVE" }, { signal }),
    enabled: dialog === "waiter",
  });
  const detailQuery = useQuery({
    queryKey: ["sales", "tab", selected?.id],
    queryFn: ({ signal }) => salesApi.tab(selected!.id, { signal }),
    enabled: dialog === "view" && !!selected,
  });

  useEffect(() => {
    if (!selected) return;
    setTabName(selected.tabName ?? "");
    setNotes(selected.notes ?? "");
    setPaymentAmount(String(selected.amountDue || ""));
  }, [selected]);

  const open = (mode: Exclude<DialogMode, null>, tab: PosTab) => {
    setSelected(tab);
    setDialog(mode);
  };
  const close = () => {
    setDialog(null);
    setSelected(null);
    setTargetTableId("");
    setWaiterId("");
    setPaymentMethod("");
    setPaymentReference("");
    setCashTendered("");
  };
  const refresh = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: posKeys.tabs() }),
      queryClient.invalidateQueries({ queryKey: posKeys.tables(branchId) }),
      queryClient.invalidateQueries({ queryKey: posKeys.all }),
    ]);
  };
  const mutation = useMutation({
    mutationFn: async () => {
      if (!selected || !dialog) throw new Error("Select a tab first");
      if (dialog === "edit")
        return salesApi.update(selected.id, {
          tabName: tabName.trim() || undefined,
          notes: notes.trim() || undefined,
          version: selected.version,
        });
      if (dialog === "table")
        return salesApi.table(selected.id, {
          targetTableId,
          version: selected.version,
        });
      if (dialog === "waiter")
        return salesApi.waiter(selected.id, {
          waiterId,
          version: selected.version,
        });
      if (dialog === "cancel") return salesApi.cancelTab(selected.id);
      if (dialog === "close") return posApi.closeTab(selected.id);
      if (dialog === "payment") {
        if (!selected.orderId || !initialization.shift)
          throw new Error("An open shift and order are required");
        return posApi.pay(
          selected.orderId,
          {
            shiftId: initialization.shift.id,
            payments: [
              {
                method: paymentMethod,
                amount: Number(paymentAmount),
                reference: paymentReference.trim() || undefined,
              },
            ],
            amountTendered: cashTendered ? Number(cashTendered) : undefined,
          },
          { idempotencyKey: createId() },
        );
      }
      throw new Error("Unsupported tab action");
    },
    onSuccess: async () => {
      const messages: Record<string, string> = {
        edit: "Tab updated",
        table: "Table transferred",
        waiter: "Waiter reassigned",
        payment: "Payment recorded",
        cancel: "Empty tab cancelled",
        close: "Paid tab closed",
      };
      showToast(messages[dialog ?? ""] ?? "Tab updated", "success");
      close();
      await refresh();
    },
    onError: (error: ApiError) =>
      showToast(error.message || "Tab action failed", "error"),
  });

  const selectedMethod = initialization.paymentMethods.find(
    (method) => method.code === paymentMethod,
  );
  const paymentValue = Number(paymentAmount || 0);
  const paymentInvalid =
    !paymentMethod ||
    paymentValue <= 0 ||
    paymentValue > (selected?.amountDue ?? 0) ||
    (!!selectedMethod?.requiresReference && !paymentReference.trim()) ||
    (!!selectedMethod?.isCash &&
      Number(cashTendered || paymentValue) < paymentValue);

  if (!branchId)
    return (
      <div className="space-y-6">
        <PageHeader title="Open Tabs" icon={<Bookmark className="h-6 w-6" />} />
        <Card>
          <EmptyState
            icon={<Building2 className="h-12 w-12" />}
            title="No branch selected"
            description="Select a branch to manage its active tabs."
          />
        </Card>
      </div>
    );
  if (tabsQuery.isLoading && !tabsQuery.data)
    return <LoadingScreen text="Loading active tabs..." />;

  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title="Open Tabs"
        subtitle="Monitor balances, payments, tables and staff assignments from one workspace."
        icon={<Bookmark className="h-6 w-6" />}
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={() => tabsQuery.refetch()}
            disabled={tabsQuery.isFetching}
          >
            <RefreshCw
              className={`h-4 w-4 ${tabsQuery.isFetching ? "animate-spin" : ""}`}
            />
            <span className="ml-1.5">Refresh</span>
          </Button>
        }
      />
      {tabsQuery.error && (
        <Alert variant="error">{(tabsQuery.error as ApiError).message}</Alert>
      )}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Metric
          label="Active tabs"
          value={pagination?.total ?? tabs.length}
          icon={Bookmark}
          tone="primary"
        />
        <Metric
          label="Outstanding"
          value={formatCurrency(totals.outstanding)}
          icon={CreditCard}
          tone="danger"
        />
        <Metric
          label="Collected"
          value={formatCurrency(totals.paid)}
          icon={Banknote}
          tone="success"
        />
        <Metric
          label="Occupied tables"
          value={totals.occupied}
          icon={Table2}
          tone="warning"
        />
      </div>
      <Card padding="none" className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-border p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="w-full sm:max-w-md">
            <Input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search tab, order, table or waiter..."
              leftIcon={<Search className="h-4 w-4" />}
            />
          </div>
          <p className="text-xs text-muted-foreground">
            Auto-refreshes every 20 seconds
          </p>
        </div>
        {!displayedTabs.length ? (
          <div className="p-8">
            <EmptyState
              icon={<Inbox className="h-12 w-12" />}
              title="No active tabs"
              description={
                search
                  ? "No tab matches this search."
                  : "Open customer tabs will appear here."
              }
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <SortableTable className="w-full min-w-[980px]">
              <thead className="bg-surface-secondary/70 text-left text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-5 py-3.5">Tab / Order</th>
                  <th className="px-5 py-3.5">Table & waiter</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Total</th>
                  <th className="px-5 py-3.5 text-right">Paid</th>
                  <th className="px-5 py-3.5 text-right">Balance</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {displayedTabs.map((tab, index) => (
                  <motion.tr
                    key={tab.id}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: index * 0.02 }}
                    className="hover:bg-surface-secondary/40"
                  >
                    <td className="px-5 py-4">
                      <p className="font-mono text-sm font-bold text-foreground">
                        {tab.tabNumber}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {tab.tabName || tab.orderNumber || "Unnamed tab"} ·{" "}
                        {tab.itemCount ?? 0} items
                      </p>
                    </td>
                    <td className="px-5 py-4">
                      <p className="text-sm font-semibold text-foreground">
                        {tab.table?.name ||
                          tab.table?.number ||
                          tab.tabType.replaceAll("_", " ")}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {tab.waiter
                          ? `${tab.waiter.firstName} ${tab.waiter.lastName}`
                          : "No waiter assigned"}
                      </p>
                    </td>
                    <td className="px-5 py-4">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-1 text-xs font-bold ${tab.status === "PAID" ? "bg-success/10 text-success" : tab.status === "PARTIALLY_PAID" ? "bg-warning/10 text-warning" : "bg-primary/10 text-primary"}`}
                      >
                        {tab.status.replaceAll("_", " ")}
                      </span>
                      <p className="mt-1 text-[11px] text-muted-foreground">
                        <Clock className="mr-1 inline h-3 w-3" />
                        {relativeTime(tab.openedAt)}
                      </p>
                    </td>
                    <td className="px-5 py-4 text-right text-sm font-bold">
                      {formatCurrency(tab.total)}
                    </td>
                    <td className="px-5 py-4 text-right text-sm text-success">
                      {formatCurrency(tab.amountPaid)}
                    </td>
                    <td className="px-5 py-4 text-right text-sm font-bold text-destructive">
                      {formatCurrency(tab.amountDue)}
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex justify-end gap-1.5">
                        <IconButton
                          label="View"
                          icon={Eye}
                          onClick={() => open("view", tab)}
                        />
                        {canManage && (
                          <IconButton
                            label="Edit"
                            icon={Pencil}
                            onClick={() => open("edit", tab)}
                          />
                        )}
                        {canManage && (
                          <IconButton
                            label="Transfer table"
                            icon={ArrowRightLeft}
                            onClick={() => open("table", tab)}
                          />
                        )}
                        {canManage && hasPermission("users.view") && (<IconButton
                            label="Assign waiter"
                            icon={UserRoundCog}
                            onClick={() => open("waiter", tab)}
                          />
                        )}
                        {canPay && tab.amountDue > 0 && tab.orderId && (
                          <IconButton
                            label="Receive payment"
                            icon={CreditCard}
                            primary
                            onClick={() => open("payment", tab)}
                          />
                        )}
                        {canManage &&
                          tab.amountDue === 0 &&
                          tab.status === "PAID" && (
                            <IconButton
                              label="Close paid tab"
                              icon={XCircle}
                              onClick={() => open("close", tab)}
                            />
                          )}
                        {canManage &&
                          tab.amountDue === 0 &&
                          tab.status === "OPEN" && (
                            <IconButton
                              label="Cancel empty tab"
                              icon={XCircle}
                              danger
                              onClick={() => open("cancel", tab)}
                            />
                          )}
                      </div>
                    </td>
                  </motion.tr>
                ))}
              </tbody>
            </SortableTable>
          </div>
        )}
      </Card>
      {pagination && pagination.totalPages > 1 && (
        <div className="flex items-center justify-between rounded-xl border border-border bg-surface p-4">
          <p className="text-sm text-muted-foreground">
            Page {pagination.page} of {pagination.totalPages} ·{" "}
            {pagination.total} tabs
          </p>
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
              disabled={page >= pagination.totalPages}
              onClick={() => setPage((value) => value + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      )}
      <TabDialog
        mode={dialog}
        tab={selected}
        onClose={close}
        mutationPending={mutation.isPending}
        onSubmit={() => mutation.mutate()}
        detail={detailQuery.data?.data as TabDetail | undefined}
        detailLoading={detailQuery.isLoading}
        tabName={tabName}
        setTabName={setTabName}
        notes={notes}
        setNotes={setNotes}
        tables={tablesQuery.data?.data.items ?? []}
        targetTableId={targetTableId}
        setTargetTableId={setTargetTableId}
        users={usersQuery.data?.data.items ?? []}
        waiterId={waiterId}
        setWaiterId={setWaiterId}
        initializationLoading={initialization.isLoading}
        hasShift={!!initialization.shift}
        methods={initialization.paymentMethods}
        paymentMethod={paymentMethod}
        setPaymentMethod={setPaymentMethod}
        paymentAmount={paymentAmount}
        setPaymentAmount={setPaymentAmount}
        paymentReference={paymentReference}
        setPaymentReference={setPaymentReference}
        cashTendered={cashTendered}
        setCashTendered={setCashTendered}
        selectedMethod={selectedMethod}
        paymentInvalid={paymentInvalid}
      />
    </div>
  );
}

type TabDetail = {
  lines?: Array<{
    id: string;
    description: string;
    quantity: string | number;
    line_total: string | number;
    line_status: string;
  }>;
  payments?: Array<{
    id: string;
    payment_method_name: string;
    amount: string | number;
    status: string;
  }>;
};
type DialogProps = {
  mode: DialogMode;
  tab: PosTab | null;
  onClose: () => void;
  mutationPending: boolean;
  onSubmit: () => void;
  detail?: TabDetail;
  detailLoading: boolean;
  tabName: string;
  setTabName: (value: string) => void;
  notes: string;
  setNotes: (value: string) => void;
  tables: Array<{ id: string; name: string; number: string; status: string }>;
  targetTableId: string;
  setTargetTableId: (value: string) => void;
  users: Array<{ id: string; firstName: string; lastName: string }>;
  waiterId: string;
  setWaiterId: (value: string) => void;
  initializationLoading: boolean;
  hasShift: boolean;
  methods: PosPaymentMethod[];
  paymentMethod: string;
  setPaymentMethod: (value: string) => void;
  paymentAmount: string;
  setPaymentAmount: (value: string) => void;
  paymentReference: string;
  setPaymentReference: (value: string) => void;
  cashTendered: string;
  setCashTendered: (value: string) => void;
  selectedMethod?: PosPaymentMethod;
  paymentInvalid: boolean;
};

function TabDialog(props: DialogProps) {
  const { mode, tab } = props;
  const titles = {
    view: "Tab details",
    edit: "Edit tab",
    table: "Transfer table",
    waiter: "Assign waiter",
    payment: "Receive payment",
    cancel: "Cancel empty tab",
    close: "Close paid tab",
  };
  let content = null;

  if (tab && mode === "view") {
    content = props.detailLoading ? (
      <LoadingScreen text="Loading tab details..." />
    ) : (
      <div className="space-y-5">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <SmallMetric label="Total" value={formatCurrency(tab.total)} />
          <SmallMetric label="Paid" value={formatCurrency(tab.amountPaid)} />
          <SmallMetric
            label="Balance"
            value={formatCurrency(tab.amountDue)}
            danger
          />
          <SmallMetric label="Status" value={tab.status.replaceAll("_", " ")} />
        </div>
        <DetailTable
          title="Items"
          empty="No order items"
          rows={(props.detail?.lines ?? []).map((line) => [
            line.description,
            `${line.quantity} ×`,
            formatCurrency(Number(line.line_total)),
            line.line_status,
          ])}
        />
        <DetailTable
          title="Payments"
          empty="No payments recorded"
          rows={(props.detail?.payments ?? []).map((payment) => [
            payment.payment_method_name,
            payment.status,
            formatCurrency(Number(payment.amount)),
          ])}
        />
      </div>
    );
  } else if (tab && mode === "edit") {
    content = (
      <div className="space-y-4">
        <Input
          label="Tab name"
          value={props.tabName}
          onChange={(event) => props.setTabName(event.target.value)}
        />
        <Input
          label="Notes"
          value={props.notes}
          onChange={(event) => props.setNotes(event.target.value)}
        />
        <Actions {...props} />
      </div>
    );
  } else if (tab && mode === "table") {
    content = (
      <div className="space-y-4">
        <Select
          label="Available table"
          value={props.targetTableId}
          onChange={props.setTargetTableId}
          options={props.tables
            .filter(
              (table) =>
                table.status === "AVAILABLE" || table.id === tab.tableId,
            )
            .map((table) => ({
              value: table.id,
              label: table.name || table.number,
            }))}
        />
        <Actions {...props} disabled={!props.targetTableId} />
      </div>
    );
  } else if (tab && mode === "waiter") {
    content = (
      <div className="space-y-4">
        <Select
          label="Waiter"
          value={props.waiterId}
          onChange={props.setWaiterId}
          options={props.users.map((person) => ({
            value: person.id,
            label: `${person.firstName} ${person.lastName}`,
          }))}
        />
        <Actions {...props} disabled={!props.waiterId} />
      </div>
    );
  } else if (tab && mode === "payment") {
    content = props.initializationLoading ? (
      <LoadingScreen text="Preparing payment..." />
    ) : !props.hasShift ? (
      <Alert variant="warning" title="Open shift required">
        Open a cashier shift before receiving payment.
      </Alert>
    ) : (
      <div className="space-y-4">
        <div className="rounded-xl bg-surface-secondary p-4">
          <SmallMetric
            label="Outstanding balance"
            value={formatCurrency(tab.amountDue)}
            danger
          />
        </div>
        <Select
          label="Payment method"
          value={props.paymentMethod}
          onChange={props.setPaymentMethod}
          options={props.methods
            .filter((method) => method.isActive)
            .map((method) => ({ value: method.code, label: method.name }))}
        />
        <Input
          label="Amount"
          type="number"
          min="0.01"
          max={tab.amountDue}
          step="0.01"
          value={props.paymentAmount}
          onChange={(event) => props.setPaymentAmount(event.target.value)}
        />
        {props.selectedMethod?.requiresReference && (
          <Input
            label="Payment reference"
            value={props.paymentReference}
            onChange={(event) => props.setPaymentReference(event.target.value)}
          />
        )}
        {props.selectedMethod?.isCash && (
          <Input
            label="Cash tendered"
            type="number"
            min={props.paymentAmount || "0.01"}
            value={props.cashTendered}
            onChange={(event) => props.setCashTendered(event.target.value)}
          />
        )}
        <Actions
          {...props}
          disabled={props.paymentInvalid}
          label="Record Payment"
        />
      </div>
    );
  } else if (tab && (mode === "cancel" || mode === "close")) {
    content = (
      <div className="space-y-5">
        <Alert
          variant={mode === "cancel" ? "warning" : "info"}
          title={
            mode === "cancel"
              ? "Cancel this empty tab?"
              : "Close this fully paid tab?"
          }
        >
          {mode === "cancel"
            ? "This releases its table and removes it from active tabs."
            : "Closing posts inventory consumption and creates the final receipt."}
        </Alert>
        <Actions
          {...props}
          label={mode === "cancel" ? "Cancel Tab" : "Close Tab"}
        />
      </div>
    );
  }

  return (
    <Modal
      isOpen={!!mode && !!tab}
      onClose={props.onClose}
      title={mode ? `${titles[mode]} · ${tab?.tabNumber ?? ""}` : "Tab"}
      size={mode === "view" ? "xl" : "lg"}
    >
      {content}
    </Modal>
  );
}

function Actions({
  onClose,
  onSubmit,
  mutationPending,
  disabled,
  label = "Save Changes",
}: {
  onClose: () => void;
  onSubmit: () => void;
  mutationPending: boolean;
  disabled?: boolean;
  label?: string;
}) {
  return (
    <div className="flex justify-end gap-2 border-t border-border pt-4">
      <Button variant="outline" onClick={onClose} disabled={mutationPending}>
        Cancel
      </Button>
      <Button onClick={onSubmit} disabled={mutationPending || disabled}>
        {mutationPending ? "Working..." : label}
      </Button>
    </div>
  );
}
function Select({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: Array<{ value: string; label: string }>;
}) {
  return (
    <label className="block space-y-2">
      <span className="text-sm font-semibold text-foreground">{label}</span>
      <select
        className="h-11 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground outline-none focus:ring-2 focus:ring-primary/20"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        <option value="">Select {label.toLowerCase()}</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}
function DetailTable({
  title,
  rows,
  empty,
}: {
  title: string;
  rows: string[][];
  empty: string;
}) {
  return (
    <div className="overflow-hidden rounded-xl border border-border">
      <div className="bg-surface-secondary px-4 py-3 text-sm font-semibold">
        {title}
      </div>
      {rows.length ? (
        <div className="divide-y divide-border">
          {rows.map((row, index) => (
            <div
              key={index}
              className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm"
            >
              {row.map((cell, cellIndex) => (
                <span
                  key={cellIndex}
                  className={
                    cellIndex === 0
                      ? "font-medium text-foreground"
                      : "text-muted-foreground"
                  }
                >
                  {cell}
                </span>
              ))}
            </div>
          ))}
        </div>
      ) : (
        <p className="p-5 text-center text-sm text-muted-foreground">{empty}</p>
      )}
    </div>
  );
}
function SmallMetric({
  label,
  value,
  danger,
}: {
  label: string;
  value: string;
  danger?: boolean;
}) {
  return (
    <div>
      <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
      <p
        className={`text-sm font-bold ${danger ? "text-destructive" : "text-foreground"}`}
      >
        {value}
      </p>
    </div>
  );
}
function Metric({
  label,
  value,
  icon: Icon,
  tone,
}: {
  label: string;
  value: string | number;
  icon: React.ComponentType<{ className?: string }>;
  tone: "primary" | "danger" | "success" | "warning";
}) {
  const colors = {
    primary: "text-primary bg-primary/10",
    danger: "text-destructive bg-destructive/10",
    success: "text-success bg-success/10",
    warning: "text-warning bg-warning/10",
  };
  return (
    <Card>
      <div className="flex items-center gap-3">
        <div
          className={`flex h-11 w-11 items-center justify-center rounded-xl ${colors[tone]}`}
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
function IconButton({
  label,
  icon: Icon,
  onClick,
  primary,
  danger,
}: {
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  onClick: () => void;
  primary?: boolean;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-label={label}
      className={`flex h-9 w-9 items-center justify-center rounded-lg border transition ${primary ? "border-primary bg-primary text-primary-foreground" : danger ? "border-destructive/30 text-destructive hover:bg-destructive/10" : "border-border text-muted-foreground hover:bg-surface-secondary hover:text-foreground"}`}
    >
      <Icon className="h-4 w-4" />
    </button>
  );
}
