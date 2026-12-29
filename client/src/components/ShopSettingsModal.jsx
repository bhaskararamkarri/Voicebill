import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { QRCodeSVG } from "qrcode.react";
import { Check, QrCode, Store, Trash2, Upload, X } from "lucide-react";
import { cn } from "../lib/utils.js";
import { buildUpiUri } from "../utils/format.js";
import { resizeQrImageToBase64 } from "../utils/receiptImage.js";

export default function ShopSettingsModal({
  open,
  onClose,
  settings,
  onSave,
}) {
  const [shopName, setShopName] = useState(settings?.shopName || "VoiceBill Kirana");
  const [qrMode, setQrMode] = useState(settings?.qrMode === "custom" ? "custom" : "upi");
  const [upiId, setUpiId] = useState(settings?.upiId || "voicebill@upi");
  const [customQrDataUrl, setCustomQrDataUrl] = useState(settings?.customQrDataUrl || "");
  const [uploadError, setUploadError] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const fileRef = useRef(null);

  useEffect(() => {
    if (open) {
      setShopName(settings?.shopName || "VoiceBill Kirana");
      setQrMode(settings?.qrMode === "custom" ? "custom" : "upi");
      setUpiId(settings?.upiId || "voicebill@upi");
      setCustomQrDataUrl(settings?.customQrDataUrl || "");
      setUploadError(null);
    }
  }, [open, settings]);

  const handleQrUpload = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setUploadError(null);

    if (!["image/png", "image/jpeg", "image/jpg"].includes(file.type)) {
      setUploadError("Please upload a PNG or JPG image of your merchant QR code.");
      return;
    }

    try {
      const resized = await resizeQrImageToBase64(file, 400);
      setCustomQrDataUrl(resized);
      setQrMode("custom");
    } catch (err) {
      setUploadError(err.message || "Could not process that QR image.");
    }
  };

  const handleSave = async () => {
    setIsSaving(true);
    setUploadError(null);
    try {
      await onSave?.({
        shopName: String(shopName || "").trim() || "VoiceBill Kirana",
        qrMode: qrMode === "custom" && customQrDataUrl ? "custom" : "upi",
        upiId: String(upiId || "").trim() || "voicebill@upi",
        customQrDataUrl: customQrDataUrl || "",
      });
      onClose?.();
    } catch (err) {
      setUploadError(err?.message || "Could not save shop settings. Please try again.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="shop-settings-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/60 p-4 backdrop-blur-sm"
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Shop and QR Settings"
            initial={{ opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 12 }}
            transition={{ type: "spring", stiffness: 420, damping: 30 }}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90vh] w-full max-w-sm overflow-y-auto rounded-3xl border border-stone-200 bg-white p-5 shadow-2xl dark:border-zinc-800 dark:bg-zinc-900"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400">
                  <Store className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="text-base font-extrabold text-zinc-900 dark:text-zinc-50">
                    Shop &amp; QR Settings
                  </h2>
                  <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                    Saved privately in this browser
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close settings"
                className="flex h-8 w-8 items-center justify-center rounded-full text-zinc-500 hover:bg-stone-100 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Shop Name */}
            <div className="mt-4">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                Shop Name
              </label>
              <input
                type="text"
                value={shopName}
                onChange={(e) => setShopName(e.target.value)}
                placeholder="e.g., Sri Lakshmi Kirana"
                className="mt-1.5 w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-sm font-semibold text-zinc-900 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-100 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:border-emerald-500 dark:focus:ring-emerald-500/20"
              />
            </div>

            {/* QR Mode Switcher */}
            <div className="mt-4">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                Payment QR Mode
              </label>
              <div className="mt-1.5 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setQrMode("custom")}
                  className={cn(
                    "flex flex-col items-center gap-1 rounded-xl border px-3 py-2.5 text-center transition-colors",
                    qrMode === "custom"
                      ? "border-emerald-500 bg-emerald-50 text-emerald-900 dark:border-emerald-500/60 dark:bg-emerald-500/15 dark:text-emerald-200"
                      : "border-stone-200 bg-stone-50 text-zinc-600 hover:bg-stone-100 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-400"
                  )}
                >
                  <Upload className="h-4 w-4" />
                  <span className="text-xs font-bold">Upload QR Photo</span>
                </button>

                <button
                  type="button"
                  onClick={() => setQrMode("upi")}
                  className={cn(
                    "flex flex-col items-center gap-1 rounded-xl border px-3 py-2.5 text-center transition-colors",
                    qrMode === "upi"
                      ? "border-emerald-500 bg-emerald-50 text-emerald-900 dark:border-emerald-500/60 dark:bg-emerald-500/15 dark:text-emerald-200"
                      : "border-stone-200 bg-stone-50 text-zinc-600 hover:bg-stone-100 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-400"
                  )}
                >
                  <QrCode className="h-4 w-4" />
                  <span className="text-xs font-bold">Dynamic UPI ID</span>
                </button>
              </div>
            </div>

            {/* Mode A: Custom QR Photo */}
            {qrMode === "custom" && (
              <div className="mt-4 rounded-2xl border border-dashed border-stone-300 bg-stone-50/70 p-3 text-center dark:border-zinc-700 dark:bg-zinc-950/60">
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/png,image/jpeg,.png,.jpg,.jpeg"
                  onChange={handleQrUpload}
                  className="hidden"
                />

                {customQrDataUrl ? (
                  <div className="flex flex-col items-center">
                    <img
                      src={customQrDataUrl}
                      alt="Uploaded Merchant QR"
                      onError={() => {
                        setCustomQrDataUrl("");
                        setUploadError("Saved QR image could not be loaded. Please upload it again.");
                      }}
                      className="h-40 w-40 rounded-xl border border-stone-200 bg-white object-contain p-1.5"
                    />
                    <div className="mt-3 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => fileRef.current?.click()}
                        className="rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-xs font-semibold text-zinc-700 hover:bg-stone-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
                      >
                        Change Photo
                      </button>
                      <button
                        type="button"
                        onClick={() => setCustomQrDataUrl("")}
                        className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                      >
                        <Trash2 className="h-3 w-3" />
                        Remove
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="py-4">
                    <p className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                      Upload your PhonePe, GPay, or Paytm QR photo (PNG/JPG)
                    </p>
                    <button
                      type="button"
                      onClick={() => fileRef.current?.click()}
                      className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-800 dark:bg-emerald-600"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      Choose QR Image
                    </button>
                  </div>
                )}

                {uploadError && (
                  <p className="mt-2 text-xs font-medium text-rose-600 dark:text-rose-400">
                    {uploadError}
                  </p>
                )}
              </div>
            )}

            {/* Mode B: Dynamic UPI ID */}
            {qrMode === "upi" && (
              <div className="mt-4">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  UPI ID
                </label>
                <input
                  type="text"
                  value={upiId}
                  onChange={(e) => setUpiId(e.target.value)}
                  placeholder="yourshop@okaxis"
                  className="mt-1.5 w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-xs font-semibold text-zinc-900 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-100 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                />
                <div className="mt-3 flex flex-col items-center rounded-2xl border border-stone-200 bg-white p-3">
                  <QRCodeSVG
                    value={buildUpiUri({ upiId, grandTotal: 100, storeName: shopName })}
                    size={120}
                    level="M"
                  />
                  <p className="mt-1.5 text-[10px] font-medium text-zinc-500">
                    Sample preview (₹100) — live bills encode exact total
                  </p>
                </div>
              </div>
            )}

            <button
              type="button"
              disabled={isSaving}
              onClick={handleSave}
              className="mt-5 flex w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-bold text-white shadow-sm transition-colors hover:bg-emerald-800 disabled:opacity-60 dark:bg-emerald-600 dark:hover:bg-emerald-500"
            >
              <Check className="h-4 w-4" />
              Save Shop &amp; QR Settings
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
