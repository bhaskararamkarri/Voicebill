import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Loader2,
  Printer,
  RotateCcw,
  Volume2,
} from "lucide-react";
import Header from "./components/Header.jsx";
import MicButton from "./components/MicButton.jsx";
import ReceiptTable from "./components/ReceiptTable.jsx";
import CatalogDrawer from "./components/CatalogDrawer.jsx";
import {
  computeBillTotals,
  createBase64AudioUrl,
  formatINR,
} from "./utils/format.js";

const API_BASE = (import.meta.env.VITE_API_URL || "").replace(/\/+$/, "");

let nextRowId = 1;
const withRowIds = (items) =>
  items.map((item) => ({ ...item, id: item.id ?? `row-${nextRowId++}` }));

export default function App() {
  const [language, setLanguage] = useState("te");
  const [catalog, setCatalog] = useState([]);
  const [items, setItems] = useState([]);
  const [transcript, setTranscript] = useState("");
  const [detectedLanguage, setDetectedLanguage] = useState(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isTranscribingChunk, setIsTranscribingChunk] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [error, setError] = useState(null);
  const [warning, setWarning] = useState(null);

  // Cached TTS audio state so Replay is instant when nothing changed
  const [cachedAudio, setCachedAudio] = useState(null); // { signature, base64, mime }
  const audioRef = useRef(null);
  const audioUrlRef = useRef(null);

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

  useEffect(() => {
    languageRef.current = language;
  }, [language]);

  useEffect(() => {
    fetch(`${API_BASE}/api/catalog`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.items) setCatalog(data.items);
      })
      .catch(() => {
        // Non-blocking; catalog drawer simply stays empty until backend is up
      });

    return () => {
      if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
    };
  }, []);

  const { items: computedItems, grandTotal, missingPriceCount } = useMemo(
    () => computeBillTotals(items),
    [items]
  );

  const currentSignature = `${grandTotal}|${language}|${missingPriceCount}`;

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
      // Browser autoplay policies can block immediate playback; Replay button still works.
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

    const activeLanguage = languageRef.current;

    try {
      const response = await fetch(`${API_BASE}/api/bill-from-transcript`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          transcript: combinedTranscript,
          language: activeLanguage,
          detected_language: detectedLangRef.current,
        }),
      });

      const data = await response.json().catch(() => ({}));
      if (sessionId !== sessionIdRef.current) return;
      if (!response.ok) {
        throw new Error(data.error || "Could not create the bill. Please try again.");
      }

      const nextItems = withRowIds(Array.isArray(data.items) ? data.items : []);
      const totals = computeBillTotals(nextItems);

      setTranscript(data.transcript || combinedTranscript);
      setDetectedLanguage(data.detected_language || detectedLangRef.current || null);
      setItems(totals.items);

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
      setError(err.message || "Something went wrong while creating your bill.");
    } finally {
      if (sessionId === sessionIdRef.current) {
        setIsProcessing(false);
      }
    }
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

  const handleDeleteItem = (idx) => {
    setItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleQuickAdd = (catalogItem) => {
    setItems((prev) => {
      const existingIdx = prev.findIndex(
        (row) => row.name.toLowerCase() === catalogItem.name.toLowerCase()
      );
      if (existingIdx >= 0) {
        return prev.map((row, idx) =>
          idx === existingIdx ? { ...row, qty: row.qty + 1 } : row
        );
      }
      return [
        ...prev,
        {
          id: `row-${nextRowId++}`,
          name: catalogItem.name,
          qty: 1,
          unit: catalogItem.unit,
          unit_price: catalogItem.unit_price,
          line_total: catalogItem.unit_price,
          price_missing: false,
        },
      ];
    });
  };

  const handleNewBill = () => {
    resetChunkSession();
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    setItems([]);
    setTranscript("");
    setDetectedLanguage(null);
    setCachedAudio(null);
    setError(null);
    setWarning(null);
    setIsSpeaking(false);
    setIsProcessing(false);
  };

  return (
    <div className="min-h-screen bg-paper pb-10">
      <Header language={language} onLanguageChange={setLanguage} />

      <main className="mx-auto max-w-2xl px-4 pt-2 sm:px-5">
        {/* Hero Mic Action */}
        <MicButton
          isProcessing={isProcessing}
          isTranscribingChunk={isTranscribingChunk}
          onSessionStart={handleSessionStart}
          onAudioChunk={handleAudioChunk}
          onSessionStop={handleSessionStop}
          onError={setError}
        />

        {/* Live Transcript Pill */}
        {(transcript || isTranscribingChunk) && (
          <div className="no-print mb-4 flex justify-center">
            <div className="inline-flex max-w-full items-start gap-2 rounded-2xl border border-emerald-200 bg-white px-4 py-2 text-xs font-medium text-zinc-700 shadow-sm">
              {isTranscribingChunk && (
                <span className="mt-1.5 h-2 w-2 shrink-0 animate-pulse rounded-full bg-emerald-600" />
              )}
              {detectedLanguage && (
                <span className="mt-0.5 shrink-0 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-800">
                  {detectedLanguage}
                </span>
              )}
              <span className="break-words leading-relaxed">
                {transcript ? <>&ldquo;{transcript}&rdquo;</> : "Listening & transcribing..."}
              </span>
            </div>
          </div>
        )}

        {/* Error / Warning Banners */}
        {error && (
          <div
            role="alert"
            className="no-print mb-4 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-800"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
            <span>{error}</span>
          </div>
        )}

        {warning && !error && (
          <div className="no-print mb-4 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-800">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <span>{warning}</span>
          </div>
        )}

        {/* Receipt Bill Card */}
        <section className="print-receipt overflow-hidden rounded-2xl border border-stone-200/90 bg-white shadow-receipt">
          <ReceiptTable
            items={computedItems}
            onUpdateQty={handleUpdateQty}
            onUpdatePrice={handleUpdatePrice}
            onDeleteItem={handleDeleteItem}
          />

          {/* Grand Total & Action Footer */}
          <div className="border-t-2 border-dashed border-stone-300 bg-stone-50/70 px-4 py-4 sm:px-5">
            <div className="flex items-end justify-between gap-4">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                  Grand Total
                </p>
                <p className="text-xs font-medium text-zinc-500">
                  {computedItems.length}{" "}
                  {computedItems.length === 1 ? "item" : "items"}
                  {missingPriceCount > 0 && (
                    <span className="ml-1.5 font-semibold text-amber-700">
                      · {missingPriceCount} price needed
                    </span>
                  )}
                </p>
              </div>
              <p className="text-3xl font-extrabold tracking-tight tabular-nums text-zinc-900">
                {formatINR(grandTotal)}
              </p>
            </div>

            <div className="no-print mt-4 grid grid-cols-3 gap-2">
              <button
                type="button"
                disabled={computedItems.length === 0 || isSpeaking}
                onClick={handleReplayVoiceTotal}
                className="flex items-center justify-center gap-1.5 rounded-xl bg-emerald-700 px-3 py-2.5 text-xs font-bold text-white shadow-sm transition-all hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-45 sm:text-sm"
              >
                {isSpeaking ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Volume2 className="h-4 w-4" />
                )}
                <span className="truncate sm:hidden">Replay</span>
                <span className="hidden truncate sm:inline">Replay Voice Total</span>
              </button>

              <button
                type="button"
                disabled={computedItems.length === 0}
                onClick={() => window.print()}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-xs font-bold text-zinc-800 transition-colors hover:bg-stone-100 disabled:cursor-not-allowed disabled:opacity-45 sm:text-sm"
              >
                <Printer className="h-4 w-4" />
                <span className="sm:hidden">Print</span>
                <span className="hidden sm:inline">Print Bill</span>
              </button>

              <button
                type="button"
                disabled={computedItems.length === 0 && !transcript && !error}
                onClick={handleNewBill}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-xs font-bold text-zinc-700 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-700 disabled:cursor-not-allowed disabled:opacity-45 sm:text-sm"
              >
                <RotateCcw className="h-4 w-4" />
                <span>New Bill</span>
              </button>
            </div>
          </div>
        </section>

        {/* Collapsible Store Price List Drawer */}
        <CatalogDrawer catalog={catalog} onQuickAdd={handleQuickAdd} />
      </main>
    </div>
  );
}
