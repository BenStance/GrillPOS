// /features/platform/components/charts/MultiLineChart.tsx
import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { useTheme } from "@/app/providers/ThemeProvider";

interface Dataset {
  key: string;
  label: string;
  data: number[];
  color?: string;
}

interface MultiLineChartProps {
  datasets: Dataset[];
  labels: string[];
  height?: number;
  showLegend?: boolean;
  showGrid?: boolean;
  currency?: string;
  valueFormatter?: (value: number) => string;
}

const DEFAULT_COLORS = ["#C73A2B", "#D4A843", "#3A6B8C", "#2D7D46", "#7C3AED"];

export function MultiLineChart({
  datasets,
  labels,
  height = 320,
  showLegend = true,
  showGrid = true,
  currency = "TZS",
  valueFormatter,
}: MultiLineChartProps) {
  const { isDark, colorPalette } = useTheme();
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  const format = valueFormatter || ((v: number) => v.toLocaleString());

  const chart = useMemo(() => {
    if (!datasets.length || !datasets[0].data.length) return null;

    const width = 1000;
    const padding = { top: 30, right: 30, bottom: 50, left: 70 };
    const chartWidth = width - padding.left - padding.right;
    const chartHeight = height - padding.top - padding.bottom;

    // Find global max across all datasets
    const allValues = datasets.flatMap((d) => d.data);
    const maxValue = Math.max(...allValues, 1) * 1.1;
    const minValue = 0;

    // Calculate nice Y-axis ticks
    const tickCount = 5;
    const tickStep = maxValue / tickCount;
    const ticks = Array.from({ length: tickCount + 1 }, (_, i) => i * tickStep);

    const datasetPaths = datasets.map((dataset, dsIdx) => {
      const points = dataset.data.map((value, index) => ({
        x: padding.left + (index / (dataset.data.length - 1 || 1)) * chartWidth,
        y:
          padding.top +
          chartHeight -
          ((value - minValue) / (maxValue - minValue)) * chartHeight,
        value,
      }));

      const path = points
        .map((point, i) => {
          if (i === 0) return `M ${point.x} ${point.y}`;
          const prev = points[i - 1];
          const cpx1 = prev.x + (point.x - prev.x) / 3;
          const cpx2 = prev.x + (2 * (point.x - prev.x)) / 3;
          return `C ${cpx1} ${prev.y}, ${cpx2} ${point.y}, ${point.x} ${point.y}`;
        })
        .join(" ");

      const areaPath = `${path} L ${points[points.length - 1].x} ${
        padding.top + chartHeight
      } L ${points[0].x} ${padding.top + chartHeight} Z`;

      return {
        ...dataset,
        color:
          dataset.color ||
          DEFAULT_COLORS[dsIdx % DEFAULT_COLORS.length],
        points,
        path,
        areaPath,
      };
    });

    return {
      datasetPaths,
      ticks,
      maxValue,
      width,
      padding,
      chartHeight,
      chartWidth,
    };
  }, [datasets, labels, height]);

  if (!chart) {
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
    <div className="relative w-full">
      <svg
        viewBox={`0 0 ${chart.width} ${height}`}
        className="w-full h-auto"
        preserveAspectRatio="xMidYMid meet"
        onMouseLeave={() => setHoveredIndex(null)}
      >
        <defs>
          {chart.datasetPaths.map((ds, idx) => (
            <linearGradient
              key={`grad-${idx}`}
              id={`ml-grad-${idx}`}
              x1="0"
              y1="0"
              x2="0"
              y2="1"
            >
              <stop offset="0%" stopColor={ds.color} stopOpacity={0.25} />
              <stop offset="100%" stopColor={ds.color} stopOpacity={0} />
            </linearGradient>
          ))}
        </defs>

        {/* Y-axis grid + labels */}
        {chart.ticks.map((tick, i) => {
          const y =
            chart.padding.top +
            chart.chartHeight -
            (tick / chart.maxValue) * chart.chartHeight;
          return (
            <g key={`tick-${i}`}>
              {showGrid && i > 0 && (
                <line
                  x1={chart.padding.left}
                  x2={chart.width - chart.padding.right}
                  y1={y}
                  y2={y}
                  stroke={
                    isDark
                      ? "rgba(212,168,67,0.08)"
                      : "rgba(199,58,43,0.06)"
                  }
                  strokeWidth="1"
                  strokeDasharray="4 4"
                />
              )}
              <text
                x={chart.padding.left - 10}
                y={y + 4}
                textAnchor="end"
                fontSize="11"
                fill={isDark ? "rgba(196,181,165,0.7)" : "rgba(92,75,63,0.7)"}
                fontFamily="inherit"
              >
                {tick >= 1000000
                  ? `${(tick / 1000000).toFixed(1)}M`
                  : tick >= 1000
                    ? `${(tick / 1000).toFixed(0)}K`
                    : tick.toFixed(0)}
              </text>
            </g>
          );
        })}

        {/* X-axis baseline */}
        <line
          x1={chart.padding.left}
          x2={chart.width - chart.padding.right}
          y1={chart.padding.top + chart.chartHeight}
          y2={chart.padding.top + chart.chartHeight}
          stroke={isDark ? "rgba(212,168,67,0.15)" : "rgba(199,58,43,0.12)"}
          strokeWidth="1"
        />

        {/* Area fills */}
        {chart.datasetPaths.map((ds, idx) => (
          <motion.path
            key={`area-${idx}`}
            d={ds.areaPath}
            fill={`url(#ml-grad-${idx})`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.8, delay: 0.4 }}
          />
        ))}

        {/* Lines */}
        {chart.datasetPaths.map((ds, idx) => (
          <motion.path
            key={`line-${idx}`}
            d={ds.path}
            fill="none"
            stroke={ds.color}
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 1.4, delay: idx * 0.2, ease: "easeOut" }}
          />
        ))}

        {/* Data points */}
        {chart.datasetPaths.map((ds, dsIdx) =>
          ds.points.map((point, pIdx) => (
            <motion.circle
              key={`point-${dsIdx}-${pIdx}`}
              cx={point.x}
              cy={point.y}
              r={hoveredIndex === pIdx ? "6" : "4"}
              fill={isDark ? "#1A120E" : "#FFFFFF"}
              stroke={ds.color}
              strokeWidth="2.5"
              initial={{ opacity: 0, scale: 0 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{
                delay: 1 + dsIdx * 0.15 + pIdx * 0.03,
                duration: 0.3,
              }}
              style={{ cursor: "pointer" }}
              onMouseEnter={() => setHoveredIndex(pIdx)}
            />
          )),
        )}

        {/* Hover vertical line */}
        {hoveredIndex !== null && chart.datasetPaths[0]?.points[hoveredIndex] && (
          <line
            x1={chart.datasetPaths[0].points[hoveredIndex].x}
            x2={chart.datasetPaths[0].points[hoveredIndex].x}
            y1={chart.padding.top}
            y2={chart.padding.top + chart.chartHeight}
            stroke={isDark ? "rgba(212,168,67,0.3)" : "rgba(199,58,43,0.2)"}
            strokeWidth="1"
            strokeDasharray="4 4"
          />
        )}

        {/* X-axis labels */}
        {labels.map((label, idx) => {
          const step = Math.ceil(labels.length / 12);
          if (idx % step !== 0 && idx !== labels.length - 1) return null;
          const x =
            chart.padding.left +
            (idx / (labels.length - 1 || 1)) * chart.chartWidth;
          return (
            <text
              key={`xlabel-${idx}`}
              x={x}
              y={chart.padding.top + chart.chartHeight + 25}
              textAnchor="middle"
              fontSize="11"
              fill={isDark ? "rgba(196,181,165,0.7)" : "rgba(92,75,63,0.7)"}
              fontFamily="inherit"
            >
              {label}
            </text>
          );
        })}
      </svg>

      {/* Tooltip */}
      {hoveredIndex !== null && (
        <motion.div
          initial={{ opacity: 0, y: 5 }}
          animate={{ opacity: 1, y: 0 }}
          className="absolute pointer-events-none z-10 rounded-xl border border-border bg-card shadow-xl p-3 min-w-[160px]"
          style={{
            left: `${(chart.datasetPaths[0].points[hoveredIndex].x / chart.width) * 100}%`,
            top: "10px",
            transform: "translateX(-50%)",
          }}
        >
          <p className="text-xs font-semibold text-foreground mb-2">
            {labels[hoveredIndex]}
          </p>
          <div className="space-y-1.5">
            {chart.datasetPaths.map((ds, idx) => (
              <div key={idx} className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ background: ds.color }}
                  />
                  <span className="text-xs text-muted-foreground">
                    {ds.label}
                  </span>
                </div>
                <span className="text-xs font-semibold text-foreground">
                  {currency} {format(ds.points[hoveredIndex]?.value || 0)}
                </span>
              </div>
            ))}
          </div>
        </motion.div>
      )}

      {/* Legend */}
      {showLegend && (
        <div className="flex flex-wrap items-center justify-center gap-4 mt-4">
          {chart.datasetPaths.map((ds, idx) => (
            <div key={idx} className="flex items-center gap-2">
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ background: ds.color }}
              />
              <span className="text-xs font-medium text-muted-foreground">
                {ds.label}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}