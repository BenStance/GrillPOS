import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ShieldCheck } from "lucide-react";
import { useTheme } from "@/app/providers/ThemeProvider";
import logo from "@/assets/images/logo.png";

type AuthPageShellProps = {
  title: string;
  subtitle: string;
  icon?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
};

/** Shared presentation for public authentication screens. */
export function AuthPageShell({
  title,
  subtitle,
  icon,
  children,
  footer,
  wide = false,
}: AuthPageShellProps) {
  const { isDark, colorPalette } = useTheme();
  const primary = colorPalette?.primary ?? "#C73A2B";
  const accent = colorPalette?.accent ?? "#D4A843";

  return (
    <main className="relative flex min-h-[100dvh] w-full items-center justify-center overflow-hidden px-4 py-8 sm:px-6">
      <div
        className={`absolute inset-0 transition-colors duration-700 ${
          isDark
            ? "bg-gradient-to-br from-[#0F0A08] via-[#1A120E] to-[#0F0A08]"
            : "bg-gradient-to-br from-[#F8F6F3] via-[#F0EDE8] to-[#F8F6F3]"
        }`}
      />
      <motion.div
        aria-hidden="true"
        animate={{ scale: [1, 1.18, 1], x: [0, 70, 0], y: [0, -35, 0] }}
        transition={{ duration: 16, repeat: Infinity, repeatType: "reverse" }}
        className="absolute -left-24 top-1/4 h-80 w-80 rounded-full opacity-20 blur-3xl"
        style={{ backgroundColor: primary }}
      />
      <motion.div
        aria-hidden="true"
        animate={{ scale: [1, 1.25, 1], x: [0, -55, 0], y: [0, 45, 0] }}
        transition={{ duration: 19, repeat: Infinity, repeatType: "reverse" }}
        className="absolute -right-24 bottom-1/4 h-80 w-80 rounded-full opacity-20 blur-3xl"
        style={{ backgroundColor: accent }}
      />

      <motion.section
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45 }}
        className={`relative z-10 w-full rounded-2xl border p-6 shadow-2xl backdrop-blur-xl sm:p-8 ${
          wide ? "max-w-2xl" : "max-w-md"
        }`}
        style={{
          borderColor: isDark ? "rgba(212,168,67,.12)" : "rgba(199,58,43,.09)",
          background: isDark ? "rgba(26,18,14,.84)" : "rgba(255,255,255,.84)",
        }}
      >
        <header className="mb-6 text-center">
          <Link to="/" className="inline-flex" aria-label="Back to GrillQ home">
            <motion.img
              whileHover={{ scale: 1.04 }}
              src={logo}
              alt="GrillQ"
              className="h-12 w-auto"
              style={{ filter: `drop-shadow(0 0 18px ${accent}35)` }}
            />
          </Link>
          {icon && (
            <div
              className="mx-auto mt-5 flex h-12 w-12 items-center justify-center rounded-xl"
              style={{
                background: `${isDark ? accent : primary}18`,
                color: isDark ? accent : primary,
              }}
            >
              {icon}
            </div>
          )}
          <h1 className="mt-4 text-2xl font-bold text-foreground">{title}</h1>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">
            {subtitle}
          </p>
        </header>

        {children}

        {footer && <footer className="mt-6 text-center">{footer}</footer>}
        <div className="mt-6 flex items-center justify-center gap-2 border-t border-border/60 pt-4 text-xs text-muted-foreground">
          <ShieldCheck
            className="h-3.5 w-3.5"
            style={{ color: isDark ? accent : primary }}
          />
          Secure GrillQ authentication
        </div>
      </motion.section>
    </main>
  );
}
