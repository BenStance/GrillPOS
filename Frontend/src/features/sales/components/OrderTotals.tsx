// /features/sales/components/OrderTotals.tsx
import { Receipt } from "lucide-react";
import { formatCurrency } from "@/utils/currency";

interface OrderTotalsProps {
  subtotal: number;
  tax: number;
  total: number;
  discount?: number;
}

export function OrderTotals({
  subtotal,
  tax,
  total,
  discount = 0,
}: OrderTotalsProps) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className="text-muted-foreground">Subtotal</span>
        <span className="font-medium text-foreground">
          {formatCurrency(subtotal)}
        </span>
      </div>

      {discount > 0 && (
        <div className="flex items-center justify-between text-xs">
          <span className="text-muted-foreground">Discount</span>
          <span className="font-medium text-warning">
            − {formatCurrency(discount)}
          </span>
        </div>
      )}

      {tax > 0 && (
        <div className="flex items-center justify-between text-xs">
          <span className="text-muted-foreground">VAT</span>
          <span className="font-medium text-foreground">
            {formatCurrency(tax)}
          </span>
        </div>
      )}

      <div className="pt-2 mt-2 border-t border-border">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-foreground uppercase tracking-wide">
            Total
          </span>
          <span className="text-lg font-bold text-foreground">
            {formatCurrency(total)}
          </span>
        </div>
      </div>
    </div>
  );
}