import { Languages, Loader2, Mic, Minus, Plus, RotateCcw, X } from "lucide-react";
import { cn } from "../lib/utils.js";
import { formatINR, getLanguageOption } from "../utils/format.js";

const SAMPLE_ORDERS = [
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
        <div className="px-6 py-12 text-center">
          <p className="text-sm font-medium text-ink dark:text-chalk">
            Transcript saved
          </p>
          <p className="mt-1 text-xs text-inkMuted dark:text-chalkMuted">
            Retry extraction without recording again
          </p>
          <button
            type="button"
            onClick={onRetryBill}
            className="mt-4 inline-flex h-9 items-center gap-2 rounded-lg bg-accent px-4 text-xs font-medium text-sheet transition-colors duration-150 hover:bg-accentHover active:scale-[0.98] dark:bg-chalk dark:text-night"
          >
            <RotateCcw className="h-4 w-4" strokeWidth={1.5} />
            Retry extraction
          </button>
        </div>
      );
    }

    return (
      <div className="px-6 py-12">
        <div className="mx-auto max-w-sm text-center">
          <p className="text-sm font-medium text-ink dark:text-chalk">
            No items on this bill
          </p>
          <p className="mt-1 text-xs text-inkMuted dark:text-chalkMuted">
            Dictate an order or pick a sample order
          </p>
        </div>
        <div className="mx-auto mt-6 max-w-md divide-y divide-dashed border-y hairline hairline">
          {SAMPLE_ORDERS.map((sample) => (
            <div
              key={sample.lang}
              className="flex items-baseline gap-3 py-2.5 text-xs"
            >
              <span className="w-7 shrink-0 font-mono text-xs text-inkMuted dark:text-chalkMuted">
                {sample.lang}
              </span>
              <span className="text-inkSecondary dark:text-chalkSecondary">
                {sample.text}
              </span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div>
      {/* Print-only shop header */}
      <div className="print-only hidden border-b border-dashed hairline px-6 pb-4 pt-5 text-center">
        <h2 className="text-lg font-semibold">
          {shopName || "VoiceBill Kirana"}
        </h2>
        <p className="mt-1 font-mono text-xs text-inkSecondary">
          {billNumber ? `#${billNumber} · ` : ""}
          {billDate}
        </p>
      </div>

      {/* Receipt header bar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-2 border-b hairline px-5 py-3">
        <div className="flex min-w-0 items-baseline gap-2.5">
          <h2 className="text-sm font-medium text-ink dark:text-chalk">
            Receipt
          </h2>
          {billNumber && (
            <span className="font-mono text-xs tabular-nums text-inkMuted dark:text-chalkMuted">
              {billNumber}
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {onToggleModifyMode && (
            <button
              type="button"
              onClick={onToggleModifyMode}
              className={cn(
                "inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors duration-150",
                modifyMode
                  ? "border-pending/40 bg-well text-pending dark:bg-nightWell dark:text-pendingDark"
                  : "hairline bg-sheet text-inkSecondary hover:bg-well hover:text-ink dark:bg-nightCard dark:text-chalkSecondary dark:hover:bg-nightWell dark:hover:text-chalk"
              )}
            >
              <Mic className="h-4 w-4" strokeWidth={1.5} />
              <span>{modifyMode ? "Voice edit on" : "Modify by voice"}</span>
            </button>
          )}
          {language !== "en" && onToggleTranslate && (
            <button
              type="button"
              disabled={isTranslating}
              onClick={onToggleTranslate}
              className={cn(
                "inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors duration-150",
                showTranslation
                  ? "border-accent/40 bg-well text-accent dark:border-accentDark/40 dark:bg-nightWell dark:text-accentDark"
                  : "hairline bg-sheet text-inkSecondary hover:bg-well hover:text-ink dark:bg-nightCard dark:text-chalkSecondary dark:hover:bg-nightWell dark:hover:text-chalk"
              )}
            >
              {isTranslating ? (
                <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.5} />
              ) : (
                <Languages className="h-4 w-4" strokeWidth={1.5} />
              )}
              <span>
                {showTranslation ? targetLang.label : `Translate (${targetLang.label})`}
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Ledger column header (desktop/tablet) */}
      <div
        role="region"
        aria-label="Receipt items"
        className="hidden items-center gap-3 border-b hairline px-5 py-2 text-xs text-inkMuted dark:text-chalkMuted sm:grid sm:grid-cols-[minmax(0,1fr)_104px_68px_72px_28px]"
      >
        <span>Item</span>
        <span className="text-center">Qty</span>
        <span className="text-right">Rate</span>
        <span className="text-right">Amount</span>
        <span className="no-print" />
      </div>

      {/* Ruled ledger rows: 2-line stacked card on mobile, aligned 5-column table on sm+ */}
      <ul className="divide-y hairline" aria-label="Bill line items">
        {safeItems.map((item, idx) => {
          const safeQty =
            Number.isFinite(Number(item.qty)) && Number(item.qty) > 0
              ? Number(item.qty)
              : 1;
          const isMissing =
            Boolean(item.price_missing) || Number(item.unit_price) <= 0;
          const displayedName = showTranslation
            ? item.display_name || item.name
            : item.name;
          return (
            <li
              key={item.id ?? `${item.name}-${idx}`}
              className={cn(
                "flex flex-col gap-2.5 px-4 py-3 transition-colors duration-150 sm:grid sm:grid-cols-[minmax(0,1fr)_104px_68px_72px_28px] sm:items-center sm:gap-3 sm:px-5",
                isMissing
                  ? "bg-pending/[0.06] dark:bg-pendingDark/[0.07]"
                  : "hover:bg-well/40 dark:hover:bg-nightWell/40"
              )}
            >
              {/* Top line on mobile: Full item name + mobile amount + mobile delete */}
              <div className="flex items-start justify-between gap-2 sm:block sm:min-w-0">
                <div className="min-w-0 flex-1">
                  <p className="break-words text-sm font-medium leading-snug text-ink dark:text-chalk">
                    {displayedName}
                  </p>
                  {showTranslation && displayedName !== item.name && (
                    <p className="truncate text-xs text-inkMuted dark:text-chalkMuted">
                      {item.name}
                    </p>
                  )}
                  <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-inkMuted dark:text-chalkMuted">
                    <span>per {item.unit || "pcs"}</span>
                    {isMissing && (
                      <span className="no-print text-pending dark:text-pendingDark">
                        Price needed
                      </span>
                    )}
                  </div>
                </div>

                {/* Mobile-only right summary (Amount + Delete) */}
                <div className="flex shrink-0 items-center gap-2 sm:hidden">
                  <span className="text-right font-mono text-sm font-medium tabular-nums text-ink dark:text-chalk">
                    {isMissing ? (
                      <span className="text-pending dark:text-pendingDark">—</span>
                    ) : (
                      formatINR(item.line_total)
                    )}
                  </span>
                  <button
                    type="button"
                    onClick={() => onDeleteItem?.(idx)}
                    aria-label={`Remove ${item.name}`}
                    className="no-print flex h-7 w-7 items-center justify-center rounded-md text-inkMuted transition-colors duration-150 hover:bg-well hover:text-negative dark:text-chalkMuted dark:hover:bg-nightWell dark:hover:text-negativeDark"
                  >
                    <X className="h-4 w-4" strokeWidth={1.5} />
                  </button>
                </div>
              </div>

              {/* Mobile controls row (Qty + Rate side by side); unwrapped into grid on sm+ */}
              <div className="flex items-center justify-between gap-3 sm:contents">
                {/* Qty stepper */}
                <div className="flex h-8 w-28 shrink-0 items-center justify-between rounded-lg border hairline bg-sheet dark:bg-night sm:w-full">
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
                    className="no-print flex h-full w-8 shrink-0 items-center justify-center rounded-l-lg text-inkMuted transition-colors duration-150 hover:bg-well hover:text-ink dark:text-chalkMuted dark:hover:bg-nightWell dark:hover:text-chalk sm:w-7"
                  >
                    <Minus className="h-3.5 w-3.5" strokeWidth={1.5} />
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
                        onUpdateQty?.(idx, val);
                      }
                    }}
                    className="min-w-0 flex-1 bg-transparent text-center font-mono text-xs font-medium tabular-nums text-ink focus:outline-none dark:text-chalk"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const next = Math.round((safeQty + 1) * 100) / 100;
                      onUpdateQty?.(idx, next);
                    }}
                    aria-label={`Increase quantity for ${item.name}`}
                    className="no-print flex h-full w-8 shrink-0 items-center justify-center rounded-r-lg text-inkMuted transition-colors duration-150 hover:bg-well hover:text-ink dark:text-chalkMuted dark:hover:bg-nightWell dark:hover:text-chalk sm:w-7"
                  >
                    <Plus className="h-3.5 w-3.5" strokeWidth={1.5} />
                  </button>
                </div>

                {/* Rate input */}
                <div className="flex items-center gap-2 sm:contents">
                  <span className="text-xs text-inkMuted dark:text-chalkMuted sm:hidden">
                    Rate
                  </span>
                  <label className="relative flex w-24 shrink-0 items-center sm:w-full">
                    <span className="pointer-events-none absolute left-2 font-mono text-xs text-inkMuted dark:text-chalkMuted">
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
                        onUpdatePrice?.(idx, Number.isFinite(val) && val >= 0 ? val : 0);
                      }}
                      onBlur={(e) => {
                        const val = parseFloat(e.target.value);
                        if (Number.isFinite(val) && val > 0 && item.was_missing) {
                          onPriceCommit?.(item, val);
                        }
                      }}
                      className={cn(
                        "h-8 w-full rounded-lg border pl-5 pr-2 text-right font-mono text-xs font-medium tabular-nums transition-colors duration-150 focus:outline-none focus-visible:ring-2",
                        isMissing
                          ? "border-pending/60 bg-sheet text-pending focus-visible:ring-pending/30 dark:border-pendingDark/50 dark:bg-night dark:text-pendingDark"
                          : "hairline bg-sheet text-ink focus-visible:ring-accent/30 dark:bg-night dark:text-chalk"
                      )}
                    />
                  </label>
                </div>

                {/* Desktop-only Amount */}
                <div className="hidden text-right font-mono text-sm font-medium tabular-nums text-ink dark:text-chalk sm:block">
                  {isMissing ? (
                    <span className="text-pending dark:text-pendingDark">—</span>
                  ) : (
                    formatINR(item.line_total)
                  )}
                </div>

                {/* Desktop-only Remove */}
                <button
                  type="button"
                  onClick={() => onDeleteItem?.(idx)}
                  aria-label={`Remove ${item.name}`}
                  className="no-print hidden h-7 w-7 items-center justify-center rounded-md text-inkMuted transition-colors duration-150 hover:bg-well hover:text-negative dark:text-chalkMuted dark:hover:bg-nightWell dark:hover:text-negativeDark sm:flex"
                >
                  <X className="h-4 w-4" strokeWidth={1.5} />
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
