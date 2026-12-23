import { TrendingUp } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { FinancialStatementView } from "../components/FinancialStatementView";
export default function ProfitAndLossPage() {
  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title="Income Statement"
        subtitle="Revenue, cost of sales, expenses and operating result for the selected period."
        icon={<TrendingUp className="h-6 w-6" />}
      />
      <FinancialStatementView kind="profit-loss" />
    </div>
  );
}
