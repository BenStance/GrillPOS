// /features/sales/components/PaymentForm.tsx
import { motion } from "framer-motion";
import {
  Banknote,
  Smartphone,
  CreditCard,
  Wallet,
  CheckCircle2,
} from "lucide-react";
import { useTheme } from "@/app/providers/ThemeProvider";
import type { PosPaymentMethod } from "../types/pos.types";

interface PaymentFormProps {
  methods: PosPaymentMethod[];
  value: string;
  onChange: (value: string) => void;
}

// Map common method codes to icons
function iconForMethod(code: string): React.ComponentType<{ className?: string }> {
  switch (code.toUpperCase()) {
    case "CASH":
      return Banknote;
    case "MOBILE_MONEY":
    case "MPESA":
    case "TIGO_PESA":
    case "AIRTEL_MONEY":
      return Smartphone;
    case "CARD":
    case "CREDIT_CARD":
    case "DEBIT_CARD":
      return CreditCard;
    default:
      return Wallet;
  }
}

export function PaymentForm({ methods, value, onChange }: PaymentFormProps) {
  const { colorPalette } = useTheme();
  const primaryColor = colorPalette?.primary || "#C73A2B";

  if (methods.length === 0) {
    return (
      <div className="rounded-xl border border-border bg-surface-secondary/30 p-4 text-center text-xs text-muted-foreground">
        No payment methods available
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
      {methods.map((method) => {
        const Icon = iconForMethod(method.code);
        const isActive = value === method.code;

        return (
          <motion.button
            key={method.code}
            type="button"
            whileHover={{ y: -2 }}
            whileTap={{ scale: 0.97 }}
            onClick={() => onChange(method.code)}
            className={`relative flex flex-col items-start gap-2 rounded-xl border-2 p-3 text-left transition-all ${
              isActive
                ? "border-primary shadow-md"
                : "border-border bg-card hover:border-primary/40"
            }`}
            style={
              isActive
                ? {
                    borderColor: primaryColor,
                    background: `${primaryColor}08`,
                  }
                : undefined
            }
          >
            <div
              className="flex h-9 w-9 items-center justify-center rounded-lg"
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
            <div className="min-w-0 w-full">
              <p
                className={`text-xs sm:text-sm font-semibold truncate ${
                  isActive ? "text-foreground" : "text-muted-foreground"
                }`}
              >
                {method.name}
              </p>
              {method.requiresReference && (
                <p className="text-[9px] text-muted-foreground mt-0.5">
                  Requires reference
                </p>
              )}
            </div>

            {isActive && (
              <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                className="absolute top-2 right-2"
              >
                <CheckCircle2
                  className="h-4 w-4"
                  style={{ color: primaryColor }}
                />
              </motion.div>
            )}
          </motion.button>
        );
      })}
    </div>
  );
}