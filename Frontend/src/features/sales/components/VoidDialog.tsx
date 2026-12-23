// /features/sales/components/VoidDialog.tsx
import { AlertTriangle } from "lucide-react";
import { Modal } from "@/components/ui/Modal";

interface VoidDialogProps {
  open: boolean;
  onClose: () => void;
  children?: React.ReactNode;
}

export function VoidDialog({ open, onClose, children }: VoidDialogProps) {
  return (
    <Modal
      isOpen={open}
      onClose={onClose}
      title="Void Order"
      size="md"
      className="border border-border bg-card"
      contentClassName="bg-card"
    >
      <div className="space-y-5">
        <div className="flex items-start gap-3 p-3 rounded-xl bg-destructive/5 border border-destructive/20">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-destructive/15 text-destructive flex-shrink-0">
            <AlertTriangle className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-foreground">
              This action cannot be undone
            </p>
            <p className="text-xs text-muted-foreground mt-0.5">
              Voiding an order cancels its items and is permanently recorded
              in the audit log.
            </p>
          </div>
        </div>

        {children}
      </div>
    </Modal>
  );
}