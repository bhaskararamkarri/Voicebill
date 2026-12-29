import { useEffect } from "react";
import { AnimatePresence, motion } from "motion/react";
import { QRCodeSVG } from "qrcode.react";
import { Settings2, X } from "lucide-react";
import { buildUpiUri, formatINR } from "../utils/format.js";

const EASE = [0.22, 1, 0.36, 1];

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

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="upi-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16, ease: EASE }}
          onClick={onClose}
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-night/60 p-4"
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Shop Payment QR Code"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 6 }}
            transition={{ duration: 0.2, ease: EASE }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xs overflow-hidden rounded-2xl border hairline bg-sheet p-6 shadow-popover dark:bg-nightCard dark:shadow-none"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-base font-medium text-ink dark:text-chalk">
                  Scan to pay
                </h2>
                <p className="text-xs text-inkMuted dark:text-chalkMuted">
                  {shopName}
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close payment QR code"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-inkMuted transition-colors duration-150 hover:bg-well hover:text-ink dark:text-chalkMuted dark:hover:bg-nightWell dark:hover:text-chalk"
              >
                <X className="h-4 w-4" strokeWidth={1.5} />
              </button>
            </div>

            <div className="mt-4 flex flex-col items-center rounded-xl border hairline bg-white p-5">
              {useCustomQr ? (
                <img
                  src={shopSettings.customQrDataUrl}
                  alt={`${shopName} payment QR`}
                  className="h-48 w-48 rounded-lg object-contain"
                />
              ) : (
                <QRCodeSVG value={upiUri} size={184} level="M" includeMargin={false} />
              )}
              <p className="mt-4 font-mono text-2xl font-medium tabular-nums text-ink">
                {formatINR(grandTotal)}
              </p>
              <p className="mt-1 font-mono text-xs text-inkMuted">
                {useCustomQr ? "Merchant QR" : upiId}
              </p>
            </div>

            {onOpenSettings && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenSettings();
                }}
                className="mt-4 flex h-9 w-full items-center justify-center gap-2 rounded-lg border hairline bg-paper text-xs font-medium text-inkSecondary transition-colors duration-150 hover:bg-well hover:text-ink dark:bg-night dark:text-chalkSecondary dark:hover:bg-nightWell dark:hover:text-chalk"
              >
                <Settings2 className="h-4 w-4" strokeWidth={1.5} />
                Edit shop and QR
              </button>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
