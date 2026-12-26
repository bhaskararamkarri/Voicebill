import { AnimatePresence, motion } from "motion/react";
import { QRCodeSVG } from "qrcode.react";
import { X } from "lucide-react";
import { buildUpiUri, formatINR } from "../utils/format.js";

export default function UpiQrModal({
  open,
  onClose,
  grandTotal,
  upiId,
  onChangeUpiId,
}) {
  const upiUri = buildUpiUri({ upiId, grandTotal });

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
            aria-label="UPI Payment QR Code"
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
                  Scan to Pay (UPI)
                </h2>
                <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                  VoiceBill Kirana
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close UPI QR code"
                className="flex h-8 w-8 items-center justify-center rounded-full text-zinc-500 transition-colors hover:bg-stone-100 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 flex flex-col items-center rounded-2xl border border-stone-200 bg-white p-4">
              <QRCodeSVG value={upiUri} size={184} level="M" includeMargin={false} />
              <p className="mt-3 text-2xl font-extrabold tabular-nums text-zinc-900">
                {formatINR(grandTotal)}
              </p>
            </div>

            <div className="mt-4">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                Shop UPI ID (saved locally)
              </label>
              <input
                type="text"
                value={upiId}
                onChange={(e) => onChangeUpiId(e.target.value)}
                placeholder="voicebill@upi"
                className="mt-1.5 w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-xs font-semibold text-zinc-900 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-100 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:border-emerald-500 dark:focus:ring-emerald-500/20"
              />
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
