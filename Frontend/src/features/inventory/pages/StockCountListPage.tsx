import { usePermissions } from "@/hooks/usePermissions";
import { InventoryDocumentList } from "../components/InventoryDocumentList";
export default function StockCountListPage() {
  const { hasPermission } = usePermissions();
  return (
    <InventoryDocumentList
      kind="stock-counts"
      createPath="/inventory/stock-counts/create"
      detailsBase="/inventory/stock-counts"
      canCreate={hasPermission("stock_counts.manage")}
    />
  );
}
