import { useMemo, useState } from "react";
import { ChevronDown, ChevronUp, Plus, Search, Store } from "lucide-react";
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
    <section className="no-print mt-4 overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        className="flex w-full items-center justify-between px-4 py-3 text-left transition-colors hover:bg-stone-50 sm:px-5"
      >
        <div className="flex items-center gap-2.5">
          <Store className="h-4 w-4 text-emerald-700" />
          <span className="text-sm font-semibold text-zinc-800">
            View Store Price List
          </span>
          <span className="rounded-full bg-stone-100 px-2 py-0.5 text-[11px] font-bold text-zinc-600">
            {catalog.length}
          </span>
        </div>
        {open ? (
          <ChevronUp className="h-4 w-4 text-zinc-500" />
        ) : (
          <ChevronDown className="h-4 w-4 text-zinc-500" />
        )}
      </button>

      {open && (
        <div className="border-t border-stone-200 px-4 pb-4 pt-3 sm:px-5">
          <div className="relative mb-3">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search rice, oil, పప్పు, प्याज..."
              className="w-full rounded-xl border border-stone-200 bg-stone-50 py-2 pl-8 pr-3 text-xs font-medium text-zinc-800 placeholder:text-zinc-400 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-100"
            />
          </div>

          <div className="max-h-72 overflow-y-auto divide-y divide-stone-100 pr-1">
            {filtered.map((item) => (
              <div
                key={item.id || item.name}
                className="flex items-center justify-between gap-3 py-2"
              >
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-zinc-900">
                    {item.name}
                  </p>
                  <p className="text-[11px] text-zinc-500">
                    {item.category} · per {item.unit}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold tabular-nums text-zinc-800">
                    {formatINR(item.unit_price)}
                  </span>
                  <button
                    type="button"
                    onClick={() => onQuickAdd(item)}
                    aria-label={`Add ${item.name} to bill`}
                    className="flex h-6 w-6 items-center justify-center rounded-full border border-emerald-200 bg-emerald-50 text-emerald-700 transition-colors hover:bg-emerald-700 hover:text-white"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
            {filtered.length === 0 && (
              <p className="py-6 text-center text-xs text-zinc-500">
                No matching items in the store list.
              </p>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
