import { AlertCircle, Minus, Plus, X } from "lucide-react";
import { formatINR } from "../utils/format.js";

const SAMPLE_PROMPTS = [
  { lang: "EN", text: "2 kg rice, half liter oil, 1 packet milk" },
  { lang: "TE", text: "రెండు కిలోల బియ్యం, ఒక ప్యాకెట్ పాలు" },
  { lang: "HI", text: "do kilo pyaaz, 6 ande, ek sabun" },
];

export default function ReceiptTable({
  items,
  onUpdateQty,
  onUpdatePrice,
  onDeleteItem,
}) {
  const billDate = new Date().toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  if (items.length === 0) {
    return (
      <div className="px-5 py-10 text-center">
        <p className="text-sm font-semibold text-zinc-700">
          Your receipt is ready
        </p>
        <p className="mt-1 text-xs text-zinc-500">
          Tap the mic above and say items like:
        </p>
        <div className="mt-4 flex flex-col items-center gap-2">
          {SAMPLE_PROMPTS.map((sample) => (
            <div
              key={sample.lang}
              className="flex max-w-full items-center gap-2 rounded-full border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs text-zinc-600"
            >
              <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800">
                {sample.lang}
              </span>
              <span className="truncate">&ldquo;{sample.text}&rdquo;</span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div>
      {/* Print-only shop header */}
      <div className="print-only hidden border-b border-dashed border-zinc-400 px-5 pb-3 pt-4 text-center">
        <h2 className="text-xl font-extrabold tracking-tight">VoiceBill Receipt</h2>
        <p className="mt-0.5 text-xs text-zinc-600">{billDate}</p>
      </div>

      {/* Column labels */}
      <div className="grid grid-cols-[minmax(0,1.5fr)_auto_auto_auto_24px] items-center gap-2 border-b border-dashed border-stone-300 px-4 py-2.5 text-[11px] font-bold uppercase tracking-wider text-zinc-500 sm:gap-3 sm:px-5">
        <span>Item</span>
        <span className="text-center">Qty</span>
        <span className="text-right">Rate</span>
        <span className="text-right">Total</span>
        <span className="no-print" />
      </div>

      {/* Item rows */}
      <ul className="divide-y divide-dashed divide-stone-200">
        {items.map((item, idx) => {
          const isMissing = Boolean(item.price_missing) || Number(item.unit_price) <= 0;
          return (
            <li
              key={item.id ?? `${item.name}-${idx}`}
              className={`grid grid-cols-[minmax(0,1.5fr)_auto_auto_auto_24px] items-center gap-2 px-4 py-3 transition-colors sm:gap-3 sm:px-5 ${
                isMissing ? "bg-amber-50/70" : "hover:bg-stone-50/70"
              }`}
            >
              {/* Item name + unit */}
              <div className="min-w-0 pr-1">
                <p className="truncate text-sm font-semibold text-zinc-900">
                  {item.name}
                </p>
                <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-medium text-zinc-500">
                    per {item.unit || "piece"}
                  </span>
                  {isMissing && (
                    <span className="no-print inline-flex items-center gap-0.5 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                      <AlertCircle className="h-2.5 w-2.5" />
                      Add price
                    </span>
                  )}
                </div>
              </div>

              {/* Qty stepper */}
              <div className="flex items-center rounded-lg border border-stone-200 bg-white">
                <button
                  type="button"
                  onClick={() => {
                    const step = item.qty > 1 ? 1 : 0.5;
                    const next = Math.max(0.25, Math.round((item.qty - step) * 100) / 100);
                    onUpdateQty(idx, next);
                  }}
                  aria-label={`Decrease quantity for ${item.name}`}
                  className="no-print flex h-7 w-6 items-center justify-center text-zinc-600 hover:bg-stone-100 hover:text-zinc-900 rounded-l-lg sm:w-7"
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
                  className="w-9 bg-transparent py-1 text-center text-xs font-bold tabular-nums text-zinc-900 focus:outline-none sm:w-10"
                />
                <button
                  type="button"
                  onClick={() => {
                    const next = Math.round((item.qty + 1) * 100) / 100;
                    onUpdateQty(idx, next);
                  }}
                  aria-label={`Increase quantity for ${item.name}`}
                  className="no-print flex h-7 w-6 items-center justify-center text-zinc-600 hover:bg-stone-100 hover:text-zinc-900 rounded-r-lg sm:w-7"
                >
                  <Plus className="h-3 w-3" />
                </button>
              </div>

              {/* Unit Price */}
              <div className="flex items-center justify-end">
                <label className="relative flex items-center">
                  <span className="pointer-events-none absolute left-1.5 text-[11px] font-semibold text-zinc-400">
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
                    className={`w-14 rounded-lg border py-1 pl-4 pr-1.5 text-right text-xs font-semibold tabular-nums focus:outline-none focus:ring-2 sm:w-16 ${
                      isMissing
                        ? "border-amber-400 bg-white text-amber-900 ring-1 ring-amber-300 focus:ring-amber-500"
                        : "border-stone-200 bg-white text-zinc-800 focus:border-emerald-500 focus:ring-emerald-200"
                    }`}
                  />
                </label>
              </div>

              {/* Line Total */}
              <div className="text-right text-sm font-bold tabular-nums text-zinc-900">
                {isMissing ? (
                  <span className="text-amber-700">—</span>
                ) : (
                  formatINR(item.line_total)
                )}
              </div>

              {/* Delete */}
              <button
                type="button"
                onClick={() => onDeleteItem(idx)}
                aria-label={`Remove ${item.name}`}
                className="no-print flex h-6 w-6 items-center justify-center rounded-full text-zinc-400 transition-colors hover:bg-red-50 hover:text-red-600"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
