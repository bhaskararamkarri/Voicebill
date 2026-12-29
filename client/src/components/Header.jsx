import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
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

const EASE = [0.22, 1, 0.36, 1];

export default function Header({
  shopName = "VoiceBill Kirana",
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

  const showCustomShop =
    shopName && shopName !== "VoiceBill Kirana" && shopName !== "VoiceBill";

  return (
    <header className="no-print sticky top-0 z-30 border-b hairline bg-paper transition-colors duration-150 dark:bg-night">
      <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-4 px-4 sm:px-6">
        {/* Flat Wordmark */}
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent text-sheet dark:bg-chalk dark:text-night">
            <ReceiptText className="h-4 w-4" strokeWidth={1.6} />
          </div>
          <div className="flex min-w-0 items-baseline gap-2.5">
            <h1 className="shrink-0 text-base font-semibold leading-none text-ink dark:text-chalk">
              VoiceBill
            </h1>
            <span className="hidden truncate text-xs text-inkMuted dark:text-chalkMuted sm:inline">
              {showCustomShop ? shopName : "Counter billing"}
            </span>
          </div>
        </div>

        {/* Quiet Utility Controls */}
        <div className="flex items-center gap-2">
          {onOpenHistory && (
            <button
              type="button"
              onClick={onOpenHistory}
              aria-label="Open bill history"
              className="flex h-8 items-center gap-2 rounded-lg border hairline bg-sheet px-2.5 text-xs font-medium text-inkSecondary transition-colors duration-150 hover:bg-well hover:text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 dark:bg-nightCard dark:text-chalkSecondary dark:hover:bg-nightWell dark:hover:text-chalk"
            >
              <History className="h-4 w-4 text-inkMuted dark:text-chalkMuted" strokeWidth={1.5} />
              <span className="hidden sm:inline">History</span>
              {historyCount > 0 && (
                <span className="font-mono text-xs tabular-nums text-inkMuted dark:text-chalkMuted">
                  {historyCount > 99 ? "99+" : historyCount}
                </span>
              )}
            </button>
          )}

          {onOpenSettings && (
            <button
              type="button"
              onClick={onOpenSettings}
              aria-label="Open shop and QR settings"
              title="Shop and QR settings"
              className="flex h-8 w-8 items-center justify-center rounded-lg border hairline bg-sheet text-inkMuted transition-colors duration-150 hover:bg-well hover:text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 dark:bg-nightCard dark:text-chalkMuted dark:hover:bg-nightWell dark:hover:text-chalk"
            >
              <Settings2 className="h-4 w-4" strokeWidth={1.5} />
            </button>
          )}

          <div ref={menuRef} className="relative">
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-haspopup="listbox"
              aria-expanded={menuOpen}
              aria-label="Select voice and translation language"
              className="flex h-8 items-center gap-2 rounded-lg border hairline bg-sheet px-2.5 text-xs font-medium text-ink transition-colors duration-150 hover:bg-well focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 dark:bg-nightCard dark:text-chalk dark:hover:bg-nightWell"
            >
              <Globe className="h-4 w-4 text-inkMuted dark:text-chalkMuted" strokeWidth={1.5} />
              <span className="max-w-20 truncate sm:max-w-none">{currentLang?.label}</span>
              <ChevronDown
                className={cn(
                  "h-4 w-4 text-inkMuted transition-transform duration-150 dark:text-chalkMuted",
                  menuOpen && "rotate-180"
                )}
                strokeWidth={1.5}
              />
            </button>

            <AnimatePresence>
              {menuOpen && (
                <motion.ul
                  role="listbox"
                  aria-label="Supported languages"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 4 }}
                  transition={{ duration: 0.16, ease: EASE }}
                  className="absolute right-0 mt-2 max-h-80 w-48 overflow-y-auto rounded-xl border hairline bg-sheet p-1.5 shadow-popover dark:bg-nightCard dark:shadow-none"
                >
                  {LANGUAGE_OPTIONS.map((opt) => {
                    const active = opt.key === language;
                    return (
                      <li key={opt.key} role="option" aria-selected={active}>
                        <button
                          type="button"
                          onClick={() => {
                            onLanguageChange?.(opt.key);
                            setMenuOpen(false);
                          }}
                          className={cn(
                            "flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs transition-colors duration-150",
                            active
                              ? "bg-well font-medium text-ink dark:bg-nightWell dark:text-chalk"
                              : "font-normal text-inkSecondary hover:bg-well/70 hover:text-ink dark:text-chalkSecondary dark:hover:bg-nightWell/70 dark:hover:text-chalk"
                          )}
                        >
                          <span className="flex flex-col">
                            <span>{opt.label}</span>
                            {opt.label !== opt.name && (
                              <span className="text-xs text-inkMuted dark:text-chalkMuted">
                                {opt.name}
                              </span>
                            )}
                          </span>
                          {active && (
                            <Check
                              className="h-4 w-4 shrink-0 text-accent dark:text-accentDark"
                              strokeWidth={1.5}
                            />
                          )}
                        </button>
                      </li>
                    );
                  })}
                </motion.ul>
              )}
            </AnimatePresence>
          </div>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
            className="flex h-8 w-8 items-center justify-center rounded-lg border hairline bg-sheet text-inkMuted transition-colors duration-150 hover:bg-well hover:text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 dark:bg-nightCard dark:text-chalkMuted dark:hover:bg-nightWell dark:hover:text-chalk"
          >
            {isDark ? (
              <Sun className="h-4 w-4" strokeWidth={1.5} />
            ) : (
              <Moon className="h-4 w-4" strokeWidth={1.5} />
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
