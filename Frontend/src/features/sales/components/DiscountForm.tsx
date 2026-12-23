// /features/sales/components/DiscountForm.tsx
import { useMemo } from "react";
import { Percent, DollarSign, AlertCircle } from "lucide-react";
import { useTheme } from "@/app/providers/ThemeProvider";
import type { PosDiscountInput } from "../types/pos.types";

interface DiscountFormProps {
  value: PosDiscountInput;
  onChange: (value: PosDiscountInput) => void;
}

export function DiscountForm({ value, onChange }: DiscountFormProps) {
  const { colorPalette } = useTheme();
  const primaryColor = colorPalette?.primary || "#C73A2B";

  const isPercentage = value.discountType === "PERCENTAGE";

  const discountTypeOptions = useMemo(
    () => [
      {
        value: "PERCENTAGE" as const,
        label: "Percentage",
        description: "e.g. 10% off",
        icon: Percent,
      },
      {
        value: "FIXED_AMOUNT" as const,
        label: "Fixed Amount",
        description: "e.g. TZS 5,000 off",
        icon: DollarSign,
      },
    ],
    [],
  );

  return (
    <div className="space-y-5">
      {/* Discount type cards */}
      <div>
        <label className="block text-xs font-medium text-muted-foreground uppercase tracking-wide mb-2">
          Discount Type
        </label>
        <div className="grid grid-cols-2 gap-3">
          {discountTypeOptions.map((option) => {
            const Icon = option.icon;
            const isActive = value.discountType === option.value;
            return (
              <button
                key={option.value}
                type="button"
                onClick={() =>
                  onChange({ ...value, discountType: option.value })
                }
                className={`flex flex-col items-start gap-2 rounded-xl border-2 p-3 text-left transition-all ${
                  isActive
                    ? "border-primary bg-primary/5"
                    : "border-border bg-card hover:border-primary/40"
                }`}
              >
                <div
                  className="flex h-8 w-8 items-center justify-center rounded-lg"
                  style={{
                    background: isActive
                      ? `${primaryColor}20`
                      : "var(--muted-background)",
                    color: isActive
                      ? primaryColor
                      : "var(--muted-foreground)",
                  }}
                >
                  <Icon className="h-4 w-4" />
                </div>
                <div>
                  <p
                    className={`text-sm font-semibold ${
                      isActive ? "text-foreground" : "text-muted-foreground"
                    }`}
                  >
                    {option.label}
                  </p>
                  <p className="text-[10px] text-muted-foreground mt-0.5">
                    {option.description}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Value input */}
      <div>
        <label className="block text-xs font-medium text-muted-foreground uppercase tracking-wide mb-2">
          {isPercentage ? "Percentage" : "Amount"}
        </label>
        <div className="relative">
          <div
            className="absolute left-3 top-1/2 -translate-y-1/2 flex h-6 w-6 items-center justify-center rounded-md"
            style={{
              background: `${primaryColor}15`,
              color: primaryColor,
            }}
          >
            {isPercentage ? (
              <Percent className="h-3 w-3" />
            ) : (
              <DollarSign className="h-3 w-3" />
            )}
          </div>
          <input
            type="number"
            min="0.01"
            max={isPercentage ? 100 : undefined}
            step="0.01"
            value={value.discountValue || ""}
            onChange={(e) =>
              onChange({ ...value, discountValue: Number(e.target.value) })
            }
            placeholder={isPercentage ? "10" : "5000"}
            className="w-full h-12 rounded-lg border border-border bg-background pl-12 pr-3 text-base font-semibold text-foreground placeholder:text-muted-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-colors"
            required
          />
          <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm font-medium text-muted-foreground">
            {isPercentage ? "%" : "TZS"}
          </span>
        </div>
        {isPercentage && value.discountValue > 100 && (
          <p className="mt-1.5 flex items-center gap-1 text-[11px] text-destructive">
            <AlertCircle className="h-3 w-3" />
            Percentage cannot exceed 100%
          </p>
        )}
      </div>

      {/* Reason input */}
      <div>
        <label className="block text-xs font-medium text-muted-foreground uppercase tracking-wide mb-2">
          Reason <span className="text-destructive">*</span>
        </label>
        <textarea
          value={value.reason}
          onChange={(e) => onChange({ ...value, reason: e.target.value })}
          placeholder="e.g. Customer promotion, staff discount, loyalty reward..."
          rows={3}
          maxLength={500}
          className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-colors resize-none"
          required
        />
        <p className="mt-1 flex items-center justify-between text-[10px] text-muted-foreground">
          <span>Minimum 5 characters</span>
          <span>{value.reason.length}/500</span>
        </p>
      </div>
    </div>
  );
}