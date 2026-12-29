import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { QRCodeSVG } from "qrcode.react";
import {
  CheckCircle2,
  Download,
  Loader2,
  MessageCircle,
  Mic,
  Printer,
  QrCode,
  Sparkles,
  TrendingUp,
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

const DEMO_ORDERS = [
  {
    id: "te",
    label: "Try Telugu Order",
    language: "te",
    transcript: "2 kg sona masoori rice, 1 liter sunflower oil, 2 packets milk, 1 kg toor dal",
  },
  {
    id: "hi",
    label: "Try Hindi Order",
    language: "hi",
    transcript: "दो किलो प्याज, एक किलो टमाटर, एक पैकेट चाय पत्ती, आधा किलो चीनी",
  },
  {
    id: "veg",
    label: "Try Mixed Veg List",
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

  // Zero-database Shop Settings & IndexedDB Bill History
  const [shopSettings, setShopSettings] = useState(DEFAULT_SHOP_SETTINGS);
  const [savedBills, setSavedBills] = useState([]);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [upiModalOpen, setUpiModalOpen] = useState(false);
  const [toast, setToast] = useState(null);
  const [isExportingImage, setIsExportingImage] = useState(false);

  // Active bill metadata (deduplicated across Share/Print/Complete)
  const [activeBillMeta, setActiveBillMeta] = useState(() => ({
    id: "",
    billNumber: "",
    createdAt: "",
  }));

  const [items, setItems] = useState([]);
  const [discount, setDiscount] = useState(0);
  const [modifyMode, setModifyMode] = useState(false);
  const [paymentStatus, setPaymentStatus] = useState("paid"); // "paid" | "udhaar"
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

  // Mayura receipt translation state
  const [showTranslation, setShowTranslation] = useState(false);
  const [isTranslating, setIsTranslating] = useState(false);
  const [translatedNames, setTranslatedNames] = useState({ lang: null, map: {} });

  // Cached TTS audio state so Replay is instant when nothing changed
  const [cachedAudio, setCachedAudio] = useState(null);
  const audioRef = useRef(null);
  const audioUrlRef = useRef(null);
  const shareCardRef = useRef(null);
  const toastTimerRef = useRef(null);

  // Sequential chunk transcription queue for unlimited recording duration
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
    toastTimerRef.current = setTimeout(() => setToast(null), 3800);
  }, []);

  // Merge base catalog.json with scanned custom items (custom overrides matching names)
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
        category: existing?.category || "Scanned Rate Card",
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
      showToast("Shop & QR settings saved!");
    } catch (err) {
      const message = err?.message || "Could not save shop settings.";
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

  // Ensure active bill has a stable ID & Bill # so Share/Print/Complete never duplicate it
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
        throw new Error(data.error || "Could not create the bill. Please tap Retry Bill.");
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
        setWarning("No items were extracted from the transcript. Tap Retry Bill to try again.");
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
      setError(err.message || "Something went wrong while creating your bill.");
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
        throw new Error(data.error || "Could not apply your voice edit.");
      }

      const nextItems = withRowIds(Array.isArray(data.items) ? data.items : []);
      const nextDiscount = Number(data.discount) || 0;
      setItems(nextItems);
      setDiscount(nextDiscount);
      setTranscript(instruction);
      setModifyMode(false);
      setShowTranslation(false);
      setTranslatedNames({ lang: null, map: {} });
      showToast("Bill updated by voice!");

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
      setError(err.message || "Could not modify bill by voice.");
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
      setError(err?.message || "Could not run demo order.");
    }
  };

  const finalizeBillFromTranscript = async (sessionId) => {
    if (sessionId !== sessionIdRef.current) return;
    waitingForFinalRef.current = false;

    const combinedTranscript = transcriptPartsRef.current.join(" ").trim();
    if (chunkCountRef.current === 0) {
      setError("Recording was too short. Tap or hold the mic and speak your items clearly.");
      setIsProcessing(false);
      return;
    }

    if (!combinedTranscript) {
      setError(
        sessionErrorRef.current ||
          "Could not hear any speech clearly. Please tap the mic and speak a bit closer."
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
            throw new Error(data.error || "Could not transcribe an audio chunk.");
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
          sessionErrorRef.current = err.message || "Could not transcribe speech.";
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
        throw new Error(data.error || "Could not translate receipt right now.");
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
      setWarning(err.message || "Translation unavailable. Showing original names.");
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
        throw new Error(data.error || "Could not replay voice total.");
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
      setError(err.message || "Voice readout failed. Please try again.");
    }
  };

  const handleShareWhatsAppImage = async () => {
    if (computedItems.length === 0) return;
    setIsExportingImage(true);
    try {
      const meta = ensureActiveBillMeta();
      await persistCurrentBillToHistory();
      // Wait one frame so React flushes billNumber into off-screen card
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
            ? "Receipt image saved & copied — paste (Ctrl+V) in WhatsApp!"
            : "Receipt image saved — attach it in WhatsApp!"
        );
      } else if (result.mode === "shared") {
        showToast("Receipt image shared!");
      }
    } catch (err) {
      showToast(err.message || "Could not generate receipt image.");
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
      showToast(err.message || "Could not download receipt image.");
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
      showToast(err?.message || "Could not open print dialog.");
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

  // Smart Price Memory: auto-learn unlisted item prices entered manually by shopkeeper
  const handlePriceCommit = (item, price) => {
    const cleanName = String(item?.name || "").trim();
    const cleanPrice = Math.round((Number(price) + Number.EPSILON) * 100) / 100;
    if (!cleanName || !Number.isFinite(cleanPrice) || cleanPrice <= 0) return;

    const key = cleanName.toLowerCase();
    const unit = item.unit || "pcs";

    setCustomCatalog((prev) => {
      const map = new Map();
      for (const entry of prev) {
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

    // Clear was_missing flag on the row so re-focusing doesn't re-toast unnecessarily
    setItems((prev) =>
      prev.map((row) =>
        row.id === item.id ? { ...row, was_missing: false } : row
      )
    );
    showToast(`Saved ₹${cleanPrice} for ${cleanName} to your store catalog`);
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
      showToast("Bill deleted from history.");
    } catch (err) {
      showToast(err?.message || "Could not delete bill from history.");
    }
  };

  const handleMarkBillPaid = async (id) => {
    try {
      await markBillPaid(id);
      setSavedBills(await getAllBills());
      showToast("Marked as Paid!");
    } catch (err) {
      showToast(err?.message || "Could not update bill status.");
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
            ? `Saved to Udhaar Khata${customerName ? ` (${customerName})` : ""}!`
            : "Bill saved to history!"
        );
      } catch (err) {
        setError(err?.message || "Could not save bill to local history.");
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
    <div className="ambient-dots min-h-screen bg-paper pb-12 transition-colors duration-200 dark:bg-zinc-950">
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

      <main className="mx-auto max-w-2xl px-4 sm:px-5">
        {/* Hero Voice Control */}
        <MicButton
          isProcessing={isProcessing}
          isTranscribingChunk={isTranscribingChunk}
          onSessionStart={handleSessionStart}
          onAudioChunk={handleAudioChunk}
          onSessionStop={handleSessionStop}
          onStateChange={handleMicStateChange}
          onError={setError}
        />

        {/* Modify-by-Voice active indicator */}
        {modifyMode && !recordingState.isRecording && !isProcessing && (
          <div className="no-print mb-2 flex justify-center">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-3 py-1 text-[11px] font-bold text-amber-800 dark:border-amber-500/40 dark:bg-amber-950/50 dark:text-amber-200">
              <Mic className="h-3 w-3" />
              Modify mode active — speak edits (e.g. &ldquo;remove milk&rdquo;, &ldquo;make rice 3 kg&rdquo;)
            </span>
          </div>
        )}

        {/* One-Click "Try Demo" Chips for Judges without a Mic */}
        {!recordingState.isRecording && !isProcessing && !modifyMode && (
          <div className="no-print mb-3 flex flex-wrap items-center justify-center gap-1.5">
            {DEMO_ORDERS.map((demo) => (
              <motion.button
                key={demo.id}
                type="button"
                whileTap={{ scale: 0.96 }}
                onClick={() => handleRunDemoOrder(demo)}
                className="inline-flex items-center gap-1 rounded-full border border-stone-200/90 bg-white/90 px-3 py-1 text-[11px] font-semibold text-zinc-700 shadow-sm transition-colors hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-800 dark:border-zinc-800 dark:bg-zinc-900/90 dark:text-zinc-300 dark:hover:border-emerald-500/40 dark:hover:bg-emerald-950/40 dark:hover:text-emerald-300"
              >
                <Sparkles className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                <span>{demo.label}</span>
              </motion.button>
            ))}
          </div>
        )}

        {/* Kokonut UI Dynamic Status Island */}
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

        {/* Subtle Today's Sales Counter */}
        <div className="no-print mb-3 flex justify-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-stone-200/80 bg-white/80 px-3 py-1 text-[11px] font-semibold text-zinc-600 backdrop-blur dark:border-zinc-800 dark:bg-zinc-900/75 dark:text-zinc-300">
            <TrendingUp className="h-3 w-3 text-emerald-700 dark:text-emerald-400" />
            <span>Today&apos;s Bills: {dailySales.bills}</span>
            <span className="text-stone-300 dark:text-zinc-700">|</span>
            <span className="tabular-nums text-zinc-900 dark:text-zinc-100">
              Total Sales: {formatINR(dailySales.total)}
            </span>
          </div>
        </div>

        {/* Kokonut-Styled Single-Column Receipt Card */}
        <section className="print-receipt overflow-hidden rounded-2xl border border-stone-200/90 bg-white shadow-card transition-colors duration-200 dark:border-zinc-800 dark:bg-zinc-900 dark:shadow-card-dark">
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

          {/* Grand Total & Action Footer */}
          <div className="border-t-2 border-dashed border-stone-300/90 bg-stone-50/75 px-4 py-4 transition-colors dark:border-zinc-800 dark:bg-zinc-950/60 sm:px-5">
            {discount > 0 && (
              <div className="mb-2 flex items-center justify-between text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                <span>Subtotal {formatINR(subtotal)} − Discount</span>
                <span className="tabular-nums">- {formatINR(discount)}</span>
              </div>
            )}
            <div className="flex items-end justify-between gap-4">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  Grand Total
                </p>
                <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                  {computedItems.length}{" "}
                  {computedItems.length === 1 ? "item" : "items"}
                  {missingPriceCount > 0 && (
                    <span className="ml-1.5 font-semibold text-amber-700 dark:text-amber-400">
                      · {missingPriceCount} price needed
                    </span>
                  )}
                </p>
              </div>
              <motion.p
                key={grandTotal}
                initial={{ scale: 0.96, opacity: 0.8 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ duration: 0.16 }}
                className="text-3xl font-extrabold tracking-tight tabular-nums text-zinc-900 dark:text-zinc-50"
              >
                {formatINR(grandTotal)}
              </motion.p>
            </div>

            {/* Print-only Payment QR Block */}
            {computedItems.length > 0 && grandTotal > 0 && (
              <div className="print-only mt-4 hidden text-center">
                <div className="inline-flex flex-col items-center rounded-xl border border-zinc-300 p-3">
                  <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider">
                    Scan to Pay
                  </p>
                  {useCustomQr ? (
                    <img
                      src={shopSettings.customQrDataUrl}
                      alt="Shop Payment QR"
                      className="h-32 w-32 object-contain"
                    />
                  ) : (
                    <QRCodeSVG value={printUpiUri} size={120} level="M" />
                  )}
                  <p className="mt-1.5 text-[11px] font-semibold">
                    {useCustomQr ? shopSettings.shopName : shopSettings.upiId}
                  </p>
                </div>
                <p className="mt-2 text-[10px] text-zinc-500">
                  Thank you for shopping! • Powered by VoiceBill
                </p>
              </div>
            )}

            {/* Paid / Udhaar Toggle & Inline Customer Fields */}
            {computedItems.length > 0 && (
              <div className="no-print mt-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                    Payment Status
                  </span>
                  <div className="flex rounded-full border border-stone-200 bg-white p-0.5 dark:border-zinc-700 dark:bg-zinc-900">
                    <button
                      type="button"
                      onClick={() => setPaymentStatus("paid")}
                      className={`rounded-full px-3 py-1 text-[11px] font-bold transition-colors ${
                        paymentStatus === "paid"
                          ? "bg-emerald-700 text-white dark:bg-emerald-600"
                          : "text-zinc-500 hover:text-zinc-800 dark:text-zinc-400"
                      }`}
                    >
                      Paid
                    </button>
                    <button
                      type="button"
                      onClick={() => setPaymentStatus("udhaar")}
                      className={`rounded-full px-3 py-1 text-[11px] font-bold transition-colors ${
                        paymentStatus === "udhaar"
                          ? "bg-amber-500 text-white"
                          : "text-zinc-500 hover:text-amber-700 dark:text-zinc-400"
                      }`}
                    >
                      Udhaar
                    </button>
                  </div>
                </div>

                {paymentStatus === "udhaar" && (
                  <div className="grid grid-cols-1 gap-2 rounded-xl border border-amber-200 bg-amber-50/70 p-2.5 dark:border-amber-500/30 dark:bg-amber-950/25 sm:grid-cols-2">
                    <input
                      type="text"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="Customer Name"
                      className="rounded-lg border border-amber-300 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-900 focus:border-amber-500 focus:outline-none dark:border-amber-500/40 dark:bg-zinc-950 dark:text-zinc-100"
                    />
                    <input
                      type="tel"
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="Phone (optional, 10-digit)"
                      className="rounded-lg border border-amber-300 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-900 focus:border-amber-500 focus:outline-none dark:border-amber-500/40 dark:bg-zinc-950 dark:text-zinc-100"
                    />
                  </div>
                )}
              </div>
            )}

            {/* Primary Row: Replay Voice Total + Complete & New Bill */}
            <div className="no-print mt-3 grid grid-cols-2 gap-2">
              <motion.button
                type="button"
                whileTap={{ scale: 0.97 }}
                disabled={computedItems.length === 0 || isSpeaking}
                onClick={handleReplayVoiceTotal}
                className="flex items-center justify-center gap-1.5 rounded-xl bg-emerald-700 px-3 py-2.5 text-xs font-bold text-white shadow-sm transition-colors hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-45 dark:bg-emerald-600 dark:hover:bg-emerald-500 sm:text-sm"
              >
                {isSpeaking ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Volume2 className="h-4 w-4" />
                )}
                <span>Replay Voice Total</span>
              </motion.button>

              <motion.button
                type="button"
                whileTap={{ scale: 0.97 }}
                disabled={computedItems.length === 0 && !transcript && !error}
                onClick={handleCompleteAndNewBill}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-xs font-bold text-zinc-800 transition-colors hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-800 disabled:cursor-not-allowed disabled:opacity-45 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:border-emerald-500/40 dark:hover:bg-emerald-950/40 dark:hover:text-emerald-300 sm:text-sm"
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>Complete &amp; New Bill</span>
              </motion.button>
            </div>

            {/* Secondary Row: Show QR + Share on WhatsApp + Download Image + Print */}
            <div className="no-print mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
              <motion.button
                type="button"
                whileTap={{ scale: 0.97 }}
                disabled={computedItems.length === 0 || grandTotal <= 0}
                onClick={() => setUpiModalOpen(true)}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-stone-200 bg-white px-2.5 py-2 text-xs font-semibold text-zinc-700 transition-colors hover:bg-stone-100 disabled:cursor-not-allowed disabled:opacity-45 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                <QrCode className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
                <span>Show QR</span>
              </motion.button>

              <motion.button
                type="button"
                whileTap={{ scale: 0.97 }}
                disabled={computedItems.length === 0 || isExportingImage}
                onClick={handleShareWhatsAppImage}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-stone-200 bg-white px-2.5 py-2 text-xs font-semibold text-zinc-700 transition-colors hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-800 disabled:cursor-not-allowed disabled:opacity-45 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:border-emerald-500/40 dark:hover:bg-emerald-950/40"
              >
                <MessageCircle className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>WhatsApp</span>
              </motion.button>

              <motion.button
                type="button"
                whileTap={{ scale: 0.97 }}
                disabled={computedItems.length === 0 || isExportingImage}
                onClick={handleDownloadReceiptImage}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-stone-200 bg-white px-2.5 py-2 text-xs font-semibold text-zinc-700 transition-colors hover:bg-stone-100 disabled:cursor-not-allowed disabled:opacity-45 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Save PNG</span>
              </motion.button>

              <motion.button
                type="button"
                whileTap={{ scale: 0.97 }}
                disabled={computedItems.length === 0}
                onClick={handlePrintBill}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-stone-200 bg-white px-2.5 py-2 text-xs font-semibold text-zinc-700 transition-colors hover:bg-stone-100 disabled:cursor-not-allowed disabled:opacity-45 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                <Printer className="h-3.5 w-3.5" />
                <span>Print</span>
              </motion.button>
            </div>
          </div>
        </section>

        {/* Collapsible Store Price List Drawer with Document AI Scanner */}
        <CatalogDrawer
          catalog={mergedCatalog}
          apiBase={API_BASE}
          language={language}
          onQuickAdd={handleQuickAdd}
          onAddScannedItems={handleAddScannedItems}
          onRemoveCustomItem={handleRemoveCustomItem}
        />
      </main>

      {/* Off-screen always-light thermal receipt card for html-to-image PNG capture */}
      <div
        aria-hidden="true"
        className="no-print pointer-events-none fixed -left-[9999px] top-0"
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

      {/* Modals & Drawers */}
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

      {/* Toast Notification */}
      <AnimatePresence>
        {toast && (
          <motion.div
            role="status"
            initial={{ opacity: 0, y: 20, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            className="no-print fixed bottom-5 left-1/2 z-50 -translate-x-1/2 whitespace-nowrap rounded-full bg-zinc-900 px-4 py-2 text-xs font-semibold text-white shadow-xl dark:bg-emerald-600"
          >
            {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
