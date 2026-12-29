import { getMonthKey, roundCurrency } from "./format.js";

const DB_NAME = "voicebill_db";
const DB_VERSION = 1;
const BILLS_STORE = "bills";
const SETTINGS_STORE = "settings";

const SETTINGS_META_KEY = "voicebill-shop-settings-meta";
const BILL_SEQ_KEY = "voicebill-bill-seq";

export const DEFAULT_SHOP_SETTINGS = {
  shopName: "VoiceBill Kirana",
  qrMode: "upi", // "custom" | "upi"
  upiId: "voicebill@upi",
  customQrDataUrl: "",
};

let dbPromise = null;

function openDb() {
  if (typeof indexedDB === "undefined") {
    return Promise.reject(new Error("IndexedDB is not supported in this browser."));
  }
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(BILLS_STORE)) {
        const billStore = db.createObjectStore(BILLS_STORE, { keyPath: "id" });
        billStore.createIndex("monthKey", "monthKey", { unique: false });
        billStore.createIndex("createdAt", "createdAt", { unique: false });
      }
      if (!db.objectStoreNames.contains(SETTINGS_STORE)) {
        db.createObjectStore(SETTINGS_STORE, { keyPath: "key" });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => {
      dbPromise = null;
      reject(request.error || new Error("Failed to open local database."));
    };
  });

  return dbPromise;
}

function runTx(storeName, mode, operation) {
  return openDb().then(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(storeName, mode);
        const store = tx.objectStore(storeName);
        let reqResult;
        try {
          reqResult = operation(store);
        } catch (err) {
          reject(err);
          return;
        }
        tx.oncomplete = () => resolve(reqResult?.result);
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);
      })
  );
}

export function generateBillNumber(date = new Date()) {
  const monthKey = getMonthKey(date).replace("-", "");
  let seq = 1;
  try {
    const raw = localStorage.getItem(BILL_SEQ_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed?.monthKey === monthKey && Number.isFinite(Number(parsed.seq))) {
        seq = Number(parsed.seq) + 1;
      }
    }
    localStorage.setItem(BILL_SEQ_KEY, JSON.stringify({ monthKey, seq }));
  } catch {
    seq = Math.floor(Math.random() * 900) + 100;
  }
  return `VB-${monthKey}-${String(seq).padStart(3, "0")}`;
}

