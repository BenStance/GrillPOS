// /features/platform/components/charts/BarChart.tsx
import { motion } from "framer-motion";
import { useTheme } from "@/app/providers/ThemeProvider";

interface BarChartProps {
  data: Array<{ label: string; value: number; color?: string }>;
  height?: number;
  showValues?: boolean;
  horizontal?: boolean;
}

export function BarChart({
  data,
  height = 200,
  showValues = true,
  horizontal = false,
}: BarChartProps) {
  const { isDark, colorPalette } = useTheme();
  const maxValue = Math.max(...data.map((d) => d.value), 1);

  if (horizontal) {
    return (
      <div
        className="flex w-full flex-col justify-center gap-3"
        style={{ height }}
      >
        {data.map((item, idx) => (
          <div
            key={`${item.label}-${idx}`}
            className="grid grid-cols-[minmax(72px,0.8fr)_minmax(0,2fr)_auto] items-center gap-2"
          >
            <span className="truncate text-xs text-muted-foreground">
              {item.label}
            </span>
            <div className="h-3 overflow-hidden rounded-full bg-surface-secondary">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${(item.value / maxValue) * 100}%` }}
                transition={{
                  duration: 0.6,
                  delay: idx * 0.05,
                  ease: "easeOut",
                }}
                className="h-full min-w-1 rounded-full"
                style={{
                  background: item.color ?? colorPalette?.primary ?? "#C73A2B",
                }}
              />
            </div>
            {showValues && (
              <span className="min-w-8 text-right text-xs font-semibold text-foreground">
                {item.value}
              </span>
            )}
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="w-full" style={{ height }}>
      <div className="flex h-full items-end gap-2">
        {data.map((item, idx) => {
          const heightPercent = (item.value / maxValue) * 100;
          return (
            <div
              key={idx}
              className="flex flex-1 flex-col items-center justify-end gap-1.5 h-full"
            >
              {showValues && (
                <motion.span
                  initial={{ opacity: 0, y: 5 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.4 + idx * 0.05 }}
                  className="text-[10px] font-semibold text-muted-foreground"
                >
                  {item.value}
                </motion.span>
              )}
              <motion.div
                initial={{ height: 0 }}
                animate={{ height: `${heightPercent}%` }}
                transition={{
                  duration: 0.6,
                  delay: idx * 0.05,
                  ease: "easeOut",
                }}
                className="w-full rounded-t-lg relative overflow-hidden"
                style={{
                  background: item.color
                    ? item.color
                    : `linear-gradient(180deg, ${colorPalette?.primary || "#C73A2B"}, ${colorPalette?.accent || "#D4A843"})`,
                  boxShadow: isDark
                    ? `0 0 20px ${colorPalette?.accent}30`
                    : "none",
                  minHeight: "4px",
                }}
              />
              <span className="text-[10px] text-muted-foreground truncate w-full text-center">
                {item.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
