import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { Building2, Moon, Sun } from "lucide-react";
import { useTheme } from "@/app/providers/ThemeProvider";
import { cn } from "@/utils/cn";
import logo from "@/assets/images/logo.png";

type SaasFlowShellProps = {
  title: string;
  subtitle?: string;
  icon?: ReactNode;
  children: ReactNode;
  className?: string;
  contentClassName?: string;
};

export function SaasFlowShell({
  title,
  subtitle,
  icon,
  children,
  className,
  contentClassName,
}: SaasFlowShellProps) {
  const { isDark, toggleMode, colorPalette } = useTheme();
  const primaryColor = colorPalette?.primary || "#C73A2B";
  const accentColor = colorPalette?.accent || "#D4A843";

  return (
    <main className="relative flex min-h-[100dvh] w-full items-center justify-center overflow-x-hidden px-4 py-16 text-foreground sm:px-6">
      <button
        type="button"
        onClick={toggleMode}
        className="fixed right-4 top-4 z-50 rounded-xl border p-2.5 shadow-lg backdrop-blur-md transition-all duration-300 hover:shadow-xl"
        style={{
          background: isDark
            ? "rgba(44, 24, 16, 0.3)"
            : "rgba(255, 255, 255, 0.8)",
          borderColor: isDark ? `${accentColor}50` : `${primaryColor}30`,
        }}
        aria-label={isDark ? "Use light theme" : "Use dark theme"}
      >
        {isDark ? (
          <Sun className="h-5 w-5 text-[#D4A843] transition-transform duration-300 hover:rotate-90" />
        ) : (
          <Moon className="h-5 w-5 text-[#2C1810] transition-transform duration-300 hover:rotate-12" />
        )}
      </button>

      <div className="absolute inset-0 z-0">
        <div
          className={cn(
            "absolute inset-0 transition-colors duration-700",
            isDark
              ? "bg-gradient-to-br from-[#0F0A08] via-[#1A120E] to-[#0F0A08]"
              : "bg-gradient-to-br from-[#F8F6F3] via-[#F0EDE8] to-[#F8F6F3]",
          )}
        />
        <motion.div
          animate={{ scale: [1, 1.2, 1], x: [0, 80, 0], y: [0, -40, 0] }}
          transition={{ duration: 15, repeat: Infinity, repeatType: "reverse" }}
          className="absolute left-[-5rem] top-1/4 h-80 w-80 rounded-full bg-[#C73A2B] opacity-20 blur-3xl"
        />
        <motion.div
          animate={{ scale: [1, 1.3, 1], x: [0, -60, 0], y: [0, 50, 0] }}
          transition={{ duration: 18, repeat: Infinity, repeatType: "reverse" }}
          className="absolute bottom-1/4 right-[-5rem] h-80 w-80 rounded-full bg-[#D4A843] opacity-20 blur-3xl"
        />
        {isDark && (
          <div
            className="absolute inset-0 opacity-5"
            style={{
              backgroundImage: `radial-gradient(circle at 1px 1px, ${accentColor} 1px, transparent 1px)`,
              backgroundSize: "40px 40px",
            }}
          />
        )}
      </div>

      <motion.section
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className={cn("relative z-10 w-full max-w-5xl", className)}
      >
        <div
          className="rounded-2xl border p-6 shadow-2xl backdrop-blur-xl sm:p-8"
          style={{
            borderColor: isDark
              ? "rgba(212, 168, 67, 0.1)"
              : "rgba(199, 58, 43, 0.08)",
            background: isDark
              ? "rgba(26, 18, 14, 0.8)"
              : "rgba(255, 255, 255, 0.8)",
          }}
        >
          <header className="mb-7 text-center">
            <Link to="/" className="inline-block" aria-label="GrillQ home">
              <motion.div whileHover={{ scale: 1.05 }} className="inline-flex">
                {logo ? (
                  <img
                    src={logo}
                    alt="GrillQ"
                    className="h-12 w-auto"
                    style={{
                      filter: isDark
                        ? `drop-shadow(0 0 20px ${accentColor}40)`
                        : `drop-shadow(0 0 20px ${primaryColor}20)`,
                    }}
                  />
                ) : (
                  <Building2
                    className="h-12 w-12"
                    style={{ color: isDark ? accentColor : primaryColor }}
                  />
                )}
              </motion.div>
            </Link>
            {icon && (
              <span className="mx-auto mt-4 grid h-14 w-14 place-items-center rounded-2xl bg-primary/10 text-primary">
                {icon}
              </span>
            )}
            <h1 className="mt-3 text-2xl font-bold text-foreground sm:text-3xl">
              {title}
            </h1>
            {subtitle && (
              <p className="mx-auto mt-2 max-w-2xl text-sm text-muted-foreground sm:text-base">
                {subtitle}
              </p>
            )}
          </header>
          <div className={contentClassName}>{children}</div>
        </div>
      </motion.section>

      <div
        className="pointer-events-none fixed inset-x-0 bottom-0 z-10 h-16"
        style={{
          background: `linear-gradient(to top, ${
            isDark ? "rgba(15,10,8,0.9)" : "rgba(248,246,243,0.9)"
          }, transparent)`,
        }}
      />
    </main>
  );
}
