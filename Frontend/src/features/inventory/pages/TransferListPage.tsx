import { usePermissions } from "@/hooks/usePermissions";
import { InventoryDocumentList } from "../components/InventoryDocumentList";
export default function TransferListPage() {
  const { hasPermission } = usePermissions();
  return (
    <InventoryDocumentList
      kind="transfers"
      createPath="/inventory/transfers/create"
      detailsBase="/inventory/transfers"
      canCreate={hasPermission("stock_transfers.manage")}
    />
  );
}
