import { AnimatePresence, motion } from "motion/react";
import { AlertCircle, Languages, Loader2, Mic, Minus, Plus, RotateCcw, X } from "lucide-react";
import { cn } from "../lib/utils.js";
import { formatINR, getLanguageOption } from "../utils/format.js";

const SAMPLE_PROMPTS = [
  { lang: "EN", text: "2 kg rice, half liter oil, 1 packet milk" },
  { lang: "TE", text: "రెండు కిలోల బియ్యం, ఒక ప్యాకెట్ పాలు" },
  { lang: "HI", text: "do kilo pyaaz, 6 ande, ek sabun" },
];

export default function ReceiptTable({
  items = [],
  shopName = "VoiceBill Kirana",
  billNumber = "",
  language = "en",
  showTranslation = false,
  isTranslating = false,
  modifyMode = false,
  onToggleModifyMode,
  onToggleTranslate,
  canRetryBill = false,
  onRetryBill,
  onUpdateQty,
  onUpdatePrice,
  onPriceCommit,
  onDeleteItem,
}) {
  const billDate = new Date().toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
  const safeItems = Array.isArray(items) ? items.filter(Boolean) : [];
  const targetLang = getLanguageOption(language);

  if (safeItems.length === 0) {
    if (canRetryBill && onRetryBill) {
      return (
        <div className="px-5 py-10 text-center sm:py-12">
          <p className="text-sm font-semibold text-zinc-800 dark:text-zinc-200">
            Your transcript is saved
          </p>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            Tap below to extract all items without re-recording.
          </p>
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            onClick={onRetryBill}
            className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-bold text-white shadow-sm transition-colors hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Retry Bill Extraction
          </motion.button>
        </div>
      );
    }

    return (
      <div className="px-5 py-10 text-center sm:py-12">
        <p className="text-sm font-semibold text-zinc-800 dark:text-zinc-200">
          Your receipt is ready
        </p>
        <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
          Tap the mic above and say items like:
        </p>
        <div className="mt-4 flex flex-col items-center gap-2">
          {SAMPLE_PROMPTS.map((sample, i) => (
            <motion.div
              key={sample.lang}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.06, duration: 0.25 }}
              className="flex max-w-full items-center gap-2 rounded-full border border-stone-200/90 bg-stone-50/90 px-3 py-1.5 text-xs text-zinc-600 dark:border-zinc-800 dark:bg-zinc-950/60 dark:text-zinc-400"
            >
              <span className="rounded-full bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300">
                {sample.lang}
              </span>
              <span className="truncate">&ldquo;{sample.text}&rdquo;</span>
            </motion.div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div>
      {/* Print-only shop header */}
      <div className="print-only hidden border-b border-dashed border-zinc-400 px-5 pb-3 pt-4 text-center">
        <h2 className="text-xl font-extrabold tracking-tight">
          {shopName || "VoiceBill Kirana"}
        </h2>
        <p className="mt-0.5 text-xs text-zinc-600">
          {billNumber ? `#${billNumber} • ` : ""}
          {billDate}
        </p>
      </div>

      {/* Receipt top bar with Modify by Voice + Translate Receipt toggles */}
      <div className="no-print flex flex-wrap items-center justify-between gap-2 border-b border-stone-200/80 bg-stone-50/50 px-4 py-2 dark:border-zinc-800 dark:bg-zinc-950/40 sm:px-5">
        <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
          Bill Receipt
        </span>
        <div className="flex flex-wrap items-center gap-1.5">
          {onToggleModifyMode && (
            <button
              type="button"
              onClick={onToggleModifyMode}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors",
                modifyMode
                  ? "border-amber-400 bg-amber-500 text-white shadow-sm"
                  : "border-stone-200 bg-white text-zinc-700 hover:border-amber-300 hover:bg-amber-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
              )}
            >
              <Mic className="h-3 w-3" />
              <span>{modifyMode ? "Editing by Voice" : "Modify by Voice"}</span>
            </button>
          )}
          {language !== "en" && onToggleTranslate && (
            <button
              type="button"
              disabled={isTranslating}
              onClick={onToggleTranslate}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors",
                showTranslation
                  ? "border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-300"
                  : "border-stone-200 bg-white text-zinc-700 hover:bg-stone-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
              )}
            >
              {isTranslating ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <Languages className="h-3 w-3" />
              )}
              <span>
                {showTranslation
                  ? `Showing ${targetLang.label}`
                  : `Translate (${targetLang.label})`}
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Column labels */}
      <div className="grid grid-cols-[minmax(0,1.5fr)_auto_auto_auto_24px] items-center gap-2 border-b border-dashed border-stone-300/90 px-4 py-2.5 text-[10.5px] font-bold uppercase tracking-wider text-zinc-500 dark:border-zinc-800 dark:text-zinc-400 sm:gap-3 sm:px-5">
        <span>Item</span>
        <span className="text-center">Qty</span>
        <span className="text-right">Rate</span>
        <span className="text-right">Total</span>
        <span className="no-print" />
      </div>

      {/* Animated item rows */}
      <ul className="divide-y divide-dashed divide-stone-200/90 dark:divide-zinc-800/90">
        <AnimatePresence initial={false}>
          {safeItems.map((item, idx) => {
            const safeQty = Number.isFinite(Number(item.qty)) && Number(item.qty) > 0 ? Number(item.qty) : 1;
            const isMissing =
              Boolean(item.price_missing) || Number(item.unit_price) <= 0;
            const displayedName = showTranslation
              ? item.display_name || item.name
              : item.name;
            return (
              <motion.li
                key={item.id ?? `${item.name}-${idx}`}
                layout
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, x: -16, transition: { duration: 0.16 } }}
                transition={{ type: "spring", stiffness: 420, damping: 32 }}
                className={cn(
                  "grid grid-cols-[minmax(0,1.5fr)_auto_auto_auto_24px] items-center gap-2 px-4 py-3 transition-colors sm:gap-3 sm:px-5",
                  isMissing
                    ? "bg-amber-50/75 dark:bg-amber-500/10"
                    : "hover:bg-stone-50/70 dark:hover:bg-zinc-800/35"
                )}
              >
                {/* Item name + unit */}
                <div className="min-w-0 pr-1">
                  <p className="line-clamp-2 break-words text-sm font-semibold leading-snug text-zinc-900 dark:text-zinc-100">
                    {displayedName}
                  </p>
                  {showTranslation && displayedName !== item.name && (
                    <p className="truncate text-[10px] text-zinc-400 dark:text-zinc-500">
                      {item.name}
                    </p>
                  )}
                  <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                      per {item.unit || "pcs"}
                    </span>
                    {isMissing && (
                      <span className="no-print inline-flex items-center gap-0.5 rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800 dark:bg-amber-500/20 dark:text-amber-300">
                        <AlertCircle className="h-2.5 w-2.5" />
                        Add price
                      </span>
                    )}
                  </div>
                </div>

                {/* Qty stepper */}
                <div className="flex items-center rounded-lg border border-stone-200 bg-white dark:border-zinc-700/80 dark:bg-zinc-950/70">
                  <button
                    type="button"
                    onClick={() => {
                      const step = safeQty > 1 ? 1 : 0.5;
                      const next = Math.max(
                        0.25,
                        Math.round((safeQty - step) * 100) / 100
                      );
                      onUpdateQty?.(idx, next);
                    }}
                    aria-label={`Decrease quantity for ${item.name}`}
                    className="no-print flex h-7 w-6 items-center justify-center rounded-l-lg text-zinc-600 transition-colors hover:bg-stone-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100 sm:w-7"
                  >
                    <Minus className="h-3 w-3" />
                  </button>
                  <input
                    type="number"
                    step="any"
                    min="0.1"
                    value={item.qty}
                    aria-label={`Quantity for ${item.name}`}
                    onChange={(e) => {
                      const val = parseFloat(e.target.value);
                      if (Number.isFinite(val) && val > 0) {
                        onUpdateQty(idx, val);
                      }
                    }}
                    className="w-9 bg-transparent py-1 text-center text-xs font-bold tabular-nums text-zinc-900 focus:outline-none dark:text-zinc-100 sm:w-10"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const next = Math.round((safeQty + 1) * 100) / 100;
                      onUpdateQty?.(idx, next);
                    }}
                    aria-label={`Increase quantity for ${item.name}`}
                    className="no-print flex h-7 w-6 items-center justify-center rounded-r-lg text-zinc-600 transition-colors hover:bg-stone-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100 sm:w-7"
                  >
                    <Plus className="h-3 w-3" />
                  </button>
                </div>

                {/* Unit Price */}
                <div className="flex items-center justify-end">
                  <label className="relative flex items-center">
                    <span className="pointer-events-none absolute left-1.5 text-[11px] font-semibold text-zinc-400 dark:text-zinc-500">
                      ₹
                    </span>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={item.unit_price === 0 && isMissing ? "" : item.unit_price}
                      placeholder="0"
                      aria-label={`Unit price for ${item.name}`}
                      onChange={(e) => {
                        const raw = e.target.value;
                        const val = raw === "" ? 0 : parseFloat(raw);
                        onUpdatePrice(idx, Number.isFinite(val) && val >= 0 ? val : 0);
                      }}
                      onBlur={(e) => {
                        const val = parseFloat(e.target.value);
                        if (Number.isFinite(val) && val > 0 && item.was_missing) {
                          onPriceCommit?.(item, val);
                        }
                      }}
                      className={cn(
                        "w-14 rounded-lg border py-1 pl-4 pr-1.5 text-right text-xs font-semibold tabular-nums transition-colors focus:outline-none focus:ring-2 sm:w-16",
                        isMissing
                          ? "border-amber-400 bg-white text-amber-900 ring-1 ring-amber-300 focus:ring-amber-500 dark:border-amber-400/70 dark:bg-zinc-950 dark:text-amber-200 dark:ring-amber-500/40"
                          : "border-stone-200 bg-white text-zinc-800 focus:border-emerald-500 focus:ring-emerald-200 dark:border-zinc-700/80 dark:bg-zinc-950/70 dark:text-zinc-100 dark:focus:border-emerald-500 dark:focus:ring-emerald-500/25"
                      )}
                    />
                  </label>
                </div>

                {/* Line Total */}
                <div className="text-right text-sm font-bold tabular-nums text-zinc-900 dark:text-zinc-100">
                  {isMissing ? (
                    <span className="text-amber-700 dark:text-amber-400">—</span>
                  ) : (
                    formatINR(item.line_total)
                  )}
                </div>

                {/* Delete */}
                <button
                  type="button"
                  onClick={() => onDeleteItem(idx)}
                  aria-label={`Remove ${item.name}`}
                  className="no-print flex h-6 w-6 items-center justify-center rounded-full text-zinc-400 transition-colors hover:bg-rose-50 hover:text-rose-600 dark:text-zinc-500 dark:hover:bg-rose-500/15 dark:hover:text-rose-400"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </motion.li>
            );
          })}
        </AnimatePresence>
      </ul>
    </div>
  );
}
