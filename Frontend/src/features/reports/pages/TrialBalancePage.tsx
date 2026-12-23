import { Scale } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { FinancialStatementView } from "../components/FinancialStatementView";
export default function TrialBalancePage() {
  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title="Trial Balance"
        subtitle="Validate that posted debit and credit balances remain in balance."
        icon={<Scale className="h-6 w-6" />}
      />
      <FinancialStatementView kind="trial" />
    </div>
  );
}
