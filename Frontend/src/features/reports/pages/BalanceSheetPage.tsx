import { Landmark } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { FinancialStatementView } from "../components/FinancialStatementView";
export default function BalanceSheetPage() {
  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title="Balance Sheet"
        subtitle="Assets, liabilities and equity based on posted ledger entries."
        icon={<Landmark className="h-6 w-6" />}
      />
      <FinancialStatementView kind="balance-sheet" />
    </div>
  );
}
