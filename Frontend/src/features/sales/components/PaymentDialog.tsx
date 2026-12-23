// /features/sales/components/PaymentDialog.tsx
import { CreditCard } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { useTheme } from "@/app/providers/ThemeProvider";

interface PaymentDialogProps {
  open: boolean;
  onClose: () => void;
  children?: React.ReactNode;
}

export function PaymentDialog({ open, onClose, children }: PaymentDialogProps) {
  const { colorPalette } = useTheme();
  const primaryColor = colorPalette?.primary || "#C73A2B";

  return (
    <Modal
      isOpen={open}
      onClose={onClose}
      title="Receive Payment"
      size="md"
      className="border border-border bg-card"
      contentClassName="bg-card"
    >
      <div className="space-y-5">
        <div className="flex items-start gap-3 p-3 rounded-xl bg-primary/5 border border-primary/20">
          <div
            className="flex h-10 w-10 items-center justify-center rounded-lg flex-shrink-0"
            style={{
              background: `${primaryColor}15`,
              color: primaryColor,
            }}
          >
            <CreditCard className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-foreground">
              Complete the sale
            </p>
            <p className="text-xs text-muted-foreground mt-0.5">
              Select a payment method to record the transaction.
            </p>
          </div>
        </div>

        {children}
      </div>
    </Modal>
  );
}