import { usePermissions } from "@/hooks/usePermissions";
import { PurchasingList } from "../components/PurchasingList";
export default function GoodsReceiptListPage() {
  const { hasPermission } = usePermissions();
  return (
    <PurchasingList
      kind="receipts"
      canCreate={hasPermission("goods_receipts.manage")}
      canPost={hasPermission("goods_receipts.post")}
    />
  );
}
