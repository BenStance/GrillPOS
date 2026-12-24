import { BriefcaseBusiness, LayoutDashboard } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { Card } from "@/components/ui/Card";
import { useAuthContext } from "@/features/auth/context/AuthContext";
import { Link } from "react-router-dom";
import { routes } from "@/app/router/routes";
import { canAccessRoute, getBusinessDashboardRole } from "@/app/router/route-access";

const DASHBOARD_COPY = {
  MANAGER: ["Manager Dashboard", "Monitor today’s branch operations and team activity."],
  CASHIER: ["Cashier Dashboard", "Manage your shift, payments, receipts and POS activity."],
  WAITER: ["Waiter Dashboard", "Track assigned tables, open tabs and customer orders."],
  BARTENDER: ["Bartender Dashboard", "Track bar tickets, open bottles and beverage service."],
  STOREKEEPER: ["Storekeeper Dashboard", "Monitor stock, requisitions, receipts and transfers."],
  KITCHEN_STAFF: ["Kitchen Dashboard", "Track kitchen tickets and production work."],
  ACCOUNTANT: ["Accountant Dashboard", "Review expenses, payables, reconciliation and finance."],
} as const;

export default function OperationalDashboardPage() {
  const { user, business, branch } = useAuthContext();
  const role = getBusinessDashboardRole(user);
  const [title, subtitle] =
    role && role !== "OWNER"
      ? DASHBOARD_COPY[role]
      : ["Business Dashboard", "Your operational workspace."];

  const workspaces = routes.filter(route => route.showInSidebar && route.path && route.group !== "main" && route.group !== "communication" && canAccessRoute(route, user, branch?.id));
  return (
    <div className="space-y-6">
      <PageHeader
        title={title}
        subtitle={subtitle}
        icon={<LayoutDashboard className="h-6 w-6" />}
      />
      <Card className="overflow-hidden">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--primary)]/10 text-[var(--primary)]">
            <BriefcaseBusiness className="h-6 w-6" />
          </span>
          <div className="min-w-0">
            <h2 className="truncate text-lg font-semibold text-[var(--foreground)]">
              {business?.name ?? "Business workspace"}
            </h2>
            <p className="text-sm text-[var(--muted-foreground)]">
              {branch?.name ?? "Selected branch"} · Use the permitted modules in the navigation to continue.
            </p>
          </div>
        </div>
      </Card>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {workspaces.map(route => <Link key={route.path} to={route.path!} className="rounded-xl border border-border bg-surface p-4 font-semibold text-foreground hover:border-primary hover:text-primary">{route.title?.replace(/ - GrillPOS$/, "")}</Link>)}
      </div>
    </div>
  );
}
