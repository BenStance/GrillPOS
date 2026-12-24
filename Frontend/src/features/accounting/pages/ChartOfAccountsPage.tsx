import { SortableTable } from "@/components/common/SortableTable";
// /features/accounting/pages/ChartOfAccountsPage.tsx
import { useMemo, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BookOpen,
  Eye,
  Landmark,
  Pencil,
  Plus,
  Search,
  ToggleLeft,
  TrendingUp,
  ChevronRight,
  ChevronDown,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { PageHeader } from "@/components/common/PageHeader";
import { EmptyState } from "@/components/common/EmptyState";
import { LoadingScreen } from "@/components/common/LoadingScreen";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { usePermissions } from "@/hooks/usePermissions";
import type { ApiError } from "@/types/api.types";
import { formatCurrency } from "@/utils/currency";
import { accountingApi } from "../api/accounting.api";
import { accountingKeys } from "../api/accounting.keys";
import type {
  Account,
  AccountClass,
  AccountPayload,
  NormalBalance,
} from "../accounting.types";

// ============================================================================
// TYPES & CONSTANTS
// ============================================================================

type Mode = "create" | "edit" | "view" | "status" | null;

const classes: AccountClass[] = [
  "ASSET",
  "LIABILITY",
  "EQUITY",
  "REVENUE",
  "COST_OF_SALES",
  "EXPENSE",
];

// Order in which GL groups appear (mirrors Balance Sheet → Income Statement)
const CLASS_ORDER: AccountClass[] = [
  "ASSET",
  "LIABILITY",
  "EQUITY",
  "REVENUE",
  "COST_OF_SALES",
  "EXPENSE",
];

// ============================================================================
// HELPER — Group accounts by class, build subtrees, compute subtotals
// ============================================================================

interface FlatRow {
  account: Account;
  depth: number;
  hasChildren: boolean;
  subtotal: number;
}

interface GroupBlock {
  accountClass: AccountClass;
  label: string;
  rows: FlatRow[];
  total: number;
}

function buildGroups(accounts: Account[]): GroupBlock[] {
  const byId = new Map(accounts.map((a) => [a.id, a]));
  const childrenByParent = new Map<string | null, Account[]>();

  accounts.forEach((a) => {
    const key = a.parent_account_id ?? null;
    const arr = childrenByParent.get(key) ?? [];
    arr.push(a);
    childrenByParent.set(key, arr);
  });

  // Sort all sibling lists by account number
  childrenByParent.forEach((arr) =>
    arr.sort((a, b) => a.account_number.localeCompare(b.account_number)),
  );

  // Recursive subtotal: own balance + sum of descendants
  const subtotalOf = (a: Account): number => {
    const own = Number(a.current_balance ?? 0);
    const kids = childrenByParent.get(a.id) ?? [];
    return own + kids.reduce((sum, k) => sum + subtotalOf(k), 0);
  };

  // Flatten a subtree to rows (pre-order), preserving depth
  const flatten = (
    account: Account,
    depth: number,
    out: FlatRow[],
  ): void => {
    const kids = childrenByParent.get(account.id) ?? [];
    out.push({
      account,
      depth,
      hasChildren: kids.length > 0,
      subtotal: subtotalOf(account),
    });
    kids.forEach((k) => flatten(k, depth + 1, out));
  };

  // For each class, find its roots and flatten them into rows
  const groups: GroupBlock[] = [];
  CLASS_ORDER.forEach((cls) => {
    const roots = (childrenByParent.get(null) ?? []).filter(
      (a) => a.account_class === cls,
    );
    if (roots.length === 0) return;

    const rows: FlatRow[] = [];
    roots.forEach((r) => flatten(r, 0, rows));

    const total = roots.reduce((sum, r) => sum + subtotalOf(r), 0);

    groups.push({
      accountClass: cls,
      label: cls.replaceAll("_", " "),
      rows,
      total,
    });
  });

  return groups;
}

// ============================================================================
// MAIN PAGE
// ============================================================================

export default function ChartOfAccountsPage() {
  const navigate = useNavigate();
  const { hasPermission } = usePermissions();
  const canSetup = hasPermission("accounting.setup");
  const { showToast } = useToast();
  const client = useQueryClient();

  const [search, setSearch] = useState("");
  const [accountClass, setAccountClass] = useState("ALL");
  const [mode, setMode] = useState<Mode>(null);
  const [selected, setSelected] = useState<Account | null>(null);
  const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(
    new Set(),
  );

  const query = useQuery({
    queryKey: accountingKeys.accounts(),
    queryFn: ({ signal }) => accountingApi.listAccounts({ signal }),
  });

  const accounts = query.data?.data ?? [];

  // ---- Filtering (search matches + their ancestors preserved for context) ---
  const filteredAccounts = useMemo(() => {
    let list = accounts;

    if (accountClass !== "ALL") {
      const ids = new Set<string>();
      const byId = new Map(accounts.map((a) => [a.id, a]));
      const addAncestors = (a: Account) => {
        ids.add(a.id);
        if (a.parent_account_id) {
          const p = byId.get(a.parent_account_id);
          if (p) addAncestors(p);
        }
      };
      accounts.forEach((a) => {
        if (a.account_class === accountClass) addAncestors(a);
      });
      list = list.filter((a) => ids.has(a.id));
    }

    if (search.trim()) {
      const q = search.trim().toLowerCase();
      const ids = new Set<string>();
      const byId = new Map(accounts.map((a) => [a.id, a]));
      const addAncestors = (a: Account) => {
        ids.add(a.id);
        if (a.parent_account_id) {
          const p = byId.get(a.parent_account_id);
          if (p) addAncestors(p);
        }
      };
      accounts.forEach((a) => {
        const matches =
          a.account_number.toLowerCase().includes(q) ||
          a.name.toLowerCase().includes(q) ||
          a.account_type.toLowerCase().includes(q);
        if (matches) addAncestors(a);
      });
      list = list.filter((a) => ids.has(a.id));
    }

    return list;
  }, [accounts, accountClass, search]);

  const groups = useMemo(() => buildGroups(filteredAccounts), [filteredAccounts]);

  // Current balances are displayed in each account's normal direction.
  // Convert them back to debit-minus-credit before testing the entire ledger.
  const grandTotal = useMemo(
    () => accounts.reduce((cents, account) => {
      const balance = Math.round(Number(account.current_balance ?? 0) * 100);
      return cents + (account.normal_balance === "CREDIT" ? -balance : balance);
    }, 0) / 100,
    [accounts],
  );

  // ---- Handlers ----
  const open = (next: Exclude<Mode, null>, account: Account | null = null) => {
    setSelected(account);
    setMode(next);
  };

  const close = () => {
    setMode(null);
    setSelected(null);
  };

  const refresh = () =>
    client.invalidateQueries({ queryKey: accountingKeys.all });

  const toggleGroup = (cls: string) => {
    setCollapsedGroups((prev) => {
      const next = new Set(prev);
      if (next.has(cls)) next.delete(cls);
      else next.add(cls);
      return next;
    });
  };

  // ---- Mutations ----
  const save = useMutation({
    mutationFn: (payload: AccountPayload) =>
      selected
        ? accountingApi.updateAccount(selected.id, {
            name: payload.name,
            description: payload.description,
            statementSection: payload.statementSection,
          })
        : accountingApi.createAccount(payload),
    onSuccess: async () => {
      showToast(selected ? "Account updated" : "Account created", "success");
      close();
      await refresh();
    },
    onError: (error: ApiError) =>
      showToast(error.message || "Could not save account", "error"),
  });

  const statusMutation = useMutation({
    mutationFn: () =>
      accountingApi.setAccountStatus(selected!.id, !selected!.is_active),
    onSuccess: async () => {
      showToast("Account status updated", "success");
      close();
      await refresh();
    },
    onError: (error: ApiError) =>
      showToast(error.message || "Could not update account", "error"),
  });

  if (query.isLoading) {
    return <LoadingScreen text="Loading chart of accounts..." />;
  }

  const hasFilters = search.trim() !== "" || accountClass !== "ALL";

  return (
    <div className="space-y-6 pb-10">
      {/* ================================================================
          HEADER
      ================================================================ */}
      <PageHeader
        title="Chart of Accounts"
        subtitle="Manage the account structure that drives every financial statement."
        icon={<BookOpen className="h-6 w-6" />}
        actions={
          canSetup ? (
            <Button size="sm" onClick={() => open("create")}>
              <Plus className="h-4 w-4" />
              <span className="ml-1.5">New Account</span>
            </Button>
          ) : undefined
        }
      />

      {/* ================================================================
          QUICK LINKS
      ================================================================ */}
      <div className="grid gap-3 sm:grid-cols-3">
        <button
          onClick={() => navigate("/reports/profit-and-loss")}
          className="rounded-xl border border-border bg-card p-4 text-left transition hover:border-primary hover:shadow-md"
        >
          <TrendingUp className="h-5 w-5 text-primary" />
          <p className="mt-2 font-semibold text-foreground">
            Income Statement
          </p>
          <p className="text-xs text-muted-foreground">
            Review profit and operating performance
          </p>
        </button>
        <button
          onClick={() => navigate("/reports/balance-sheet")}
          className="rounded-xl border border-border bg-card p-4 text-left transition hover:border-primary hover:shadow-md"
        >
          <Landmark className="h-5 w-5 text-primary" />
          <p className="mt-2 font-semibold text-foreground">Balance Sheet</p>
          <p className="text-xs text-muted-foreground">
            Review assets, liabilities and equity
          </p>
        </button>
        <button
          onClick={() => navigate("/reports/trial-balance")}
          className="rounded-xl border border-border bg-card p-4 text-left transition hover:border-primary hover:shadow-md"
        >
          <BookOpen className="h-5 w-5 text-primary" />
          <p className="mt-2 font-semibold text-foreground">Trial Balance</p>
          <p className="text-xs text-muted-foreground">
            Confirm debits and credits balance
          </p>
        </button>
      </div>

      {query.error && (
        <Alert variant="error">{(query.error as ApiError).message}</Alert>
      )}

      {/* ================================================================
          TABLE WITH GL GROUPS
      ================================================================ */}
      <Card padding="none" className="overflow-hidden">
        {/* Filters */}
        <div className="flex flex-col gap-3 border-b border-border p-4 sm:flex-row">
          <div className="flex-1">
            <Input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search account number or name..."
              leftIcon={<Search className="h-4 w-4" />}
            />
          </div>
          <select
            value={accountClass}
            onChange={(e) => setAccountClass(e.target.value)}
            className="h-10 rounded-lg border border-border bg-surface px-3 text-sm text-foreground"
          >
            <option value="ALL">All account classes</option>
            {classes.map((item) => (
              <option key={item} value={item}>
                {item.replaceAll("_", " ")}
              </option>
            ))}
          </select>
        </div>

        {groups.length === 0 ? (
          <div className="p-10">
            <EmptyState
              icon={<BookOpen className="h-12 w-12" />}
              title={hasFilters ? "No matching accounts" : "No accounts yet"}
              description={
                hasFilters
                  ? "Try adjusting your search or class filter."
                  : "Create your first account to build the chart."
              }
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <SortableTable className="w-full min-w-[1050px]">
              <thead className="bg-surface-secondary text-left text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-5 py-3">Number</th>
                  <th className="px-5 py-3">Account</th>
                  <th className="px-5 py-3">Class / Type</th>
                  <th className="px-5 py-3">Normal balance</th>
                  <th className="px-5 py-3 text-right">Current balance</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {groups.map((group) => {
                  const isCollapsed = collapsedGroups.has(group.accountClass);
                  return (
                    <>
                      {/* ================= GL Header Row ================= */}
                      <tr
                        key={`group-${group.accountClass}`}
                        className="bg-surface-secondary/60 hover:bg-surface-secondary/80 cursor-pointer"
                        onClick={() => toggleGroup(group.accountClass)}
                      >
                        <td
                          colSpan={4}
                          className="px-5 py-3 font-bold text-foreground uppercase tracking-wide text-xs"
                        >
                          <span className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              className="flex h-6 w-6 items-center justify-center rounded-md bg-background border border-border"
                              aria-label={isCollapsed ? "Expand" : "Collapse"}
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleGroup(group.accountClass);
                              }}
                            >
                              {isCollapsed ? (
                                <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />
                              ) : (
                                <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
                              )}
                            </button>
                            <span className="text-primary">
                              {group.label}
                            </span>
                            <span className="text-[10px] font-medium text-muted-foreground">
                              ({group.rows.length})
                            </span>
                          </span>
                        </td>
                        <td className="px-5 py-3 text-right font-bold tabular-nums text-foreground">
                          {formatCurrency(group.total)}
                        </td>
                        <td />
                        <td />
                      </tr>

                      {/* ================= Account Rows ================= */}
                      {!isCollapsed &&
                        group.rows.map((row) => {
                          const account = row.account;
                          const balance = Number(
                            account.current_balance ?? 0,
                          );
                          const indent = row.depth * 20;
                          return (
                            <tr
                              key={account.id}
                              className="hover:bg-surface-secondary/40"
                            >
                              <td
                                className="px-5 py-4 font-mono text-sm font-bold text-primary"
                                style={{ paddingLeft: `${20 + indent}px` }}
                              >
                                {account.account_number}
                              </td>
                              <td className="px-5 py-4">
                                <p className="font-semibold text-foreground">
                                  {account.name}
                                </p>
                                <p className="text-xs text-muted-foreground">
                                  {account.statement_section ||
                                    account.description ||
                                    "—"}
                                </p>
                              </td>
                              <td className="px-5 py-4">
                                <p className="text-sm font-medium">
                                  {account.account_class.replaceAll("_", " ")}
                                </p>
                                <p className="text-xs text-muted-foreground">
                                  {account.account_type}
                                </p>
                              </td>
                              <td className="px-5 py-4 text-sm">
                                {account.normal_balance}
                              </td>
                              <td
                                className={`px-5 py-4 text-right text-sm font-bold tabular-nums ${
                                  balance < 0
                                    ? "text-destructive"
                                    : "text-foreground"
                                }`}
                              >
                                {formatCurrency(balance)}
                              </td>
                              <td className="px-5 py-4">
                                <span
                                  className={`rounded-full px-2 py-1 text-xs font-bold ${
                                    account.is_active
                                      ? "bg-success/10 text-success"
                                      : "bg-muted text-muted-foreground"
                                  }`}
                                >
                                  {account.is_active
                                    ? "ACTIVE"
                                    : "INACTIVE"}
                                </span>
                              </td>
                              <td className="px-5 py-4">
                                <div className="flex justify-end gap-1.5">
                                  <Action
                                    title="View"
                                    icon={Eye}
                                    onClick={() => open("view", account)}
                                  />
                                  {canSetup && (
                                    <Action
                                      title="Edit"
                                      icon={Pencil}
                                      onClick={() => open("edit", account)}
                                    />
                                  )}
                                  {canSetup && !account.is_heading && (
                                    <Action
                                      title={
                                        account.is_active
                                          ? "Deactivate"
                                          : "Activate"
                                      }
                                      icon={ToggleLeft}
                                      danger={account.is_active}
                                      onClick={() =>
                                        open("status", account)
                                      }
                                    />
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })}

                      {/* ================= Group Subtotal Row ================= */}
                      {!isCollapsed && (
                        <tr
                          key={`subtotal-${group.accountClass}`}
                          className="bg-surface-secondary/30 border-t-2 border-border"
                        >
                          <td
                            colSpan={4}
                            className="px-5 py-3 text-right text-xs font-bold uppercase tracking-wide text-muted-foreground"
                          >
                            Total {group.label}
                          </td>
                          <td className="px-5 py-3 text-right text-sm font-bold tabular-nums text-foreground">
                            {formatCurrency(group.total)}
                          </td>
                          <td />
                          <td />
                        </tr>
                      )}
                    </>
                  );
                })}

                {/* ================= Grand Total Row ================= */}
                <tr className="bg-primary/5 border-t-2 border-primary/30">
                  <td
                    colSpan={4}
                    className="px-5 py-4 text-right text-sm font-bold uppercase tracking-wide text-primary"
                  >
                    Ledger Balance (all {accounts.length} accounts)
                  </td>
                  <td className="px-5 py-4 text-right text-base font-bold tabular-nums text-primary">
                    {formatCurrency(grandTotal)}
                  </td>
                  <td />
                  <td />
                </tr>
              </tbody>
            </SortableTable>
          </div>
        )}
      </Card>

      {/* ================================================================
          MODALS
      ================================================================ */}
      <Modal
        isOpen={mode === "create" || mode === "edit"}
        onClose={close}
        title={mode === "edit" ? "Edit account" : "Create account"}
        size="xl"
        className="border border-border bg-card"
        contentClassName="bg-card"
      >
        <AccountEditor
          account={mode === "edit" ? selected : null}
          accounts={accounts}
          pending={save.isPending}
          onCancel={close}
          onSubmit={(payload) => save.mutate(payload)}
        />
      </Modal>

      <Modal
        isOpen={mode === "view"}
        onClose={close}
        title={
          selected
            ? `${selected.account_number} · ${selected.name}`
            : "Account"
        }
        size="lg"
        className="border border-border bg-card"
        contentClassName="bg-card"
      >
        {selected && (
          <div className="grid gap-3 sm:grid-cols-2">
            <Detail
              label="Class"
              value={selected.account_class.replaceAll("_", " ")}
            />
            <Detail label="Account type" value={selected.account_type} />
            <Detail label="Normal balance" value={selected.normal_balance} />
            <Detail
              label="Current balance"
              value={formatCurrency(selected.current_balance ?? 0)}
            />
            <Detail
              label="Statement section"
              value={selected.statement_section || "Not assigned"}
            />
            <div className="sm:col-span-2">
              <Detail
                label="Description"
                value={selected.description || "No description"}
              />
            </div>
            <div className="sm:col-span-2 flex justify-end">
              <Button variant="outline" onClick={close}>
                Close
              </Button>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        isOpen={mode === "status"}
        onClose={close}
        title={`${selected?.is_active ? "Deactivate" : "Activate"} account`}
        size="sm"
        className="border border-border bg-card"
        contentClassName="bg-card"
      >
        <div className="space-y-5">
          <Alert variant="warning">
            This changes whether <strong>{selected?.name}</strong> can be used
            for future postings. Existing ledger entries remain unchanged.
          </Alert>
          <div className="flex justify-end gap-2 pt-4 border-t border-border">
            <Button variant="outline" onClick={close}>
              Cancel
            </Button>
            <Button
              variant={selected?.is_active ? "danger" : "primary"}
              isLoading={statusMutation.isPending}
              onClick={() => statusMutation.mutate()}
            >
              Confirm
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

// ============================================================================
// ACCOUNT EDITOR (unchanged from your original)
// ============================================================================

function AccountEditor({
  account,
  accounts,
  pending,
  onCancel,
  onSubmit,
}: {
  account?: Account | null;
  accounts: Account[];
  pending: boolean;
  onCancel: () => void;
  onSubmit: (payload: AccountPayload) => void;
}) {
  const [number, setNumber] = useState(account?.account_number ?? "");
  const [name, setName] = useState(account?.name ?? "");
  const [description, setDescription] = useState(account?.description ?? "");
  const [accountClass, setClass] = useState<AccountClass>(
    account?.account_class ?? "ASSET",
  );
  const [type, setType] = useState(account?.account_type ?? "CURRENT");
  const [normal, setNormal] = useState<NormalBalance>(
    account?.normal_balance ?? "DEBIT",
  );
  const [parent, setParent] = useState(account?.parent_account_id ?? "");
  const [section, setSection] = useState(account?.statement_section ?? "");
  const [heading, setHeading] = useState(account?.is_heading ?? false);
  const [control, setControl] = useState(account?.is_control_account ?? false);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    onSubmit({
      accountNumber: number.trim(),
      name: name.trim(),
      description: description.trim() || undefined,
      accountClass,
      accountType: type.trim(),
      normalBalance: normal,
      parentAccountId: parent || undefined,
      statementSection: section.trim() || undefined,
      isHeading: heading,
      isControlAccount: control,
    });
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          label="Account number"
          value={number}
          onChange={(e) => setNumber(e.target.value)}
          disabled={!!account}
          required
        />
        <Input
          label="Account name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
        />
        <Select
          label="Account class"
          value={accountClass}
          disabled={!!account}
          onChange={(v) => {
            const next = v as AccountClass;
            setClass(next);
            setNormal(
              ["ASSET", "EXPENSE", "COST_OF_SALES"].includes(next)
                ? "DEBIT"
                : "CREDIT",
            );
          }}
          options={classes.map((v) => ({
            value: v,
            label: v.replaceAll("_", " "),
          }))}
        />
        <Input
          label="Account type"
          value={type}
          onChange={(e) => setType(e.target.value)}
          disabled={!!account}
          required
        />
        <Select
          label="Normal balance"
          value={normal}
          disabled={!!account}
          onChange={(v) => setNormal(v as NormalBalance)}
          options={[
            { value: "DEBIT", label: "Debit" },
            { value: "CREDIT", label: "Credit" },
          ]}
        />
        <Select
          label="Parent account"
          value={parent}
          disabled={!!account}
          onChange={setParent}
          options={[
            { value: "", label: "No parent" },
            ...accounts
              .filter((item) => item.id !== account?.id)
              .map((item) => ({
                value: item.id,
                label: `${item.account_number} · ${item.name}`,
              })),
          ]}
        />
        <Input
          label="Statement section"
          value={section}
          onChange={(e) => setSection(e.target.value)}
        />
      </div>
      <label className="block space-y-1.5">
        <span className="text-sm font-medium text-foreground">Description</span>
        <textarea
          rows={3}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="w-full rounded-md border border-border bg-surface px-3 py-2 text-sm text-foreground outline-none focus:ring-2 focus:ring-primary"
        />
      </label>
      {!account && (
        <div className="flex flex-wrap gap-5 rounded-xl bg-surface-secondary p-4">
          <Check
            label="Heading account"
            value={heading}
            onChange={setHeading}
          />
          <Check
            label="Control account"
            value={control}
            onChange={setControl}
          />
        </div>
      )}
      <div className="flex justify-end gap-2 border-t border-border pt-4">
        <Button variant="outline" type="button" onClick={onCancel}>
          Cancel
        </Button>
        <Button
          type="submit"
          isLoading={pending}
          disabled={!number.trim() || !name.trim() || !type.trim()}
        >
          Save Account
        </Button>
      </div>
    </form>
  );
}

function Select({
  label,
  value,
  onChange,
  options,
  disabled,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: Array<{ value: string; label: string }>;
  disabled?: boolean;
}) {
  return (
    <label className="space-y-1.5 block">
      <span className="text-sm font-medium text-foreground">{label}</span>
      <select
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        className="h-10 w-full rounded-md border border-border bg-surface px-3 text-sm text-foreground disabled:opacity-60"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

function Check({
  label,
  value,
  onChange,
}: {
  label: string;
  value: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <label className="flex items-center gap-2 text-sm font-medium text-foreground">
      <input
        type="checkbox"
        checked={value}
        onChange={(e) => onChange(e.target.checked)}
        className="h-4 w-4 accent-primary"
      />
      {label}
    </label>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-surface-secondary p-4">
      <p className="text-xs uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
      <p className="mt-1 font-semibold text-foreground">{value}</p>
    </div>
  );
}

function Action({
  title,
  icon: Icon,
  onClick,
  danger,
}: {
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  onClick: () => void;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      title={title}
      onClick={onClick}
      className={`flex h-9 w-9 items-center justify-center rounded-lg border transition ${
        danger
          ? "border-destructive/30 text-destructive hover:bg-destructive/10"
          : "border-border text-muted-foreground hover:bg-surface-secondary hover:text-foreground"
      }`}
    >
      <Icon className="h-4 w-4" />
    </button>
  );
}
