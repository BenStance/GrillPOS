// /features/sales/components/OrderLine.tsx
import { motion } from "framer-motion";
import { Minus, Plus, Trash2, Beer, Flame, UtensilsCrossed } from "lucide-react";
import { useTheme } from "@/app/providers/ThemeProvider";
import { formatCurrency } from "@/utils/currency";
import type { PosCartLine, PosStation } from "../types/pos.types";

interface OrderLineProps {
  line: PosCartLine;
  index?: number;
  onChange: (delta: number) => void;
  onRemove: () => void;
}

const STATION_EMOJI: Record<PosStation, string> = {
  BAR: "🍺",
  KITCHEN: "🍳",
  GRILL: "🔥",
};

export function OrderLine({ line, index = 0, onChange, onRemove }: OrderLineProps) {
  const { colorPalette } = useTheme();
  const primaryColor = colorPalette?.primary || "#C73A2B";
  const lineTotal = line.sellingPrice * line.quantity;

  return (
    <motion.div
      layout
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 20, height: 0 }}
      transition={{
        duration: 0.2,
        delay: Math.min(index * 0.02, 0.2),
      }}
      className="group relative flex items-center gap-3 rounded-xl border border-border bg-card p-2.5 hover:border-primary/30 transition-colors"
    >
      {/* Quantity badge */}
      <div
        className="flex h-10 w-10 items-center justify-center rounded-lg flex-shrink-0 font-bold text-sm text-white shadow-sm"
        style={{
          background: `linear-gradient(135deg, ${primaryColor}, ${primaryColor}dd)`,
        }}
      >
        {line.quantity}
      </div>

      {/* Info */}
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold text-foreground truncate">
          {line.name}
        </p>
        <div className="flex items-center gap-2 mt-0.5 text-[10px] text-muted-foreground">
          <span>{formatCurrency(line.sellingPrice)} each</span>
          {line.station && (
            <span className="inline-flex items-center gap-0.5">
              · {STATION_EMOJI[line.station]} {line.station}
            </span>
          )}
        </div>
      </div>

      {/* Total + controls */}
      <div className="flex flex-col items-end gap-1.5 flex-shrink-0">
        <p className="text-sm font-bold text-foreground whitespace-nowrap">
          {formatCurrency(lineTotal)}
        </p>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onChange(-1)}
            className="flex h-6 w-6 items-center justify-center rounded-md border border-border bg-surface hover:bg-surface-secondary transition-colors"
            aria-label="Decrease quantity"
          >
            <Minus className="h-3 w-3 text-muted-foreground" />
          </button>
          <button
            type="button"
            onClick={() => onChange(1)}
            className="flex h-6 w-6 items-center justify-center rounded-md border border-border bg-surface hover:bg-surface-secondary transition-colors"
            aria-label="Increase quantity"
          >
            <Plus className="h-3 w-3 text-muted-foreground" />
          </button>
          <button
            type="button"
            onClick={onRemove}
            className="flex h-6 w-6 items-center justify-center rounded-md border border-destructive/30 bg-destructive/5 hover:bg-destructive/10 transition-colors"
            aria-label="Remove item"
          >
            <Trash2 className="h-3 w-3 text-destructive" />
          </button>
        </div>
      </div>
    </motion.div>
  );
}