import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ChevronDown, Plus, Search, Store } from "lucide-react";
import { cn } from "../lib/utils.js";
import { formatINR } from "../utils/format.js";

export default function CatalogDrawer({ catalog, onQuickAdd }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return catalog;
    return catalog.filter(
      (item) =>
        item.name.toLowerCase().includes(q) ||
        item.category?.toLowerCase().includes(q) ||
        item.aliases?.some((alias) => alias.toLowerCase().includes(q))
    );
  }, [catalog, query]);

  return (
    <section className="no-print mt-4 overflow-hidden rounded-2xl border border-stone-200/90 bg-white/95 shadow-card transition-colors duration-200 dark:border-zinc-800 dark:bg-zinc-900/90 dark:shadow-card-dark">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        className="flex w-full items-center justify-between px-4 py-3.5 text-left transition-colors hover:bg-stone-50/80 dark:hover:bg-zinc-800/50 sm:px-5"
      >
        <div className="flex items-center gap-2.5">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400">
            <Store className="h-3.5 w-3.5" />
          </div>
          <span className="text-sm font-semibold text-zinc-800 dark:text-zinc-100">
            View Store Price List
          </span>
          <span className="rounded-full bg-stone-100 px-2 py-0.5 text-[11px] font-bold text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
            {catalog.length}
          </span>
        </div>
        <ChevronDown
          className={cn(
            "h-4 w-4 text-zinc-500 transition-transform duration-200 dark:text-zinc-400",
            open && "rotate-180"
          )}
        />
      </button>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            key="catalog-content"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ type: "spring", stiffness: 360, damping: 34 }}
            className="overflow-hidden border-t border-stone-200/80 dark:border-zinc-800"
          >
            <div className="px-4 pb-4 pt-3 sm:px-5">
              <div className="relative mb-3">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400 dark:text-zinc-500" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search rice, oil, పప్పు, प्याज..."
                  className="w-full rounded-xl border border-stone-200 bg-stone-50 py-2 pl-8 pr-3 text-xs font-medium text-zinc-800 placeholder:text-zinc-400 transition-colors focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-100 dark:border-zinc-800 dark:bg-zinc-950/70 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-emerald-500 dark:focus:bg-zinc-950 dark:focus:ring-emerald-500/20"
                />
              </div>

              <div className="max-h-72 divide-y divide-stone-100 overflow-y-auto pr-1 dark:divide-zinc-800/80">
                {filtered.map((item) => (
                  <div
                    key={item.id || item.name}
                    className="flex items-center justify-between gap-3 py-2"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                        {item.name}
                      </p>
                      <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                        {item.category} · per {item.unit}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold tabular-nums text-zinc-800 dark:text-zinc-200">
                        {formatINR(item.unit_price)}
                      </span>
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.88 }}
                        onClick={() => onQuickAdd(item)}
                        aria-label={`Add ${item.name} to bill`}
                        className="flex h-6 w-6 items-center justify-center rounded-full border border-emerald-200 bg-emerald-50 text-emerald-700 transition-colors hover:bg-emerald-700 hover:text-white dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300 dark:hover:bg-emerald-600 dark:hover:text-white"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </motion.button>
                    </div>
                  </div>
                ))}
                {filtered.length === 0 && (
                  <p className="py-6 text-center text-xs text-zinc-500 dark:text-zinc-400">
                    No matching items in the store list.
                  </p>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
