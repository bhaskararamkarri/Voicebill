import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  Check,
  ChevronDown,
  Globe,
  History,
  Moon,
  ReceiptText,
  Settings2,
  Sun,
} from "lucide-react";
import { cn } from "../lib/utils.js";
import { LANGUAGE_OPTIONS, getLanguageOption } from "../utils/format.js";

export default function Header({
  shopName = "VoiceBill",
  language,
  onLanguageChange,
  theme,
  onToggleTheme,
  historyCount = 0,
  onOpenHistory,
  onOpenSettings,
}) {
  const isDark = theme === "dark";
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);
  const currentLang = getLanguageOption(language);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setMenuOpen(false);
      }
    };
    const handleEsc = (event) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, []);

  return (
    <header className="no-print sticky top-0 z-30 border-b border-stone-200/70 bg-paper/80 backdrop-blur-xl transition-colors duration-200 dark:border-zinc-800/80 dark:bg-zinc-950/80">
      <div className="mx-auto flex max-w-2xl items-center justify-between gap-2 px-4 py-3 sm:px-5">
        {/* Brand */}
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-600 to-emerald-800 text-white shadow-sm ring-1 ring-emerald-500/20">
            <ReceiptText className="h-[18px] w-[18px]" strokeWidth={2.2} />
          </div>
          <div className="min-w-0">
            <h1 className="truncate text-[17px] font-extrabold leading-none tracking-tight text-zinc-900 dark:text-zinc-50">
              VoiceBill
            </h1>
            <p className="mt-0.5 max-w-[110px] truncate text-[10.5px] font-medium leading-none text-zinc-500 dark:text-zinc-400 sm:max-w-[180px]">
              {shopName && shopName !== "VoiceBill Kirana" ? shopName : "Voice Kirana Billing"}
            </p>
          </div>
        </div>

        {/* Right Controls: History + Settings + 11-Language Dropdown + Theme Toggle */}
        <div className="flex items-center gap-1.5">
          {onOpenHistory && (
            <motion.button
              type="button"
              whileTap={{ scale: 0.9 }}
              onClick={onOpenHistory}
              aria-label="Open bill history"
              title="Bill History"
              className="relative flex h-8 w-8 items-center justify-center rounded-full border border-stone-200/90 bg-white/90 text-zinc-700 shadow-sm transition-colors hover:bg-stone-100 dark:border-zinc-800 dark:bg-zinc-900/90 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              <History className="h-3.5 w-3.5" />
              {historyCount > 0 && (
                <span className="absolute -right-0.5 -top-0.5 flex h-3.5 min-w-[14px] items-center justify-center rounded-full bg-emerald-700 px-1 text-[9px] font-bold text-white dark:bg-emerald-500">
                  {historyCount > 99 ? "99+" : historyCount}
                </span>
              )}
            </motion.button>
          )}

          {onOpenSettings && (
            <motion.button
              type="button"
              whileTap={{ scale: 0.9 }}
              onClick={onOpenSettings}
              aria-label="Open shop and QR settings"
              title="Shop & QR Settings"
              className="flex h-8 w-8 items-center justify-center rounded-full border border-stone-200/90 bg-white/90 text-zinc-700 shadow-sm transition-colors hover:bg-stone-100 dark:border-zinc-800 dark:bg-zinc-900/90 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              <Settings2 className="h-3.5 w-3.5" />
            </motion.button>
          )}
          <div ref={menuRef} className="relative">
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-haspopup="listbox"
              aria-expanded={menuOpen}
              aria-label="Select voice and translation language"
              className="flex items-center gap-1.5 rounded-full border border-stone-200/90 bg-white/95 px-3 py-1.5 text-xs font-semibold text-zinc-800 shadow-sm transition-colors hover:bg-stone-100 dark:border-zinc-800 dark:bg-zinc-900/95 dark:text-zinc-100 dark:hover:bg-zinc-800"
            >
              <Globe className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
              <span className="max-w-[68px] truncate sm:max-w-none">{currentLang.label}</span>
              <ChevronDown
                className={cn(
                  "h-3.5 w-3.5 text-zinc-400 transition-transform duration-200",
                  menuOpen && "rotate-180"
                )}
              />
            </button>

            <AnimatePresence>
              {menuOpen && (
                <motion.ul
                  role="listbox"
                  aria-label="Supported languages"
                  initial={{ opacity: 0, y: 6, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 6, scale: 0.96 }}
                  transition={{ type: "spring", stiffness: 450, damping: 30 }}
                  className="absolute right-0 mt-2 max-h-80 w-48 overflow-y-auto rounded-2xl border border-stone-200/90 bg-white/98 p-1.5 shadow-xl backdrop-blur-xl dark:border-zinc-800 dark:bg-zinc-900/98"
                >
                  {LANGUAGE_OPTIONS.map((opt) => {
                    const active = opt.key === language;
                    return (
                      <li key={opt.key} role="option" aria-selected={active}>
                        <button
                          type="button"
                          onClick={() => {
                            onLanguageChange(opt.key);
                            setMenuOpen(false);
                          }}
                          className={cn(
                            "flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left text-xs transition-colors",
                            active
                              ? "bg-emerald-50 font-bold text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300"
                              : "font-medium text-zinc-700 hover:bg-stone-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
                          )}
                        >
                          <span className="flex flex-col">
                            <span>{opt.label}</span>
                            {opt.label !== opt.name && (
                              <span className="text-[10px] font-normal text-zinc-400 dark:text-zinc-500">
                                {opt.name}
                              </span>
                            )}
                          </span>
                          {active && <Check className="h-3.5 w-3.5 shrink-0" />}
                        </button>
                      </li>
                    );
                  })}
                </motion.ul>
              )}
            </AnimatePresence>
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
