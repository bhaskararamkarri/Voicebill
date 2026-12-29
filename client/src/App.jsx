import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { QRCodeSVG } from "qrcode.react";
import {
  ArrowUpRight,
  Check,
  Download,
  Loader2,
  MessageCircle,
  Printer,
  QrCode,
  Volume2,
} from "lucide-react";
import Header from "./components/Header.jsx";
import MicButton from "./components/MicButton.jsx";
import StatusIsland from "./components/kokonut/StatusIsland.jsx";
import ReceiptTable from "./components/ReceiptTable.jsx";
import CatalogDrawer from "./components/CatalogDrawer.jsx";
import UpiQrModal from "./components/UpiQrModal.jsx";
import ShopSettingsModal from "./components/ShopSettingsModal.jsx";
import BillHistoryDrawer from "./components/BillHistoryDrawer.jsx";
import ShareableReceiptCard from "./components/ShareableReceiptCard.jsx";
import {
  DEFAULT_SHOP_SETTINGS,
  createBillId,
  deleteBill,
  generateBillNumber,
  getAllBills,
  loadShopSettings,
  markBillPaid,
  saveBill,
  saveShopSettings,
} from "./utils/billStorage.js";
import {
  buildUpiUri,
  buildWhatsAppReceiptText,
  computeBillTotals,
  createBase64AudioUrl,
  formatINR,
  loadCustomCatalog,
  loadDailySales,
  recordCompletedSale,
  saveCustomCatalog,
} from "./utils/format.js";
import {
  downloadBlob,
  getReceiptFilename,
  renderReceiptToPngBlob,
  shareReceiptImage,
} from "./utils/receiptImage.js";

const API_BASE = (import.meta.env.VITE_API_URL || "").replace(/\/+$/, "");
const EASE = [0.22, 1, 0.36, 1];

const DEMO_ORDERS = [
  {
    id: "te",
    code: "TE",
    label: "Telugu grocery order",
    language: "te",
    transcript: "2 kg sona masoori rice, 1 liter sunflower oil, 2 packets milk, 1 kg toor dal",
  },
  {
    id: "hi",
    code: "HI",
    label: "Hindi pantry order",
    language: "hi",
    transcript: "दो किलो प्याज, एक किलो टमाटर, एक पैकेट चाय पत्ती, आधा किलो चीनी",
  },
  {
    id: "veg",
    code: "MX",
    label: "Mixed vegetable list",
    language: "te",
    transcript: "ఉల్లిపాయలు kg, టమోటా, వంకాయ, బెండకాయ, carrot, cabbage",
  },
];

let nextRowId = 1;
const withRowIds = (items) =>
  (Array.isArray(items) ? items : [])
    .filter((item) => item && typeof item === "object")
    .map((item) => ({
      ...item,
      name: String(item.name || "Item"),
      unit: String(item.unit || "pcs"),
      id: item.id ?? `row-${nextRowId++}`,
      was_missing: Boolean(item.was_missing ?? item.price_missing),
    }));

