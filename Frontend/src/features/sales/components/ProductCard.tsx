// /features/sales/components/ProductCard.tsx
import { useState } from "react";
import { motion } from "framer-motion";
import {
  Plus,
  Beer,
  Flame,
  UtensilsCrossed,
  Package,
  AlertCircle,
} from "lucide-react";
import { useTheme } from "@/app/providers/ThemeProvider";
import { ProductImage } from "@/features/products/components/ProductImage";
import { formatCurrency } from "@/utils/currency";
import type { PosMenuItem, PosStation } from "../types/pos.types";

interface ProductCardProps {
  item: PosMenuItem;
  onAdd: (item: PosMenuItem) => void;
}

const STATION_ICON: Record<
  PosStation,
  React.ComponentType<{ className?: string }>
> = {
  BAR: Beer,
  KITCHEN: UtensilsCrossed,
  GRILL: Flame,
};

export function ProductCard({ item, onAdd }: ProductCardProps) {
  const { colorPalette } = useTheme();
  const primaryColor = colorPalette?.primary || "#C73A2B";
  const [isPressed, setIsPressed] = useState(false);

  const isOutOfStock =
    item.trackStock && item.availableQuantity <= 0;
  const isUnavailable = !item.available || isOutOfStock;

  const StationIcon = item.station ? STATION_ICON[item.station] : Package;

  const handleClick = () => {
    if (isUnavailable) return;
    setIsPressed(true);
    setTimeout(() => setIsPressed(false), 200);
    onAdd(item);
  };

  return (
    <motion.button
      whileHover={!isUnavailable ? { y: -3 } : undefined}
      whileTap={!isUnavailable ? { scale: 0.97 } : undefined}
      animate={isPressed ? { scale: [1, 0.95, 1] } : {}}
      onClick={handleClick}
      disabled={isUnavailable}
      className={`group relative flex flex-col aspect-[4/5] overflow-hidden rounded-2xl border bg-card text-left transition-all ${
        isUnavailable
          ? "border-border opacity-60 cursor-not-allowed"
          : "border-border hover:border-primary/40 hover:shadow-lg cursor-pointer"
      }`}
    >
      {/* ---- Image / Placeholder ---- */}
      <div className="relative flex-1 overflow-hidden bg-surface-secondary">
        {item.imageUrl ? (
          <ProductImage
            productId={item.productId}
            imageUrl={item.imageUrl}
            alt={item.name}
            className="h-full w-full transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <div
            className="h-full w-full flex items-center justify-center"
            style={{
              background: `linear-gradient(135deg, ${primaryColor}10, ${primaryColor}05)`,
            }}
          >
            <StationIcon
              className="h-10 w-10 opacity-40"
              strokeWidth={1.5}
            />
          </div>
        )}

        {/* Station badge */}
        {item.station && (
          <div className="absolute top-2 left-2 flex items-center gap-1 rounded-full bg-black/60 backdrop-blur-sm px-2 py-0.5 text-[10px] font-bold text-white">
            <StationIcon className="h-2.5 w-2.5" />
            {item.station}
          </div>
        )}

        {/* Low stock / out of stock badge */}
        {item.trackStock && (
          <div
            className={`absolute top-2 right-2 rounded-full px-2 py-0.5 text-[10px] font-bold backdrop-blur-sm ${
              isOutOfStock
                ? "bg-destructive/90 text-destructive-foreground"
                : item.availableQuantity <= 5
                  ? "bg-warning/90 text-warning-foreground"
                  : "bg-success/90 text-success-foreground"
            }`}
          >
            {isOutOfStock ? "Out" : `${item.availableQuantity} left`}
          </div>
        )}

        {/* Out of stock overlay */}
        {isOutOfStock && (
          <div className="absolute inset-0 bg-black/50 backdrop-blur-[2px] flex items-center justify-center">
            <div className="rounded-lg bg-destructive/90 px-3 py-1.5 text-xs font-bold text-destructive-foreground flex items-center gap-1.5">
              <AlertCircle className="h-3.5 w-3.5" />
              Out of stock
            </div>
          </div>
        )}
      </div>

      {/* ---- Content ---- */}
      <div className="flex flex-col gap-1.5 p-2.5 sm:p-3">
        <h3 className="text-xs sm:text-sm font-bold text-foreground line-clamp-2 leading-tight min-h-[2.4em]">
          {item.name}
        </h3>

        <div className="flex items-center justify-between gap-2 mt-auto">
          <p
            className="text-sm font-bold whitespace-nowrap"
            style={{ color: primaryColor }}
          >
            {formatCurrency(item.sellingPrice)}
          </p>

          {/* Add button */}
          <div
            className={`flex h-7 w-7 items-center justify-center rounded-lg flex-shrink-0 transition-all ${
              isUnavailable
                ? "bg-muted-background"
                : "text-white shadow-sm group-hover:scale-110"
            }`}
            style={
              !isUnavailable
                ? {
                    background: `linear-gradient(135deg, ${primaryColor}, ${primaryColor}dd)`,
                  }
                : undefined
            }
          >
            <Plus
              className={`h-3.5 w-3.5 ${
                isUnavailable ? "text-muted-foreground" : ""
              }`}
            />
          </div>
        </div>
      </div>

      {/* Tax indicator (subtle) */}
      {item.taxRate > 0 && (
        <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-gradient-to-r from-transparent via-accent to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
      )}
    </motion.button>
  );
}
