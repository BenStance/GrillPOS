// /features/sales/components/CategoryTabs.tsx
import { useRef, useEffect } from "react";
import { motion } from "framer-motion";
import { LayoutGrid, ChevronLeft, ChevronRight } from "lucide-react";
import { useTheme } from "@/app/providers/ThemeProvider";

interface Category {
  id: string;
  name: string;
}

interface CategoryTabsProps {
  categories: Category[];
  value?: string;
  onChange: (id: string) => void;
}

export function CategoryTabs({ categories, value, onChange }: CategoryTabsProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const { colorPalette } = useTheme();
  const primaryColor = colorPalette?.primary || "#C73A2B";

  const allTabs = [{ id: "", name: "All Items" }, ...categories];

  // Scroll active tab into view
  useEffect(() => {
    if (!scrollRef.current) return;
    const active = scrollRef.current.querySelector(
      `[data-tab-id="${value ?? ""}"]`,
    );
    if (active) {
      active.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
        inline: "center",
      });
    }
  }, [value]);

  const scroll = (direction: "left" | "right") => {
    if (!scrollRef.current) return;
    const amount = 200;
    scrollRef.current.scrollBy({
      left: direction === "left" ? -amount : amount,
      behavior: "smooth",
    });
  };

  return (
    <div className="relative group">
      {/* Left scroll button (desktop) */}
      <button
        type="button"
        onClick={() => scroll("left")}
        className="hidden md:flex absolute left-0 top-1/2 -translate-y-1/2 z-10 h-8 w-8 items-center justify-center rounded-full bg-card border border-border shadow-md opacity-0 group-hover:opacity-100 transition-opacity"
        aria-label="Scroll left"
      >
        <ChevronLeft className="h-4 w-4 text-foreground" />
      </button>

      {/* Scroll container */}
      <div
        ref={scrollRef}
        className="flex gap-2 overflow-x-auto scrollbar-hide px-1 py-0.5"
        style={{
          scrollbarWidth: "none",
          msOverflowStyle: "none",
        }}
      >
        {allTabs.map((item) => {
          const isActive = value === item.id;
          const isAll = item.id === "";
          return (
            <button
              key={item.id || "all"}
              data-tab-id={item.id}
              type="button"
              onClick={() => onChange(item.id)}
              className={`relative flex-shrink-0 flex items-center gap-2 whitespace-nowrap rounded-full px-4 py-2 text-xs font-semibold transition-all duration-200 ${
                isActive
                  ? "text-white shadow-md"
                  : "bg-card text-muted-foreground border border-border hover:bg-surface-secondary hover:text-foreground"
              }`}
              style={
                isActive
                  ? {
                      background: `linear-gradient(135deg, ${primaryColor}, ${primaryColor}dd)`,
                      boxShadow: `0 4px 12px ${primaryColor}30`,
                    }
                  : undefined
              }
            >
              {isAll && <LayoutGrid className="h-3.5 w-3.5" />}
              <span>{item.name}</span>
              {isActive && (
                <motion.div
                  layoutId="category-active-dot"
                  className="absolute -bottom-1 left-1/2 -translate-x-1/2 h-1 w-1 rounded-full bg-white"
                  transition={{ type: "spring", stiffness: 400, damping: 30 }}
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Right scroll button (desktop) */}
      <button
        type="button"
        onClick={() => scroll("right")}
        className="hidden md:flex absolute right-0 top-1/2 -translate-y-1/2 z-10 h-8 w-8 items-center justify-center rounded-full bg-card border border-border shadow-md opacity-0 group-hover:opacity-100 transition-opacity"
        aria-label="Scroll right"
      >
        <ChevronRight className="h-4 w-4 text-foreground" />
      </button>
    </div>
  );
}