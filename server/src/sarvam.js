import {
  buildExtractionSystemPrompt,
  parseExtractedItems,
  resolveLanguage,
  splitTranscriptIntoBatches,
} from "./billUtils.js";

const SARVAM_BASE_URL = "https://api.sarvam.ai";
const DEFAULT_TIMEOUT_MS = 30000;
const LLM_TIMEOUT_MS = 60000;

export class SarvamApiError extends Error {
  constructor(message, { stage, status = 502, userMessage } = {}) {
    super(message);
    this.name = "SarvamApiError";
    this.stage = stage || "sarvam";
    this.status = status;
    this.userMessage = userMessage || message;
  }
}

function getExtensionForMime(mimetype, originalname) {
  const cleanMime = String(mimetype || "").split(";")[0].trim().toLowerCase();
  const mimeMap = {
    "audio/webm": "webm",
    "audio/wav": "wav",
    "audio/x-wav": "wav",
    "audio/wave": "wav",
    "audio/mpeg": "mp3",
    "audio/mp3": "mp3",
    "audio/mp4": "mp4",
    "audio/x-m4a": "m4a",
    "audio/m4a": "m4a",
    "audio/ogg": "ogg",
    "audio/opus": "ogg",
    "audio/aac": "aac",
    "audio/flac": "flac",
  };
  if (mimeMap[cleanMime]) return mimeMap[cleanMime];
  if (originalname && originalname.includes(".")) {
    return originalname.split(".").pop().toLowerCase().replace(/[^a-z0-9]/g, "") || "webm";
  }
  return "webm";
}

function mapHttpError(status, stageLabel, rawDetail) {
  const detail = rawDetail ? ` (${rawDetail.slice(0, 180)})` : "";
  if (status === 401 || status === 403) {
    return `Invalid or unauthorized Sarvam API key while running ${stageLabel}. Check SARVAM_API_KEY in server/.env.`;
  }
  if (status === 429) {
    return `Sarvam AI rate limit reached during ${stageLabel}. Please wait a few seconds and try again.`;
  }
  if (status === 400) {
    return `Sarvam AI rejected the request during ${stageLabel}${detail}.`;
  }
  return `Sarvam AI service error (${status}) during ${stageLabel}${detail}.`;
}

async function readErrorBody(response) {
  try {
    const text = await response.text();
    try {
      const parsed = JSON.parse(text);
      return (
        parsed?.error?.message ||
        parsed?.detail ||
        parsed?.message ||
        text
      );
    } catch {
      return text;
    }
  } catch {
    return "";
  }
}

async function callSarvam(url, options, { stage, stageLabel, fetchFn = fetch }) {
  let response;
  try {
    response = await fetchFn(url, {
      ...options,
      signal: options.signal ?? AbortSignal.timeout(DEFAULT_TIMEOUT_MS),
    });
  } catch (err) {
    if (err?.name === "TimeoutError" || err?.name === "AbortError") {
      throw new SarvamApiError(`${stageLabel} timed out`, {
        stage,
        status: 504,
        userMessage: `${stageLabel} took too long to respond. Please try again.`,
      });
    }
    throw new SarvamApiError(`${stageLabel} network error: ${err?.message || err}`, {
      stage,
      status: 502,
      userMessage: `Could not reach Sarvam AI during ${stageLabel}. Please check your internet connection.`,
    });
  }

  if (!response.ok) {
    const detail = await readErrorBody(response);
    throw new SarvamApiError(`Sarvam ${stage} HTTP ${response.status}: ${detail}`, {
      stage,
      status: response.status >= 400 && response.status < 500 ? response.status : 502,
      userMessage: mapHttpError(response.status, stageLabel, detail),
    });
  }

  return response.json();
}

/**
 * Call 1: Sarvam Saaras v4 Speech-to-Text
 * Verified endpoint: POST https://api.sarvam.ai/speech-to-text
 */
export async function transcribeAudio({
  buffer,
  mimetype = "audio/webm",
  originalname = "recording.webm",
  apiKey,
  model = process.env.SARVAM_STT_MODEL || "saaras:v4",
  allowEmpty = false,
  fetchFn = fetch,
}) {
  const cleanMime = String(mimetype || "audio/webm").split(";")[0].trim() || "audio/webm";
  const ext = getExtensionForMime(cleanMime, originalname);
  const filename = `order.${ext}`;

  const formData = new FormData();
  formData.append("file", new Blob([buffer], { type: cleanMime }), filename);
  formData.append("model", model);
  formData.append("mode", "codemix");
  formData.append("language_code", "unknown");

  const data = await callSarvam(
    `${SARVAM_BASE_URL}/speech-to-text`,
    {
      method: "POST",
      headers: {
        "api-subscription-key": apiKey,
      },
      body: formData,
    },
    {
      stage: "stt",
      stageLabel: "speech transcription (Saaras)",
      fetchFn,
    }
  );

  const transcript = String(data?.transcript || "").trim();
  if (!transcript && !allowEmpty) {
    throw new SarvamApiError("Empty transcript returned by Saaras", {
      stage: "stt",
      status: 422,
      userMessage: "Could not hear any speech clearly. Please tap the mic and speak a bit closer.",
    });
  }

  return {
    transcript,
    language_code: data?.language_code || null,
    language_probability: data?.language_probability ?? null,
    request_id: data?.request_id || null,
  };
}

/**
 * Call 2: Sarvam 105B Chat Completions (V2)
 * Verified endpoint: POST https://api.sarvam.ai/v2/chat/completions
 */
