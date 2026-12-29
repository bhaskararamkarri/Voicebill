import { forwardRef } from "react";
import { QRCodeSVG } from "qrcode.react";
import { buildUpiUri, formatINR } from "../utils/format.js";

/**
 * Clean thermal-receipt card always styled black-on-white so exported PNGs
 * and printouts stay crisp regardless of Light/Dark mode.
 */
const ShareableReceiptCard = forwardRef(function ShareableReceiptCard(
  {
    shopName = "VoiceBill Kirana",
    billNumber = "",
    createdAt,
    items = [],
    discount = 0,
    grandTotal = 0,
    qrMode = "upi",
    upiId = "voicebill@upi",
    customQrDataUrl = "",
    className = "",
  },
  ref
) {
  const dateObj = createdAt ? new Date(createdAt) : new Date();
  const dateLabel = Number.isNaN(dateObj.getTime())
    ? ""
    : dateObj.toLocaleString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });

  const safeItems = Array.isArray(items) ? items.filter(Boolean) : [];
  const useCustomQr = qrMode === "custom" && Boolean(customQrDataUrl);
  const upiUri = buildUpiUri({ upiId, grandTotal, storeName: shopName });

  return (
    <div
      ref={ref}
      className={`w-[360px] bg-white p-5 font-sans text-zinc-900 ${className}`}
      style={{ color: "#18181b", backgroundColor: "#ffffff" }}
    >
      {/* Store Header */}
      <div className="border-b-2 border-dashed border-zinc-300 pb-3 text-center">
        <p className="text-lg font-extrabold tracking-tight text-zinc-900">
          {shopName || "VoiceBill Kirana"}
        </p>
        <div className="mt-1 flex items-center justify-center gap-2 text-[11px] font-medium text-zinc-500">
          {billNumber && <span>#{billNumber}</span>}
          {billNumber && dateLabel && <span>•</span>}
          {dateLabel && <span>{dateLabel}</span>}
        </div>
      </div>

      {/* Itemized Table */}
      <div className="mt-3">
        <div className="grid grid-cols-[1fr_auto_auto] gap-2 border-b border-dashed border-zinc-300 pb-1.5 text-[10px] font-bold uppercase tracking-wider text-zinc-500">
          <span>Item</span>
          <span className="text-center">Qty</span>
          <span className="w-16 text-right">Amount</span>
        </div>

        <ul className="divide-y divide-dashed divide-zinc-200">
          {safeItems.map((item, idx) => (
            <li
              key={`${item.name}-${idx}`}
              className="grid grid-cols-[1fr_auto_auto] items-baseline gap-2 py-2 text-xs"
            >
              <div className="min-w-0 pr-1">
                <p className="break-words font-semibold leading-snug text-zinc-900">
                  {item.display_name || item.name}
                </p>
                {!item.price_missing && (
                  <p className="text-[10px] text-zinc-500 tabular-nums">
                    {formatINR(item.unit_price)} / {item.unit || "pcs"}
                  </p>
                )}
              </div>
              <span className="whitespace-nowrap text-center text-[11px] font-semibold tabular-nums text-zinc-700">
                {item.qty} {item.unit || "pcs"}
              </span>
              <span className="w-16 text-right font-bold tabular-nums text-zinc-900">
                {item.price_missing ? "Pending" : formatINR(item.line_total)}
              </span>
            </li>
          ))}
        </ul>
      </div>

      {/* Discount + Grand Total */}
      {discount > 0 && (
        <div className="mt-2 flex items-center justify-between text-xs font-semibold text-emerald-700">
          <span>Discount</span>
          <span className="tabular-nums">- {formatINR(discount)}</span>
        </div>
      )}
      <div className="mt-3 flex items-baseline justify-between border-t-2 border-dashed border-zinc-300 pt-3">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">
            Grand Total
          </p>
          <p className="text-[11px] text-zinc-500">
            {items.length} {items.length === 1 ? "item" : "items"}
          </p>
        </div>
        <p className="text-2xl font-extrabold tabular-nums text-zinc-900">
          {formatINR(grandTotal)}
        </p>
      </div>

      {/* Payment QR Block */}
      {grandTotal > 0 && (
        <div className="mt-4 flex flex-col items-center rounded-xl border border-zinc-200 bg-zinc-50/70 p-3 text-center">
          <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-zinc-600">
            Scan to Pay
          </p>
          {useCustomQr ? (
            <img
              src={customQrDataUrl}
              alt="Shop Payment QR"
              className="h-36 w-36 rounded-lg border border-zinc-200 bg-white object-contain p-1"
            />
          ) : (
            <div className="rounded-lg border border-zinc-200 bg-white p-2">
              <QRCodeSVG value={upiUri} size={128} level="M" includeMargin={false} />
            </div>
          )}
          <p className="mt-2 text-[11px] font-semibold text-zinc-700">
            {useCustomQr ? shopName || "Merchant QR" : upiId || "voicebill@upi"}
          </p>
        </div>
      )}

      {/* Footer */}
      <div className="mt-4 border-t border-dashed border-zinc-200 pt-2.5 text-center">
        <p className="text-[11px] font-medium text-zinc-600">
          Thank you for shopping with us!
        </p>
        <p className="mt-0.5 text-[10px] font-semibold text-zinc-400">
          Powered by VoiceBill
        </p>
      </div>
    </div>
  );
});

export default ShareableReceiptCard;
