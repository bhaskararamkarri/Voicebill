import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import AdmZip from "adm-zip";
import { createApp, loadCatalog } from "../src/index.js";

async function startTestServer(options) {
  const app = createApp(options);
  const server = app.listen(0);
  await once(server, "listening");
  const { port } = server.address();
  return {
    url: `http://127.0.0.1:${port}`,
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

function makeJsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function createAudioForm(language = "te") {
  const form = new FormData();
  form.append("audio", new Blob([new Uint8Array([1, 2, 3, 4])], { type: "audio/webm" }), "test.webm");
  form.append("language", language);
  return form;
}

test("GET /api/health and /api/catalog return expected payloads", async () => {
  const catalog = loadCatalog();
  assert.ok(catalog.length >= 25 && catalog.length <= 30, `Expected 25-30 items, got ${catalog.length}`);

  const srv = await startTestServer({ catalog, apiKey: "test-key" });
  try {
    const healthRes = await fetch(`${srv.url}/api/health`);
    assert.equal(healthRes.status, 200);
    const health = await healthRes.json();
    assert.equal(health.ok, true);
    assert.equal(health.has_api_key, true);
    assert.equal(health.catalog_count, catalog.length);

    const catRes = await fetch(`${srv.url}/api/catalog`);
    assert.equal(catRes.status, 200);
    const cat = await catRes.json();
    assert.equal(cat.items.length, catalog.length);
  } finally {
    await srv.close();
  }
});

test("POST /api/voice-bill calls Saaras v4, Sarvam 105B (v2), and Bulbul v3 with verified contracts", async () => {
  const calls = [];
  const mockFetch = async (url, init) => {
    calls.push({ url: String(url), init });

    if (String(url) === "https://api.sarvam.ai/speech-to-text") {
      assert.equal(init.headers["api-subscription-key"], "secret-test-key");
      assert.ok(init.body instanceof FormData);
      assert.equal(init.body.get("model"), "saaras:v4");
      assert.equal(init.body.get("mode"), "codemix");
      assert.equal(init.body.get("language_code"), "unknown");
      return makeJsonResponse({
        request_id: "req-stt-1",
        transcript: "2 kg Sona Masoori rice and 1 unknown biscuit brand",
        language_code: "te-IN",
        language_probability: 0.94,
      });
    }

    if (String(url) === "https://api.sarvam.ai/v2/chat/completions") {
      assert.equal(init.headers["api-subscription-key"], "secret-test-key");
      const body = JSON.parse(init.body);
      assert.equal(body.model, "sarvam-105b-conversations");
      assert.equal(body.max_tokens, 4096);
      assert.deepEqual(body.response_format, { type: "json_object" });
      return makeJsonResponse({
        choices: [
          {
            message: {
              content: JSON.stringify({
                transcript: "2 kg Sona Masoori rice and 1 unknown biscuit brand",
                items: [
                  { name: "Sona Masoori Rice", qty: 2, unit: "kg", unit_price: 60, line_total: 120, price_missing: false },
                  { name: "ChocoCrunch Pack", qty: 1, unit: "packet", unit_price: 0, line_total: 0, price_missing: true },
                ],
                grand_total: 120,
                summary_speech: "ignored",
              }),
            },
          },
        ],
      });
    }

    if (String(url) === "https://api.sarvam.ai/text-to-speech") {
      assert.equal(init.headers["api-subscription-key"], "secret-test-key");
      const body = JSON.parse(init.body);
      assert.equal(body.model, "bulbul:v3");
      assert.equal(body.language_code, "te-IN");
      assert.equal(body.speaker, "shubh");
      assert.equal(body.output_audio_codec, "wav");
      return makeJsonResponse({
        request_id: "req-tts-1",
        audios: ["UklGRgAAAABXQVZF"],
      });
    }

    throw new Error(`Unexpected URL: ${url}`);
  };

  const srv = await startTestServer({ apiKey: "secret-test-key", fetchFn: mockFetch });
  try {
    const res = await fetch(`${srv.url}/api/voice-bill`, {
      method: "POST",
      body: createAudioForm("te"),
    });
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(calls.length, 3);
    assert.equal(data.grand_total, 120);
    assert.equal(data.detected_language, "te-IN");
    assert.equal(data.tts_language, "te-IN");
    assert.equal(data.audio_base64, "UklGRgAAAABXQVZF");
    assert.equal(data.audio_mime, "audio/wav");
    assert.equal(data.tts_warning, null);
    assert.equal(data.items[1].price_missing, true);
    assert.match(data.summary_speech, /120/);
  } finally {
    await srv.close();
  }
});

test("POST /api/voice-bill degrades gracefully if Bulbul TTS fails", async () => {
  const mockFetch = async (url) => {
    if (String(url).includes("speech-to-text")) {
      return makeJsonResponse({ transcript: "1 kg Sugar", language_code: "en-IN" });
    }
    if (String(url).includes("chat/completions")) {
      return makeJsonResponse({
        choices: [
          {
            message: {
              content: JSON.stringify({
                transcript: "1 kg Sugar",
                items: [{ name: "Sugar", qty: 1, unit: "kg", unit_price: 45, line_total: 45, price_missing: false }],
                grand_total: 45,
                summary_speech: "Total bill is 45 rupees.",
              }),
            },
          },
        ],
      });
    }
    return makeJsonResponse({ error: { message: "TTS temporarily unavailable" } }, 503);
  };

  const srv = await startTestServer({ apiKey: "secret-test-key", fetchFn: mockFetch });
  try {
    const res = await fetch(`${srv.url}/api/voice-bill`, {
      method: "POST",
      body: createAudioForm("en"),
    });
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.grand_total, 45);
    assert.equal(data.audio_base64, null);
    assert.ok(data.tts_warning);
  } finally {
    await srv.close();
  }
});

test("POST /api/voice-bill handles missing key, missing audio, and upstream errors cleanly", async () => {
  const noKeySrv = await startTestServer({ apiKey: "" });
  try {
    const res = await fetch(`${noKeySrv.url}/api/voice-bill`, {
      method: "POST",
      body: createAudioForm("en"),
    });
    assert.equal(res.status, 500);
    const data = await res.json();
    assert.equal(data.stage, "config");
  } finally {
    await noKeySrv.close();
  }

  const srv = await startTestServer({
    apiKey: "secret-test-key",
    fetchFn: async () => makeJsonResponse({ detail: "Invalid key" }, 401),
  });
  try {
    const noFileRes = await fetch(`${srv.url}/api/voice-bill`, { method: "POST" });
    assert.equal(noFileRes.status, 400);

    const badKeyRes = await fetch(`${srv.url}/api/voice-bill`, {
      method: "POST",
      body: createAudioForm("en"),
    });
    assert.equal(badKeyRes.status, 401);
    const err = await badKeyRes.json();
    assert.equal(err.stage, "stt");
    assert.match(err.error, /SARVAM_API_KEY/);
  } finally {
    await srv.close();
  }
});

test("POST /api/tts returns base64 audio for live replay", async () => {
  const srv = await startTestServer({
    apiKey: "secret-test-key",
    fetchFn: async (url, init) => {
      assert.equal(String(url), "https://api.sarvam.ai/text-to-speech");
      const body = JSON.parse(init.body);
      assert.equal(body.language_code, "hi-IN");
      assert.match(body.text, /345/);
      return makeJsonResponse({ audios: ["UklGRhAAAABXQVZF"] });
    },
  });
  try {
    const res = await fetch(`${srv.url}/api/tts`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ grand_total: 345, language: "hi" }),
    });
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.audio_base64, "UklGRhAAAABXQVZF");
    assert.equal(data.tts_language, "hi-IN");
  } finally {
    await srv.close();
  }
});

