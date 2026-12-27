import { AnimatePresence, motion } from "motion/react";
import { QRCodeSVG } from "qrcode.react";
import { Settings2, X } from "lucide-react";
import { buildUpiUri, formatINR } from "../utils/format.js";

export default function UpiQrModal({
  open,
  onClose,
  grandTotal,
  shopSettings,
  onOpenSettings,
}) {
  const shopName = shopSettings?.shopName || "VoiceBill Kirana";
  const upiId = shopSettings?.upiId || "voicebill@upi";
  const useCustomQr =
    shopSettings?.qrMode === "custom" && Boolean(shopSettings?.customQrDataUrl);
  const upiUri = buildUpiUri({ upiId, grandTotal, storeName: shopName });

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="upi-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/60 p-4 backdrop-blur-sm"
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Shop Payment QR Code"
            initial={{ opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 12 }}
            transition={{ type: "spring", stiffness: 420, damping: 30 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xs overflow-hidden rounded-3xl border border-stone-200 bg-white p-5 shadow-2xl dark:border-zinc-800 dark:bg-zinc-900"
          >
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-extrabold text-zinc-900 dark:text-zinc-50">
                  Scan to Pay
                </h2>
                <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                  {shopName}
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close payment QR code"
                className="flex h-8 w-8 items-center justify-center rounded-full text-zinc-500 transition-colors hover:bg-stone-100 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 flex flex-col items-center rounded-2xl border border-stone-200 bg-white p-4">
              {useCustomQr ? (
                <img
                  src={shopSettings.customQrDataUrl}
                  alt={`${shopName} payment QR`}
                  className="h-48 w-48 rounded-lg object-contain"
                />
              ) : (
                <QRCodeSVG value={upiUri} size={184} level="M" includeMargin={false} />
              )}
              <p className="mt-3 text-2xl font-extrabold tabular-nums text-zinc-900">
                {formatINR(grandTotal)}
              </p>
              <p className="mt-0.5 text-[11px] font-semibold text-zinc-500">
                {useCustomQr ? "Custom Merchant QR" : upiId}
              </p>
            </div>

            {onOpenSettings && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenSettings();
                }}
                className="mt-4 flex w-full items-center justify-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-xs font-semibold text-zinc-700 transition-colors hover:bg-stone-100 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                <Settings2 className="h-3.5 w-3.5" />
                Change Shop Name / QR Photo
              </button>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
