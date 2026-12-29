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

const EASE = [0.22, 1, 0.36, 1];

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
    () =>
      Array.isArray(catalog)
        ? catalog.filter((it) => it && typeof it.name === "string")
        : [],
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
        throw new Error(data.error || "Could not scan the price list photo");
      }

      const extracted = Array.isArray(data.items) ? data.items : [];
      if (extracted.length === 0) {
        setScanError("No readable items with prices found. Try a brighter photo");
        return;
      }
      setScannedPreview(extracted);
    } catch (err) {
      setScanError(err.message || "Scanning failed. Try again");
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
    <section className="no-print overflow-hidden rounded-xl border hairline bg-sheet dark:bg-nightCard">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        className="flex h-12 w-full items-center justify-between px-5 text-left transition-colors duration-150 hover:bg-well/50 dark:hover:bg-nightWell/50"
      >
        <div className="flex items-center gap-2.5">
          <Store className="h-4 w-4 text-inkMuted dark:text-chalkMuted" strokeWidth={1.5} />
          <span className="text-sm font-medium text-ink dark:text-chalk">
            Store price list
          </span>
          <span className="font-mono text-xs tabular-nums text-inkMuted dark:text-chalkMuted">
            {safeCatalog.length}
          </span>
        </div>
        <ChevronDown
          className={cn(
            "h-4 w-4 text-inkMuted transition-transform duration-150 dark:text-chalkMuted",
            open && "rotate-180"
          )}
          strokeWidth={1.5}
        />
      </button>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            key="catalog-content"
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18, ease: EASE }}
            className="border-t hairline px-5 pb-5 pt-4"
          >
            {/* Rate card scan row */}
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-dashed hairline-strong bg-well/40 px-3 py-3 dark:bg-nightWell/40">
              <div className="min-w-0">
                <p className="text-xs font-medium text-ink dark:text-chalk">
                  Scan a rate card
                </p>
                <p className="text-xs text-inkMuted dark:text-chalkMuted">
                  Upload a photo or PDF to import prices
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
                className="inline-flex h-8 shrink-0 items-center gap-2 rounded-lg border hairline bg-sheet px-3 text-xs font-medium text-ink transition-colors duration-150 hover:bg-well disabled:cursor-wait disabled:opacity-60 dark:bg-nightCard dark:text-chalk dark:hover:bg-nightWell"
              >
                {isScanning ? (
                  <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.5} />
                ) : (
                  <Camera className="h-4 w-4 text-inkMuted dark:text-chalkMuted" strokeWidth={1.5} />
                )}
                <span>{isScanning ? "Scanning" : "Upload photo"}</span>
              </button>
            </div>

            {isScanning && (
              <div className="mb-3 flex items-center gap-2 rounded-lg border hairline bg-well/50 px-3 py-2 text-xs text-inkSecondary dark:bg-nightWell/50 dark:text-chalkSecondary">
                <Loader2 className="h-4 w-4 shrink-0 animate-spin" strokeWidth={1.5} />
                <span>Reading rate card (usually 10 to 15 seconds)</span>
              </div>
            )}

            {scanError && (
              <div
                role="alert"
                className="mb-3 flex items-center justify-between gap-2 rounded-lg border border-negative/30 bg-sheet px-3 py-2 text-xs text-negative dark:border-negativeDark/35 dark:bg-nightCard dark:text-negativeDark"
              >
                <span>{scanError}</span>
                <button
                  type="button"
                  onClick={() => setScanError(null)}
                  aria-label="Dismiss scan error"
                  className="flex h-7 w-7 items-center justify-center rounded-md hover:bg-negative/10"
                >
                  <X className="h-4 w-4" strokeWidth={1.5} />
                </button>
              </div>
            )}

            {scannedPreview.length > 0 && (
              <div className="mb-4 overflow-hidden rounded-lg border hairline bg-paper dark:bg-night">
                <div className="flex items-center justify-between border-b hairline px-3 py-2">
                  <span className="text-xs font-medium text-ink dark:text-chalk">
                    {scannedPreview.length} items detected
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setScannedPreview([])}
                      className="rounded-md px-2 py-1 text-xs text-inkMuted hover:bg-well hover:text-ink dark:text-chalkMuted dark:hover:bg-nightWell dark:hover:text-chalk"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={handleConfirmAddScanned}
                      className="inline-flex h-7 items-center gap-1.5 rounded-md bg-accent px-2.5 text-xs font-medium text-sheet hover:bg-accentHover dark:bg-chalk dark:text-night"
                    >
                      <Check className="h-3.5 w-3.5" strokeWidth={1.5} />
                      Add to catalog
                    </button>
                  </div>
                </div>
                <ul className="max-h-44 divide-y hairline overflow-y-auto">
                  {scannedPreview.map((item, idx) => (
                    <li
                      key={`${item.name}-${idx}`}
                      className="flex h-9 items-center justify-between gap-3 px-3 text-xs"
                    >
                      <span className="min-w-0 truncate text-ink dark:text-chalk">
                        {item.name}{" "}
                        <span className="text-inkMuted dark:text-chalkMuted">
                          /{item.unit}
                        </span>
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="font-mono tabular-nums text-ink dark:text-chalk">
                          {formatINR(item.unit_price)}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setScannedPreview((prev) =>
                              prev.filter((_, i) => i !== idx)
                            )
                          }
                          aria-label={`Remove ${item.name} from preview`}
                          className="text-inkMuted hover:text-negative"
                        >
                          <X className="h-3.5 w-3.5" strokeWidth={1.5} />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Search */}
            <div className="relative mb-3">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-inkMuted dark:text-chalkMuted"
                strokeWidth={1.5}
              />
              <input
                id="catalog-search-input"
                type="text"
                aria-label="Search store catalog"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search catalog"
                className="h-9 w-full rounded-lg border hairline bg-well/40 pl-9 pr-3 text-xs text-ink placeholder:text-inkMuted transition-colors duration-150 focus:bg-sheet focus:outline-none dark:bg-nightWell/40 dark:text-chalk dark:placeholder:text-chalkMuted dark:focus:bg-night"
              />
            </div>

            <div className="max-h-72 divide-y hairline overflow-y-auto">
              {filtered.map((item) => (
                <div
                  key={item.id || item.name}
                  className="flex min-h-12 items-center justify-between gap-3 py-2"
                >
                  <div className="min-w-0 flex-1">
                    <p className="break-words text-xs font-medium leading-snug text-ink dark:text-chalk">
                      {item.name}
                    </p>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-inkMuted dark:text-chalkMuted">
                      <span>per {item.unit}</span>
                      {item.custom && (
                        <span className="rounded-md bg-well px-1.5 py-0.5 text-[11px] leading-none text-inkMuted dark:bg-nightWell dark:text-chalkMuted">
                          Custom
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <span className="font-mono text-xs tabular-nums text-inkSecondary dark:text-chalkSecondary">
                      {formatINR(item.unit_price)}
                    </span>
                    {item.custom && onRemoveCustomItem && (
                      <button
                        type="button"
                        onClick={() => onRemoveCustomItem(item.name)}
                        aria-label={`Delete custom price for ${item.name}`}
                        className="flex h-8 w-8 items-center justify-center rounded-md text-inkMuted transition-colors duration-150 hover:bg-well hover:text-negative dark:text-chalkMuted dark:hover:bg-nightWell dark:hover:text-negativeDark"
                      >
                        <Trash2 className="h-4 w-4" strokeWidth={1.5} />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onQuickAdd?.(item)}
                      aria-label={`Add ${item.name} to bill`}
                      className="flex h-8 w-8 items-center justify-center rounded-md border hairline bg-sheet text-inkSecondary transition-colors duration-150 hover:bg-well hover:text-ink active:scale-[0.97] dark:bg-night dark:text-chalkSecondary dark:hover:bg-nightWell dark:hover:text-chalk"
                    >
                      <Plus className="h-4 w-4" strokeWidth={1.5} />
                    </button>
                  </div>
                </div>
              ))}
              {filtered.length === 0 && (
                <p className="py-8 text-center text-xs text-inkMuted dark:text-chalkMuted">
                  No matching items
                </p>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
