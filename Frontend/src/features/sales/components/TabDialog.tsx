// /features/sales/components/TabDialog.tsx
import { Bookmark } from "lucide-react";
import { Modal } from "@/components/ui/Modal";

interface TabDialogProps {
  open: boolean;
  onClose: () => void;
  children?: React.ReactNode;
}

export function TabDialog({ open, onClose, children }: TabDialogProps) {
  return (
    <Modal
      isOpen={open}
      onClose={onClose}
      title="Open Tab"
      size="md"
      className="border border-border bg-card"
      contentClassName="bg-card"
    >
      <div className="space-y-5">
        <div className="flex items-start gap-3 p-3 rounded-xl bg-information/5 border border-information/20">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-information/15 text-information flex-shrink-0">
            <Bookmark className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-foreground">
              Keep this order open
            </p>
            <p className="text-xs text-muted-foreground mt-0.5">
              The order will remain active so it can be paid later from the
              Open Tabs screen.
            </p>
          </div>
        </div>

        {children}
      </div>
    </Modal>
  );
}