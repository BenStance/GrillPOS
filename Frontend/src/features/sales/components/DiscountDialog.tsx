// /features/sales/components/DiscountDialog.tsx
import { Percent } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { useTheme } from "@/app/providers/ThemeProvider";

interface DiscountDialogProps {
  open: boolean;
  onClose: () => void;
  children?: React.ReactNode;
}

export function DiscountDialog({ open, onClose, children }: DiscountDialogProps) {
  const { colorPalette } = useTheme();
  const primaryColor = colorPalette?.primary || "#C73A2B";

  return (
    <Modal
      isOpen={open}
      onClose={onClose}
      title="Apply Discount"
      size="md"
      className="border border-border bg-card"
      contentClassName="bg-card"
    >
      <div className="space-y-5">
        {/* Header illustration */}
        <div className="flex items-center gap-3 p-3 rounded-xl bg-primary/5 border border-primary/20">
          <div
            className="flex h-10 w-10 items-center justify-center rounded-lg flex-shrink-0"
            style={{
              background: `${primaryColor}15`,
              color: primaryColor,
            }}
          >
            <Percent className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-foreground">
              Adjust the order total
            </p>
            <p className="text-xs text-muted-foreground mt-0.5">
              Discounts require a reason and are recorded in the audit log
            </p>
          </div>
        </div>

        {children}
      </div>
    </Modal>
  );
}