test("POST /api/transcribe transcribes a chunk and allows empty silence chunks", async () => {
  let callIndex = 0;
  const srv = await startTestServer({
    apiKey: "secret-test-key",
    fetchFn: async (url, init) => {
      assert.equal(String(url), "https://api.sarvam.ai/speech-to-text");
      assert.equal(init.body.get("model"), "saaras:v4");
      callIndex += 1;
      if (callIndex === 1) {
        return makeJsonResponse({
          transcript: "2 kg Sona Masoori rice",
          language_code: "en-IN",
        });
      }
      return makeJsonResponse({ transcript: "", language_code: null });
    },
  });

  try {
    const res1 = await fetch(`${srv.url}/api/transcribe`, {
      method: "POST",
      body: createAudioForm("en"),
    });
    assert.equal(res1.status, 200);
    const data1 = await res1.json();
    assert.equal(data1.transcript, "2 kg Sona Masoori rice");
    assert.equal(data1.language_code, "en-IN");

    const res2 = await fetch(`${srv.url}/api/transcribe`, {
      method: "POST",
      body: createAudioForm("en"),
    });
    assert.equal(res2.status, 200);
    const data2 = await res2.json();
    assert.equal(data2.transcript, "");
  } finally {
    await srv.close();
  }
});

test("POST /api/bill-from-transcript runs 105B + Bulbul v3 and validates empty transcript", async () => {
  const srv = await startTestServer({
    apiKey: "secret-test-key",
    fetchFn: async (url, init) => {
      if (String(url) === "https://api.sarvam.ai/v2/chat/completions") {
        const body = JSON.parse(init.body);
        assert.equal(body.model, "sarvam-105b-conversations");
        assert.match(body.messages[1].content, /2 kg rice.*1 packet Maggi/);
        return makeJsonResponse({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  transcript: "2 kg rice and 1 packet Maggi",
                  items: [
                    { name: "Sona Masoori Rice", qty: 2, unit: "kg", unit_price: 60, line_total: 120, price_missing: false },
                    { name: "Maggi", qty: 1, unit: "packet", unit_price: 0, line_total: 0, price_missing: true },
                  ],
                  grand_total: 120,
                  summary_speech: "ignored",
                }),
              },
            },
          ],
        });
      }
      if (String(url) === "https://api.sarvam.ai/text-to-speech") {
        const body = JSON.parse(init.body);
        assert.equal(body.language_code, "en-IN");
        return makeJsonResponse({ audios: ["UklGRiAAAABXQVZF"] });
      }
      throw new Error(`Unexpected URL: ${url}`);
    },
  });

  try {
    const emptyRes = await fetch(`${srv.url}/api/bill-from-transcript`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ transcript: "   ", language: "en" }),
    });
    assert.equal(emptyRes.status, 400);

    const res = await fetch(`${srv.url}/api/bill-from-transcript`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        transcript: "2 kg rice and 1 packet Maggi",
        language: "en",
        detected_language: "en-IN",
      }),
    });
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.items.length, 2);
    assert.equal(data.grand_total, 120);
    assert.equal(data.detected_language, "en-IN");
    assert.equal(data.tts_language, "en-IN");
    assert.equal(data.audio_base64, "UklGRiAAAABXQVZF");
    assert.equal(data.audio_mime, "audio/wav");
    assert.equal(data.tts_warning, null);
    assert.equal(data.items[1].price_missing, true);
  } finally {
    await srv.close();
  }
});

