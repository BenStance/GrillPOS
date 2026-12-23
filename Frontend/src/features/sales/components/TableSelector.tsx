// /features/sales/components/TableSelector.tsx
import { useState, useMemo } from "react";
import { motion } from "framer-motion";
import {
  Users,
  CheckCircle2,
  UtensilsCrossed,
  Clock,
  Sparkles,
  Ban,
} from "lucide-react";
import type { PosTable, PosTableStatus } from "../types/pos.types";

interface TableSelectorProps {
  tables: PosTable[];
  value?: string;
  onChange: (table: PosTable) => void;
}

const STATUS_CONFIG: Record<
  PosTableStatus,
  {
    color: string;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }
> = {
  AVAILABLE: { color: "#2D7D46", label: "Available", icon: CheckCircle2 },
  OCCUPIED: { color: "#C73A2B", label: "Occupied", icon: UtensilsCrossed },
  RESERVED: { color: "#D4893B", label: "Reserved", icon: Clock },
  CLEANING: { color: "#3A6B8C", label: "Cleaning", icon: Sparkles },
  INACTIVE: { color: "#8A7A6E", label: "Inactive", icon: Ban },
};

export function TableSelector({ tables, value, onChange }: TableSelectorProps) {
  const [filter, setFilter] = useState<"ALL" | PosTableStatus>("ALL");

  const filtered = useMemo(() => {
    if (filter === "ALL") return tables;
    return tables.filter((t) => t.status === filter);
  }, [tables, filter]);

  // Count per status for the filter badges
  const counts = useMemo(() => {
    const acc: Record<string, number> = { ALL: tables.length };
    tables.forEach((t) => {
      acc[t.status] = (acc[t.status] ?? 0) + 1;
    });
    return acc;
  }, [tables]);

  if (tables.length === 0) {
    return (
      <div className="rounded-xl border border-border bg-surface-secondary/30 p-4 text-center text-xs text-muted-foreground">
        No tables configured for this branch
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* ---- Filter chips ---- */}
      <div className="flex gap-1.5 overflow-x-auto pb-1 -mx-1 px-1">
        {(["ALL", "AVAILABLE", "OCCUPIED", "RESERVED", "CLEANING"] as const).map(
          (status) => {
            const config =
              status === "ALL"
                ? { color: "#8A7A6E", label: "All" }
                : STATUS_CONFIG[status];
            const active = filter === status;
            const count = counts[status] ?? 0;
            return (
              <button
                key={status}
                type="button"
                onClick={() => setFilter(status)}
                className={`flex-shrink-0 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-semibold transition-all ${
                  active
                    ? "text-white shadow-sm"
                    : "bg-card text-muted-foreground border border-border hover:bg-surface-secondary hover:text-foreground"
                }`}
                style={
                  active
                    ? { background: config.color }
                    : undefined
                }
              >
                <span>{config.label}</span>
                <span
                  className={`inline-flex items-center justify-center rounded-full px-1.5 text-[9px] ${
                    active
                      ? "bg-white/25 text-white"
                      : "bg-muted-background text-muted-foreground"
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          },
        )}
      </div>

      {/* ---- Table grid ---- */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-2">
        {filtered.map((table) => {
          const config = STATUS_CONFIG[table.status] ?? STATUS_CONFIG.AVAILABLE;
          const StatusIcon = config.icon;
          const isSelected = value === table.id;
          const isDisabled = table.status !== "AVAILABLE" && !isSelected;

          return (
            <motion.button
              key={table.id}
              type="button"
              whileHover={!isDisabled ? { y: -2 } : undefined}
              whileTap={!isDisabled ? { scale: 0.97 } : undefined}
              onClick={() => !isDisabled && onChange(table)}
              disabled={isDisabled}
              className={`relative flex flex-col items-start gap-1.5 rounded-xl border-2 p-2.5 text-left transition-all ${
                isSelected
                  ? "border-primary shadow-md"
                  : isDisabled
                    ? "border-border bg-muted-background/50 opacity-60 cursor-not-allowed"
                    : "border-border bg-card hover:border-primary/40 hover:shadow-sm cursor-pointer"
              }`}
              style={
                isSelected
                  ? {
                      borderColor: config.color,
                      background: `${config.color}10`,
                    }
                  : undefined
              }
            >
              {/* Header row */}
              <div className="flex w-full items-start justify-between gap-1">
                <div className="min-w-0">
                  <p className="text-xs sm:text-sm font-bold text-foreground truncate leading-tight">
                    {table.name || table.number}
                  </p>
                  <p className="text-[9px] font-mono text-muted-foreground truncate">
                    #{table.number}
                  </p>
                </div>
                <div
                  className="flex h-6 w-6 items-center justify-center rounded-md flex-shrink-0"
                  style={{
                    background: `${config.color}20`,
                    color: config.color,
                  }}
                >
                  <StatusIcon className="h-3 w-3" />
                </div>
              </div>

              {/* Footer */}
              <div className="flex w-full items-center justify-between gap-1 mt-auto">
                {table.capacity !== null ? (
                  <span className="inline-flex items-center gap-0.5 text-[9px] text-muted-foreground">
                    <Users className="h-2.5 w-2.5" />
                    {table.capacity}
                  </span>
                ) : (
                  <span />
                )}
                <span
                  className="rounded-full px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-wide"
                  style={{
                    background: `${config.color}20`,
                    color: config.color,
                  }}
                >
                  {config.label}
                </span>
              </div>

              {/* Selection indicator */}
              {isSelected && (
                <motion.div
                  layoutId="table-selected-ring"
                  className="absolute -top-1 -right-1 h-4 w-4 rounded-full flex items-center justify-center"
                  style={{ background: config.color }}
                  transition={{ type: "spring", stiffness: 400, damping: 30 }}
                >
                  <CheckCircle2 className="h-2.5 w-2.5 text-white" />
                </motion.div>
              )}
            </motion.button>
          );
        })}
      </div>

      {filtered.length === 0 && (
        <div className="rounded-xl border border-border bg-surface-secondary/30 p-4 text-center text-xs text-muted-foreground">
          No tables match the selected filter
        </div>
      )}
    </div>
  );
}