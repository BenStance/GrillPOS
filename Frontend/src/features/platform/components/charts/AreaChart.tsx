// /features/platform/components/charts/AreaChart.tsx
import { useMemo } from "react";
import { motion } from "framer-motion";
import { useTheme } from "@/app/providers/ThemeProvider";

interface AreaChartProps {
  data: number[];
  labels: string[];
  height?: number;
  color?: string;
  gradientId?: string;
}

export function AreaChart({
  data,
  labels,
  height = 200,
  color,
  gradientId = "area-gradient",
}: AreaChartProps) {
  const { isDark, colorPalette } = useTheme();
  const primaryColor = color || colorPalette?.primary || "#C73A2B";

  const chartData = useMemo(() => {
    if (!data.length) return { path: "", areaPath: "", points: [] };

    const width = 800;
    const padding = { top: 20, right: 20, bottom: 30, left: 40 };
    const chartWidth = width - padding.left - padding.right;
    const chartHeight = height - padding.top - padding.bottom;

    const maxValue = Math.max(...data, 1);
    const minValue = 0;

    const points = data.map((value, index) => ({
      x: padding.left + (index / (data.length - 1 || 1)) * chartWidth,
      y:
        padding.top +
        chartHeight -
        ((value - minValue) / (maxValue - minValue)) * chartHeight,
      value,
      label: labels[index],
    }));

    // Create smooth curve path
    const path = points
      .map((point, i) => {
        if (i === 0) return `M ${point.x} ${point.y}`;
        const prevPoint = points[i - 1];
        const cpx = (prevPoint.x + point.x) / 2;
        return `C ${cpx} ${prevPoint.y}, ${cpx} ${point.y}, ${point.x} ${point.y}`;
      })
      .join(" ");

    // Create area path (closed at bottom)
    const areaPath = `${path} L ${points[points.length - 1].x} ${
      padding.top + chartHeight
    } L ${points[0].x} ${padding.top + chartHeight} Z`;

    return { path, areaPath, points, maxValue };
  }, [data, labels, height]);

  const axisLabels = useMemo(() => {
    if (labels.length <= 7) return labels;
    const last = labels.length - 1;
    const indexes = Array.from({ length: 7 }, (_, index) =>
      Math.round((index * last) / 6),
    );
    return [...new Set(indexes)].map((index) => labels[index]);
  }, [labels]);

  if (!data.length) {
    return (
      <div
        className="flex items-center justify-center text-sm text-muted-foreground"
        style={{ height }}
      >
        No data available
      </div>
    );
  }

  return (
    <div className="relative w-full" style={{ height }}>
      <svg
        viewBox={`0 0 800 ${height}`}
        preserveAspectRatio="none"
        className="w-full h-full"
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={primaryColor} stopOpacity={0.35} />
            <stop offset="100%" stopColor={primaryColor} stopOpacity={0} />
          </linearGradient>
        </defs>

        {/* Grid lines */}
        {[0, 0.25, 0.5, 0.75, 1].map((ratio) => (
          <line
            key={ratio}
            x1="40"
            x2="780"
            y1={20 + (height - 50) * ratio}
            y2={20 + (height - 50) * ratio}
            stroke={isDark ? "rgba(212,168,67,0.08)" : "rgba(199,58,43,0.06)"}
            strokeWidth="1"
            strokeDasharray="4 4"
          />
        ))}

        {/* Area fill */}
        <motion.path
          d={chartData.areaPath}
          fill={`url(#${gradientId})`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.8, delay: 0.2 }}
        />

        {/* Line */}
        <motion.path
          d={chartData.path}
          fill="none"
          stroke={primaryColor}
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 1.2, ease: "easeOut" }}
        />

        {/* Data points */}
        {chartData.points.map((point, index) => (
          <motion.circle
            key={index}
            cx={point.x}
            cy={point.y}
            r="3"
            fill={primaryColor}
            initial={{ opacity: 0, scale: 0 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.8 + index * 0.05 }}
          />
        ))}
      </svg>

      {/* X-axis labels */}
      <div className="absolute bottom-0 left-10 right-5 flex justify-between text-[10px] text-muted-foreground">
        {axisLabels.map((label, i) => (
          <span key={i} className="truncate">
            {label}
          </span>
        ))}
      </div>
    </div>
  );
}
