import { motion, AnimatePresence } from "motion/react";
import { Moon, ReceiptText, Sun } from "lucide-react";
import { cn } from "../lib/utils.js";
import { LANGUAGE_OPTIONS } from "../utils/format.js";

export default function Header({
  language,
  onLanguageChange,
  theme,
  onToggleTheme,
}) {
  const isDark = theme === "dark";

  return (
    <header className="no-print sticky top-0 z-30 border-b border-stone-200/70 bg-paper/80 backdrop-blur-xl transition-colors duration-200 dark:border-zinc-800/80 dark:bg-zinc-950/80">
      <div className="mx-auto flex max-w-2xl items-center justify-between gap-2 px-4 py-3 sm:px-5">
        {/* Brand */}
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-600 to-emerald-800 text-white shadow-sm ring-1 ring-emerald-500/20">
            <ReceiptText className="h-[18px] w-[18px]" strokeWidth={2.2} />
          </div>
          <div>
            <h1 className="text-[17px] font-extrabold leading-none tracking-tight text-zinc-900 dark:text-zinc-50">
              VoiceBill
            </h1>
            <p className="mt-0.5 text-[11px] font-medium leading-none text-zinc-500 dark:text-zinc-400">
              Voice Kirana Billing
            </p>
          </div>
        </div>

        {/* Right Controls: Spring Language Switcher + Theme Toggle */}
        <div className="flex items-center gap-2">
          <div
            role="radiogroup"
            aria-label="Voice readout language"
            className="flex items-center rounded-full border border-stone-200/90 bg-white/90 p-0.5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/90"
          >
            {LANGUAGE_OPTIONS.map((opt) => {
              const active = language === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => onLanguageChange(opt.key)}
                  className={cn(
                    "relative rounded-full px-2.5 py-1 text-xs font-semibold transition-colors sm:px-3",
                    active
                      ? "text-white"
                      : "text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
                  )}
                >
                  {active && (
                    <motion.span
                      layoutId="voicebill-lang-pill"
                      transition={{ type: "spring", stiffness: 500, damping: 34 }}
                      className="absolute inset-0 rounded-full bg-emerald-700 shadow-sm dark:bg-emerald-600"
                    />
                  )}
                  <span className="relative z-10">{opt.label}</span>
                </button>
              );
            })}
          </div>

          <motion.button
            type="button"
            whileTap={{ scale: 0.9 }}
            onClick={onToggleTheme}
            aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
            className="flex h-8 w-8 items-center justify-center rounded-full border border-stone-200/90 bg-white/90 text-zinc-700 shadow-sm transition-colors hover:bg-stone-100 dark:border-zinc-800 dark:bg-zinc-900/90 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            <AnimatePresence mode="wait" initial={false}>
              {isDark ? (
                <motion.span
                  key="sun"
                  initial={{ rotate: -60, opacity: 0, scale: 0.7 }}
                  animate={{ rotate: 0, opacity: 1, scale: 1 }}
                  exit={{ rotate: 60, opacity: 0, scale: 0.7 }}
                  transition={{ duration: 0.16 }}
                >
                  <Sun className="h-4 w-4 text-amber-400" />
                </motion.span>
              ) : (
                <motion.span
                  key="moon"
                  initial={{ rotate: 60, opacity: 0, scale: 0.7 }}
                  animate={{ rotate: 0, opacity: 1, scale: 1 }}
                  exit={{ rotate: -60, opacity: 0, scale: 0.7 }}
                  transition={{ duration: 0.16 }}
                >
                  <Moon className="h-4 w-4" />
                </motion.span>
              )}
            </AnimatePresence>
          </motion.button>
        </div>
      </div>
    </header>
  );
}