test("POST /api/bill-from-transcript batches 32 Telugu items and handles finish_reason length", async () => {
  const longTelugu = Array.from({ length: 32 }, (_, i) => `వస్తువు${i + 1}`).join(", ");
  let llmCalls = 0;

  const srv = await startTestServer({
    apiKey: "secret-test-key",
    fetchFn: async (url, init) => {
      if (String(url) === "https://api.sarvam.ai/v2/chat/completions") {
        llmCalls += 1;
        const body = JSON.parse(init.body);
        assert.equal(body.max_tokens, 4096);
        const match = body.messages[1].content.match(/List of items to add to bill:\n([\s\S]*)/);
        const names = match[1].split(",").map((s) => s.trim()).filter(Boolean);
        return makeJsonResponse({
          choices: [
            {
              finish_reason: "stop",
              message: {
                content: JSON.stringify({
                  items: names.map((n) => ({
                    name: `${n} (Item)`,
                    qty: 1,
                    unit: "pcs",
                    price_missing: true,
                  })),
                }),
              },
            },
          ],
        });
      }
      if (String(url) === "https://api.sarvam.ai/text-to-speech") {
        return makeJsonResponse({ audios: ["UklGRiAAAABXQVZF"] });
      }
      throw new Error(`Unexpected URL: ${url}`);
    },
  });

  try {
    const res = await fetch(`${srv.url}/api/bill-from-transcript`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ transcript: longTelugu, language: "te", detected_language: "te-IN" }),
    });
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(llmCalls, 3);
    assert.equal(data.items.length, 32);
    assert.equal(data.items[0].price_missing, true);
    assert.match(data.summary_speech, /32 వస్తువులకు/);
  } finally {
    await srv.close();
  }

  const truncatedSrv = await startTestServer({
    apiKey: "secret-test-key",
    fetchFn: async () =>
      makeJsonResponse({
        choices: [{ finish_reason: "length", message: { content: '{"items":[{"name":"rice"' } }],
      }),
  });

  try {
    const res = await fetch(`${truncatedSrv.url}/api/bill-from-transcript`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ transcript: "1 kg rice", language: "en" }),
    });
    assert.equal(res.status, 502);
    const err = await res.json();
    assert.equal(err.stage, "llm");
    assert.match(err.error, /Retry Bill/);
  } finally {
    await truncatedSrv.close();
  }
});

