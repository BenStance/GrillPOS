// /features/platform/components/charts/DonutChart.tsx
import { motion } from "framer-motion";
import { useTheme } from "@/app/providers/ThemeProvider";

interface DonutChartItem {
  label: string;
  value: number;
  percentage: number;
  color?: string;
}

interface DonutChartProps {
  items: DonutChartItem[];
  size?: number;
  thickness?: number;
  centerLabel?: string;
  centerValue?: string | number;
}

const DEFAULT_COLORS = [
  "#C73A2B",
  "#D4A843",
  "#3A6B8C",
  "#2D7D46",
  "#7C3AED",
  "#EC4899",
  "#F59E0B",
  "#06B6D4",
];

export function DonutChart({
  items,
  size = 200,
  thickness = 28,
  centerLabel,
  centerValue,
}: DonutChartProps) {
  const { isDark, colorPalette } = useTheme();

  const radius = (size - thickness) / 2;
  const center = size / 2;
  const circumference = 2 * Math.PI * radius;

  // Calculate segments
  let accumulatedPercent = 0;
  const segments = items.map((item, idx) => {
    const startPercent = accumulatedPercent;
    accumulatedPercent += item.percentage;
    return {
      ...item,
      color: item.color || DEFAULT_COLORS[idx % DEFAULT_COLORS.length],
      startPercent,
      endPercent: accumulatedPercent,
    };
  });

  return (
    <div className="relative inline-flex items-center justify-center">
      <svg width={size} height={size} className="-rotate-90">
        {/* Background circle */}
        <circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke={isDark ? "rgba(212,168,67,0.08)" : "rgba(199,58,43,0.05)"}
          strokeWidth={thickness}
        />

        {/* Data segments */}
        {segments.map((segment, idx) => {
          const segmentLength =
            (segment.percentage / 100) * circumference;
          const startOffset = (segment.startPercent / 100) * circumference;
          const dashArray = `${segmentLength} ${circumference - segmentLength}`;
          const dashOffset = -startOffset;

          return (
            <motion.circle
              key={idx}
              cx={center}
              cy={center}
              r={radius}
              fill="none"
              stroke={segment.color}
              strokeWidth={thickness}
              strokeDasharray={dashArray}
              strokeDashoffset={dashOffset}
              strokeLinecap="butt"
              initial={{ opacity: 0, strokeDashoffset: circumference }}
              animate={{ opacity: 1, strokeDashoffset: dashOffset }}
              transition={{
                duration: 0.8,
                delay: idx * 0.1,
                ease: "easeOut",
              }}
            />
          );
        })}
      </svg>

      {/* Center content */}
      {(centerLabel || centerValue !== undefined) && (
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
          {centerValue !== undefined && (
            <span
              className="text-2xl font-bold"
              style={{ color: isDark ? colorPalette?.accent : colorPalette?.primary }}
            >
              {centerValue}
            </span>
          )}
          {centerLabel && (
            <span className="text-xs text-muted-foreground mt-0.5">
              {centerLabel}
            </span>
          )}
        </div>
      )}
    </div>
  );
}