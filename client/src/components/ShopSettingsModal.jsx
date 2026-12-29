import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { QRCodeSVG } from "qrcode.react";
import { Check, QrCode, Store, Trash2, Upload, X } from "lucide-react";
import { cn } from "../lib/utils.js";
import { buildUpiUri } from "../utils/format.js";
import { resizeQrImageToBase64 } from "../utils/receiptImage.js";

const EASE = [0.22, 1, 0.36, 1];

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

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const handleQrUpload = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setUploadError(null);

    if (!["image/png", "image/jpeg", "image/jpg"].includes(file.type)) {
      setUploadError("Upload a PNG or JPG image of your merchant QR code");
      return;
    }

    try {
      const resized = await resizeQrImageToBase64(file, 400);
      setCustomQrDataUrl(resized);
      setQrMode("custom");
    } catch (err) {
      setUploadError(err.message || "Could not process that QR image");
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
      setUploadError(err?.message || "Could not save shop settings");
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
          transition={{ duration: 0.16, ease: EASE }}
          onClick={onClose}
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-night/60 p-4"
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Shop and QR Settings"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 6 }}
            transition={{ duration: 0.2, ease: EASE }}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90vh] w-full max-w-sm overflow-y-auto rounded-2xl border hairline bg-sheet p-6 shadow-popover dark:bg-nightCard dark:shadow-none"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Store className="h-4 w-4 text-inkMuted dark:text-chalkMuted" strokeWidth={1.5} />
                <div>
                  <h2 className="text-base font-medium text-ink dark:text-chalk">
                    Shop and QR settings
                  </h2>
                  <p className="text-xs text-inkMuted dark:text-chalkMuted">
                    Stored locally in this browser
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close settings"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-inkMuted transition-colors duration-150 hover:bg-well hover:text-ink dark:text-chalkMuted dark:hover:bg-nightWell dark:hover:text-chalk"
              >
                <X className="h-4 w-4" strokeWidth={1.5} />
              </button>
            </div>

            {/* Shop Name */}
            <div className="mt-5">
              <label
                htmlFor="shop-name-input"
                className="block text-xs text-inkMuted dark:text-chalkMuted"
              >
                Shop name
              </label>
              <input
                id="shop-name-input"
                type="text"
                value={shopName}
                onChange={(e) => setShopName(e.target.value)}
                placeholder="Sri Lakshmi Kirana"
                className="mt-1.5 h-10 w-full rounded-lg border hairline bg-paper px-3 text-sm text-ink focus:bg-sheet dark:bg-night dark:text-chalk"
              />
            </div>

            {/* QR Mode */}
            <div className="mt-4">
              <label className="block text-xs text-inkMuted dark:text-chalkMuted">
                Payment QR mode
              </label>
              <div className="mt-1.5 grid grid-cols-2 gap-1 rounded-lg border hairline bg-well/60 p-1 dark:bg-nightWell/60">
                <button
                  type="button"
                  onClick={() => setQrMode("custom")}
                  className={cn(
                    "flex h-9 items-center justify-center gap-1.5 rounded-md text-xs font-medium transition-colors duration-150",
                    qrMode === "custom"
                      ? "bg-sheet text-ink shadow-sm dark:bg-nightCard dark:text-chalk"
                      : "text-inkMuted hover:text-ink dark:text-chalkMuted dark:hover:text-chalk"
                  )}
                >
                  <Upload className="h-4 w-4" strokeWidth={1.5} />
                  QR photo
                </button>

                <button
                  type="button"
                  onClick={() => setQrMode("upi")}
                  className={cn(
                    "flex h-9 items-center justify-center gap-1.5 rounded-md text-xs font-medium transition-colors duration-150",
                    qrMode === "upi"
                      ? "bg-sheet text-ink shadow-sm dark:bg-nightCard dark:text-chalk"
                      : "text-inkMuted hover:text-ink dark:text-chalkMuted dark:hover:text-chalk"
                  )}
                >
                  <QrCode className="h-4 w-4" strokeWidth={1.5} />
                  UPI ID
                </button>
              </div>
            </div>

            {/* Mode A: Custom QR Photo */}
            {qrMode === "custom" && (
              <div className="mt-4 rounded-xl border border-dashed hairline-strong bg-paper/70 p-4 text-center dark:bg-night/60">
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
                        setUploadError("Saved QR image could not load. Upload it again");
                      }}
                      className="h-40 w-40 rounded-lg border hairline bg-white object-contain p-2"
                    />
                    <div className="mt-3 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => fileRef.current?.click()}
                        className="h-8 rounded-lg border hairline bg-sheet px-3 text-xs font-medium text-ink hover:bg-well dark:bg-nightCard dark:text-chalk dark:hover:bg-nightWell"
                      >
                        Change photo
                      </button>
                      <button
                        type="button"
                        onClick={() => setCustomQrDataUrl("")}
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs text-negative hover:bg-negative/10"
                      >
                        <Trash2 className="h-4 w-4" strokeWidth={1.5} />
                        Remove
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="py-4">
                    <p className="text-xs text-inkMuted dark:text-chalkMuted">
                      PhonePe, GPay, or Paytm merchant QR (PNG or JPG)
                    </p>
                    <button
                      type="button"
                      onClick={() => fileRef.current?.click()}
                      className="mt-3 inline-flex h-9 items-center gap-2 rounded-lg bg-accent px-4 text-xs font-medium text-sheet hover:bg-accentHover dark:bg-chalk dark:text-night"
                    >
                      <Upload className="h-4 w-4" strokeWidth={1.5} />
                      Choose image
                    </button>
                  </div>
                )}

                {uploadError && (
                  <p className="mt-2 text-xs text-negative">{uploadError}</p>
                )}
              </div>
            )}

            {/* Mode B: Dynamic UPI ID */}
            {qrMode === "upi" && (
              <div className="mt-4">
                <label
                  htmlFor="upi-id-input"
                  className="block text-xs text-inkMuted dark:text-chalkMuted"
                >
                  UPI ID
                </label>
                <input
                  id="upi-id-input"
                  type="text"
                  value={upiId}
                  onChange={(e) => setUpiId(e.target.value)}
                  placeholder="yourshop@okaxis"
                  className="mt-1.5 h-10 w-full rounded-lg border hairline bg-paper px-3 font-mono text-xs text-ink focus:bg-sheet dark:bg-night dark:text-chalk"
                />
                <div className="mt-3 flex flex-col items-center rounded-xl border hairline bg-white p-4">
                  <QRCodeSVG
                    value={buildUpiUri({ upiId, grandTotal: 100, storeName: shopName })}
                    size={120}
                    level="M"
                  />
                  <p className="mt-2 text-xs text-inkMuted">
                    Sample ₹100 preview
                  </p>
                </div>
                {uploadError && (
                  <p className="mt-2 text-xs text-negative">{uploadError}</p>
                )}
              </div>
            )}

            <button
              type="button"
              disabled={isSaving}
              onClick={handleSave}
              className="mt-5 flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-accent px-4 text-sm font-medium text-sheet transition-colors duration-150 hover:bg-accentHover active:scale-[0.98] disabled:opacity-60 dark:bg-chalk dark:text-night dark:hover:bg-chalk/90"
            >
              <Check className="h-4 w-4" strokeWidth={1.5} />
              Save settings
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
