// /pages/NotFoundPage.tsx
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useTheme } from '@/app/providers/ThemeProvider';
import { useTranslation } from '@/app/providers/LanguageProvider';
import { 
  Home, 
  Search, 
  ArrowLeft,
  UtensilsCrossed,
  Flame,
  Compass,
  MapPin,
} from 'lucide-react';

export function NotFoundPage() {
  const { t } = useTranslation();
  const { isDark, colorPalette } = useTheme();

  const primaryColor = colorPalette?.primary || '#C73A2B';
  const accentColor = colorPalette?.accent || '#D4A843';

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
            isDark ? 'bg-[#C73A2B]' : 'bg-[#C73A2B]'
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

        {/* Grid overlay for dark mode */}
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
        {/* Floating grill icon */}
        <motion.div
          animate={{ 
            y: [0, -20, 0],
            rotate: [0, 5, -5, 0],
          }}
          transition={{ 
            duration: 6,
            repeat: Infinity,
            repeatType: "loop",
          }}
          className="absolute top-[10%] left-[5%] opacity-10 sm:opacity-20"
        >
          <Flame className="w-16 h-16 sm:w-24 sm:h-24" style={{ color: isDark ? accentColor : primaryColor }} />
        </motion.div>

        <motion.div
          animate={{ 
            y: [0, 15, 0],
            rotate: [0, -5, 5, 0],
          }}
          transition={{ 
            duration: 7,
            repeat: Infinity,
            repeatType: "loop",
          }}
          className="absolute bottom-[15%] right-[5%] opacity-10 sm:opacity-20"
        >
          <UtensilsCrossed className="w-16 h-16 sm:w-24 sm:h-24" style={{ color: isDark ? accentColor : primaryColor }} />
        </motion.div>

        <motion.div
          animate={{ 
            scale: [1, 1.1, 1],
            rotate: [0, 10, -10, 0],
          }}
          transition={{ 
            duration: 8,
            repeat: Infinity,
            repeatType: "loop",
          }}
          className="absolute top-[20%] right-[10%] opacity-5 sm:opacity-10"
        >
          <Compass className="w-12 h-12 sm:w-16 sm:h-16" style={{ color: isDark ? '#D4A843' : '#C73A2B' }} />
        </motion.div>
      </div>

      {/* ===== Main Content ===== */}
      <div className="relative z-10 flex flex-col items-center justify-center px-4 sm:px-6 py-8 text-center max-w-2xl mx-auto">
        {/* ===== 404 Number with Animation ===== */}
        <motion.div
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.6, ease: "easeOut" }}
          className="relative mb-4 sm:mb-6"
        >
          <div className="text-[8rem] sm:text-[10rem] md:text-[12rem] font-extrabold leading-none tracking-tighter select-none"
            style={{
              background: `linear-gradient(135deg, ${primaryColor}, ${accentColor})`,
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              backgroundClip: 'text',
              filter: isDark ? `drop-shadow(0 0 40px ${accentColor}40)` : `drop-shadow(0 0 40px ${primaryColor}20)`,
            }}
          >
            404
          </div>
          
          {/* Decorative line */}
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: '100%' }}
            transition={{ delay: 0.3, duration: 0.8 }}
            className="h-1 rounded-full mx-auto"
            style={{
              background: `linear-gradient(90deg, transparent, ${accentColor}, transparent)`,
              maxWidth: '200px',
            }}
          />
        </motion.div>

        {/* ===== Title ===== */}
        <motion.h1
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2, duration: 0.5 }}
          className="text-2xl sm:text-3xl md:text-4xl font-bold text-foreground mb-3"
        >
          {t('notFound.title', "Page Not Found")}
        </motion.h1>

        {/* ===== Description ===== */}
        <motion.p
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3, duration: 0.5 }}
          className="text-sm sm:text-base text-muted-foreground max-w-md mb-8"
        >
          {t('notFound.description', "Oops! The page you're looking for seems to have wandered off. It might have been moved, deleted, or never existed.")}
        </motion.p>

        {/* ===== Actions ===== */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4, duration: 0.5 }}
          className="flex flex-col sm:flex-row gap-3 w-full sm:w-auto"
        >
          <Link to="/">
            <button
              className="inline-flex items-center justify-center gap-2 rounded-xl px-6 sm:px-8 py-3 sm:py-3.5 text-sm font-bold text-white transition-all duration-300 hover:shadow-2xl hover:scale-105 group relative overflow-hidden w-full sm:w-auto"
              style={{ 
                background: `linear-gradient(135deg, ${primaryColor}, ${accentColor})`,
                boxShadow: isDark ? `0 0 20px ${accentColor}40` : `0 4px 15px ${primaryColor}30`
              }}
            >
              <span className="relative z-10 flex items-center gap-2">
                <Home className="w-4 h-4" />
                {t('notFound.goHome', "Go Home")}
              </span>
              <div className="absolute inset-0 bg-white opacity-0 group-hover:opacity-20 transition-opacity duration-300" />
            </button>
          </Link>
          
          <button
            onClick={() => window.history.back()}
            className="inline-flex items-center justify-center gap-2 rounded-xl border-2 px-6 sm:px-8 py-3 sm:py-3.5 text-sm font-bold transition-all duration-300 hover:shadow-xl hover:scale-105 w-full sm:w-auto"
            style={{
              color: isDark ? '#F5F0EB' : primaryColor,
              borderColor: isDark ? accentColor : primaryColor,
              background: isDark ? 'rgba(212, 168, 67, 0.05)' : 'rgba(255, 255, 255, 0.5)',
            }}
          >
            <ArrowLeft className="w-4 h-4" />
            {t('notFound.goBack', "Go Back")}
          </button>
        </motion.div>

        {/* ===== Helpful Links ===== */}
        {/* <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.6, duration: 0.5 }}
          className="mt-8 flex flex-wrap items-center justify-center gap-4 sm:gap-6"
        >
          <span className="text-xs text-muted-foreground">
            {t('notFound.quickLinks', "Quick links:")}
          </span>
          <Link 
            to="/dashboard" 
            className="text-xs font-medium transition-colors hover:underline"
            style={{ color: isDark ? accentColor : primaryColor }}
          >
            {t('notFound.dashboard', "Dashboard")}
          </Link>
          <Link 
            to="/pos" 
            className="text-xs font-medium transition-colors hover:underline"
            style={{ color: isDark ? accentColor : primaryColor }}
          >
            {t('notFound.pos', "POS")}
          </Link>
          <Link 
            to="/menu" 
            className="text-xs font-medium transition-colors hover:underline"
            style={{ color: isDark ? accentColor : primaryColor }}
          >
            {t('notFound.menu', "Menu")}
          </Link>
          <Link 
            to="/login" 
            className="text-xs font-medium transition-colors hover:underline"
            style={{ color: isDark ? accentColor : primaryColor }}
          >
            {t('notFound.login', "Login")}
          </Link>
        </motion.div> */}

        {/* ===== Search Suggestion ===== */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.7, duration: 0.5 }}
          className="mt-6 flex items-center gap-2 text-xs text-muted-foreground"
        >
          <Search className="w-3 h-3" />
          <span>
            {t('notFound.searchSuggestion', "Can't find what you're looking for? Try searching instead.")}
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