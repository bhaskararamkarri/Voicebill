export const SUPPORTED_LANGUAGES = {
  te: { key: "te", code: "te-IN", name: "Telugu", nativeLabel: "తెలుగు" },
  en: { key: "en", code: "en-IN", name: "English", nativeLabel: "English" },
  hi: { key: "hi", code: "hi-IN", name: "Hindi", nativeLabel: "हिन्दी" },
};

export function resolveLanguage(input) {
  const normalized = String(input || "en").toLowerCase().trim();
  if (normalized === "te" || normalized === "te-in" || normalized === "telugu") {
    return SUPPORTED_LANGUAGES.te;
  }
  if (normalized === "hi" || normalized === "hi-in" || normalized === "hindi") {
    return SUPPORTED_LANGUAGES.hi;
  }
  return SUPPORTED_LANGUAGES.en;
}

export function roundCurrency(value) {
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) return 0;
  return Math.round((num + Number.EPSILON) * 100) / 100;
}

function formatSpokenNumber(amount) {
  const rounded = roundCurrency(amount);
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(2);
}

export function buildSummarySpeech(grandTotal, langInput = "en", missingPriceCount = 0) {
  const lang = resolveLanguage(langInput);
  const amountText = formatSpokenNumber(grandTotal);
  const missing = Math.max(0, Math.floor(Number(missingPriceCount) || 0));

  if (lang.key === "te") {
    if (missing > 0) {
      return `మొత్తం బిల్లు ${amountText} రూపాయలు. ${missing} వస్తువులకు ధర నమోదు చేయాలి.`;
    }
    return `మొత్తం బిల్లు ${amountText} రూపాయలు.`;
  }

  if (lang.key === "hi") {
    if (missing > 0) {
      return `कुल बिल ${amountText} रुपये है। कृपया ${missing} सामान की कीमत जोड़ें।`;
    }
    return `कुल बिल ${amountText} रुपये है।`;
  }

  if (missing > 0) {
    const noun = missing === 1 ? "item needs" : "items need";
    return `Total bill is ${amountText} rupees. ${missing} ${noun} a price.`;
  }
  return `Total bill is ${amountText} rupees.`;
}

export function buildExtractionSystemPrompt(catalog, langInput = "en") {
  const lang = resolveLanguage(langInput);
  const compactCatalog = catalog.map((item) => ({
    name: item.name,
    unit: item.unit,
    unit_price: item.unit_price,
    aliases: item.aliases || [],
  }));

  return `You are a billing assistant for an Indian kirana (grocery) shop.
Extract every purchased item and quantity from the shopkeeper's spoken transcript (which may be in English, Telugu, Hindi, or code-mixed Hinglish/Tenglish).

STORE CATALOG (JSON):
${JSON.stringify(compactCatalog)}

STRICT RULES:
1. Return ONLY a single valid JSON object. No markdown, no explanation, no extra keys.
2. Extract EVERY product/item and quantity mentioned in the transcript — NEVER drop or ignore an item just because it is not in catalog.json.
3. Match spoken items to the closest catalog entry using item name or Telugu/Hindi/English aliases (e.g., "biyyam"/"chawal" -> "Sona Masoori Rice", "ullipayalu"/"pyaaz" -> "Onions", "paalu"/"doodh" -> "Full Cream Milk", "pappu"/"dal" -> "Toor Dal", "guddu"/"anda" -> "Eggs").
4. Convert common spoken quantities carefully:
   - "half kg" / "aadha kilo" / "ara kilo" -> qty: 0.5, unit: "kg"
   - "quarter kg" / "paav kilo" / "paavu kilo" / "250 grams" -> qty: 0.25, unit: "kg"
   - "half liter" / "aadha liter" / "500 ml" -> qty: 0.5, unit: "liter"
   - "1 dozen eggs" / "ek darjan ande" / "oka dozen gudlu" -> qty: 12, unit: "piece"
   - If no quantity is mentioned, default qty to 1.
   - Combine duplicate mentions of the same item by summing qty.
5. For items IN the catalog: use the exact catalog "name", "unit", and "unit_price", and set "price_missing": false.
6. For items NOT in the catalog (e.g., "1 packet Maggi", "2 Dairy Milk", "1 kg apples"): STILL include them in the "items" array with a clean spoken name, quantity, unit (default to "pcs" if not mentioned), "unit_price": 0, "line_total": 0, and "price_missing": true. NEVER guess prices for unlisted items.
7. Compute "line_total" = qty * unit_price and "grand_total" = sum of line_total.
8. Set "summary_speech" to one short natural sentence announcing the total bill in ${lang.name} (${lang.code}).
9. Only return "items": [] and "grand_total": 0 if the transcript contains no products or items at all.

REQUIRED JSON SHAPE:
{
  "transcript": "<echo the input transcript verbatim>",
  "items": [
    {
      "name": "Sona Masoori Rice",
      "qty": 2,
      "unit": "kg",
      "unit_price": 60,
      "line_total": 120,
      "price_missing": false
    },
    {
      "name": "Maggi",
      "qty": 1,
      "unit": "packet",
      "unit_price": 0,
      "line_total": 0,
      "price_missing": true
    }
  ],
  "grand_total": 120,
  "summary_speech": "${buildSummarySpeech(120, lang.key, 1)}"
}`;
}

