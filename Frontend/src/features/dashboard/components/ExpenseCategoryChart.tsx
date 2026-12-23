import { BarChart } from "@/features/platform/components/charts/BarChart";
import type { DashboardBreakdown } from "../api/dashboard.api";
export function ExpenseCategoryChart({ data }: { data?: DashboardBreakdown }) { return <BarChart height={220} horizontal data={(data?.items ?? []).slice(0, 6).map((item) => ({ label: item.label, value: item.value }))} />; }
