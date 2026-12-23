import { useQuery } from "@tanstack/react-query";
import {
  BadgePercent,
  ChefHat,
  CircleDollarSign,
  TriangleAlert,
} from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { Alert } from "@/components/ui/Alert";
import { formatCurrency } from "@/utils/currency";
import type { ApiError } from "@/types/api.types";
import { reportsApi } from "../api/reports.api";
import { reportsKeys } from "../api/reports.keys";
import { useReportFilters } from "../hooks/useReportFilters";
import { ReportFilters } from "../components/ReportFilters";
import { ReportSummary } from "../components/ReportSummary";
import { ReportTable, type ReportColumn } from "../components/ReportTable";
import { percent, quantity } from "../report-utils";
import type { RecipeCostReport } from "../reports.types";
export default function RecipeCostReportPage() {
  const filters = useReportFilters();
  const query = useQuery({
    queryKey: reportsKeys.report("recipe-cost", filters.applied),
    queryFn: ({ signal }) =>
      reportsApi.recipeCosts(filters.applied, { signal }),
  });
  const rows = query.data?.data.data ?? [];
  const missing = rows.filter((r) => r.missing_cost_count > 0).length;
  const margins = rows
    .filter((r) => r.estimated_margin_percentage !== null)
    .map((r) => Number(r.estimated_margin_percentage));
  const average = margins.length
    ? margins.reduce((s, v) => s + v, 0) / margins.length
    : 0;
  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title="Recipe Cost Report"
        subtitle="Current ingredient cost, selling price and estimated menu margin."
        icon={<ChefHat className="h-6 w-6" />}
      />
      <ReportFilters
        value={filters.draft}
        onChange={filters.setDraft}
        onApply={filters.apply}
        onReset={filters.reset}
      />
      {query.error && (
        <Alert variant="error">{(query.error as ApiError).message}</Alert>
      )}
      {missing > 0 && (
        <Alert variant="warning" title="Incomplete ingredient costs">
          {missing} recipe(s) contain ingredients without an inventory average
          cost or standard cost. Their profit and margin are intentionally
          unavailable.
        </Alert>
      )}
      <ReportSummary
        items={[
          { label: "Active recipes", value: rows.length, icon: ChefHat },
          {
            label: "Complete costs",
            value: rows.length - missing,
            icon: CircleDollarSign,
            tone: "success",
          },
          {
            label: "Missing costs",
            value: missing,
            icon: TriangleAlert,
            tone: missing ? "danger" : "success",
          },
          {
            label: "Average estimated margin",
            value: percent(average),
            icon: BadgePercent,
          },
        ]}
      />
      <ReportTable
        title="Recipe costing"
        rows={rows}
        loading={query.isLoading}
        pagination={{ page: filters.applied.page ?? 1, pageSize: filters.applied.pageSize ?? 20, onPage: filters.setPage }}
        keyFor={(r) => r.recipe_id}
        columns={columns}
      />
      <p className="text-xs text-muted-foreground">
        Estimates use current branch inventory average cost, falling back to
        product standard cost. They are not posted accounting entries.
      </p>
    </div>
  );
}
const columns: ReportColumn<RecipeCostReport>[] = [
  {
    key: "recipe",
    label: "Recipe",
    render: (r) => (
      <>
        <span className="font-semibold">{r.recipe_name}</span>
        <p className="font-mono text-xs text-muted-foreground">
          {r.recipe_code} · v{r.version}
        </p>
      </>
    ),
  },
  { key: "menu", label: "Menu item", render: (r) => r.menu_item },
  {
    key: "yield",
    label: "Recipe yield",
    align: "right",
    render: (r) => `${quantity(r.output_quantity)} ${r.output_unit_symbol}`,
  },
  {
    key: "ingredients",
    label: "Ingredients",
    align: "right",
    render: (r) => r.ingredient_count,
  },
  {
    key: "cost",
    label: "Cost / output",
    align: "right",
    render: (r) =>
      r.cost_per_output === null
        ? "Unavailable"
        : formatCurrency(r.cost_per_output),
  },
  {
    key: "price",
    label: "Selling price",
    align: "right",
    render: (r) =>
      r.selling_price === null ? "Not priced" : formatCurrency(r.selling_price),
  },
  {
    key: "profit",
    label: "Est. gross profit",
    align: "right",
    render: (r) =>
      r.estimated_gross_profit === null
        ? "Unavailable"
        : formatCurrency(r.estimated_gross_profit),
  },
  {
    key: "margin",
    label: "Est. margin",
    align: "right",
    render: (r) =>
      r.estimated_margin_percentage === null
        ? "Unavailable"
        : percent(r.estimated_margin_percentage),
  },
];
