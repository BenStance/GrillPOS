import { SortableTable } from "@/components/common/SortableTable";
import { createId } from "@/lib/random-id";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import {
  Building2,
  Check,
  CreditCard,
  Edit3,
  Landmark,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  Users,
  WalletCards,
  X,
} from "lucide-react";
import {
  subscriptionsApi,
  type BankAccount,
  type BankAccountInput,
  type BillingCycle,
  type PlatformPlan,
  type SubscriptionPlanInput,
} from "@/features/subscriptions/api/subscriptions.api";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { StatusBadge } from "@/components/common/StatusBadge";
import { LoadingScreen } from "@/components/common/LoadingScreen";
import { useToast } from "@/components/ui/Toast";
import type { ApiError } from "@/types/api.types";

type SettingsTab = "accounts" | "plans";
type StatusAction =
  | { kind: "account"; item: BankAccount; activate: boolean }
  | { kind: "plan"; item: PlatformPlan; activate: boolean }
  | null;
type BankFormState = {
  bankName: string;
  accountName: string;
  accountNumber: string;
  branchName: string;
  currency: string;
  instructions: string;
  displayOrder: string;
};
type PlanFormState = {
  name: string;
  code: string;
  description: string;
  billingPeriod: BillingCycle;
  monthlyPrice: string;
  annualPrice: string;
  maximumBranches: string;
  maximumUsers: string;
  trialDays: string;
  features: Record<string, boolean>;
};

const planFeatures = [
  ["dashboard", "Dashboard"],
  ["sales_pos", "Sales & POS"],
  ["products", "Products"],
  ["menus_recipes", "Menus & recipes"],
  ["inventory", "Inventory"],
  ["suppliers", "Suppliers"],
  ["purchasing", "Purchasing"],
  ["expenses", "Expenses"],
  ["shifts", "Shifts"],
  ["kitchen_bar_fulfilment", "Kitchen & bar fulfilment"],
  ["approvals", "Approvals"],
  ["loss_control", "Loss control"],
  ["beverage_control", "Beverage control"],
  ["inventory_variance", "Inventory variance"],
  ["notifications", "Notifications"],
  ["accounts_payable", "Accounts payable"],
  ["cash_reconciliation", "Cash reconciliation"],
  ["accounting", "Accounting"],
  ["financial_statements", "Financial statements"],
  ["basic_reporting", "Basic reporting"],
  ["advanced_reporting", "Advanced reporting"],
  ["multi_branch", "Multi-branch"],
  ["audit_logs", "Audit logs"],
] as const;

const blankBank = (): BankFormState => ({
  bankName: "",
  accountName: "",
  accountNumber: "",
  branchName: "",
  currency: "TZS",
  instructions: "",
  displayOrder: "0",
});
const blankPlan = (): PlanFormState => ({
  name: "",
  code: "",
  description: "",
  billingPeriod: "MONTHLY",
  monthlyPrice: "",
  annualPrice: "",
  maximumBranches: "1",
  maximumUsers: "5",
  trialDays: "14",
  features: Object.fromEntries(planFeatures.map(([key]) => [key, false])),
});
const money = (value: string | null | undefined) =>
  Number(value ?? 0).toLocaleString("en-TZ", { maximumFractionDigits: 2 });
const apiMessage = (error: unknown) =>
  (error as ApiError)?.message || "The request could not be completed.";

