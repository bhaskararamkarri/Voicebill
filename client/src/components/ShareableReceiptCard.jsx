import { forwardRef } from "react";
import { QRCodeSVG } from "qrcode.react";
import { buildUpiUri, formatINR } from "../utils/format.js";

/**
 * Thermal-receipt card always styled dark-ink-on-paper so exported PNGs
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
      className={`w-full max-w-[360px] bg-white p-4 font-sans text-[#1f1b16] sm:p-6 ${className}`}
      style={{ color: "#1f1b16", backgroundColor: "#ffffff" }}
    >
      {/* Store Header */}
      <div className="border-b border-dashed border-[#d4cfc5] pb-3.5 text-center sm:pb-4">
        <p className="text-base font-semibold text-[#1f1b16] sm:text-lg">
          {shopName || "VoiceBill Kirana"}
        </p>
        <div className="mt-1 flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 font-mono text-xs text-[#5e554a]">
          {billNumber && <span>{billNumber}</span>}
          {billNumber && dateLabel && <span>·</span>}
          {dateLabel && <span>{dateLabel}</span>}
        </div>
      </div>

      {/* Itemized Table */}
      <div className="mt-4">
        <div className="grid grid-cols-[minmax(0,1fr)_auto_60px] gap-2 border-b border-[#e5e0d6] pb-2 text-xs text-[#736a5e] sm:grid-cols-[minmax(0,1fr)_auto_68px] sm:gap-3">
          <span>Item</span>
          <span className="text-center">Qty</span>
          <span className="text-right">Amount</span>
        </div>

        <ul className="divide-y divide-[#efebe3]">
          {safeItems.map((item, idx) => (
            <li
              key={`${item.name}-${idx}`}
              className="grid grid-cols-[minmax(0,1fr)_auto_60px] items-baseline gap-2 py-2.5 text-xs sm:grid-cols-[minmax(0,1fr)_auto_68px] sm:gap-3"
            >
              <div className="min-w-0 pr-1">
                <p className="break-words font-medium leading-snug text-[#1f1b16]">
                  {item.display_name || item.name}
                </p>
                {!item.price_missing && (
                  <p className="font-mono text-xs tabular-nums text-[#736a5e]">
                    {formatINR(item.unit_price)}/{item.unit || "pcs"}
                  </p>
                )}
              </div>
              <span className="whitespace-nowrap text-center font-mono text-xs tabular-nums text-[#5e554a]">
                {item.qty} {item.unit || "pcs"}
              </span>
              <span className="text-right font-mono font-medium tabular-nums text-[#1f1b16]">
                {item.price_missing ? "Pending" : formatINR(item.line_total)}
              </span>
            </li>
          ))}
        </ul>
      </div>

      {/* Discount + Grand Total */}
      {discount > 0 && (
        <div className="mt-3 flex items-center justify-between text-xs text-[#1a5c44]">
          <span>Discount</span>
          <span className="font-mono tabular-nums">- {formatINR(discount)}</span>
        </div>
      )}
      <div className="mt-3 flex items-baseline justify-between border-t border-dashed border-[#d4cfc5] pt-4">
        <div>
          <p className="text-xs text-[#5e554a]">Grand total</p>
          <p className="font-mono text-xs tabular-nums text-[#736a5e]">
            {safeItems.length} {safeItems.length === 1 ? "item" : "items"}
          </p>
        </div>
        <p className="font-mono text-2xl font-medium tabular-nums text-[#1f1b16]">
          {formatINR(grandTotal)}
        </p>
      </div>

      {/* Payment QR Block */}
      {grandTotal > 0 && (
        <div className="mt-5 flex flex-col items-center rounded-xl border border-[#e5e0d6] bg-[#faf8f4] p-4 text-center">
          <p className="mb-2 text-xs text-[#5e554a]">Scan to pay</p>
          {useCustomQr ? (
            <img
              src={customQrDataUrl}
              alt="Shop Payment QR"
              className="h-36 w-36 rounded-lg border border-[#e5e0d6] bg-white object-contain p-1.5"
            />
          ) : (
            <div className="rounded-lg border border-[#e5e0d6] bg-white p-2">
              <QRCodeSVG value={upiUri} size={128} level="M" includeMargin={false} />
            </div>
          )}
          <p className="mt-2 font-mono text-xs text-[#5e554a]">
            {useCustomQr ? shopName || "Merchant QR" : upiId || "voicebill@upi"}
          </p>
        </div>
      )}

      {/* Footer */}
      <div className="mt-5 border-t border-dashed border-[#e5e0d6] pt-3 text-center">
        <p className="text-xs text-[#5e554a]">Thank you for visiting</p>
        <p className="mt-0.5 text-xs text-[#736a5e]">VoiceBill</p>
      </div>
    </div>
  );
});

export default ShareableReceiptCard;
