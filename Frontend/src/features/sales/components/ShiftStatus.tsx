// /features/sales/components/ShiftStatus.tsx
import { Clock3 } from "lucide-react";

interface ShiftStatusProps {
  open: boolean;
  shiftNumber?: string;
}

export function ShiftStatus({ open, shiftNumber }: ShiftStatusProps) {
  const config = open
    ? {
        label: shiftNumber ? `Shift ${shiftNumber}` : "Shift open",
        color: "#2D7D46",
        bg: "rgba(45, 125, 70, 0.15)",
      }
    : {
        label: "Shift required",
        color: "#D4893B",
        bg: "rgba(212, 137, 59, 0.15)",
      };

  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] sm:text-xs font-semibold whitespace-nowrap"
      style={{ background: config.bg, color: config.color }}
    >
      <Clock3 className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
      <span className="hidden sm:inline">{config.label}</span>
      <span className="sm:hidden">
        {open ? (shiftNumber ? `#${shiftNumber}` : "Open") : "Required"}
      </span>
    </span>
  );
}