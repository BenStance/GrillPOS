// /features/sales/components/POSHeader.tsx
import { Link } from "react-router-dom";
import { ArrowLeft, UtensilsCrossed } from "lucide-react";
import { useTheme } from "@/app/providers/ThemeProvider";

interface POSHeaderProps {
  branchName: string;
  shiftNumber?: string;
  children?: React.ReactNode;
}

export function POSHeader({ branchName, shiftNumber, children }: POSHeaderProps) {
  const { colorPalette } = useTheme();
  const primaryColor = colorPalette?.primary || "#C73A2B";

  return (
    <header
      className="flex h-14 sm:h-16 items-center justify-between gap-3 border-b border-border px-3 sm:px-4 flex-shrink-0"
      style={{ background: "var(--pos-header)", color: "var(--pos-header-foreground)" }}
    >
      {/* Left: back + branding */}
      <div className="flex items-center gap-2 sm:gap-3 min-w-0">
        <Link
          to="/dashboard/owner"
          className="flex h-9 w-9 items-center justify-center rounded-lg hover:bg-white/10 transition-colors flex-shrink-0"
          aria-label="Back to dashboard"
        >
          <ArrowLeft className="h-4 w-4 sm:h-5 sm:w-5" />
        </Link>

        <div className="flex items-center gap-2 min-w-0">
          <div
            className="hidden sm:flex h-9 w-9 items-center justify-center rounded-xl flex-shrink-0"
            style={{
              background: `linear-gradient(135deg, ${primaryColor}, ${primaryColor}dd)`,
            }}
          >
            <UtensilsCrossed className="h-4 w-4 text-white" />
          </div>
          <div className="min-w-0">
            <p className="text-xs sm:text-sm font-bold truncate leading-tight">
              GrillQ POS
            </p>
            <p className="text-[10px] sm:text-[11px] opacity-70 truncate leading-tight">
              {branchName}
              {shiftNumber ? ` · Shift ${shiftNumber}` : " · No open shift"}
            </p>
          </div>
        </div>
      </div>

      {/* Right: children (status pills, actions) */}
      {children && (
        <div className="flex items-center gap-2 flex-shrink-0">{children}</div>
      )}
    </header>
  );
}