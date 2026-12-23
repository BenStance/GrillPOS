// /features/platform/components/charts/SparkLine.tsx
import { useMemo } from "react";
import { motion } from "framer-motion";

interface SparkLineProps {
  data: number[];
  color?: string;
  width?: number;
  height?: number;
}

export function SparkLine({
  data,
  color = "#C73A2B",
  width = 100,
  height = 30,
}: SparkLineProps) {
  const path = useMemo(() => {
    if (!data.length) return "";
    const max = Math.max(...data, 1);
    const min = Math.min(...data, 0);
    const range = max - min || 1;
    const stepX = width / (data.length - 1 || 1);

    return data
      .map((value, i) => {
        const x = i * stepX;
        const y = height - ((value - min) / range) * height;
        return `${i === 0 ? "M" : "L"} ${x} ${y}`;
      })
      .join(" ");
  }, [data, width, height]);

  if (!data.length) return null;

  return (
    <svg width={width} height={height} className="overflow-visible">
      <motion.path
        d={path}
        fill="none"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 1, ease: "easeOut" }}
      />
    </svg>
  );
}