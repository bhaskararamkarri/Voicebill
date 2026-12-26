export const LANGUAGE_OPTIONS = [
  { key: "te", code: "te-IN", label: "తెలుగు", name: "Telugu" },
  { key: "en", code: "en-IN", label: "English", name: "English" },
  { key: "hi", code: "hi-IN", label: "हिन्दी", name: "Hindi" },
];

export function roundCurrency(value) {
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) return 0;
  return Math.round((num + Number.EPSILON) * 100) / 100;
}

export function formatINR(amount) {
  const value = roundCurrency(amount);
  const hasDecimals = !Number.isInteger(value);
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(value);
}

export function formatTimer(seconds) {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = String(Math.floor(safe / 60)).padStart(2, "0");
  const secs = String(safe % 60).padStart(2, "0");
  return `${mins}:${secs}`;
}

export function computeBillTotals(items) {
  const normalized = items.map((item) => {
    const qty = roundCurrency(item.qty);
    const unitPrice = roundCurrency(item.unit_price);
    const priceMissing = Boolean(item.price_missing) || unitPrice <= 0;
    const lineTotal = priceMissing ? 0 : roundCurrency(qty * unitPrice);
    return {
      ...item,
      qty,
      unit_price: unitPrice,
      price_missing: priceMissing,
      line_total: lineTotal,
    };
  });

  const grandTotal = roundCurrency(
    normalized.reduce((sum, item) => sum + item.line_total, 0)
  );
  const missingPriceCount = normalized.filter((item) => item.price_missing).length;

  return { items: normalized, grandTotal, missingPriceCount };
}

export function createBase64AudioUrl(base64, mime = "audio/wav") {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  const blob = new Blob([bytes], { type: mime });
  return URL.createObjectURL(blob);
}
