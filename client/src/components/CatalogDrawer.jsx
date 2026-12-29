import { useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Camera,
  Check,
  ChevronDown,
  Loader2,
  Plus,
  Search,
  Store,
  Trash2,
  X,
} from "lucide-react";
import { cn } from "../lib/utils.js";
import { formatINR } from "../utils/format.js";

export default function CatalogDrawer({
  catalog,
  apiBase = "",
  language = "en",
  onQuickAdd,
  onAddScannedItems,
  onRemoveCustomItem,
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [isScanning, setIsScanning] = useState(false);
  const [scanError, setScanError] = useState(null);
  const [scannedPreview, setScannedPreview] = useState([]);
  const fileInputRef = useRef(null);

  const safeCatalog = useMemo(
    () => (Array.isArray(catalog) ? catalog.filter((it) => it && typeof it.name === "string") : []),
    [catalog]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return safeCatalog;
    return safeCatalog.filter(
      (item) =>
        item.name.toLowerCase().includes(q) ||
        String(item.category || "").toLowerCase().includes(q) ||
        (Array.isArray(item.aliases) &&
          item.aliases.some((alias) => String(alias || "").toLowerCase().includes(q)))
    );
  }, [safeCatalog, query]);

  const handleFileChange = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setIsScanning(true);
    setScanError(null);
    setScannedPreview([]);

    try {
      const formData = new FormData();
      formData.append("image", file);
      formData.append("language", language);

      const response = await fetch(`${apiBase}/api/scan-catalog`, {
        method: "POST",
        body: formData,
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.error || "Could not scan the price list photo.");
      }

      const extracted = Array.isArray(data.items) ? data.items : [];
      if (extracted.length === 0) {
        setScanError("No readable items with prices found. Try a brighter, closer photo.");
        return;
      }
      setScannedPreview(extracted);
    } catch (err) {
      setScanError(err.message || "Scanning failed. Please try again.");
    } finally {
      setIsScanning(false);
    }
  };

  const handleConfirmAddScanned = () => {
    if (scannedPreview.length === 0) return;
    onAddScannedItems?.(scannedPreview);
    setScannedPreview([]);
    setScanError(null);
  };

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
              {/* Scan Price List (Sarvam Vision Document AI) */}
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-emerald-300/80 bg-emerald-50/50 p-2.5 dark:border-emerald-500/30 dark:bg-emerald-500/5">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-emerald-900 dark:text-emerald-300">
                    Scan Rate Card / Price List
                  </p>
                  <p className="text-[11px] text-emerald-800/75 dark:text-emerald-400/75">
                    Upload a photo or PDF — powered by Sarvam Vision
                  </p>
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/tiff,.jpg,.jpeg,.png,.tif,.tiff,.pdf"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={isScanning}
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white shadow-sm transition-colors hover:bg-emerald-800 disabled:cursor-wait disabled:opacity-60 dark:bg-emerald-600 dark:hover:bg-emerald-500"
                >
                  {isScanning ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Camera className="h-3.5 w-3.5" />
                  )}
                  <span>{isScanning ? "Scanning (~10–15s)..." : "Scan Price List (Photo)"}</span>
                </button>
              </div>

              {isScanning && (
                <div className="mb-3 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/80 px-3 py-2 text-xs font-medium text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200">
                  <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-emerald-700 dark:text-emerald-400" />
                  <span>Scanning image with Sarvam Vision (takes ~10–15s)...</span>
                </div>
              )}

              {scanError && (
                <div className="mb-3 flex items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800 dark:border-rose-500/30 dark:bg-rose-950/50 dark:text-rose-200">
                  <span>{scanError}</span>
                  <button
                    type="button"
                    onClick={() => setScanError(null)}
                    aria-label="Dismiss scan error"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}

              {scannedPreview.length > 0 && (
                <div className="mb-3 overflow-hidden rounded-xl border border-emerald-200 bg-white dark:border-emerald-500/30 dark:bg-zinc-950/70">
                  <div className="flex items-center justify-between border-b border-emerald-100 bg-emerald-50/60 px-3 py-2 dark:border-emerald-500/20 dark:bg-emerald-500/10">
                    <span className="text-xs font-bold text-emerald-900 dark:text-emerald-300">
                      Found {scannedPreview.length} items
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setScannedPreview([])}
                        className="rounded-lg px-2 py-1 text-[11px] font-semibold text-zinc-500 hover:bg-stone-100 dark:hover:bg-zinc-800"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={handleConfirmAddScanned}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-800 dark:bg-emerald-600"
                      >
                        <Check className="h-3 w-3" />
                        Add to Store Catalog
                      </button>
                    </div>
                  </div>
                  <ul className="max-h-44 divide-y divide-stone-100 overflow-y-auto dark:divide-zinc-800">
                    {scannedPreview.map((item, idx) => (
                      <li
                        key={`${item.name}-${idx}`}
                        className="flex items-center justify-between gap-2 px-3 py-1.5 text-xs"
                      >
                        <span className="min-w-0 truncate font-medium text-zinc-800 dark:text-zinc-200">
                          {item.name}{" "}
                          <span className="text-[11px] text-zinc-400">
                            /{item.unit}
                          </span>
                        </span>
                        <div className="flex items-center gap-2">
                          <span className="font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                            {formatINR(item.unit_price)}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setScannedPreview((prev) => prev.filter((_, i) => i !== idx))
                            }
                            aria-label={`Remove ${item.name} from preview`}
                            className="text-zinc-400 hover:text-rose-600"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Search */}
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
                      <div className="flex items-center gap-1.5">
                        <p className="truncate text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                          {item.name}
                        </p>
                        {item.custom && (
                          <span className="shrink-0 rounded bg-emerald-100 px-1.5 py-0.5 text-[9px] font-bold uppercase text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300">
                            Scanned
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                        {item.category || "Store Item"} · per {item.unit}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-bold tabular-nums text-zinc-800 dark:text-zinc-200">
                        {formatINR(item.unit_price)}
                      </span>
                      {item.custom && onRemoveCustomItem && (
                        <button
                          type="button"
                          onClick={() => onRemoveCustomItem(item.name)}
                          aria-label={`Delete custom price for ${item.name}`}
                          className="flex h-6 w-6 items-center justify-center rounded-full text-zinc-400 transition-colors hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/15"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      )}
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
