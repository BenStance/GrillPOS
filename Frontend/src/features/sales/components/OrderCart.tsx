// /features/sales/components/OrderCart.tsx
import { motion, AnimatePresence } from "framer-motion";
import { ShoppingCart, Send, Sparkles } from "lucide-react";
import { OrderLine } from "./OrderLine";
import { OrderTotals } from "./OrderTotals";
import type { PosCartLine } from "../types/pos.types";

interface OrderCartProps {
  lines: PosCartLine[];
  subtotal: number;
  tax: number;
  total: number;
  onChange: (id: string, delta: number) => void;
  onRemove: (id: string) => void;
  onSubmit: () => void;
  submitting?: boolean;
}

export function OrderCart({
  lines,
  subtotal,
  tax,
  total,
  onChange,
  onRemove,
  onSubmit,
  submitting,
}: OrderCartProps) {
  const isEmpty = lines.length === 0;
  const sendLabel = lines.some((line) => line.station === "KITCHEN" || line.station === "GRILL")
    ? "Send to Kitchen"
    : lines.every((line) => line.station === "BAR")
      ? "Send to Bar"
      : "Send to Preparation";

  return (
    <div className="flex h-full flex-col">
      {/* ---- Empty state ---- */}
      {isEmpty ? (
        <div className="flex flex-1 flex-col items-center justify-center p-6 text-center">
          <div className="relative mb-4">
            <div className="absolute inset-0 rounded-full bg-primary/10 blur-2xl" />
            <div className="relative flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10">
              <ShoppingCart className="h-7 w-7 text-primary" />
            </div>
          </div>
          <h3 className="text-sm font-bold text-foreground mb-1">
            Your cart is empty
          </h3>
          <p className="text-xs text-muted-foreground max-w-[200px]">
            Tap any product to start building the order
          </p>
        </div>
      ) : (
        <>
          {/* ---- Items ---- */}
          <div className="flex-1 space-y-2 overflow-y-auto p-3">
            <AnimatePresence mode="popLayout">
              {lines.map((line, idx) => (
                <OrderLine
                  key={line.menuItemId}
                  line={line}
                  index={idx}
                  onChange={(delta) => onChange(line.menuItemId, delta)}
                  onRemove={() => onRemove(line.menuItemId)}
                />
              ))}
            </AnimatePresence>
          </div>

          {/* ---- Footer ---- */}
          <div className="border-t border-border p-3 sm:p-4 bg-surface-secondary/30">
            <OrderTotals subtotal={subtotal} tax={tax} total={total} />

            <button
              type="button"
              disabled={isEmpty || submitting}
              onClick={onSubmit}
              className="mt-4 w-full flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-bold text-primary-foreground shadow-md hover:shadow-lg hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100 transition-all"
            >
              {submitting ? (
                <>
                  <motion.div
                    animate={{ rotate: 360 }}
                    transition={{
                      duration: 1,
                      repeat: Infinity,
                      ease: "linear",
                    }}
                  >
                    <Sparkles className="h-4 w-4" />
                  </motion.div>
                  Sending...
                </>
              ) : (
                <>
                  <Send className="h-4 w-4" />
                  {sendLabel}
                </>
              )}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
