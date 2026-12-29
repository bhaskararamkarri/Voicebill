export const LANGUAGE_OPTIONS = [
  { key: "en", code: "en-IN", label: "English", name: "English" },
  { key: "te", code: "te-IN", label: "తెలుగు", name: "Telugu" },
  { key: "hi", code: "hi-IN", label: "हिन्दी", name: "Hindi" },
  { key: "ta", code: "ta-IN", label: "தமிழ்", name: "Tamil" },
  { key: "kn", code: "kn-IN", label: "ಕನ್ನಡ", name: "Kannada" },
  { key: "ml", code: "ml-IN", label: "മലയാളം", name: "Malayalam" },
  { key: "bn", code: "bn-IN", label: "বাংলা", name: "Bengali" },
  { key: "mr", code: "mr-IN", label: "मराठी", name: "Marathi" },
  { key: "gu", code: "gu-IN", label: "ગુજરાતી", name: "Gujarati" },
  { key: "pa", code: "pa-IN", label: "ਪੰਜਾਬੀ", name: "Punjabi" },
  { key: "od", code: "od-IN", label: "ଓଡ଼ିଆ", name: "Odia" },
];

export function getLanguageOption(key) {
  return (
    LANGUAGE_OPTIONS.find((opt) => opt.key === key) || LANGUAGE_OPTIONS[0]
  );
}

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
  const safeList = Array.isArray(items) ? items : [];
  const normalized = safeList
    .filter((item) => item && typeof item === "object")
    .map((item) => {
      const qty = roundCurrency(item.qty);
      const unitPrice = roundCurrency(item.unit_price);
      const priceMissing = Boolean(item.price_missing) || unitPrice <= 0;
      const lineTotal = priceMissing ? 0 : roundCurrency(qty * unitPrice);
      return {
        ...item,
        name: String(item.name || "Item"),
        unit: String(item.unit || "pcs"),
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

export function buildUpiUri({ upiId = "voicebill@upi", grandTotal = 0, storeName = "VoiceBill Kirana" } = {}) {
  const cleanId = String(upiId || "voicebill@upi").trim() || "voicebill@upi";
  const cleanStore = String(storeName || "VoiceBill Kirana").trim() || "VoiceBill Kirana";
  const amount = roundCurrency(grandTotal).toFixed(2);
  const params = new URLSearchParams({
    pa: cleanId,
    pn: cleanStore,
    am: amount,
    cu: "INR",
  });
  return `upi://pay?${params.toString()}`;
}

export function getMonthKey(dateInput = new Date()) {
  const parsed = dateInput instanceof Date ? dateInput : new Date(dateInput);
  const d = Number.isNaN(parsed.getTime()) ? new Date() : parsed;
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

export function formatMonthLabel(monthKey) {
  if (!monthKey || monthKey === "all") return "All Months";
  const [y, m] = String(monthKey).split("-").map(Number);
  if (!Number.isFinite(y) || !Number.isFinite(m) || m < 1 || m > 12) {
    return String(monthKey);
  }
  const d = new Date(y, m - 1, 1);
  return d.toLocaleDateString("en-IN", { month: "long", year: "numeric" });
}

export function buildWhatsAppReceiptText({
  items = [],
  grandTotal = 0,
  storeName = "VoiceBill Kirana",
  billNumber = "",
} = {}) {
  const safeItems = Array.isArray(items) ? items : [];
  const lines = [`*${storeName || "VoiceBill Kirana"}*`];
  if (billNumber) lines.push(`Bill #: ${billNumber}`);
  lines.push(`------------------------`);

  for (const item of safeItems) {
    if (!item || typeof item !== "object") continue;
    const label = item.display_name || item.name || "Item";
    const priceText = item.price_missing ? "Price pending" : formatINR(item.line_total);
    lines.push(`${label} (${item.qty} ${item.unit || "pcs"}) — ${priceText}`);
  }

  lines.push(`------------------------`);
  lines.push(`*Grand Total: ${formatINR(grandTotal)}*`);
  lines.push(`Thank you for shopping with us!`);
  return lines.join("\n");
}

function getTodayKey() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

const DAILY_SALES_KEY = "voicebill-daily-sales";
const CUSTOM_CATALOG_KEY = "voicebill-custom-catalog";
const UPI_ID_KEY = "voicebill-upi-id";

export function loadDailySales() {
  const today = getTodayKey();
  try {
    const raw = localStorage.getItem(DAILY_SALES_KEY);
    if (!raw) return { date: today, bills: 0, total: 0 };
    const parsed = JSON.parse(raw);
    if (parsed?.date !== today) {
      return { date: today, bills: 0, total: 0 };
    }
    return {
      date: today,
      bills: Math.max(0, Number(parsed.bills) || 0),
      total: roundCurrency(parsed.total),
    };
  } catch {
    return { date: today, bills: 0, total: 0 };
  }
}

export function recordCompletedSale(amount) {
  const current = loadDailySales();
  const next = {
    date: current.date,
    bills: current.bills + 1,
    total: roundCurrency(current.total + roundCurrency(amount)),
  };
  try {
    localStorage.setItem(DAILY_SALES_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
  return next;
}

export function loadCustomCatalog() {
  try {
    const raw = localStorage.getItem(CUSTOM_CATALOG_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item) =>
        item &&
        typeof item === "object" &&
        typeof item.name === "string" &&
        item.name.trim().length > 0 &&
        Number.isFinite(Number(item.unit_price)) &&
        Number(item.unit_price) >= 0
    );
  } catch {
    return [];
  }
}

export function saveCustomCatalog(items) {
  try {
    localStorage.setItem(CUSTOM_CATALOG_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage errors
  }
}

export function loadUpiId() {
  try {
    return localStorage.getItem(UPI_ID_KEY) || "voicebill@upi";
  } catch {
    return "voicebill@upi";
  }
}

export function saveUpiId(upiId) {
  try {
    localStorage.setItem(UPI_ID_KEY, String(upiId || "").trim() || "voicebill@upi");
  } catch {
    // Ignore storage errors
  }
}