export function createBillId() {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `bill-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function normalizeBillRecord(record) {
  if (!record || typeof record !== "object") return null;
  const parsedDate = record.createdAt ? new Date(record.createdAt) : new Date();
  const safeDate = Number.isNaN(parsedDate.getTime()) ? new Date() : parsedDate;
  const createdAt = safeDate.toISOString();
  const monthKey =
    typeof record.monthKey === "string" && record.monthKey.trim()
      ? record.monthKey.trim()
      : getMonthKey(safeDate);
  const safeItems = (Array.isArray(record.items) ? record.items : [])
    .filter((it) => it && typeof it === "object")
    .map((it) => ({
      name: String(it.name || "Item"),
      display_name: String(it.display_name || it.name || "Item"),
      qty: Number.isFinite(Number(it.qty)) && Number(it.qty) > 0 ? Number(it.qty) : 1,
      unit: String(it.unit || "pcs"),
      unit_price: roundCurrency(it.unit_price),
      line_total: roundCurrency(it.line_total),
      price_missing: Boolean(it.price_missing),
    }));

  return {
    id: record.id || createBillId(),
    billNumber: String(record.billNumber || generateBillNumber(safeDate)),
    createdAt,
    monthKey,
    items: safeItems,
    grandTotal: roundCurrency(record.grandTotal),
    discount: roundCurrency(record.discount || 0),
    language: String(record.language || "en"),
    shopName: String(record.shopName || DEFAULT_SHOP_SETTINGS.shopName),
    paymentStatus: record.paymentStatus === "udhaar" ? "udhaar" : "paid",
    customerName: String(record.customerName || "").trim(),
    customerPhone: String(record.customerPhone || "").replace(/\D/g, "").slice(-10),
  };
}

export async function saveBill(record) {
  const cleanRecord = normalizeBillRecord(record);
  await runTx(BILLS_STORE, "readwrite", (store) => store.put(cleanRecord));
  return cleanRecord;
}

export async function markBillPaid(id) {
  if (!id) return null;
  const existing = await runTx(BILLS_STORE, "readonly", (store) => store.get(id));
  if (!existing) return null;
  const updated = { ...normalizeBillRecord(existing), paymentStatus: "paid" };
  await runTx(BILLS_STORE, "readwrite", (store) => store.put(updated));
  return updated;
}

export async function getAllBills() {
  try {
    const rows = await runTx(BILLS_STORE, "readonly", (store) => store.getAll());
    if (!Array.isArray(rows)) return [];
    return rows
      .map(normalizeBillRecord)
      .filter(Boolean)
      .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  } catch {
    return [];
  }
}

export async function getBillsByMonth(monthKey) {
  if (!monthKey || monthKey === "all") return getAllBills();
  try {
    const rows = await runTx(BILLS_STORE, "readonly", (store) =>
      store.index("monthKey").getAll(monthKey)
    );
    if (!Array.isArray(rows)) return [];
    return rows
      .map(normalizeBillRecord)
      .filter(Boolean)
      .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  } catch {
    return [];
  }
}

export async function deleteBill(id) {
  await runTx(BILLS_STORE, "readwrite", (store) => store.delete(id));
}

export async function getAvailableMonths() {
  const bills = await getAllBills();
  const months = new Set(bills.map((b) => b.monthKey).filter(Boolean));
  return Array.from(months).sort((a, b) => b.localeCompare(a));
}

export async function loadShopSettings() {
  let meta = {};
  try {
    const raw = localStorage.getItem(SETTINGS_META_KEY);
    if (raw) meta = JSON.parse(raw) || {};
  } catch {
    meta = {};
  }

  // Backward compat with previous voicebill-upi-id key
  let legacyUpi = "";
  try {
    legacyUpi = localStorage.getItem("voicebill-upi-id") || "";
  } catch {
    legacyUpi = "";
  }

  const base = {
    shopName: meta.shopName || DEFAULT_SHOP_SETTINGS.shopName,
    qrMode: meta.qrMode === "custom" ? "custom" : "upi",
    upiId: meta.upiId || legacyUpi || DEFAULT_SHOP_SETTINGS.upiId,
    customQrDataUrl: "",
  };

  try {
    const stored = await runTx(SETTINGS_STORE, "readonly", (store) =>
      store.get("shop")
    );
    if (stored?.value && typeof stored.value === "object") {
      return {
        ...base,
        ...stored.value,
      };
    }
  } catch {
    // IndexedDB unavailable; fall back to localStorage metadata
  }

  return base;
}

export async function saveShopSettings(settings) {
  const clean = {
    shopName: String(settings?.shopName || "").trim() || DEFAULT_SHOP_SETTINGS.shopName,
    qrMode: settings?.qrMode === "custom" ? "custom" : "upi",
    upiId: String(settings?.upiId || "").trim() || DEFAULT_SHOP_SETTINGS.upiId,
    customQrDataUrl: String(settings?.customQrDataUrl || ""),
  };

  try {
    localStorage.setItem(
      SETTINGS_META_KEY,
      JSON.stringify({
        shopName: clean.shopName,
        qrMode: clean.qrMode,
        upiId: clean.upiId,
      })
    );
    localStorage.setItem("voicebill-upi-id", clean.upiId);
  } catch {
    // Ignore storage errors
  }

  try {
    await runTx(SETTINGS_STORE, "readwrite", (store) =>
      store.put({ key: "shop", value: clean })
    );
  } catch {
    // Fallback gracefully
  }

  return clean;
}

function escapeCsvCell(value) {
  const str = String(value ?? "");
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportBillsToCsv(bills, monthKey = "all") {
  const header = [
    "Bill Number",
    "Date",
    "Time",
    "Payment Status",
    "Customer Name",
    "Customer Phone",
    "Items Count",
    "Items Summary",
    "Grand Total (INR)",
    "Language",
  ];

  const rows = (Array.isArray(bills) ? bills : []).map((bill) => {
    const parsedDt = bill?.createdAt ? new Date(bill.createdAt) : new Date();
    const dt = Number.isNaN(parsedDt.getTime()) ? new Date() : parsedDt;
    const dateStr = dt.toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
    const timeStr = dt.toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
    });
    const safeItems = Array.isArray(bill?.items) ? bill.items : [];
    const summary = safeItems
      .filter((it) => it && typeof it === "object")
      .map((it) => `${it.name || "Item"} (${it.qty ?? 1} ${it.unit || "pcs"}) = ${it.line_total ?? 0}`)
      .join("; ");
    return [
      bill?.billNumber || "",
      dateStr,
      timeStr,
      bill?.paymentStatus === "udhaar" ? "Udhaar" : "Paid",
      bill?.customerName || "",
      bill?.customerPhone || "",
      safeItems.length,
      summary,
      roundCurrency(bill?.grandTotal).toFixed(2),
      bill?.language || "en",
    ]
      .map(escapeCsvCell)
      .join(",");
  });

  // Prepend UTF-8 BOM so Excel opens Indic scripts & ₹ cleanly
  const csv = "\uFEFF" + [header.map(escapeCsvCell).join(","), ...rows].join("\r\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `VoiceBill-Bills-${monthKey || "all"}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
