// /features/sales/components/POSConnectionStatus.tsx
import { Wifi, WifiOff, RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";
import type { PosRealtimeStatus } from "../hooks/usePOSRealtime";

interface POSConnectionStatusProps {
  status: PosRealtimeStatus;
}

export function POSConnectionStatus({ status }: POSConnectionStatusProps) {
  const [showTooltip, setShowTooltip] = useState(false);

  const config = status === "connected"
    ? {
        icon: Wifi,
        label: "Live",
        color: "#2D7D46",
        bg: "#2D7D4615",
      }
    : status === "polling"
      ? {
          icon: RefreshCw,
          label: "Synced",
          color: "#3A6B8C",
          bg: "#3A6B8C15",
        }
      : {
        icon: WifiOff,
        label: "Offline",
        color: "#8A7A6E",
        bg: "#8A7A6E15",
      };

  const Icon = config.icon;

  return (
    <div
      className="relative"
      onMouseEnter={() => setShowTooltip(true)}
      onMouseLeave={() => setShowTooltip(false)}
    >
      <div
        className="flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium"
        style={{ background: config.bg, color: config.color }}
      >
        <span className="relative flex h-1.5 w-1.5">
          <span
            className="absolute inline-flex h-full w-full rounded-full opacity-75 animate-ping"
            style={{ background: config.color }}
          />
          <span
            className="relative inline-flex rounded-full h-1.5 w-1.5"
            style={{ background: config.color }}
          />
        </span>
        <span className="hidden sm:inline">{config.label}</span>
      </div>

      {/* Tooltip */}
      {showTooltip && (
        <div className="absolute top-full mt-2 left-1/2 -translate-x-1/2 z-50 whitespace-nowrap rounded-lg bg-foreground px-3 py-1.5 text-[11px] text-background shadow-lg">
          {status === "connected"
            ? "Connected to live updates"
            : status === "polling"
              ? "Connected using secure polling (30s)"
              : "Updates are temporarily unavailable"}
          <div className="absolute -top-1 left-1/2 -translate-x-1/2 h-2 w-2 rotate-45 bg-foreground" />
        </div>
      )}
    </div>
  );
}
