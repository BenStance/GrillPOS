// /features/sales/components/ReceiptView.tsx
import { formatCurrency } from "@/utils/currency";
import { formatDate } from "@/utils/dates";
import type { PosOrderLine, PosReceipt } from "../types/pos.types";

type ReceiptLine = PosOrderLine & {
  description?: string;
  line_total?: number | string;
  unit_price?: number | string;
};

interface ReceiptViewProps {
  receipt: PosReceipt;
}

export function ReceiptView({ receipt }: ReceiptViewProps) {
  const cashier = receipt.cashier as typeof receipt.cashier & { name?: string };
  const cashierName =
    cashier.name ??
    `${cashier.firstName ?? ""} ${cashier.lastName ?? ""}`.trim();

  return (
    <article className="receipt mx-auto w-full max-w-[420px] space-y-3 rounded-lg bg-white p-4 sm:p-5 text-xs sm:text-sm text-black shadow-sm print:w-[80mm] print:max-w-none print:p-2 print:shadow-none">
      {/* ---- Business header ---- */}
      <header className="text-center space-y-0.5">
        <h1 className="text-base sm:text-lg font-bold">
          {receipt.business.name}
        </h1>
        <p className="text-[11px] sm:text-xs">{receipt.branch.name}</p>
        {receipt.business.address && (
          <p className="text-[11px] sm:text-xs">{receipt.business.address}</p>
        )}
        {receipt.business.phone && (
          <p className="text-[11px] sm:text-xs">{receipt.business.phone}</p>
        )}
        {receipt.business.tin && (
          <p className="text-[11px] sm:text-xs">TIN: {receipt.business.tin}</p>
        )}
      </header>

      {/* ---- Meta ---- */}
      <div className="border-y border-dashed border-black/40 py-2 text-[10px] sm:text-xs space-y-1">
        <div className="flex justify-between">
          <span>Receipt</span>
          <strong>{receipt.receiptNumber}</strong>
        </div>
        <div className="flex justify-between">
          <span>Order</span>
          <strong>{receipt.order.orderNumber}</strong>
        </div>
        <div className="flex justify-between">
          <span>Cashier</span>
          <span>{cashierName || "—"}</span>
        </div>
        <div className="flex justify-between">
          <span>Date</span>
          <span>{formatDate(receipt.printedAt)}</span>
        </div>
      </div>

      {/* ---- Lines ---- */}
      <div className="space-y-2 text-[11px] sm:text-xs">
        {receipt.lines.map((source) => {
          const line = source as ReceiptLine;
          const quantity = Number(line.quantity);
          const unitPrice = Number(line.unitPrice ?? line.unit_price ?? 0);
          const lineTotal = Number(line.lineTotal ?? line.line_total ?? 0);

          return (
            <div key={line.id} className="grid grid-cols-[1fr_auto] gap-x-2">
              <span className="truncate">
                {line.name ?? line.description ?? "Item"}
                {quantity > 1 && (
                  <span className="text-gray-600"> × {quantity}</span>
                )}
              </span>
              <span className="font-medium whitespace-nowrap">
                {formatCurrency(lineTotal)}
              </span>
              {unitPrice > 0 && quantity > 1 && (
                <small className="col-span-2 text-gray-600">
                  @ {formatCurrency(unitPrice)}
                </small>
              )}
            </div>
          );
        })}
      </div>

      {/* ---- Totals ---- */}
      <div className="space-y-1 border-t border-dashed border-black/40 pt-2 text-[11px] sm:text-xs">
        {(
          [
            ["Subtotal", receipt.subtotal],
            ["Discount", receipt.discount],
            ["Tax", receipt.tax],
            ["Total", receipt.total],
            ["Paid", receipt.amountPaid],
            ["Change", receipt.change],
          ] as const
        ).map(([label, value]) => {
          const isTotal = label === "Total";
          return (
            <div
              key={label}
              className={`flex justify-between ${
                isTotal ? "text-sm sm:text-base font-bold pt-1" : ""
              }`}
            >
              <span>{label}</span>
              <span className={isTotal ? "" : "font-medium"}>
                {formatCurrency(Number(value))}
              </span>
            </div>
          );
        })}
      </div>

      {/* ---- Footer ---- */}
      <footer className="border-t border-dashed border-black/40 pt-3 text-center text-[10px] sm:text-xs text-gray-700">
        <p>Thank you for visiting.</p>
      </footer>
    </article>
  );
}