export function PlatformSettingsPage() {
  const { showToast } = useToast();
  const [tab, setTab] = useState<SettingsTab>("accounts");
  const [plans, setPlans] = useState<PlatformPlan[]>([]);
  const [banks, setBanks] = useState<BankAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [bankModal, setBankModal] = useState(false);
  const [planModal, setPlanModal] = useState(false);
  const [editingBank, setEditingBank] = useState<BankAccount | null>(null);
  const [editingPlan, setEditingPlan] = useState<PlatformPlan | null>(null);
  const [bankForm, setBankForm] = useState<BankFormState>(blankBank);
  const [planForm, setPlanForm] = useState<PlanFormState>(blankPlan);
  const [statusAction, setStatusAction] = useState<StatusAction>(null);

  const load = useCallback(async (signal?: AbortSignal) => {
    setError("");
    try {
      const [planResponse, bankResponse] = await Promise.all([
        subscriptionsApi.platformPlans({ signal }),
        subscriptionsApi.platformBankAccounts({ signal }),
      ]);
      setPlans(planResponse.data);
      setBanks(bankResponse.data);
    } catch (caught) {
      if (!signal?.aborted) setError(apiMessage(caught));
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  const needle = search.trim().toLowerCase();
  const visibleBanks = useMemo(
    () =>
      banks.filter((bank) =>
        [bank.bankName, bank.accountName, bank.accountNumber, bank.currency]
          .join(" ")
          .toLowerCase()
          .includes(needle),
      ),
    [banks, needle],
  );
  const visiblePlans = useMemo(
    () =>
      plans.filter((plan) =>
        [plan.name, plan.code, plan.description]
          .join(" ")
          .toLowerCase()
          .includes(needle),
      ),
    [plans, needle],
  );

  const openBank = (bank?: BankAccount) => {
    setEditingBank(bank ?? null);
    setBankForm(
      bank
        ? {
            bankName: bank.bankName,
            accountName: bank.accountName,
            accountNumber: bank.accountNumber,
            branchName: bank.branchName ?? "",
            currency: bank.currency,
            instructions: bank.instructions ?? "",
            displayOrder: String(bank.displayOrder ?? 0),
          }
        : blankBank(),
    );
    setError("");
    setBankModal(true);
  };

  const openPlan = (plan?: PlatformPlan) => {
    setEditingPlan(plan ?? null);
    setPlanForm(
      plan
        ? {
            name: plan.name,
            code: plan.code,
            description: plan.description ?? "",
            billingPeriod: plan.billingPeriod,
            monthlyPrice: plan.monthlyPrice ?? "",
            annualPrice: plan.annualPrice ?? "",
            maximumBranches: String(plan.maximumBranches ?? 1),
            maximumUsers: String(plan.maximumUsers ?? 1),
            trialDays: String(plan.trialDays ?? 0),
            features: {
              ...Object.fromEntries(planFeatures.map(([key]) => [key, false])),
              ...Object.fromEntries(
                Object.entries(plan.features ?? {}).map(([key, value]) => [
                  key,
                  value === true,
                ]),
              ),
            },
          }
        : blankPlan(),
    );
    setError("");
    setPlanModal(true);
  };

  const submitBank = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    const payload: BankAccountInput = {
      bankName: bankForm.bankName.trim(),
      accountName: bankForm.accountName.trim(),
      accountNumber: bankForm.accountNumber.trim(),
      branchName: bankForm.branchName.trim() || undefined,
      currency: bankForm.currency.trim().toUpperCase(),
      instructions: bankForm.instructions.trim() || undefined,
      displayOrder: Number(bankForm.displayOrder),
    };
    try {
      if (editingBank)
        await subscriptionsApi.updateBankAccount(editingBank.id, payload);
      else
        await subscriptionsApi.createBankAccount(payload, {
          idempotencyKey: createId(),
        });
      await load();
      setBankModal(false);
      showToast(
        `Payment account ${editingBank ? "updated" : "created"}.`,
        "success",
      );
    } catch (caught) {
      setError(apiMessage(caught));
    } finally {
      setBusy(false);
    }
  };

  const submitPlan = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    const payload: SubscriptionPlanInput = {
      name: planForm.name.trim(),
      code: planForm.code.trim().toUpperCase(),
      description: planForm.description.trim() || undefined,
      billingPeriod: planForm.billingPeriod,
      price:
        planForm.billingPeriod === "ANNUAL"
          ? planForm.annualPrice
          : planForm.monthlyPrice,
      monthlyPrice: planForm.monthlyPrice,
      annualPrice: planForm.annualPrice,
      maximumBranches: Number(planForm.maximumBranches),
      maximumUsers: Number(planForm.maximumUsers),
      trialDays: Number(planForm.trialDays),
      features: planForm.features,
    };
    try {
      if (editingPlan)
        await subscriptionsApi.updatePlan(editingPlan.id, payload);
      else
        await subscriptionsApi.createPlan(payload, {
          idempotencyKey: createId(),
        });
      await load();
      setPlanModal(false);
      showToast(
        `Subscription plan ${editingPlan ? "updated" : "created"}.`,
        "success",
      );
    } catch (caught) {
      setError(apiMessage(caught));
    } finally {
      setBusy(false);
    }
  };

  const changeStatus = async () => {
    if (!statusAction) return;
    setBusy(true);
    setError("");
    try {
      if (statusAction.kind === "account")
        await subscriptionsApi.setBankAccountStatus(
          statusAction.item.id,
          statusAction.activate,
        );
      else
        await subscriptionsApi.setPlanStatus(
          statusAction.item.id,
          statusAction.activate,
        );
      await load();
      showToast(
        `${statusAction.kind === "account" ? "Payment account" : "Plan"} ${
          statusAction.activate ? "activated" : "deactivated"
        }.`,
        "success",
      );
      setStatusAction(null);
    } catch (caught) {
      setError(apiMessage(caught));
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <LoadingScreen text="Loading platform settings..." />;

  return (
    <div className="mx-auto w-full max-w-[1500px] space-y-6 pb-10">
      <header className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
            <ShieldCheck className="h-3.5 w-3.5" /> Platform Admin only
          </div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-foreground sm:text-3xl">
            <Settings className="h-7 w-7 text-primary" /> Platform settings
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
            Configure payment destinations and control the subscription plans
            available across GrillQ.
          </p>
        </div>
        <Button
          icon={<Plus className="h-4 w-4" />}
          onClick={() => (tab === "accounts" ? openBank() : openPlan())}
        >
          Add {tab === "accounts" ? "payment account" : "plan"}
        </Button>
      </header>

      {error && <Alert variant="error">{error}</Alert>}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <SummaryCard
          icon={<Landmark className="h-5 w-5" />}
          label="Payment accounts"
          value={banks.length}
          detail={`${banks.filter((item) => item.isActive !== false).length} active`}
        />
        <SummaryCard
          icon={<CreditCard className="h-5 w-5" />}
          label="Subscription plans"
          value={plans.length}
          detail={`${plans.filter((item) => item.isActive).length} available`}
        />
        <SummaryCard
          icon={<Building2 className="h-5 w-5" />}
          label="Highest branch limit"
          value={Math.max(0, ...plans.map((item) => item.maximumBranches ?? 0))}
          detail="Across all plans"
        />
        <SummaryCard
          icon={<Users className="h-5 w-5" />}
          label="Highest user limit"
          value={Math.max(0, ...plans.map((item) => item.maximumUsers ?? 0))}
          detail="Across all plans"
        />
      </div>

      <Card padding="none" className="overflow-hidden">
        <div className="flex flex-col gap-4 border-b border-border p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex rounded-lg bg-muted/40 p-1">
            <TabButton
              active={tab === "accounts"}
              onClick={() => {
                setTab("accounts");
                setSearch("");
              }}
              icon={<WalletCards className="h-4 w-4" />}
            >
              Payment accounts
            </TabButton>
            <TabButton
              active={tab === "plans"}
              onClick={() => {
                setTab("plans");
                setSearch("");
              }}
              icon={<CreditCard className="h-4 w-4" />}
            >
              Subscription plans
            </TabButton>
          </div>
          <div className="relative w-full sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={`Search ${tab === "accounts" ? "accounts" : "plans"}...`}
              className="w-full rounded-lg border border-border bg-background py-2 pl-9 pr-3 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
            />
          </div>
        </div>
        {tab === "accounts" ? (
          <AccountsTable
            items={visibleBanks}
            onEdit={openBank}
            onStatus={(item) =>
              setStatusAction({
                kind: "account",
                item,
                activate: item.isActive === false,
              })
            }
          />
        ) : (
          <PlansTable
            items={visiblePlans}
            onEdit={openPlan}
            onStatus={(item) =>
              setStatusAction({ kind: "plan", item, activate: !item.isActive })
            }
          />
        )}
      </Card>

      <Alert variant="info">
        Business and branch settings—tax, receipts, stock rules, currency and
        timezone—remain tenant-scoped and are managed inside each business. This
        prevents one business&apos;s configuration from affecting another.
      </Alert>

      <Modal
        isOpen={bankModal}
        onClose={() => !busy && setBankModal(false)}
        size="lg"
        title={editingBank ? "Edit payment account" : "Add payment account"}
        description="Active accounts are shown when businesses submit subscription payment proof."
      >
        <form className="space-y-5" onSubmit={submitBank}>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Bank or payment provider"
              value={bankForm.bankName}
              onChange={(e) =>
                setBankForm((v) => ({ ...v, bankName: e.target.value }))
              }
              minLength={2}
              maxLength={150}
              required
            />
            <Input
              label="Account name"
              value={bankForm.accountName}
              onChange={(e) =>
                setBankForm((v) => ({ ...v, accountName: e.target.value }))
              }
              minLength={2}
              maxLength={150}
              required
            />
            <Input
              label="Account number"
              value={bankForm.accountNumber}
              onChange={(e) =>
                setBankForm((v) => ({ ...v, accountNumber: e.target.value }))
              }
              minLength={3}
              maxLength={100}
              autoComplete="off"
              required
            />
            <Input
              label="Branch name (optional)"
              value={bankForm.branchName}
              onChange={(e) =>
                setBankForm((v) => ({ ...v, branchName: e.target.value }))
              }
              maxLength={150}
            />
            <Input
              label="Currency"
              value={bankForm.currency}
              onChange={(e) =>
                setBankForm((v) => ({
                  ...v,
                  currency: e.target.value.toUpperCase(),
                }))
              }
              minLength={3}
              maxLength={3}
              pattern="[A-Za-z]{3}"
              helper="Three-letter ISO code, for example TZS."
              required
            />
            <Input
              label="Display order"
              type="number"
              min={0}
              step={1}
              value={bankForm.displayOrder}
              onChange={(e) =>
                setBankForm((v) => ({ ...v, displayOrder: e.target.value }))
              }
              required
            />
          </div>
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-foreground">
              Payment instructions (optional)
            </span>
            <textarea
              value={bankForm.instructions}
              onChange={(e) =>
                setBankForm((v) => ({ ...v, instructions: e.target.value }))
              }
              maxLength={500}
              rows={3}
              className="w-full resize-y rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
            />
          </label>
          <ModalActions
            busy={busy}
            submitLabel={editingBank ? "Save account" : "Create account"}
            onCancel={() => setBankModal(false)}
          />
        </form>
      </Modal>

      <Modal
        isOpen={planModal}
        onClose={() => !busy && setPlanModal(false)}
        size="full"
        className="max-w-4xl"
        title={editingPlan ? "Edit subscription plan" : "Add subscription plan"}
        description="Pricing and feature access configured here apply to new plan selections across GrillQ."
      >
        <form className="space-y-6" onSubmit={submitPlan}>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Input
              label="Plan name"
              value={planForm.name}
              onChange={(e) =>
                setPlanForm((v) => ({ ...v, name: e.target.value }))
              }
              maxLength={100}
              required
            />
            <Input
              label="Plan code"
              value={planForm.code}
              onChange={(e) =>
                setPlanForm((v) => ({
                  ...v,
                  code: e.target.value.toUpperCase(),
                }))
              }
              pattern="[A-Za-z0-9_-]+"
              maxLength={50}
              helper="Letters, numbers, underscore and hyphen only."
              required
            />
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-foreground">
                Primary billing period
              </span>
              <select
                value={planForm.billingPeriod}
                onChange={(e) =>
                  setPlanForm((v) => ({
                    ...v,
                    billingPeriod: e.target.value as BillingCycle,
                  }))
                }
                className="w-full rounded-md border border-border bg-surface px-3 py-2 text-sm text-foreground outline-none focus:ring-2 focus:ring-primary"
              >
                <option value="MONTHLY">Monthly</option>
                <option value="ANNUAL">Annual</option>
              </select>
            </label>
            <Input
              label="Monthly price (TZS)"
              type="number"
              min={0}
              step="0.01"
              value={planForm.monthlyPrice}
              onChange={(e) =>
                setPlanForm((v) => ({ ...v, monthlyPrice: e.target.value }))
              }
              required
            />
            <Input
              label="Annual price (TZS)"
              type="number"
              min={0}
              step="0.01"
              value={planForm.annualPrice}
              onChange={(e) =>
                setPlanForm((v) => ({ ...v, annualPrice: e.target.value }))
              }
              required
            />
            <Input
              label="Trial days"
              type="number"
              min={0}
              step={1}
              value={planForm.trialDays}
              onChange={(e) =>
                setPlanForm((v) => ({ ...v, trialDays: e.target.value }))
              }
              required
            />
            <Input
              label="Maximum branches"
              type="number"
              min={1}
              step={1}
              value={planForm.maximumBranches}
              onChange={(e) =>
                setPlanForm((v) => ({ ...v, maximumBranches: e.target.value }))
              }
              required
            />
            <Input
              label="Maximum users"
              type="number"
              min={1}
              step={1}
              value={planForm.maximumUsers}
              onChange={(e) =>
                setPlanForm((v) => ({ ...v, maximumUsers: e.target.value }))
              }
              required
            />
          </div>
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-foreground">
              Description
            </span>
            <textarea
              value={planForm.description}
              onChange={(e) =>
                setPlanForm((v) => ({ ...v, description: e.target.value }))
              }
              rows={3}
              className="w-full resize-y rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
            />
          </label>
          <fieldset>
            <legend className="text-sm font-semibold text-foreground">
              Included features
            </legend>
            <p className="mt-1 text-xs text-muted-foreground">
              These controls determine which modules a subscribed business can
              use.
            </p>
            <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {planFeatures.map(([key, label]) => (
                <label
                  key={key}
                  className="flex cursor-pointer items-center gap-3 rounded-lg border border-border bg-surface/50 p-3 text-sm transition hover:border-primary/50"
                >
                  <input
                    type="checkbox"
                    checked={planForm.features[key] ?? false}
                    onChange={(e) =>
                      setPlanForm((v) => ({
                        ...v,
                        features: { ...v.features, [key]: e.target.checked },
                      }))
                    }
                    className="h-4 w-4 accent-primary"
                  />
                  {label}
                </label>
              ))}
            </div>
          </fieldset>
          <ModalActions
            busy={busy}
            submitLabel={editingPlan ? "Save plan" : "Create plan"}
            onCancel={() => setPlanModal(false)}
          />
        </form>
      </Modal>

      <Modal
        isOpen={Boolean(statusAction)}
        onClose={() => !busy && setStatusAction(null)}
        size="sm"
        title={`${statusAction?.activate ? "Activate" : "Deactivate"} ${statusAction?.kind === "account" ? "payment account" : "plan"}?`}
      >
        <div className="space-y-5">
          <p className="text-sm text-muted-foreground">
            {statusAction?.activate
              ? "This item will become available immediately."
              : statusAction?.kind === "plan"
                ? "New businesses will no longer be able to select this plan. Existing subscriptions are not deleted."
                : "Businesses will no longer see this account when submitting new payment proof."}
          </p>
          <ModalActions
            busy={busy}
            submitLabel={statusAction?.activate ? "Activate" : "Deactivate"}
            onCancel={() => setStatusAction(null)}
            onSubmit={() => void changeStatus()}
            danger={!statusAction?.activate}
          />
        </div>
      </Modal>
    </div>
  );
}

function SummaryCard({
  icon,
  label,
  value,
  detail,
}: {
  icon: ReactNode;
  label: string;
  value: number;
  detail: string;
}) {
  return (
    <Card padding="sm">
      <div className="flex items-start gap-3">
        <span className="rounded-lg bg-primary/10 p-2 text-primary">
          {icon}
        </span>
        <div className="min-w-0">
          <p className="text-xs font-medium text-muted-foreground">{label}</p>
          <p className="mt-1 text-2xl font-bold text-foreground">{value}</p>
          <p className="mt-1 truncate text-xs text-muted-foreground">
            {detail}
          </p>
        </div>
      </div>
    </Card>
  );
}

function TabButton({
  active,
  icon,
  children,
  onClick,
}: {
  active: boolean;
  icon: ReactNode;
  children: ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-2 rounded-md px-3 py-2 text-xs font-semibold transition sm:text-sm ${
        active
          ? "bg-card text-primary shadow-sm"
          : "text-muted-foreground hover:text-foreground"
      }`}
    >
      {icon}
      {children}
    </button>
  );
}

function AccountsTable({
  items,
  onEdit,
  onStatus,
}: {
  items: BankAccount[];
  onEdit: (item: BankAccount) => void;
  onStatus: (item: BankAccount) => void;
}) {
  if (!items.length) return <EmptyTable text="No payment accounts found." />;
  return (
    <div className="overflow-x-auto">
      <SortableTable className="w-full min-w-[760px] text-left text-sm">
        <thead className="bg-muted/30 text-xs uppercase tracking-wide text-muted-foreground">
          <tr>
            <th className="px-5 py-3 font-semibold">Provider</th>
            <th className="px-5 py-3 font-semibold">Account</th>
            <th className="px-5 py-3 font-semibold">Currency</th>
            <th className="px-5 py-3 font-semibold">Order</th>
            <th className="px-5 py-3 font-semibold">Status</th>
            <th className="px-5 py-3 text-right font-semibold">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {items.map((item) => (
            <tr key={item.id} className="hover:bg-muted/20">
              <td className="px-5 py-4">
                <p className="font-semibold text-foreground">{item.bankName}</p>
                <p className="text-xs text-muted-foreground">
                  {item.branchName || "All branches"}
                </p>
              </td>
              <td className="px-5 py-4">
                <p className="text-foreground">{item.accountName}</p>
                <p className="font-mono text-xs text-muted-foreground">
                  {item.accountNumber}
                </p>
              </td>
              <td className="px-5 py-4 text-foreground">{item.currency}</td>
              <td className="px-5 py-4 text-foreground">{item.displayOrder}</td>
              <td className="px-5 py-4">
                <StatusBadge
                  status={item.isActive === false ? "neutral" : "success"}
                  label={item.isActive === false ? "Inactive" : "Active"}
                  size="sm"
                />
              </td>
              <td className="px-5 py-4">
                <div className="flex justify-end gap-2">
                  <Button
                    size="xs"
                    variant="ghost"
                    icon={<Edit3 className="h-3.5 w-3.5" />}
                    onClick={() => onEdit(item)}
                  >
                    Edit
                  </Button>
                  <Button
                    size="xs"
                    variant={item.isActive === false ? "success" : "outline"}
                    icon={
                      item.isActive === false ? (
                        <Check className="h-3.5 w-3.5" />
                      ) : (
                        <X className="h-3.5 w-3.5" />
                      )
                    }
                    onClick={() => onStatus(item)}
                  >
                    {item.isActive === false ? "Activate" : "Deactivate"}
                  </Button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </SortableTable>
    </div>
  );
}

function PlansTable({
  items,
  onEdit,
  onStatus,
}: {
  items: PlatformPlan[];
  onEdit: (item: PlatformPlan) => void;
  onStatus: (item: PlatformPlan) => void;
}) {
  if (!items.length) return <EmptyTable text="No subscription plans found." />;
  return (
    <div className="overflow-x-auto">
      <SortableTable className="w-full min-w-[940px] text-left text-sm">
        <thead className="bg-muted/30 text-xs uppercase tracking-wide text-muted-foreground">
          <tr>
            <th className="px-5 py-3 font-semibold">Plan</th>
            <th className="px-5 py-3 font-semibold">Monthly</th>
            <th className="px-5 py-3 font-semibold">Annual</th>
            <th className="px-5 py-3 font-semibold">Limits</th>
            <th className="px-5 py-3 font-semibold">Trial</th>
            <th className="px-5 py-3 font-semibold">Status</th>
            <th className="px-5 py-3 text-right font-semibold">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {items.map((item) => (
            <tr key={item.id} className="hover:bg-muted/20">
              <td className="px-5 py-4">
                <p className="font-semibold text-foreground">{item.name}</p>
                <p className="font-mono text-xs text-muted-foreground">
                  {item.code}
                </p>
              </td>
              <td className="px-5 py-4 font-medium text-foreground">
                TZS {money(item.monthlyPrice)}
              </td>
              <td className="px-5 py-4 font-medium text-foreground">
                TZS {money(item.annualPrice)}
              </td>
              <td className="px-5 py-4 text-xs text-muted-foreground">
                {item.maximumBranches ?? "—"} branches
                <br />
                {item.maximumUsers ?? "—"} users
              </td>
              <td className="px-5 py-4 text-foreground">
                {item.trialDays ?? 0} days
              </td>
              <td className="px-5 py-4">
                <StatusBadge
                  status={item.isActive ? "success" : "neutral"}
                  label={item.isActive ? "Active" : "Inactive"}
                  size="sm"
                />
              </td>
              <td className="px-5 py-4">
                <div className="flex justify-end gap-2">
                  <Button
                    size="xs"
                    variant="ghost"
                    icon={<Edit3 className="h-3.5 w-3.5" />}
                    onClick={() => onEdit(item)}
                  >
                    Edit
                  </Button>
                  <Button
                    size="xs"
                    variant={item.isActive ? "outline" : "success"}
                    icon={
                      item.isActive ? (
                        <X className="h-3.5 w-3.5" />
                      ) : (
                        <Check className="h-3.5 w-3.5" />
                      )
                    }
                    onClick={() => onStatus(item)}
                  >
                    {item.isActive ? "Deactivate" : "Activate"}
                  </Button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </SortableTable>
    </div>
  );
}

function EmptyTable({ text }: { text: string }) {
  return (
    <div className="flex min-h-56 flex-col items-center justify-center gap-2 p-8 text-center">
      <WalletCards className="h-10 w-10 text-muted-foreground/50" />
      <p className="font-medium text-foreground">{text}</p>
      <p className="text-xs text-muted-foreground">
        Add a record or adjust your search.
      </p>
    </div>
  );
}

function ModalActions({
  busy,
  submitLabel,
  onCancel,
  onSubmit,
  danger = false,
}: {
  busy: boolean;
  submitLabel: string;
  onCancel: () => void;
  onSubmit?: () => void;
  danger?: boolean;
}) {
  return (
    <div className="flex flex-col-reverse gap-2 border-t border-border pt-5 sm:flex-row sm:justify-end">
      <Button type="button" variant="ghost" onClick={onCancel} disabled={busy}>
        Cancel
      </Button>
      <Button
        type={onSubmit ? "button" : "submit"}
        variant={danger ? "danger" : "primary"}
        onClick={onSubmit}
        isLoading={busy}
        loadingText="Saving..."
      >
        {submitLabel}
      </Button>
    </div>
  );
}

export default PlatformSettingsPage;
