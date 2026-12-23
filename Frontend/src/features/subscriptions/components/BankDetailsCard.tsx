import { Building2 } from "lucide-react";
import type { BankAccount } from "../api/subscriptions.api";
import { Card } from "@/components/ui/Card";
export function BankDetailsCard({ account }: { account: BankAccount }) {
  return (
    <Card>
      <Building2 className="h-5 w-5 text-primary" />
      <h3 className="mt-2 font-semibold">{account.bankName}</h3>
      <p className="mt-1 text-sm text-muted-foreground">
        {account.accountName}
        <br />
        <span className="font-mono text-foreground">
          {account.accountNumber}
        </span>
        <br />
        {account.branchName}
      </p>
      {account.instructions && (
        <p className="mt-3 text-xs text-muted-foreground">
          {account.instructions}
        </p>
      )}
    </Card>
  );
}