test("POST /api/bill-from-transcript retries with sarvam-105b reasoning_effort=low if first response is empty", async () => {
  const attempts = [];
  const srv = await startTestServer({
    apiKey: "secret-test-key",
    fetchFn: async (url, init) => {
      if (String(url) === "https://api.sarvam.ai/v2/chat/completions") {
        const body = JSON.parse(init.body);
        attempts.push({ model: body.model, reasoning: body.reasoning_effort ?? null });
        if (attempts.length === 1) {
          return makeJsonResponse({
            choices: [{ finish_reason: "stop", message: { content: '{"items":[]}' } }],
          });
        }
        return makeJsonResponse({
          choices: [
            {
              finish_reason: "stop",
              message: {
                content: JSON.stringify({
                  items: [{ name: "Brinjal", qty: 1, unit: "pcs", price_missing: true }],
                }),
              },
            },
          ],
        });
      }
      if (String(url) === "https://api.sarvam.ai/text-to-speech") {
        return makeJsonResponse({ audios: ["UklGRiAAAABXQVZF"] });
      }
      throw new Error(`Unexpected URL: ${url}`);
    },
  });

  try {
    const res = await fetch(`${srv.url}/api/bill-from-transcript`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ transcript: "వంకాయ", language: "te" }),
    });
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.deepEqual(attempts, [
      { model: "sarvam-105b-conversations", reasoning: null },
      { model: "sarvam-105b", reasoning: "low" },
    ]);
    assert.equal(data.items.length, 1);
    assert.equal(data.items[0].name, "Brinjal");
  } finally {
    await srv.close();
  }
});

test("POST /api/translate-bill calls Mayura v1 and falls back gracefully on error", async () => {
  const srv = await startTestServer({
    apiKey: "secret-test-key",
    fetchFn: async (url, init) => {
      assert.equal(String(url), "https://api.sarvam.ai/translate");
      const body = JSON.parse(init.body);
      assert.equal(body.model, "mayura:v1");
      assert.equal(body.target_language_code, "ta-IN");
      return makeJsonResponse({
        translated_text: "சோனா மசூரி அரிசி\nபால்",
        source_language_code: "en-IN",
      });
    },
  });

  try {
    const res = await fetch(`${srv.url}/api/translate-bill`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        items: [{ name: "Sona Masoori Rice" }, { name: "Milk" }],
        target_language: "ta",
      }),
    });
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.translated, true);
    assert.equal(data.target_language, "ta-IN");
    assert.equal(data.items[0].translated_name, "சோனா மசூரி அரிசி");
    assert.equal(data.items[1].translated_name, "பால்");
  } finally {
    await srv.close();
  }

  const failingSrv = await startTestServer({
    apiKey: "secret-test-key",
    fetchFn: async () => makeJsonResponse({ detail: "Service busy" }, 503),
  });
  try {
    const res = await fetch(`${failingSrv.url}/api/translate-bill`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        items: [{ name: "Sugar" }],
        target_language: "od",
      }),
    });
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.translated, false);
    assert.equal(data.items[0].translated_name, "Sugar");
    assert.ok(data.warning);
  } finally {
    await failingSrv.close();
  }
});

