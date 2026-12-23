import { AreaChart } from "@/features/platform/components/charts/AreaChart";
import type { ChartResult } from "../api/dashboard.api";
export function ProfitabilityTrendChart({ data }: { data?: ChartResult }) { return <AreaChart height={240} color="#2D7D46" labels={data?.labels ?? []} data={data?.datasets.find((set) => set.key === "profit")?.data ?? []} gradientId="profit-trend-owner" />; }
