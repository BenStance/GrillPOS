import type { ComponentType } from "react";
import {
  BarChart3,
  Boxes,
  ChefHat,
  Clock,
  GitCompareArrows,
  Landmark,
  Package,
  Receipt,
  Scale,
  ShoppingBag,
  Trash2,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { PageHeader } from "@/components/common/PageHeader";
import { Card } from "@/components/ui/Card";
import { hasPlanFeatures, hasUserPermission } from "@/app/router/route-access";
import { useAuthContext } from "@/features/auth/context/AuthContext";

type Entry = {
  title: string;
  description: string;
  path: string;
  icon: ComponentType<{ className?: string }>;
  permission: string;
  feature: string;
};
const groups: Array<{ title: string; description: string; items: Entry[] }> = [
  {
    title: "Operations",
    description: "Daily trading, stock and cash-control activity.",
    items: [
      {
        title: "Sales",
        description: "Revenue, products, categories and collections.",
        path: "/reports/sales",
        icon: TrendingUp,
        permission: "reports.sales.view",
        feature: "basic_reporting",
      },
      {
        title: "Stock",
        description: "Valuation, movements, low stock and checks.",
        path: "/reports/stock",
        icon: Package,
        permission: "reports.inventory.view",
        feature: "basic_reporting",
      },
      {
        title: "Purchases",
        description: "Orders, receipts, suppliers and outstanding deliveries.",
        path: "/reports/purchases",
        icon: ShoppingBag,
        permission: "reports.purchases.view",
        feature: "basic_reporting",
      },
      {
        title: "Expenses",
        description: "Posted operational spending by category and branch.",
        path: "/reports/expenses",
        icon: Wallet,
        permission: "reports.expenses.view",
        feature: "basic_reporting",
      },
      {
        title: "Shifts",
        description: "Cashier sessions and payment reconciliation.",
        path: "/reports/shifts",
        icon: Clock,
        permission: "reports.shifts.view",
        feature: "basic_reporting",
      },
    ],
  },
  {
    title: "Business Performance",
    description: "Understand margins and compare operating performance.",
    items: [
      {
        title: "Gross Profit",
        description: "Sales less inventory cost before operating expenses.",
        path: "/reports/gross-profit",
        icon: BarChart3,
        permission: "reports.profitability.view",
        feature: "advanced_reporting",
      },
      {
        title: "Profitability",
        description: "Operational sales, cost and expense result.",
        path: "/reports/profitability",
        icon: TrendingUp,
        permission: "reports.profitability.view",
        feature: "advanced_reporting",
      },
      {
        title: "Branch Performance",
        description: "Compare branch sales, costs and operating result.",
        path: "/reports/branch-performance",
        icon: GitCompareArrows,
        permission: "multi_branch.view",
        feature: "advanced_reporting",
      },
    ],
  },
  {
    title: "Stock Control",
    description: "Production, recipe and inventory exception reporting.",
    items: [
      {
        title: "Inventory Variance",
        description: "Posted counts and stock-control exceptions.",
        path: "/reports/inventory-variance",
        icon: Boxes,
        permission: "reports.inventory.view",
        feature: "advanced_reporting",
      },
      {
        title: "Recipe Cost",
        description: "Current ingredient cost and estimated menu margin.",
        path: "/reports/recipe-cost",
        icon: ChefHat,
        permission: "recipe_costs.view",
        feature: "advanced_reporting",
      },
      {
        title: "Wastage",
        description: "Controlled consumption values and approval status.",
        path: "/reports/wastage",
        icon: Trash2,
        permission: "controlled_consumption.costs.view",
        feature: "advanced_reporting",
      },
    ],
  },
  {
    title: "Financial Statements",
    description: "Formal reports generated from posted general-ledger entries.",
    items: [
      {
        title: "Income Statement",
        description: "Revenue, cost of sales, expenses and net result.",
        path: "/reports/profit-and-loss",
        icon: Receipt,
        permission: "accounting.view",
        feature: "financial_statements",
      },
      {
        title: "Balance Sheet",
        description: "Assets, liabilities, equity and current result.",
        path: "/reports/balance-sheet",
        icon: Landmark,
        permission: "accounting.view",
        feature: "financial_statements",
      },
      {
        title: "Trial Balance",
        description: "Account debits, credits and balancing difference.",
        path: "/reports/trial-balance",
        icon: Scale,
        permission: "accounting.view",
        feature: "financial_statements",
      },
    ],
  },
];
const essentialReportPaths = new Set([
  "/reports/sales",
  "/reports/stock",
  "/reports/expenses",
  "/reports/profit-and-loss",
  "/reports/balance-sheet",
  "/reports/trial-balance",
]);
export default function ReportsPage() {
  const navigate = useNavigate();
  const { user } = useAuthContext();
  return (
    <div className="space-y-8 pb-10">
      <PageHeader
        title="Reports"
        subtitle="Clear operational and financial information for informed decisions."
        icon={<BarChart3 className="h-6 w-6" />}
      />
      {groups.map((group) => {
        const items = group.items.filter(
          (item) =>
            essentialReportPaths.has(item.path) &&
            hasUserPermission(user, item.permission) &&
            hasPlanFeatures(user, [item.feature]),
        );
        if (!items.length) return null;
        return (
          <section key={group.title}>
            <div className="mb-4">
              <h2 className="text-lg font-bold text-foreground">
                {group.title}
              </h2>
              <p className="text-sm text-muted-foreground">
                {group.description}
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {items.map(({ title, description, path, icon: Icon }) => (
                <Card
                  key={path}
                  hoverable
                  onClick={() => navigate(path)}
                  className="cursor-pointer"
                >
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 text-lg font-bold text-foreground">
                    {title}
                  </h3>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {description}
                  </p>
                  <button
                    type="button"
                    className="mt-4 text-sm font-semibold text-primary"
                  >
                    Open report →
                  </button>
                </Card>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