test("POST /api/scan-catalog runs Document AI parse -> status -> download-url -> unzip .md -> 105B", async () => {
  const zip = new AdmZip();
  zip.addFile(
    "rate-card/rate-card.md",
    Buffer.from("| Item | Unit | Rate |\n| --- | --- | --- |\n| Maggi Noodles | packet | 14 |\n| Jaggery | kg | 65 |", "utf8")
  );
  zip.addFile("manifest.json", Buffer.from('{"pages":1}', "utf8"));
  const zipBuffer = zip.toBuffer();

  const calls = [];
  const srv = await startTestServer({
    apiKey: "secret-test-key",
    docPollIntervalMs: 0,
    fetchFn: async (url, init = {}) => {
      const u = String(url);
      calls.push(u);
      if (u.endsWith("/doc-ai/v1/job/parse")) {
        assert.equal(init.headers["api-subscription-key"], "secret-test-key");
        assert.equal(init.body.get("output_format"), "md");
        assert.equal(init.body.get("language"), "te-IN");
        return makeJsonResponse({ job_id: "job_123", status: "pending" });
      }
      if (u.endsWith("/doc-ai/v1/job/job_123/status")) {
        return makeJsonResponse({ status: "completed" });
      }
      if (u.endsWith("/doc-ai/v1/job/job_123/download-url")) {
        return makeJsonResponse({
          method: "GET",
          url: "https://storage.example.com/output.zip?sig=abc",
          headers: {},
        });
      }
      if (u === "https://storage.example.com/output.zip?sig=abc") {
        // Must NOT forward api-subscription-key to presigned download URL
        assert.equal(init.headers?.["api-subscription-key"], undefined);
        return new Response(zipBuffer, {
          status: 200,
          headers: { "Content-Type": "application/zip" },
        });
      }
      if (u.endsWith("/v2/chat/completions")) {
        const body = JSON.parse(init.body);
        assert.equal(body.max_tokens, 2048);
        assert.match(body.messages[1].content, /Maggi Noodles/);
        return makeJsonResponse({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  items: [
                    { name: "Maggi Noodles", unit: "packet", unit_price: 14 },
                    { name: "Jaggery", unit: "kg", unit_price: 65 },
                  ],
                }),
              },
            },
          ],
        });
      }
      throw new Error(`Unexpected URL: ${u}`);
    },
  });

  try {
    const form = new FormData();
    form.append("image", new Blob([new Uint8Array([0xff, 0xd8, 0xff])], { type: "image/jpeg" }), "rate.jpg");
    form.append("language", "te");

    const res = await fetch(`${srv.url}/api/scan-catalog`, { method: "POST", body: form });
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.items.length, 2);
    assert.equal(data.items[0].name, "Maggi Noodles");
    assert.equal(data.items[0].unit_price, 14);
    assert.equal(data.items[1].name, "Jaggery");
    assert.equal(calls.length, 5);
  } finally {
    await srv.close();
  }
});

