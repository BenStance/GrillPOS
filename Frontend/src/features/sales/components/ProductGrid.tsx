// /features/sales/components/ProductGrid.tsx
import { motion } from "framer-motion";
import { ProductCard } from "./ProductCard";
import type { PosMenuItem } from "../types/pos.types";

interface ProductGridProps {
  items: PosMenuItem[];
  onAdd: (item: PosMenuItem) => void;
}

export function ProductGrid({ items, onAdd }: ProductGridProps) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-4 xl:grid-cols-5 gap-3">
      {items.map((item, idx) => (
        <motion.div
          key={item.menuItemId}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: Math.min(idx * 0.02, 0.3) }}
        >
          <ProductCard item={item} onAdd={onAdd} />
        </motion.div>
      ))}
    </div>
  );
}