export async function extractBillItems({
  transcript,
  catalog,
  language = "en",
  apiKey,
  model = process.env.SARVAM_LLM_MODEL || "sarvam-105b-conversations",
  reasoningEffort = null,
  fetchFn = fetch,
}) {
  const payload = {
    model,
    messages: [
      {
        role: "system",
        content: buildExtractionSystemPrompt(catalog, language),
      },
      {
        role: "user",
        content: `List of items to add to bill:\n${transcript}`,
      },
    ],
    temperature: 0.1,
    max_tokens: 4096,
    response_format: { type: "json_object" },
  };

  if (!model.includes("conversations")) {
    payload.reasoning_effort = reasoningEffort;
  }

  const data = await callSarvam(
    `${SARVAM_BASE_URL}/v2/chat/completions`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "api-subscription-key": apiKey,
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(LLM_TIMEOUT_MS),
    },
    {
      stage: "llm",
      stageLabel: "bill item extraction (Sarvam 105B)",
      fetchFn,
    }
  );

  const choice = data?.choices?.[0];
  if (choice?.finish_reason === "length") {
    console.error("[VoiceBill] Sarvam 105B hit max_tokens:", {
      rawLength: String(choice?.message?.content || "").length,
      rawPreview: String(choice?.message?.content || "").slice(0, 500),
    });
    throw new SarvamApiError("Sarvam 105B response hit max_tokens", {
      stage: "llm",
      status: 502,
      userMessage: "The bill list was too long to parse in one pass. Please tap Retry Bill.",
    });
  }

  const content = choice?.message?.content;
  if (!content || typeof content !== "string") {
    console.error("[VoiceBill] Empty Sarvam 105B content:", JSON.stringify(data).slice(0, 500));
    throw new SarvamApiError("Empty content returned by Sarvam 105B", {
      stage: "llm",
      status: 502,
      userMessage: "The AI could not generate the bill items right now. Please tap Retry Bill.",
    });
  }

  return content;
}

/**
 * Automatically batches long transcripts (e.g., 30-100+ items) into groups of <=15 items
 * so Sarvam 105B never drops items or hits output token caps.
 * If a non-empty batch ever unexpectedly returns 0 items, retries once with reasoning_effort="low".
 */
export async function extractBillBatches({
  transcript,
  catalog,
  language = "en",
  apiKey,
  model = process.env.SARVAM_LLM_MODEL || "sarvam-105b-conversations",
  fetchFn = fetch,
}) {
  const batches = splitTranscriptIntoBatches(transcript, 15);
  const allItems = [];

  for (const batchTranscript of batches) {
    let rawContent = await extractBillItems({
      transcript: batchTranscript,
      catalog,
      language,
      apiKey,
      model,
      reasoningEffort: null,
      fetchFn,
    });

    let parsedItems;
    try {
      parsedItems = parseExtractedItems(rawContent, catalog);
    } catch (parseErr) {
      throw new SarvamApiError(parseErr.message, {
        stage: "llm",
        status: 502,
        userMessage: "The AI returned an unreadable bill format. Please tap Retry Bill.",
      });
    }

    // Safety retry if a non-empty batch ever unexpectedly returns 0 items
    if (parsedItems.length === 0 && batchTranscript.trim().length > 0) {
      console.warn("[VoiceBill] Empty items for non-empty batch; retrying with sarvam-105b reasoning_effort=low:", {
        batchTranscript,
        rawContent,
      });
      rawContent = await extractBillItems({
        transcript: batchTranscript,
        catalog,
        language,
        apiKey,
        model: "sarvam-105b",
        reasoningEffort: "low",
        fetchFn,
      });
      try {
        parsedItems = parseExtractedItems(rawContent, catalog);
      } catch (parseErr) {
        throw new SarvamApiError(parseErr.message, {
          stage: "llm",
          status: 502,
          userMessage: "The AI returned an unreadable bill format. Please tap Retry Bill.",
        });
      }
    }

    allItems.push(...parsedItems);
  }

  return allItems;
}

/**
 * Call 3: Sarvam Bulbul v3 Text-to-Speech
 * Verified endpoint: POST https://api.sarvam.ai/text-to-speech
 */
export async function synthesizeSpeech({
  text,
  language = "en",
  apiKey,
  model = process.env.SARVAM_TTS_MODEL || "bulbul:v3",
  speaker = process.env.SARVAM_TTS_SPEAKER || "shubh",
  fetchFn = fetch,
}) {
  const lang = resolveLanguage(language);
  const cleanText = String(text || "").trim().slice(0, 2500);
  if (!cleanText) {
    throw new SarvamApiError("Empty text for TTS", {
      stage: "tts",
      status: 400,
      userMessage: "There is no bill total text to read aloud.",
    });
  }

  const payload = {
    text: cleanText,
    language_code: lang.code,
    model,
    speaker,
    pace: 1.0,
    speech_sample_rate: 22050,
    output_audio_codec: "wav",
  };

  const data = await callSarvam(
    `${SARVAM_BASE_URL}/text-to-speech`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "api-subscription-key": apiKey,
      },
      body: JSON.stringify(payload),
    },
    {
      stage: "tts",
      stageLabel: "voice readout (Bulbul)",
      fetchFn,
    }
  );

  const audioBase64 = Array.isArray(data?.audios) ? data.audios[0] : null;
  if (!audioBase64) {
    throw new SarvamApiError("No audio returned by Bulbul TTS", {
      stage: "tts",
      status: 502,
      userMessage: "Voice readout audio could not be generated.",
    });
  }

  return {
    audio_base64: audioBase64,
    audio_mime: "audio/wav",
    language_code: lang.code,
    request_id: data?.request_id || null,
  };
}