export function stripCodeFences(rawText) {
  if (typeof rawText !== "string") return "";
  const trimmed = rawText.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return fenced ? fenced[1].trim() : trimmed;
}

function findCatalogEntry(itemName, catalog) {
  if (!itemName || !Array.isArray(catalog)) return null;
  const target = String(itemName).toLowerCase().trim();
  for (const entry of catalog) {
    if (entry.name.toLowerCase() === target) return entry;
    if (Array.isArray(entry.aliases) && entry.aliases.some((a) => a.toLowerCase() === target)) {
      return entry;
    }
  }
  return null;
}

export function parseAndNormalizeBill(rawContent, transcript, catalog, langInput = "en") {
  const cleaned = stripCodeFences(rawContent);
  let parsed;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    throw new Error("Could not parse structured bill JSON from the AI response.");
  }

  if (!parsed || typeof parsed !== "object") {
    throw new Error("AI response did not return a valid bill object.");
  }

  const rawItems = Array.isArray(parsed.items) ? parsed.items : [];
  const items = [];

  for (const raw of rawItems) {
    if (!raw || typeof raw !== "object") continue;
    const rawName = String(raw.name || "").trim();
    if (!rawName) continue;

    const matched = findCatalogEntry(rawName, catalog);
    const qtyNum = Number(raw.qty);
    const qty = Number.isFinite(qtyNum) && qtyNum > 0 ? roundCurrency(qtyNum) : 1;

    let unitPrice = 0;
    let priceMissing = true;
    let unit = String(raw.unit || "").trim() || "pcs";
    let name = rawName;

    if (matched) {
      name = matched.name;
      unit = matched.unit;
      unitPrice = matched.unit_price;
      priceMissing = false;
    } else {
      // Always preserve unmatched items and never trust guessed LLM prices.
      unitPrice = 0;
      priceMissing = true;
    }

    const lineTotal = priceMissing ? 0 : roundCurrency(qty * unitPrice);
    items.push({
      name,
      qty,
      unit,
      unit_price: unitPrice,
      line_total: lineTotal,
      price_missing: priceMissing,
    });
  }

  const grandTotal = roundCurrency(items.reduce((sum, item) => sum + item.line_total, 0));
  const missingPriceCount = items.filter((item) => item.price_missing).length;

  // Always build summary_speech deterministically from verified server math
  // so the spoken total never disagrees with the displayed Grand Total.
  const summarySpeech = buildSummarySpeech(grandTotal, langInput, missingPriceCount);

  return {
    transcript: String(transcript || parsed.transcript || "").trim(),
    items,
    grand_total: grandTotal,
    summary_speech: summarySpeech,
  };
}
