// /features/sales/components/OrderTypeSelector.tsx
import {
  UtensilsCrossed,
  ShoppingBag,
  Beer,
  Bike,
} from "lucide-react";
import type { PosOrderType } from "../types/pos.types";

interface OrderTypeSelectorProps {
  value: PosOrderType;
  onChange: (value: PosOrderType) => void;
}

const ORDER_TYPES: Array<{
  value: PosOrderType;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    value: "DINE_IN",
    label: "Dine In",
    shortLabel: "Dine In",
    icon: UtensilsCrossed,
  },
  {
    value: "TAKEAWAY",
    label: "Takeaway",
    shortLabel: "Take",
    icon: ShoppingBag,
  },
  {
    value: "BAR_COUNTER",
    label: "Bar Counter",
    shortLabel: "Bar",
    icon: Beer,
  },
  {
    value: "DELIVERY",
    label: "Delivery",
    shortLabel: "Deliver",
    icon: Bike,
  },
];

export function OrderTypeSelector({ value, onChange }: OrderTypeSelectorProps) {
  return (
    <div
      role="tablist"
      className="flex items-center gap-1 p-1 rounded-xl border border-border bg-surface-secondary/40 flex-shrink-0"
    >
      {ORDER_TYPES.map((type) => {
        const Icon = type.icon;
        const isActive = value === type.value;
        return (
          <button
            key={type.value}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(type.value)}
            className={`flex-1 min-w-0 flex items-center justify-center gap-1.5 rounded-lg px-2 sm:px-3 py-1.5 text-[11px] sm:text-xs font-semibold transition-all ${
              isActive
                ? "bg-card text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Icon className="h-3.5 w-3.5 flex-shrink-0" />
            <span className="hidden sm:inline truncate">{type.label}</span>
            <span className="sm:hidden truncate">{type.shortLabel}</span>
          </button>
        );
      })}
    </div>
  );
}