function getInitialTheme() {
  try {
    return localStorage.getItem("voicebill-theme") === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
}

export default function App() {
  const [theme, setTheme] = useState(getInitialTheme);
  const [language, setLanguage] = useState("te");
  const [baseCatalog, setBaseCatalog] = useState([]);
  const [customCatalog, setCustomCatalog] = useState(loadCustomCatalog);
  const [dailySales, setDailySales] = useState(loadDailySales);

  const [shopSettings, setShopSettings] = useState(DEFAULT_SHOP_SETTINGS);
  const [savedBills, setSavedBills] = useState([]);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [upiModalOpen, setUpiModalOpen] = useState(false);
  const [toast, setToast] = useState(null);
  const [isExportingImage, setIsExportingImage] = useState(false);

  const [activeBillMeta, setActiveBillMeta] = useState(() => ({
    id: "",
    billNumber: "",
    createdAt: "",
  }));

  const [items, setItems] = useState([]);
  const [discount, setDiscount] = useState(0);
  const [modifyMode, setModifyMode] = useState(false);
  const [paymentStatus, setPaymentStatus] = useState("paid");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [transcript, setTranscript] = useState("");
  const [detectedLanguage, setDetectedLanguage] = useState(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isTranscribingChunk, setIsTranscribingChunk] = useState(false);
  const [recordingState, setRecordingState] = useState({
    isRecording: false,
    elapsed: 0,
  });
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [error, setError] = useState(null);
  const [warning, setWarning] = useState(null);
  const [lastBillFailed, setLastBillFailed] = useState(false);

  const [showTranslation, setShowTranslation] = useState(false);
  const [isTranslating, setIsTranslating] = useState(false);
  const [translatedNames, setTranslatedNames] = useState({ lang: null, map: {} });

  const [cachedAudio, setCachedAudio] = useState(null);
  const audioRef = useRef(null);
  const audioUrlRef = useRef(null);
  const shareCardRef = useRef(null);
  const toastTimerRef = useRef(null);

  const chunkQueueRef = useRef([]);
  const isTranscribingRef = useRef(false);
  const transcriptPartsRef = useRef([]);
  const detectedLangRef = useRef(null);
  const chunkCountRef = useRef(0);
  const sessionErrorRef = useRef(null);
  const waitingForFinalRef = useRef(false);
  const sessionIdRef = useRef(0);
  const languageRef = useRef(language);
  const customCatalogRef = useRef(customCatalog);

  useEffect(() => {
    languageRef.current = language;
    // HTML lang uses ISO 639-1 ("or" for Odia); Sarvam API uses "od-IN"
    document.documentElement.lang = language === "od" ? "or" : language || "en";
  }, [language]);

  useEffect(() => {
    customCatalogRef.current = customCatalog;
  }, [customCatalog]);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    try {
      localStorage.setItem("voicebill-theme", theme);
    } catch {
      // Ignore storage failures
    }
  }, [theme]);

  useEffect(() => {
    fetch(`${API_BASE}/api/catalog`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.items) setBaseCatalog(data.items);
      })
      .catch(() => {
        // Non-blocking
      });

    loadShopSettings()
      .then((s) => {
        if (s && typeof s === "object") setShopSettings(s);
      })
      .catch(() => {
        // Keep defaults
      });
    getAllBills()
      .then((rows) => {
        if (Array.isArray(rows)) setSavedBills(rows);
      })
      .catch(() => {
        setSavedBills([]);
      });

    return () => {
      if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
      clearTimeout(toastTimerRef.current);
    };
  }, []);

  const showToast = useCallback((message) => {
    setToast(message);
    clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 3600);
  }, []);

  const mergedCatalog = useMemo(() => {
    const map = new Map();
    for (const item of Array.isArray(baseCatalog) ? baseCatalog : []) {
      if (!item || typeof item.name !== "string" || !item.name.trim()) continue;
      map.set(item.name.toLowerCase().trim(), item);
    }
    for (const custom of Array.isArray(customCatalog) ? customCatalog : []) {
      if (!custom || typeof custom.name !== "string" || !custom.name.trim()) continue;
      const key = custom.name.toLowerCase().trim();
      const existing = map.get(key);
      map.set(key, {
        ...(existing || {}),
        id: custom.id || `custom-${key.replace(/[^a-z0-9]+/g, "-")}`,
        name: custom.name,
        category: existing?.category || "Custom",
        unit: custom.unit || "pcs",
        unit_price: Number(custom.unit_price) || 0,
        aliases: Array.isArray(existing?.aliases) ? existing.aliases : [],
        custom: true,
      });
    }
    return Array.from(map.values());
  }, [baseCatalog, customCatalog]);

  const handleToggleTheme = useCallback(() => {
    setTheme((prev) => (prev === "dark" ? "light" : "dark"));
  }, []);

  const handleMicStateChange = useCallback((next) => {
    setRecordingState(next);
  }, []);

  const handleSaveSettings = async (nextSettings) => {
    try {
      const saved = await saveShopSettings(nextSettings);
      if (saved && typeof saved === "object") {
        setShopSettings(saved);
      }
      showToast("Shop settings saved");
    } catch (err) {
      const message = err?.message || "Could not save shop settings";
      setError(message);
      throw err;
    }
  };

  const handleLanguageChange = (nextLang) => {
    setLanguage(nextLang);
    if (nextLang === "en" || translatedNames.lang !== nextLang) {
      setShowTranslation(false);
    }
  };

  const { items: computedItems, subtotal, grandTotal, missingPriceCount } = useMemo(() => {
    const totals = computeBillTotals(items);
    const enriched = totals.items.map((item) => ({
      ...item,
      display_name:
        showTranslation && translatedNames.lang === language && translatedNames.map[item.name]
          ? translatedNames.map[item.name]
          : item.name,
    }));
    const clampedDiscount = Math.min(Math.max(0, Number(discount) || 0), totals.grandTotal);
    return {
      ...totals,
      items: enriched,
      subtotal: totals.grandTotal,
      grandTotal: Math.max(0, Math.round((totals.grandTotal - clampedDiscount + Number.EPSILON) * 100) / 100),
    };
  }, [items, discount, showTranslation, translatedNames, language]);

  const currentSignature = `${grandTotal}|${language}|${missingPriceCount}`;

  const ensureActiveBillMeta = () => {
    if (activeBillMeta.id && activeBillMeta.billNumber) return activeBillMeta;
    const now = new Date();
    const meta = {
      id: createBillId(),
      billNumber: generateBillNumber(now),
      createdAt: now.toISOString(),
    };
    setActiveBillMeta(meta);
    return meta;
  };

  const persistCurrentBillToHistory = async () => {
    if (computedItems.length === 0) return null;
    const meta = ensureActiveBillMeta();
    try {
      const saved = await saveBill({
        ...meta,
        items: computedItems,
        discount,
        grandTotal,
        language,
        shopName: shopSettings.shopName,
        paymentStatus,
        customerName: paymentStatus === "udhaar" ? customerName : "",
        customerPhone: paymentStatus === "udhaar" ? customerPhone : "",
      });
      setSavedBills(await getAllBills());
      return saved;
    } catch {
      return null;
    }
  };

  const playBase64Audio = async (base64, mime = "audio/wav") => {
    if (!base64) return;
    try {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      if (audioUrlRef.current) {
        URL.revokeObjectURL(audioUrlRef.current);
      }
      const url = createBase64AudioUrl(base64, mime);
      audioUrlRef.current = url;
      const audio = new Audio(url);
      audioRef.current = audio;
      audio.onended = () => setIsSpeaking(false);
      audio.onerror = () => setIsSpeaking(false);
      setIsSpeaking(true);
      await audio.play();
    } catch {
      setIsSpeaking(false);
    }
  };

  const resetChunkSession = () => {
    sessionIdRef.current += 1;
    chunkQueueRef.current = [];
    isTranscribingRef.current = false;
    transcriptPartsRef.current = [];
    detectedLangRef.current = null;
    chunkCountRef.current = 0;
    sessionErrorRef.current = null;
    waitingForFinalRef.current = false;
    setIsTranscribingChunk(false);
  };

  const requestBillFromTranscript = async (combinedTranscript, sessionId, overrideLanguage) => {
    const activeLanguage = overrideLanguage || languageRef.current;
    setIsProcessing(true);
    setError(null);
    setWarning(null);
    setLastBillFailed(false);
    setShowTranslation(false);
    setTranslatedNames({ lang: null, map: {} });

    try {
      const response = await fetch(`${API_BASE}/api/bill-from-transcript`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          transcript: combinedTranscript,
          language: activeLanguage,
          detected_language: detectedLangRef.current || detectedLanguage,
          custom_catalog: customCatalogRef.current,
        }),
      });

      const data = await response.json().catch(() => ({}));
      if (sessionId !== sessionIdRef.current) return;
      if (!response.ok) {
        throw new Error(data.error || "Could not create the bill");
      }

      const nextItems = withRowIds(Array.isArray(data.items) ? data.items : []);
      const totals = computeBillTotals(nextItems);

      setTranscript(data.transcript || combinedTranscript);
      setDetectedLanguage(data.detected_language || detectedLangRef.current || null);
      setItems(totals.items);
      setDiscount(0);
      setModifyMode(false);

      if (totals.items.length > 0 && !activeBillMeta.id) {
        const now = new Date();
        setActiveBillMeta({
          id: createBillId(),
          billNumber: generateBillNumber(now),
          createdAt: now.toISOString(),
        });
      }

      if (totals.items.length === 0) {
        setLastBillFailed(true);
        setWarning("No items extracted — tap Retry to try again");
      }

      if (data.tts_warning) {
        setWarning(data.tts_warning);
      }

      if (data.audio_base64) {
        const signature = `${totals.grandTotal}|${activeLanguage}|${totals.missingPriceCount}`;
        setCachedAudio({
          signature,
          base64: data.audio_base64,
          mime: data.audio_mime || "audio/wav",
        });
        await playBase64Audio(data.audio_base64, data.audio_mime || "audio/wav");
      } else {
        setCachedAudio(null);
      }
    } catch (err) {
      if (sessionId !== sessionIdRef.current) return;
      setLastBillFailed(true);
      setError(err.message || "Could not create your bill");
    } finally {
      if (sessionId === sessionIdRef.current) {
        setIsProcessing(false);
      }
    }
  };

  const requestModifyBill = async (instruction, sessionId) => {
    const activeLanguage = languageRef.current;
    setIsProcessing(true);
    setError(null);
    setWarning(null);

    try {
      const response = await fetch(`${API_BASE}/api/modify-bill`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentItems: computedItems.map((it) => ({
            name: it.name,
            qty: it.qty,
            unit: it.unit,
            unit_price: it.unit_price,
            price_missing: Boolean(it.price_missing),
          })),
          transcript: instruction,
          language: activeLanguage,
          customCatalog: customCatalogRef.current,
        }),
      });

      const data = await response.json().catch(() => ({}));
      if (sessionId !== sessionIdRef.current) return;
      if (!response.ok) {
        throw new Error(data.error || "Could not apply voice edit");
      }

      const nextItems = withRowIds(Array.isArray(data.items) ? data.items : []);
      const nextDiscount = Number(data.discount) || 0;
      setItems(nextItems);
      setDiscount(nextDiscount);
      setTranscript(instruction);
      setModifyMode(false);
      setShowTranslation(false);
      setTranslatedNames({ lang: null, map: {} });
      showToast("Bill updated by voice");

      if (data.tts_warning) setWarning(data.tts_warning);
      if (data.audio_base64) {
        const signature = `${data.grand_total}|${activeLanguage}|${nextItems.filter((i) => i.price_missing).length}`;
        setCachedAudio({
          signature,
          base64: data.audio_base64,
          mime: data.audio_mime || "audio/wav",
        });
        await playBase64Audio(data.audio_base64, data.audio_mime || "audio/wav");
      }
    } catch (err) {
      if (sessionId !== sessionIdRef.current) return;
      setError(err.message || "Could not modify bill by voice");
    } finally {
      if (sessionId === sessionIdRef.current) {
        setIsProcessing(false);
      }
    }
  };

  const handleRunDemoOrder = (demo) => {
    if (!demo?.transcript || isProcessing || recordingState.isRecording) return;
    try {
      resetChunkSession();
      setLanguage(demo.language || "te");
      setTranscript(demo.transcript);
      setDetectedLanguage(`${demo.language || "te"}-IN`);
      requestBillFromTranscript(demo.transcript, sessionIdRef.current, demo.language || "te");
    } catch (err) {
      setError(err?.message || "Could not run sample order");
    }
  };

  const finalizeBillFromTranscript = async (sessionId) => {
    if (sessionId !== sessionIdRef.current) return;
    waitingForFinalRef.current = false;

    const combinedTranscript = transcriptPartsRef.current.join(" ").trim();
    if (chunkCountRef.current === 0) {
      setError("Recording was too short. Hold or tap to speak clearly");
      setIsProcessing(false);
      return;
    }

    if (!combinedTranscript) {
      setError(
        sessionErrorRef.current || "Could not hear speech clearly. Try again closer to the mic"
      );
      setIsProcessing(false);
      return;
    }

    if (modifyMode && items.length > 0) {
      await requestModifyBill(combinedTranscript, sessionId);
      return;
    }

    await requestBillFromTranscript(combinedTranscript, sessionId);
  };

  const handleRetryBill = () => {
    const saved = transcript.trim();
    if (!saved || isProcessing) return;
    requestBillFromTranscript(saved, sessionIdRef.current);
  };

  const drainChunkQueue = async (sessionId) => {
    if (isTranscribingRef.current || sessionId !== sessionIdRef.current) return;
    isTranscribingRef.current = true;

    try {
      while (chunkQueueRef.current.length > 0 && sessionId === sessionIdRef.current) {
        const blob = chunkQueueRef.current.shift();
        setIsTranscribingChunk(true);

        try {
          const formData = new FormData();
          const ext = blob.type.includes("mp4")
            ? "mp4"
            : blob.type.includes("ogg")
            ? "ogg"
            : "webm";
          formData.append("audio", blob, `chunk.${ext}`);

          const response = await fetch(`${API_BASE}/api/transcribe`, {
            method: "POST",
            body: formData,
          });

          const data = await response.json().catch(() => ({}));
          if (sessionId !== sessionIdRef.current) return;

          if (!response.ok) {
            throw new Error(data.error || "Could not transcribe audio chunk");
          }

          const piece = String(data.transcript || "").trim();
          if (piece) {
            transcriptPartsRef.current.push(piece);
            setTranscript(transcriptPartsRef.current.join(" "));
          }
          if (!detectedLangRef.current && data.language_code) {
            detectedLangRef.current = data.language_code;
            setDetectedLanguage(data.language_code);
          }
        } catch (err) {
          if (sessionId !== sessionIdRef.current) return;
          sessionErrorRef.current = err.message || "Could not transcribe speech";
          setWarning(sessionErrorRef.current);
        }
      }
    } finally {
      if (sessionId === sessionIdRef.current) {
        isTranscribingRef.current = false;
        setIsTranscribingChunk(false);
        if (waitingForFinalRef.current && chunkQueueRef.current.length === 0) {
          await finalizeBillFromTranscript(sessionId);
        }
      }
    }
  };

  const handleSessionStart = () => {
    resetChunkSession();
    setTranscript("");
    setDetectedLanguage(null);
    setError(null);
    setWarning(null);
    setLastBillFailed(false);
  };

  const handleAudioChunk = (blob) => {
    const sessionId = sessionIdRef.current;
    chunkCountRef.current += 1;
    chunkQueueRef.current.push(blob);
    drainChunkQueue(sessionId);
  };

  const handleSessionStop = () => {
    const sessionId = sessionIdRef.current;
    waitingForFinalRef.current = true;
    setIsProcessing(true);
    setError(null);

    if (!isTranscribingRef.current && chunkQueueRef.current.length === 0) {
      finalizeBillFromTranscript(sessionId);
    } else {
      drainChunkQueue(sessionId);
    }
  };

  const handleToggleTranslate = async () => {
    if (language === "en" || computedItems.length === 0) return;
    if (showTranslation) {
      setShowTranslation(false);
      return;
    }

    const missingTranslation = computedItems.some(
      (item) => !translatedNames.map[item.name]
    );
    if (translatedNames.lang === language && !missingTranslation) {
      setShowTranslation(true);
      return;
    }

    setIsTranslating(true);
    setError(null);
    try {
      const response = await fetch(`${API_BASE}/api/translate-bill`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: computedItems.map((it) => ({ name: it.name })),
          target_language: language,
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.error || "Could not translate receipt");
      }

      const nextMap = {};
      for (const row of Array.isArray(data.items) ? data.items : []) {
        if (row?.name && row?.translated_name) {
          nextMap[row.name] = row.translated_name;
        }
      }
      setTranslatedNames({ lang: language, map: nextMap });
      setShowTranslation(true);
      if (data.warning) setWarning(data.warning);
    } catch (err) {
      setWarning(err.message || "Translation unavailable");
    } finally {
      setIsTranslating(false);
    }
  };

  const handleReplayVoiceTotal = async () => {
    if (computedItems.length === 0) return;
    setError(null);

    if (cachedAudio && cachedAudio.signature === currentSignature) {
      await playBase64Audio(cachedAudio.base64, cachedAudio.mime);
      return;
    }

    setIsSpeaking(true);
    try {
      const response = await fetch(`${API_BASE}/api/tts`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          grand_total: grandTotal,
          missing_price_count: missingPriceCount,
          language,
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.audio_base64) {
        throw new Error(data.error || "Could not replay voice total");
      }
      setCachedAudio({
        signature: currentSignature,
        base64: data.audio_base64,
        mime: data.audio_mime || "audio/wav",
      });
      setWarning(null);
      await playBase64Audio(data.audio_base64, data.audio_mime || "audio/wav");
    } catch (err) {
      setIsSpeaking(false);
      setError(err.message || "Voice readout failed");
    }
  };

  const handleShareWhatsAppImage = async () => {
    if (computedItems.length === 0) return;
    setIsExportingImage(true);
    try {
      const meta = ensureActiveBillMeta();
      await persistCurrentBillToHistory();
      await new Promise((resolve) => requestAnimationFrame(resolve));

      const blob = await renderReceiptToPngBlob(shareCardRef.current);
      const filename = getReceiptFilename(meta.billNumber);
      const whatsappText = buildWhatsAppReceiptText({
        items: computedItems,
        grandTotal,
        storeName: shopSettings.shopName,
        billNumber: meta.billNumber,
      });

      const result = await shareReceiptImage({
        blob,
        filename,
        grandTotal,
        shopName: shopSettings.shopName,
        whatsappText,
      });

      if (result.mode === "fallback") {
        showToast(
          result.copied
            ? "Receipt copied — paste (Ctrl+V) in WhatsApp"
            : "Receipt saved — attach it in WhatsApp"
        );
      } else if (result.mode === "shared") {
        showToast("Receipt shared");
      }
    } catch (err) {
      showToast(err.message || "Could not generate receipt image");
    } finally {
      setIsExportingImage(false);
    }
  };

  const handleDownloadReceiptImage = async () => {
    if (computedItems.length === 0) return;
    setIsExportingImage(true);
    try {
      const meta = ensureActiveBillMeta();
      await persistCurrentBillToHistory();
      await new Promise((resolve) => requestAnimationFrame(resolve));

      const blob = await renderReceiptToPngBlob(shareCardRef.current);
      const filename = getReceiptFilename(meta.billNumber);
      downloadBlob(blob, filename);
      showToast(`Saved ${filename}`);
    } catch (err) {
      showToast(err.message || "Could not download receipt image");
    } finally {
      setIsExportingImage(false);
    }
  };

  const handlePrintBill = async () => {
    if (computedItems.length === 0) return;
    try {
      await persistCurrentBillToHistory();
      window.print();
    } catch (err) {
      showToast(err?.message || "Could not open print dialog");
    }
  };

  const handleUpdateQty = (idx, nextQty) => {
    setItems((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, qty: nextQty } : item))
    );
  };

  const handleUpdatePrice = (idx, nextPrice) => {
    setItems((prev) =>
      prev.map((item, i) =>
        i === idx
          ? {
              ...item,
              unit_price: nextPrice,
              price_missing: nextPrice <= 0,
            }
          : item
      )
    );
  };

  const handlePriceCommit = (item, price) => {
    const cleanName = String(item?.name || "").trim();
    const cleanPrice = Math.round((Number(price) + Number.EPSILON) * 100) / 100;
    if (!cleanName || !Number.isFinite(cleanPrice) || cleanPrice <= 0) return;

    const key = cleanName.toLowerCase();
    const unit = item.unit || "pcs";

    setCustomCatalog((prev) => {
      const map = new Map();
      for (const entry of Array.isArray(prev) ? prev : []) {
        if (!entry?.name) continue;
        map.set(entry.name.toLowerCase().trim(), entry);
      }
      const existing = map.get(key);
      if (existing && Number(existing.unit_price) === cleanPrice) {
        return prev;
      }
      map.set(key, {
        id: `custom-${key.replace(/[^a-z0-9]+/g, "-")}`,
        name: cleanName,
        unit,
        unit_price: cleanPrice,
        custom: true,
      });
      const next = Array.from(map.values());
      saveCustomCatalog(next);
      return next;
    });

    setItems((prev) =>
      prev.map((row) =>
        row.id === item.id ? { ...row, was_missing: false } : row
      )
    );
    showToast(`Saved ₹${cleanPrice} for ${cleanName}`);
  };

  const handleDeleteItem = (idx) => {
    setItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleQuickAdd = (catalogItem) => {
    if (!catalogItem?.name) return;
    if (!activeBillMeta.id) {
      const now = new Date();
      setActiveBillMeta({
        id: createBillId(),
        billNumber: generateBillNumber(now),
        createdAt: now.toISOString(),
      });
    }
    setItems((prev) => {
      const targetName = catalogItem.name.toLowerCase();
      const existingIdx = prev.findIndex(
        (row) => String(row?.name || "").toLowerCase() === targetName
      );
      if (existingIdx >= 0) {
        return prev.map((row, idx) =>
          idx === existingIdx ? { ...row, qty: (Number(row.qty) || 0) + 1 } : row
        );
      }
      const price = Number(catalogItem.unit_price) || 0;
      return [
        ...prev,
        {
          id: `row-${nextRowId++}`,
          name: catalogItem.name,
          qty: 1,
          unit: catalogItem.unit || "pcs",
          unit_price: price,
          line_total: price,
          price_missing: price <= 0,
        },
      ];
    });
  };

  const handleAddScannedItems = (scannedItems) => {
    const safeList = Array.isArray(scannedItems) ? scannedItems : [];
    setCustomCatalog((prev) => {
      const map = new Map();
      for (const item of Array.isArray(prev) ? prev : []) {
        if (!item?.name) continue;
        map.set(item.name.toLowerCase().trim(), item);
      }
      for (const item of safeList) {
        if (!item?.name) continue;
        const key = String(item.name).toLowerCase().trim();
        if (!key) continue;
        map.set(key, {
          id: `custom-${key.replace(/[^a-z0-9]+/g, "-")}`,
          name: String(item.name).trim(),
          unit: item.unit || "pcs",
          unit_price: Number(item.unit_price) || 0,
          custom: true,
        });
      }
      const next = Array.from(map.values());
      saveCustomCatalog(next);
      return next;
    });
  };

  const handleRemoveCustomItem = (name) => {
    if (!name) return;
    const key = String(name).toLowerCase().trim();
    setCustomCatalog((prev) => {
      const next = (Array.isArray(prev) ? prev : []).filter(
        (item) => String(item?.name || "").toLowerCase().trim() !== key
      );
      saveCustomCatalog(next);
      return next;
    });
  };

  const handleDeleteSavedBill = async (id) => {
    try {
      await deleteBill(id);
      setSavedBills(await getAllBills());
      showToast("Bill deleted");
    } catch (err) {
      showToast(err?.message || "Could not delete bill");
    }
  };

  const handleMarkBillPaid = async (id) => {
    try {
      await markBillPaid(id);
      setSavedBills(await getAllBills());
      showToast("Marked as paid");
    } catch (err) {
      showToast(err?.message || "Could not update bill status");
    }
  };

  const handleCompleteAndNewBill = async () => {
    if (computedItems.length > 0) {
      try {
        await persistCurrentBillToHistory();
        if (grandTotal > 0 && paymentStatus === "paid") {
          setDailySales(recordCompletedSale(grandTotal));
        }
        showToast(
          paymentStatus === "udhaar"
            ? `Saved to udhaar${customerName ? ` (${customerName})` : ""}`
            : "Bill saved"
        );
      } catch (err) {
        setError(err?.message || "Could not save bill");
      }
    }
    resetChunkSession();
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    setItems([]);
    setDiscount(0);
    setModifyMode(false);
    setPaymentStatus("paid");
    setCustomerName("");
    setCustomerPhone("");
    setActiveBillMeta({ id: "", billNumber: "", createdAt: "" });
    setTranscript("");
    setDetectedLanguage(null);
    setCachedAudio(null);
    setShowTranslation(false);
    setTranslatedNames({ lang: null, map: {} });
    setError(null);
    setWarning(null);
    setLastBillFailed(false);
    setIsSpeaking(false);
    setIsProcessing(false);
  };

  const canRetryBill =
    Boolean(transcript.trim()) &&
    !isProcessing &&
    !recordingState.isRecording &&
    (lastBillFailed || computedItems.length === 0);

  const useCustomQr =
    shopSettings.qrMode === "custom" && Boolean(shopSettings.customQrDataUrl);
  const printUpiUri = buildUpiUri({
    upiId: shopSettings.upiId,
    grandTotal,
    storeName: shopSettings.shopName,
  });

  return (
    <div className="min-h-screen bg-paper pb-12 transition-colors duration-150 dark:bg-night">
      <Header
        shopName={shopSettings.shopName}
        language={language}
        onLanguageChange={handleLanguageChange}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        historyCount={savedBills.length}
        onOpenHistory={() => setHistoryOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      <motion.main
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, ease: EASE }}
        className="mx-auto max-w-5xl px-4 py-6 sm:px-6 lg:grid lg:grid-cols-[320px_minmax(0,1fr)] lg:items-start lg:gap-8 lg:py-8"
      >
        {/* Left Counter Rail: Voice Key, Status, Samples, Today's Ledger */}
        <aside className="no-print space-y-4 lg:sticky lg:top-20">
          <div className="rounded-xl border hairline bg-sheet px-5 pb-5 dark:bg-nightCard">
            <MicButton
              isProcessing={isProcessing}
              isTranscribingChunk={isTranscribingChunk}
              modifyMode={modifyMode}
              onSessionStart={handleSessionStart}
              onAudioChunk={handleAudioChunk}
              onSessionStop={handleSessionStop}
              onStateChange={handleMicStateChange}
              onError={setError}
            />

            <StatusIsland
              isRecording={recordingState.isRecording}
              elapsed={recordingState.elapsed}
              isTranscribingChunk={isTranscribingChunk}
              isProcessing={isProcessing}
              transcript={transcript}
              detectedLanguage={detectedLanguage}
              error={error}
              warning={warning}
              canRetryBill={canRetryBill}
              onRetryBill={handleRetryBill}
              onDismissError={() => setError(null)}
              onDismissWarning={() => setWarning(null)}
            />
          </div>

          {/* Sample Orders */}
          {!recordingState.isRecording && !isProcessing && !modifyMode && (
            <div className="rounded-xl border hairline bg-sheet p-4 dark:bg-nightCard">
              <p className="mb-2 text-xs text-inkMuted dark:text-chalkMuted">
                Try a sample order
              </p>
              <div className="divide-y hairline">
                {DEMO_ORDERS.map((demo) => (
                  <button
                    key={demo.id}
                    type="button"
                    onClick={() => handleRunDemoOrder(demo)}
                    className="flex h-10 w-full items-center justify-between gap-3 text-left text-xs transition-colors duration-150 hover:text-accent dark:hover:text-accentDark"
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <span className="w-6 shrink-0 font-mono text-xs text-inkMuted dark:text-chalkMuted">
                        {demo.code}
                      </span>
                      <span className="truncate font-medium text-ink dark:text-chalk">
                        {demo.label}
                      </span>
                    </span>
                    <ArrowUpRight className="h-4 w-4 shrink-0 text-inkMuted dark:text-chalkMuted" strokeWidth={1.5} />
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Today's Ledger Figures */}
          <div className="grid grid-cols-2 divide-x hairline rounded-xl border hairline bg-sheet dark:bg-nightCard">
            <div className="px-4 py-3.5">
              <p className="text-xs text-inkMuted dark:text-chalkMuted">
                Today&apos;s bills
              </p>
              <p className="mt-1 font-mono text-xl font-medium tabular-nums text-ink dark:text-chalk">
                {dailySales.bills}
              </p>
            </div>
            <div className="px-4 py-3.5">
              <p className="text-xs text-inkMuted dark:text-chalkMuted">
                Today&apos;s sales
              </p>
              <p className="mt-1 font-mono text-xl font-medium tabular-nums text-ink dark:text-chalk">
                {formatINR(dailySales.total)}
              </p>
            </div>
          </div>
        </aside>

        {/* Right Primary Workspace: Memo-Pad Receipt Sheet + Catalog */}
        <div className="mt-6 space-y-4 lg:mt-0">
          <section className="print-receipt overflow-hidden rounded-xl border hairline bg-sheet shadow-ledger dark:bg-nightCard dark:shadow-none">
            <div className="receipt-edge h-px w-full no-print" aria-hidden="true" />
            <ReceiptTable
              items={computedItems}
              shopName={shopSettings.shopName}
              billNumber={activeBillMeta.billNumber}
              language={language}
              showTranslation={showTranslation}
              isTranslating={isTranslating}
              modifyMode={modifyMode}
              onToggleModifyMode={() => setModifyMode((prev) => !prev)}
              onToggleTranslate={handleToggleTranslate}
              canRetryBill={canRetryBill}
              onRetryBill={handleRetryBill}
              onUpdateQty={handleUpdateQty}
              onUpdatePrice={handleUpdatePrice}
              onPriceCommit={handlePriceCommit}
              onDeleteItem={handleDeleteItem}
            />

            {/* Totals & Actions */}
            <div className="border-t border-dashed hairline-strong bg-paper/60 px-5 py-5 dark:bg-night/40">
              {discount > 0 && (
                <div className="mb-2 flex items-center justify-between text-xs text-inkSecondary dark:text-chalkSecondary">
                  <span className="font-mono tabular-nums">
                    Subtotal {formatINR(subtotal)}
                  </span>
                  <span className="font-mono tabular-nums text-positive dark:text-positiveDark">
                    Discount - {formatINR(discount)}
                  </span>
                </div>
              )}

              <div className="flex items-end justify-between gap-4">
                <div>
                  <p className="text-xs text-inkMuted dark:text-chalkMuted">
                    Grand total
                  </p>
                  <p className="mt-0.5 font-mono text-xs tabular-nums text-inkSecondary dark:text-chalkSecondary">
                    {computedItems.length}{" "}
                    {computedItems.length === 1 ? "item" : "items"}
                    {missingPriceCount > 0 && (
                      <span className="ml-2 font-sans text-pending dark:text-pendingDark">
                        {missingPriceCount} price needed
                      </span>
                    )}
                  </p>
                </div>
                <p
                  aria-live="polite"
                  className="font-mono text-3xl font-medium leading-none tabular-nums text-ink dark:text-chalk"
                >
                  {formatINR(grandTotal)}
                </p>
              </div>

              {/* Print-only Payment QR */}
              {computedItems.length > 0 && grandTotal > 0 && (
                <div className="print-only mt-5 hidden text-center">
                  <div className="inline-flex flex-col items-center rounded-lg border hairline p-3">
                    <p className="mb-2 text-xs">Scan to pay</p>
                    {useCustomQr ? (
                      <img
                        src={shopSettings.customQrDataUrl}
                        alt="Shop Payment QR"
                        className="h-32 w-32 object-contain"
                      />
                    ) : (
                      <QRCodeSVG value={printUpiUri} size={120} level="M" />
                    )}
                    <p className="mt-2 font-mono text-xs">
                      {useCustomQr ? shopSettings.shopName : shopSettings.upiId}
                    </p>
                  </div>
                  <p className="mt-2 text-xs text-inkMuted">
                    Thank you for visiting · VoiceBill
                  </p>
                </div>
              )}

              {/* Payment Status Toggle */}
              {computedItems.length > 0 && (
                <div className="no-print mt-5 space-y-2 border-t hairline pt-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs text-inkMuted dark:text-chalkMuted">
                      Payment status
                    </span>
                    <div className="flex rounded-lg border hairline bg-well/60 p-0.5 dark:bg-nightWell/60">
                      <button
                        type="button"
                        onClick={() => setPaymentStatus("paid")}
                        className={`h-7 rounded-md px-3 text-xs font-medium transition-colors duration-150 ${
                          paymentStatus === "paid"
                            ? "bg-sheet text-ink shadow-sm dark:bg-nightCard dark:text-chalk"
                            : "text-inkMuted hover:text-ink dark:text-chalkMuted dark:hover:text-chalk"
                        }`}
                      >
                        Paid
                      </button>
                      <button
                        type="button"
                        onClick={() => setPaymentStatus("udhaar")}
                        className={`h-7 rounded-md px-3 text-xs font-medium transition-colors duration-150 ${
                          paymentStatus === "udhaar"
                            ? "bg-sheet text-pending shadow-sm dark:bg-nightCard dark:text-pendingDark"
                            : "text-inkMuted hover:text-ink dark:text-chalkMuted dark:hover:text-chalk"
                        }`}
                      >
                        Udhaar
                      </button>
                    </div>
                  </div>

                  {paymentStatus === "udhaar" && (
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <div>
                        <label htmlFor="udhaar-customer-name" className="sr-only">
                          Customer name
                        </label>
                        <input
                          id="udhaar-customer-name"
                          type="text"
                          value={customerName}
                          onChange={(e) => setCustomerName(e.target.value)}
                          placeholder="Customer name"
                          className="h-9 w-full rounded-lg border border-pending/40 bg-sheet px-3 text-xs text-ink dark:border-pendingDark/40 dark:bg-night dark:text-chalk"
                        />
                      </div>
                      <div>
                        <label htmlFor="udhaar-customer-phone" className="sr-only">
                          Customer phone (optional, 10 digits)
                        </label>
                        <input
                          id="udhaar-customer-phone"
                          type="tel"
                          value={customerPhone}
                          onChange={(e) => setCustomerPhone(e.target.value)}
                          placeholder="10-digit phone (optional)"
                          className="h-9 w-full rounded-lg border border-pending/40 bg-sheet px-3 font-mono text-xs text-ink dark:border-pendingDark/40 dark:bg-night dark:text-chalk"
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Primary Actions */}
              <div className="no-print mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  disabled={computedItems.length === 0 || isSpeaking}
                  onClick={handleReplayVoiceTotal}
                  className="flex h-10 items-center justify-center gap-2 rounded-lg bg-accent px-4 text-xs font-medium text-sheet transition-colors duration-150 hover:bg-accentHover active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-well disabled:text-inkMuted dark:bg-chalk dark:text-night dark:hover:bg-chalk/90 dark:disabled:bg-nightWell dark:disabled:text-chalkMuted"
                  style={
                    computedItems.length > 0 && !isSpeaking
                      ? { boxShadow: "inset 0 1px 0 rgba(255,255,255,0.12)" }
                      : undefined
                  }
                >
                  {isSpeaking ? (
                    <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.5} />
                  ) : (
                    <Volume2 className="h-4 w-4" strokeWidth={1.5} />
                  )}
                  <span>Replay voice total</span>
                </button>

                <button
                  type="button"
                  disabled={computedItems.length === 0 && !transcript && !error}
                  onClick={handleCompleteAndNewBill}
                  className="flex h-10 items-center justify-center gap-2 rounded-lg border hairline-strong bg-sheet px-4 text-xs font-medium text-ink transition-colors duration-150 hover:bg-well active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40 dark:bg-nightCard dark:text-chalk dark:hover:bg-nightWell"
                >
                  <Check className="h-4 w-4 text-inkMuted dark:text-chalkMuted" strokeWidth={1.5} />
                  <span>Complete and new bill</span>
                </button>
              </div>

              {/* Secondary Receipt Actions */}
              <div className="no-print mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                <button
                  type="button"
                  disabled={computedItems.length === 0 || grandTotal <= 0}
                  onClick={() => setUpiModalOpen(true)}
                  className="flex h-9 items-center justify-center gap-1.5 rounded-lg border hairline bg-sheet px-2.5 text-xs font-medium text-inkSecondary transition-colors duration-150 hover:bg-well hover:text-ink disabled:cursor-not-allowed disabled:opacity-40 dark:bg-nightCard dark:text-chalkSecondary dark:hover:bg-nightWell dark:hover:text-chalk"
                >
                  <QrCode className="h-4 w-4 text-inkMuted dark:text-chalkMuted" strokeWidth={1.5} />
                  <span>Show QR</span>
                </button>

                <button
                  type="button"
                  disabled={computedItems.length === 0 || isExportingImage}
                  onClick={handleShareWhatsAppImage}
                  className="flex h-9 items-center justify-center gap-1.5 rounded-lg border hairline bg-sheet px-2.5 text-xs font-medium text-inkSecondary transition-colors duration-150 hover:bg-well hover:text-ink disabled:cursor-not-allowed disabled:opacity-40 dark:bg-nightCard dark:text-chalkSecondary dark:hover:bg-nightWell dark:hover:text-chalk"
                >
                  <MessageCircle className="h-4 w-4 text-inkMuted dark:text-chalkMuted" strokeWidth={1.5} />
                  <span>WhatsApp</span>
                </button>

                <button
                  type="button"
                  disabled={computedItems.length === 0 || isExportingImage}
                  onClick={handleDownloadReceiptImage}
                  className="flex h-9 items-center justify-center gap-1.5 rounded-lg border hairline bg-sheet px-2.5 text-xs font-medium text-inkSecondary transition-colors duration-150 hover:bg-well hover:text-ink disabled:cursor-not-allowed disabled:opacity-40 dark:bg-nightCard dark:text-chalkSecondary dark:hover:bg-nightWell dark:hover:text-chalk"
                >
                  <Download className="h-4 w-4 text-inkMuted dark:text-chalkMuted" strokeWidth={1.5} />
                  <span>Save PNG</span>
                </button>

                <button
                  type="button"
                  disabled={computedItems.length === 0}
                  onClick={handlePrintBill}
                  className="flex h-9 items-center justify-center gap-1.5 rounded-lg border hairline bg-sheet px-2.5 text-xs font-medium text-inkSecondary transition-colors duration-150 hover:bg-well hover:text-ink disabled:cursor-not-allowed disabled:opacity-40 dark:bg-nightCard dark:text-chalkSecondary dark:hover:bg-nightWell dark:hover:text-chalk"
                >
                  <Printer className="h-4 w-4 text-inkMuted dark:text-chalkMuted" strokeWidth={1.5} />
                  <span>Print</span>
                </button>
              </div>
            </div>
          </section>

          <CatalogDrawer
            catalog={mergedCatalog}
            apiBase={API_BASE}
            language={language}
            onQuickAdd={handleQuickAdd}
            onAddScannedItems={handleAddScannedItems}
            onRemoveCustomItem={handleRemoveCustomItem}
          />
        </div>
      </motion.main>

      {/* Off-screen thermal receipt card for PNG capture */}
      <div
        aria-hidden="true"
        className="no-print pointer-events-none fixed -left-[9999px] top-0 w-[360px]"
      >
        <ShareableReceiptCard
          ref={shareCardRef}
          shopName={shopSettings.shopName}
          billNumber={activeBillMeta.billNumber}
          createdAt={activeBillMeta.createdAt || new Date().toISOString()}
          items={computedItems}
          discount={discount}
          grandTotal={grandTotal}
          qrMode={shopSettings.qrMode}
          upiId={shopSettings.upiId}
          customQrDataUrl={shopSettings.customQrDataUrl}
        />
      </div>

      <UpiQrModal
        open={upiModalOpen}
        onClose={() => setUpiModalOpen(false)}
        grandTotal={grandTotal}
        shopSettings={shopSettings}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      <ShopSettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={shopSettings}
        onSave={handleSaveSettings}
      />

      <BillHistoryDrawer
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
        bills={savedBills}
        shopSettings={shopSettings}
        onDeleteBill={handleDeleteSavedBill}
        onMarkPaid={handleMarkBillPaid}
        onToast={showToast}
      />

      <AnimatePresence>
        {toast && (
          <motion.div
            role="status"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.18, ease: EASE }}
            className="no-print fixed bottom-6 left-1/2 z-50 max-w-[calc(100vw-2rem)] -translate-x-1/2 rounded-lg bg-ink px-4 py-2 text-center text-xs font-medium leading-snug text-sheet shadow-popover dark:bg-chalk dark:text-night dark:shadow-none"
          >
            {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
