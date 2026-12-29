import "dotenv/config";
import express from "express";
import cors from "cors";
import multer from "multer";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  buildFinalBill,
  buildSummarySpeech,
  mergeCatalogs,
  parseAndBuildModifiedBill,
  parseScannedCatalogItems,
  resolveLanguage,
} from "./billUtils.js";
import {
  SarvamApiError,
  extractBillBatches,
  extractCatalogFromText,
  modifyBillWithLlm,
  parseDocumentImage,
  synthesizeSpeech,
  transcribeAudio,
  translateTexts,
} from "./sarvam.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_CATALOG_PATH = path.resolve(__dirname, "../catalog.json");

export function loadCatalog(catalogPath = DEFAULT_CATALOG_PATH) {
  const raw = fs.readFileSync(catalogPath, "utf8");
  return JSON.parse(raw);
}

const ALLOWED_AUDIO_PREFIXES = ["audio/", "video/webm", "video/mp4", "application/octet-stream"];
const ALLOWED_DOC_MIMES = [
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/tiff",
  "image/x-tiff",
  "application/pdf",
];

function parseCustomCatalogInput(input) {
  if (!input) return [];
  if (Array.isArray(input)) return input;
  if (typeof input === "string") {
    try {
      const parsed = JSON.parse(input);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

export function createApp({
  catalog = loadCatalog(),
  apiKey = process.env.SARVAM_API_KEY,
  fetchFn = fetch,
  allowedOrigin = process.env.FRONTEND_URL || process.env.CLIENT_ORIGIN || "*",
  docPollIntervalMs,
  docMaxPollMs,
} = {}) {
  const app = express();

  const corsOrigin =
    allowedOrigin === "*"
      ? "*"
      : allowedOrigin
          .split(",")
          .map((s) => s.trim().replace(/\/+$/, ""))
          .filter(Boolean);

  app.use(cors({ origin: corsOrigin.length === 0 ? "*" : corsOrigin }));
  app.use(express.json({ limit: "1mb" }));

  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 10 * 1024 * 1024 }, // 10 MB safety limit
    fileFilter: (_req, file, cb) => {
      const mime = String(file.mimetype || "").toLowerCase();
      const allowed = ALLOWED_AUDIO_PREFIXES.some((prefix) => mime.startsWith(prefix));
      if (!allowed) {
        cb(new SarvamApiError("Unsupported file type", {
          stage: "validation",
          status: 400,
          userMessage: "Please upload a valid audio recording (WebM, WAV, MP3, M4A, or OGG).",
        }));
        return;
      }
      cb(null, true);
    },
  });

  const uploadDoc = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 10 * 1024 * 1024 },
    fileFilter: (_req, file, cb) => {
      const mime = String(file.mimetype || "").toLowerCase().split(";")[0].trim();
      if (!ALLOWED_DOC_MIMES.includes(mime)) {
        cb(new SarvamApiError(`Unsupported file format: ${mime}`, {
          stage: "validation",
          status: 400,
          userMessage: "Unsupported file format. Please upload a JPG, PNG, TIFF image or PDF.",
        }));
        return;
      }
      cb(null, true);
    },
  });

  function requireApiKey(res) {
    const key = typeof apiKey === "function" ? apiKey() : apiKey;
    if (!key || !String(key).trim() || String(key).trim() === "your_key_here") {
      res.status(500).json({
        error: "SARVAM_API_KEY is not configured. Copy server/.env.example to server/.env and add your Sarvam API key.",
        stage: "config",
      });
      return null;
    }
    return String(key).trim();
  }

  app.get("/api/health", (_req, res) => {
    const key = typeof apiKey === "function" ? apiKey() : apiKey;
    const configured = Boolean(key && String(key).trim() && String(key).trim() !== "your_key_here");
    res.json({
      ok: true,
      service: "voicebill-server",
      catalog_count: catalog.length,
      has_api_key: configured,
    });
  });

  app.get("/api/catalog", (_req, res) => {
    res.json({ items: catalog });
  });

  async function generateBillFromTranscript({
    transcript,
    language,
    detectedLanguage = null,
    activeCatalog = catalog,
    resolvedKey,
  }) {
    // Call 2: Sarvam 105B LLM (batched compact extraction against active catalog)
    const extractedItems = await extractBillBatches({
      transcript,
      catalog: activeCatalog,
      language: language.key,
      apiKey: resolvedKey,
      fetchFn,
    });

    const bill = buildFinalBill(extractedItems, transcript, language.key);

    // Call 3: Sarvam Bulbul v3 TTS (Read out final bill total)
    // Gracefully return bill JSON even if TTS fails so the shopkeeper isn't blocked.
    let audioBase64 = null;
    let audioMime = "audio/wav";
    let ttsWarning = null;

    try {
      const ttsResult = await synthesizeSpeech({
        text: bill.summary_speech,
        language: language.key,
        apiKey: resolvedKey,
        fetchFn,
      });
      audioBase64 = ttsResult.audio_base64;
      audioMime = ttsResult.audio_mime;
    } catch (ttsErr) {
      ttsWarning =
        ttsErr instanceof SarvamApiError
          ? ttsErr.userMessage
          : "Bill created, but voice readout failed to load.";
    }

    return {
      ...bill,
      detected_language: detectedLanguage,
      tts_language: language.code,
      audio_base64: audioBase64,
      audio_mime: audioBase64 ? audioMime : null,
      tts_warning: ttsWarning,
    };
  }

  // Lightweight chunk transcription endpoint for unlimited recording via 25s chunks
  app.post("/api/transcribe", upload.single("audio"), async (req, res, next) => {
    try {
      const resolvedKey = requireApiKey(res);
      if (!resolvedKey) return;

      if (!req.file || !req.file.buffer || req.file.buffer.length === 0) {
        res.status(400).json({
          error: "No audio chunk received.",
          stage: "validation",
        });
        return;
      }

      const sttResult = await transcribeAudio({
        buffer: req.file.buffer,
        mimetype: req.file.mimetype,
        originalname: req.file.originalname,
        apiKey: resolvedKey,
        allowEmpty: true,
        fetchFn,
      });

      res.json({
        transcript: sttResult.transcript,
        language_code: sttResult.language_code,
      });
    } catch (err) {
      next(err);
    }
  });

  // Generate bill + TTS from accumulated transcript (after final chunk is transcribed)
  app.post("/api/bill-from-transcript", async (req, res, next) => {
    try {
      const resolvedKey = requireApiKey(res);
      if (!resolvedKey) return;

      const transcript = String(req.body?.transcript || "").trim();
      if (!transcript) {
        res.status(400).json({
          error: "Could not hear any speech clearly. Please tap the mic and speak a bit closer.",
          stage: "validation",
        });
        return;
      }

      const language = resolveLanguage(req.body?.language || "en");
      const detectedLanguage = req.body?.detected_language
        ? String(req.body.detected_language).trim()
        : null;
      const activeCatalog = mergeCatalogs(
        catalog,
        parseCustomCatalogInput(req.body?.custom_catalog)
      );

      const payload = await generateBillFromTranscript({
        transcript,
        language,
        detectedLanguage,
        activeCatalog,
        resolvedKey,
      });

      res.json(payload);
    } catch (err) {
      next(err);
    }
  });

  // Voice-based bill editing: apply spoken edits ("remove milk", "make rice 3 kg", "give 20 discount")
  app.post("/api/modify-bill", async (req, res, next) => {
    try {
      const resolvedKey = requireApiKey(res);
      if (!resolvedKey) return;

      const transcript = String(req.body?.transcript || "").trim();
      if (!transcript) {
        res.status(400).json({
          error: "Could not hear your edit instruction. Please tap the mic and try again.",
          stage: "validation",
        });
        return;
      }

      const currentItems = Array.isArray(req.body?.currentItems)
        ? req.body.currentItems
        : [];
      const language = resolveLanguage(req.body?.language || "en");
      const activeCatalog = mergeCatalogs(
        catalog,
        parseCustomCatalogInput(req.body?.customCatalog ?? req.body?.custom_catalog)
      );

      const rawModified = await modifyBillWithLlm({
        currentItems,
        transcript,
        catalog: activeCatalog,
        language: language.key,
        apiKey: resolvedKey,
        fetchFn,
      });

      let modifiedBill;
      try {
        modifiedBill = parseAndBuildModifiedBill(
          rawModified,
          transcript,
          currentItems,
          activeCatalog,
          language.key
        );
      } catch (parseErr) {
        throw new SarvamApiError(parseErr.message, {
          stage: "llm:modify",
          status: 502,
          userMessage: "Could not understand that bill update. Please try speaking again.",
        });
      }

      let audioBase64 = null;
      let audioMime = "audio/wav";
      let ttsWarning = null;

      try {
        const ttsResult = await synthesizeSpeech({
          text: modifiedBill.summary_speech,
          language: language.key,
          apiKey: resolvedKey,
          fetchFn,
        });
        audioBase64 = ttsResult.audio_base64;
        audioMime = ttsResult.audio_mime;
      } catch (ttsErr) {
        ttsWarning =
          ttsErr instanceof SarvamApiError
            ? ttsErr.userMessage
            : "Bill updated, but voice readout failed to load.";
      }

      res.json({
        ...modifiedBill,
        tts_language: language.code,
        audio_base64: audioBase64,
        audio_mime: audioBase64 ? audioMime : null,
        tts_warning: ttsWarning,
      });
    } catch (err) {
      next(err);
    }
  });

  // Full single-request endpoint kept intact for backwards compatibility
  app.post("/api/voice-bill", upload.single("audio"), async (req, res, next) => {
    try {
      const resolvedKey = requireApiKey(res);
      if (!resolvedKey) return;

      if (!req.file || !req.file.buffer || req.file.buffer.length === 0) {
        res.status(400).json({
          error: "No audio recording received. Please hold or tap the mic button and speak your bill.",
          stage: "validation",
        });
        return;
      }

      const language = resolveLanguage(req.body?.language || "en");

      // Call 1: Sarvam Saaras v4 (Speech-to-Text, code-mixed auto-detect)
      const sttResult = await transcribeAudio({
        buffer: req.file.buffer,
        mimetype: req.file.mimetype,
        originalname: req.file.originalname,
        apiKey: resolvedKey,
        fetchFn,
      });

      const activeCatalog = mergeCatalogs(
        catalog,
        parseCustomCatalogInput(req.body?.custom_catalog)
      );

      const payload = await generateBillFromTranscript({
        transcript: sttResult.transcript,
        language,
        detectedLanguage: sttResult.language_code,
        activeCatalog,
        resolvedKey,
      });

      res.json(payload);
    } catch (err) {
      next(err);
    }
  });

  // Translate receipt item names into any of the 10 Indian languages + English (Mayura v1)
  app.post("/api/translate-bill", async (req, res, next) => {
    try {
      const resolvedKey = requireApiKey(res);
      if (!resolvedKey) return;

      const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];
      const targetLang = resolveLanguage(req.body?.target_language || req.body?.language || "en");

      if (rawItems.length === 0) {
        res.json({ items: [], target_language: targetLang.code, translated: true });
        return;
      }

      const names = rawItems.map((item) =>
        typeof item === "string" ? item : String(item?.name || "").trim()
      );

      if (targetLang.code === "en-IN") {
        res.json({
          items: rawItems.map((item, idx) =>
            typeof item === "string"
              ? { name: item, translated_name: names[idx] }
              : { ...item, translated_name: names[idx] }
          ),
          target_language: targetLang.code,
          translated: true,
        });
        return;
      }

      try {
        const translatedNames = await translateTexts({
          texts: names,
          targetLanguage: targetLang.key,
          apiKey: resolvedKey,
          fetchFn,
        });

        res.json({
          items: rawItems.map((item, idx) => {
            const tName = translatedNames[idx] || names[idx];
            return typeof item === "string"
              ? { name: item, translated_name: tName }
              : { ...item, translated_name: tName };
          }),
          target_language: targetLang.code,
          translated: true,
        });
      } catch (err) {
        // Keep English names as a graceful fallback if Mayura fails
        res.json({
          items: rawItems.map((item, idx) =>
            typeof item === "string"
              ? { name: item, translated_name: names[idx] }
              : { ...item, translated_name: names[idx] }
          ),
          target_language: targetLang.code,
          translated: false,
          warning:
            err instanceof SarvamApiError
              ? err.userMessage
              : "Could not translate item names right now. Showing original names.",
        });
      }
    } catch (err) {
      next(err);
    }
  });

  // Scan a rate card / wholesale bill photo with Sarvam Vision (Document AI) + Sarvam 105B
  app.post("/api/scan-catalog", uploadDoc.single("image"), async (req, res, next) => {
    try {
      const resolvedKey = requireApiKey(res);
      if (!resolvedKey) return;

      if (!req.file || !req.file.buffer || req.file.buffer.length === 0) {
        res.status(400).json({
          error: "No image uploaded. Please select a photo of your price list.",
          stage: "validation",
        });
        return;
      }

      const language = resolveLanguage(req.body?.language || "en");

      const ocrText = await parseDocumentImage({
        buffer: req.file.buffer,
        mimetype: req.file.mimetype,
        originalname: req.file.originalname,
        language: language.key,
        apiKey: resolvedKey,
        pollIntervalMs: docPollIntervalMs,
        maxPollMs: docMaxPollMs,
        fetchFn,
      });

      const rawCatalogContent = await extractCatalogFromText({
        text: ocrText,
        apiKey: resolvedKey,
        fetchFn,
      });

      let scannedItems;
      try {
        scannedItems = parseScannedCatalogItems(rawCatalogContent);
      } catch (parseErr) {
        console.error("[VoiceBill][105b] Catalog JSON parse failed:", rawCatalogContent.slice(0, 600));
        throw new SarvamApiError(parseErr.message, {
          stage: "105b",
          status: 502,
          userMessage: "Sarvam 105B could not parse structured prices from the scanned text. Please try a clearer photo.",
        });
      }

      res.json({
        items: scannedItems,
        raw_text_preview: ocrText.slice(0, 500),
      });
    } catch (err) {
      next(err);
    }
  });

  app.post("/api/tts", async (req, res, next) => {
    try {
      const resolvedKey = requireApiKey(res);
      if (!resolvedKey) return;

      const language = resolveLanguage(req.body?.language || "en");
      const rawText = typeof req.body?.text === "string" ? req.body.text.trim() : "";
      const text =
        rawText ||
        buildSummarySpeech(
          Number(req.body?.grand_total) || 0,
          language.key,
          Number(req.body?.missing_price_count) || 0
        );

      const ttsResult = await synthesizeSpeech({
        text,
        language: language.key,
        apiKey: resolvedKey,
        fetchFn,
      });

      res.json({
        summary_speech: text,
        tts_language: language.code,
        audio_base64: ttsResult.audio_base64,
        audio_mime: ttsResult.audio_mime,
      });
    } catch (err) {
      next(err);
    }
  });

  // Centralized human-readable error handler
  app.use((err, _req, res, _next) => {
    if (err instanceof multer.MulterError) {
      if (err.code === "LIMIT_FILE_SIZE") {
        res.status(413).json({
          error: "Recording is too large. Please keep voice clips under 30 seconds.",
          stage: "validation",
        });
        return;
      }
      res.status(400).json({
        error: "Could not read the uploaded audio file. Please try recording again.",
        stage: "validation",
      });
      return;
    }

    if (err instanceof SarvamApiError) {
      res.status(err.status).json({
        error: err.userMessage,
        stage: err.stage,
      });
      return;
    }

    console.error("[VoiceBill Server Error]", err);
    res.status(500).json({
      error: "Something went wrong while processing the bill. Please try again.",
      stage: "server",
    });
  });

  return app;
}

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename);

if (isDirectRun) {
  const PORT = Number(process.env.PORT) || 5000;
  const app = createApp();
  app.listen(PORT, () => {
    console.log(`VoiceBill server listening on http://localhost:${PORT}`);
  });
}