test("POST /api/scan-catalog reports unsupported format, failed job, and timeout clearly", async () => {
  const webpSrv = await startTestServer({ apiKey: "secret-test-key" });
  try {
    const form = new FormData();
    form.append("image", new Blob([new Uint8Array([1, 2, 3])], { type: "image/webp" }), "rate.webp");
    const res = await fetch(`${webpSrv.url}/api/scan-catalog`, { method: "POST", body: form });
    assert.equal(res.status, 400);
    const err = await res.json();
    assert.match(err.error, /Unsupported file format/i);
  } finally {
    await webpSrv.close();
  }

  const failedSrv = await startTestServer({
    apiKey: "secret-test-key",
    docPollIntervalMs: 0,
    fetchFn: async (url) => {
      if (String(url).endsWith("/parse")) return makeJsonResponse({ job_id: "job_fail", status: "pending" });
      return makeJsonResponse({ status: "failed", error: "Blurry scan" });
    },
  });
  try {
    const form = new FormData();
    form.append("image", new Blob([new Uint8Array([0xff, 0xd8, 0xff])], { type: "image/jpeg" }), "bad.jpg");
    const res = await fetch(`${failedSrv.url}/api/scan-catalog`, { method: "POST", body: form });
    assert.equal(res.status, 422);
    const err = await res.json();
    assert.match(err.error, /Document AI job failed: Blurry scan/);
  } finally {
    await failedSrv.close();
  }

  const timeoutSrv = await startTestServer({
    apiKey: "secret-test-key",
    docPollIntervalMs: 0,
    docMaxPollMs: -1,
    fetchFn: async () => makeJsonResponse({ job_id: "job_slow", status: "running" }),
  });
  try {
    const form = new FormData();
    form.append("image", new Blob([new Uint8Array([0xff, 0xd8, 0xff])], { type: "image/jpeg" }), "slow.jpg");
    const res = await fetch(`${timeoutSrv.url}/api/scan-catalog`, { method: "POST", body: form });
    assert.equal(res.status, 504);
    const err = await res.json();
    assert.match(err.error, /Timed out waiting for Document AI/);
  } finally {
    await timeoutSrv.close();
  }
});

test("POST /api/bill-from-transcript applies custom_catalog price overrides", async () => {
  const srv = await startTestServer({
    apiKey: "secret-test-key",
    fetchFn: async (url) => {
      if (String(url).includes("/v2/chat/completions")) {
        return makeJsonResponse({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  items: [{ name: "Maggi Noodles", qty: 2, unit: "packet", price_missing: true }],
                }),
              },
            },
          ],
        });
      }
      return makeJsonResponse({ audios: ["UklGRiAAAABXQVZF"] });
    },
  });

  try {
    const res = await fetch(`${srv.url}/api/bill-from-transcript`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        transcript: "2 packet Maggi Noodles",
        language: "en",
        custom_catalog: [{ name: "Maggi Noodles", unit: "packet", unit_price: 14 }],
      }),
    });
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.items[0].unit_price, 14);
    assert.equal(data.items[0].line_total, 28);
    assert.equal(data.items[0].price_missing, false);
    assert.equal(data.grand_total, 28);
  } finally {
    await srv.close();
  }
});

test("POST /api/modify-bill applies edits, respects customCatalog, and returns Bulbul audio", async () => {
  const srv = await startTestServer({
    apiKey: "secret-test-key",
    fetchFn: async (url, init) => {
      if (String(url).includes("/v2/chat/completions")) {
        const body = JSON.parse(init.body);
        assert.equal(body.max_tokens, 2048);
        assert.match(body.messages[0].content, /Sona Masoori Rice/);
        return makeJsonResponse({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  items: [
                    { name: "Sona Masoori Rice", qty: 3, unit: "kg", unit_price: 60, price_missing: false },
                    { name: "Maggi Noodles", qty: 2, unit: "packet", price_missing: true },
                  ],
                  discount: 20,
                }),
              },
            },
          ],
        });
      }
      if (String(url).includes("/text-to-speech")) {
        return makeJsonResponse({ audios: ["UklGRjAAAABXQVZF"] });
      }
      throw new Error(`Unexpected URL: ${url}`);
    },
  });

  try {
    const res = await fetch(`${srv.url}/api/modify-bill`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        currentItems: [
          { name: "Sona Masoori Rice", qty: 2, unit: "kg", unit_price: 60, price_missing: false },
          { name: "Milk", qty: 1, unit: "packet", unit_price: 34, price_missing: false },
        ],
        transcript: "remove milk, make rice 3 kg, add 2 Maggi Noodles, give 20 rupees discount",
        language: "en",
        customCatalog: [{ name: "Maggi Noodles", unit: "packet", unit_price: 14 }],
      }),
    });
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.items.length, 2);
    assert.equal(data.items[1].unit_price, 14);
    assert.equal(data.items[1].price_missing, false);
    assert.equal(data.subtotal, 208); // 180 + 28
    assert.equal(data.discount, 20);
    assert.equal(data.grand_total, 188);
    assert.equal(data.audio_base64, "UklGRjAAAABXQVZF");
  } finally {
    await srv.close();
  }
});
