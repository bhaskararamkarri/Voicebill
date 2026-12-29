import { toBlob } from "html-to-image";
import { formatINR } from "./format.js";

/**
 * Resizes and compresses an uploaded merchant QR image (PhonePe/GPay/Paytm)
 * to fit within maxSize x maxSize (default 400x400) as a crisp PNG data URL.
 */
export function resizeQrImageToBase64(file, maxSize = 400) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read the selected image file."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Invalid image file. Please upload a PNG or JPG QR photo."));
      img.onload = () => {
        const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Could not initialize image processor in this browser."));
          return;
        }
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        resolve(canvas.toDataURL("image/png", 0.92));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

export async function renderReceiptToPngBlob(element) {
  if (!element) {
    throw new Error("Receipt preview is not ready yet.");
  }
  const baseOptions = {
    pixelRatio: 2,
    backgroundColor: "#ffffff",
    cacheBust: true,
  };
  let blob;
  try {
    blob = await toBlob(element, baseOptions);
  } catch {
    // Fallback without embedded font inlining (avoids cross-origin stylesheet SecurityError)
    blob = await toBlob(element, { ...baseOptions, skipFonts: true });
  }
  if (!blob) {
    throw new Error("Could not generate receipt image.");
  }
  return blob;
}

export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function getReceiptFilename(billNumber = "", date = new Date()) {
  const safeDate =
    date instanceof Date && !Number.isNaN(date.getTime()) ? date : new Date();
  const datePart = safeDate.toISOString().slice(0, 10);
  const safeNum = String(billNumber || "").replace(/[^a-zA-Z0-9_-]/g, "");
  return safeNum ? `VoiceBill-${safeNum}.png` : `VoiceBill-Receipt-${datePart}.png`;
}

/**
 * Shares a receipt PNG on WhatsApp:
 * - Mobile / Web Share API Level 2: directly shares image File.
 * - Desktop fallback: copies PNG to clipboard (if supported), downloads PNG,
 *   and opens https://wa.me/?text=...
 */
export async function shareReceiptImage({
  blob,
  filename,
  grandTotal,
  shopName = "VoiceBill Kirana",
  whatsappText,
}) {
  const file = new File([blob], filename, { type: "image/png" });
  const sharePayload = {
    files: [file],
    title: `${shopName} Receipt`,
    text: `Bill Total: ${formatINR(grandTotal)}`,
  };

  if (
    typeof navigator !== "undefined" &&
    typeof navigator.canShare === "function" &&
    typeof navigator.share === "function" &&
    navigator.canShare({ files: [file] })
  ) {
    try {
      await navigator.share(sharePayload);
      return { mode: "shared", copied: false };
    } catch (err) {
      if (err?.name === "AbortError") {
        return { mode: "cancelled", copied: false };
      }
      // Fall through to desktop fallback if share fails unexpectedly
    }
  }

  let copied = false;
  if (
    typeof navigator !== "undefined" &&
    navigator.clipboard &&
    typeof navigator.clipboard.write === "function" &&
    typeof window !== "undefined" &&
    typeof window.ClipboardItem === "function"
  ) {
    try {
      await navigator.clipboard.write([
        new window.ClipboardItem({ "image/png": blob }),
      ]);
      copied = true;
    } catch {
      copied = false;
    }
  }

  downloadBlob(blob, filename);

  if (whatsappText) {
    window.open(
      `https://wa.me/?text=${encodeURIComponent(whatsappText)}`,
      "_blank",
      "noopener,noreferrer"
    );
  }

  return { mode: "fallback", copied };
}
