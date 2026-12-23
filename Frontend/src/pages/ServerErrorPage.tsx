// /pages/ServerErrorPage.tsx
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useTheme } from '@/app/providers/ThemeProvider';
import { useTranslation } from '@/app/providers/LanguageProvider';
import { 
  Home, 
  ArrowLeft,
  Server,
  AlertTriangle,
  RefreshCw,
  Wifi,
  WifiOff,
  UtensilsCrossed,
  Flame,
} from 'lucide-react';

export function ServerErrorPage() {
  const { t } = useTranslation();
  const { isDark, colorPalette } = useTheme();

  const primaryColor = colorPalette?.primary || '#C73A2B';
  const accentColor = colorPalette?.accent || '#D4A843';
  const warningColor = '#D4893B';

  const handleRetry = () => {
    window.location.reload();
  };

  return (
    <div className="relative min-h-[100dvh] w-full overflow-hidden flex items-center justify-center">
      {/* ===== Background ===== */}
      <div className="absolute inset-0 z-0">
        <div className={`absolute inset-0 transition-colors duration-700 ${
          isDark 
            ? 'bg-gradient-to-br from-[#0F0A08] via-[#1A120E] to-[#0F0A08]' 
            : 'bg-gradient-to-br from-[#F8F6F3] via-[#F0EDE8] to-[#F8F6F3]'
        }`} />
        
        {/* Animated Orbs */}
        <motion.div
          animate={{ scale: [1, 1.2, 1], x: [0, 80, 0], y: [0, -40, 0] }}
          transition={{ duration: 15, repeat: Infinity, repeatType: "reverse" }}
          className={`absolute top-1/3 -left-20 w-80 h-80 rounded-full blur-3xl opacity-20 ${
            isDark ? 'bg-[#D4893B]' : 'bg-[#D4893B]'
          }`}
        />
        
        <motion.div
          animate={{ scale: [1, 1.3, 1], x: [0, -60, 0], y: [0, 50, 0] }}
          transition={{ duration: 18, repeat: Infinity, repeatType: "reverse" }}
          className={`absolute bottom-1/3 -right-20 w-80 h-80 rounded-full blur-3xl opacity-20 ${
            isDark ? 'bg-[#D4A843]' : 'bg-[#D4A843]'
          }`}
        />

        <motion.div
          animate={{ scale: [1, 1.1, 1], x: [0, 40, 0], y: [0, -60, 0] }}
          transition={{ duration: 20, repeat: Infinity, repeatType: "reverse" }}
          className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 rounded-full blur-3xl opacity-10 ${
            isDark ? 'bg-[#E85D4A]' : 'bg-[#E85D4A]'
          }`}
        />

        {isDark && (
          <div 
            className="absolute inset-0 opacity-5"
            style={{
              backgroundImage: `radial-gradient(circle at 1px 1px, ${accentColor} 1px, transparent 1px)`,
              backgroundSize: '40px 40px',
            }}
          />
        )}
      </div>

      {/* ===== Floating Elements ===== */}
      <div className="absolute inset-0 z-0 pointer-events-none overflow-hidden">
        <motion.div
          animate={{ 
            y: [0, -20, 0],
            rotate: [0, -8, 8, 0],
          }}
          transition={{ 
            duration: 6,
            repeat: Infinity,
            repeatType: "loop",
          }}
          className="absolute top-[15%] left-[5%] opacity-10 sm:opacity-20"
        >
          <Server className="w-16 h-16 sm:w-24 sm:h-24" style={{ color: isDark ? '#D4893B' : '#D4893B' }} />
        </motion.div>

        <motion.div
          animate={{ 
            y: [0, 15, 0],
            rotate: [0, 10, -10, 0],
          }}
          transition={{ 
            duration: 7,
            repeat: Infinity,
            repeatType: "loop",
          }}
          className="absolute bottom-[20%] right-[5%] opacity-10 sm:opacity-20"
        >
          <WifiOff className="w-16 h-16 sm:w-24 sm:h-24" style={{ color: isDark ? accentColor : primaryColor }} />
        </motion.div>

        <motion.div
          animate={{ 
            scale: [1, 1.1, 1],
            rotate: [0, 15, -15, 0],
          }}
          transition={{ 
            duration: 8,
            repeat: Infinity,
            repeatType: "loop",
          }}
          className="absolute top-[25%] right-[8%] opacity-5 sm:opacity-10"
        >
          <AlertTriangle className="w-12 h-12 sm:w-16 sm:h-16" style={{ color: isDark ? '#D4A843' : '#C73A2B' }} />
        </motion.div>
      </div>

      {/* ===== Main Content ===== */}
      <div className="relative z-10 flex flex-col items-center justify-center px-4 sm:px-6 py-8 text-center max-w-2xl mx-auto">
        {/* ===== 500 Icon with Animation ===== */}
        <motion.div
          initial={{ opacity: 0, scale: 0.8, rotate: 10 }}
          animate={{ opacity: 1, scale: 1, rotate: 0 }}
          transition={{ duration: 0.6, ease: "easeOut" }}
          className="relative mb-4 sm:mb-6"
        >
          <div className="relative">
            <div className="w-32 h-32 sm:w-40 sm:h-40 md:w-48 md:h-48 mx-auto rounded-full flex items-center justify-center"
              style={{
                background: isDark 
                  ? 'rgba(212, 137, 59, 0.15)' 
                  : 'rgba(212, 137, 59, 0.08)',
                border: `2px solid ${isDark ? 'rgba(212, 137, 59, 0.3)' : 'rgba(212, 137, 59, 0.15)'}`,
              }}
            >
              <Server className="w-16 h-16 sm:w-20 sm:h-20 md:w-24 md:h-24"
                style={{ 
                  color: warningColor,
                  filter: isDark ? `drop-shadow(0 0 30px ${warningColor}40)` : `drop-shadow(0 0 30px ${warningColor}20)`,
                }}
              />
            </div>
            
            {/* Pulsing ring */}
            <motion.div
              animate={{ 
                scale: [1, 1.1, 1],
                opacity: [0.5, 0.2, 0.5],
              }}
              transition={{ 
                duration: 2,
                repeat: Infinity,
                repeatType: "loop",
              }}
              className="absolute inset-0 rounded-full"
              style={{
                border: `2px solid ${isDark ? 'rgba(212, 137, 59, 0.15)' : 'rgba(212, 137, 59, 0.08)'}`,
              }}
            />
          </div>
          
          {/* Status badge */}
          <div className="absolute -top-2 -right-2 sm:-top-3 sm:-right-3">
            <div className="px-3 py-1 rounded-full text-xs font-bold bg-warning text-warning-foreground shadow-lg">
              500
            </div>
          </div>
        </motion.div>

        {/* ===== Title ===== */}
        <motion.h1
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2, duration: 0.5 }}
          className="text-2xl sm:text-3xl md:text-4xl font-bold text-foreground mb-3"
        >
          {t('serverError.title', "Server Error")}
        </motion.h1>

        {/* ===== Description ===== */}
        <motion.p
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3, duration: 0.5 }}
          className="text-sm sm:text-base text-muted-foreground max-w-md mb-8"
        >
          {t('serverError.description', "Something went wrong on our end. We're working to fix the issue. Please try again in a few moments.")}
        </motion.p>

        {/* ===== Actions ===== */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4, duration: 0.5 }}
          className="flex flex-col sm:flex-row gap-3 w-full sm:w-auto"
        >
          <button
            onClick={handleRetry}
            className="inline-flex items-center justify-center gap-2 rounded-xl px-6 sm:px-8 py-3 sm:py-3.5 text-sm font-bold text-white transition-all duration-300 hover:shadow-2xl hover:scale-105 group relative overflow-hidden w-full sm:w-auto"
            style={{ 
              background: `linear-gradient(135deg, ${primaryColor}, ${accentColor})`,
              boxShadow: isDark ? `0 0 20px ${accentColor}40` : `0 4px 15px ${primaryColor}30`
            }}
          >
            <span className="relative z-10 flex items-center gap-2">
              <RefreshCw className="w-4 h-4 group-hover:rotate-180 transition-transform duration-500" />
              {t('serverError.retry', "Try Again")}
            </span>
            <div className="absolute inset-0 bg-white opacity-0 group-hover:opacity-20 transition-opacity duration-300" />
          </button>
          
          <Link to="/">
            <button
              className="inline-flex items-center justify-center gap-2 rounded-xl border-2 px-6 sm:px-8 py-3 sm:py-3.5 text-sm font-bold transition-all duration-300 hover:shadow-xl hover:scale-105 w-full sm:w-auto"
              style={{
                color: isDark ? '#F5F0EB' : primaryColor,
                borderColor: isDark ? accentColor : primaryColor,
                background: isDark ? 'rgba(212, 168, 67, 0.05)' : 'rgba(255, 255, 255, 0.5)',
              }}
            >
              <Home className="w-4 h-4" />
              {t('serverError.goHome', "Go Home")}
            </button>
          </Link>
        </motion.div>

        {/* ===== Helpful Links ===== */}
        {/* <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.6, duration: 0.5 }}
          className="mt-8 flex flex-wrap items-center justify-center gap-4 sm:gap-6"
        >
          <span className="text-xs text-muted-foreground">
            {t('serverError.quickLinks', "Still having issues?")}
          </span>
          <Link 
            to="/contact" 
            className="text-xs font-medium transition-colors hover:underline"
            style={{ color: isDark ? accentColor : primaryColor }}
          >
            {t('serverError.contactSupport', "Contact Support")}
          </Link>
          <Link 
            to="/status" 
            className="text-xs font-medium transition-colors hover:underline"
            style={{ color: isDark ? accentColor : primaryColor }}
          >
            {t('serverError.statusPage', "Status Page")}
          </Link>
        </motion.div> */}

        {/* ===== Error Reference ===== */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.7, duration: 0.5 }}
          className="mt-6 flex items-center gap-2 text-xs text-muted-foreground"
        >
          <Wifi className="w-3 h-3" style={{ color: isDark ? accentColor : primaryColor }} />
          <span>
            {t('serverError.errorRef', "Error Code: 500 - Internal Server Error")}
          </span>
        </motion.div>
      </div>

      {/* ===== Bottom fade ===== */}
      <div className="absolute bottom-0 left-0 right-0 h-16 pointer-events-none z-10"
        style={{ 
          background: `linear-gradient(to top, ${isDark ? 'rgba(15,10,8,0.9)' : 'rgba(248,246,243,0.9)'}, transparent)`
        }}
      />
    </div>
  );
}