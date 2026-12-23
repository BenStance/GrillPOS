// /features/sales/components/POSMenu.tsx
import { ProductGrid } from "./ProductGrid";
import type { PosMenuItem } from "../types/pos.types";

interface POSMenuProps {
  menu?: { items: PosMenuItem[] };
  onAdd: (item: PosMenuItem) => void;
}

export function POSMenu({ menu, onAdd }: POSMenuProps) {
  return <ProductGrid items={menu?.items ?? []} onAdd={onAdd} />;
}