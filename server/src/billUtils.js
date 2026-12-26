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

export function splitTranscriptIntoBatches(transcript, maxItemsPerBatch = 15) {
  const clean = String(transcript || "").trim();
  if (!clean) return [];

  // Split on list separators (comma, semicolon, Telugu/Hindi danda, newline,
  // or sentence period not between digits so decimals like "1.5 kg" stay intact).
  const parts = clean
    .split(/(?:[,;।\n]|(?<!\d)\.(?!\d))+/)
    .map((part) => part.trim())
    .filter(Boolean);

  if (parts.length <= maxItemsPerBatch) {
    return [clean];
  }

  const batches = [];
  for (let i = 0; i < parts.length; i += maxItemsPerBatch) {
    batches.push(parts.slice(i, i + maxItemsPerBatch).join(", "));
  }
  return batches;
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
Extract EVERY purchased item and quantity from the shopkeeper's spoken transcript (which may be in English, Telugu, Hindi, or code-mixed Hinglish/Tenglish).

STORE CATALOG (JSON):
${JSON.stringify(compactCatalog)}

STRICT RULES:
1. Return ONLY a single compact valid JSON object matching {"items":[...]}. No markdown, no explanation, no extra keys (do NOT repeat transcript or totals).
2. Extract EVERY product/item and quantity mentioned in the transcript — NEVER drop, skip, or ignore an item just because it is not in catalog.json. Count every item separated by commas or pauses and include ALL of them.
3. Match spoken items to the closest catalog entry using item name or Telugu/Hindi/English aliases (e.g., "బియ్యం"/"biyyam"/"chawal" -> "Sona Masoori Rice", "గోధుమపిండి"/"atta" -> "Wheat Flour (Atta)", "కందిపప్పు"/"pappu"/"dal" -> "Toor Dal", "పెసరపప్పు" -> "Moong Dal", "శనగపప్పు" -> "Chana Dal", "ఉప్మా రవ్వ"/"rava" -> "Rava (Sooji)", "అటుకులు"/"poha" -> "Poha (Flattened Rice)", "పసుపు"/"haldi" -> "Turmeric Powder (100g)", "పంచదార"/"cheeni" -> "Sugar", "నూనె"/"tel" -> "Sunflower Oil", "సబ్బు"/"sabun" -> "Bath Soap", "tea పొడి"/"chai" -> "Tea Powder (250g)").
4. Convert common spoken quantities carefully:
   - "half kg" / "aadha kilo" / "ara kilo" -> qty: 0.5, unit: "kg"
   - "quarter kg" / "paav kilo" / "paavu kilo" / "250 grams" -> qty: 0.25, unit: "kg"
   - "half liter" / "aadha liter" / "500 ml" -> qty: 0.5, unit: "liter"
   - "1 dozen eggs" / "ek darjan ande" / "oka dozen gudlu" -> qty: 12, unit: "piece"
   - If no quantity is mentioned, default qty to 1.
   - Combine duplicate mentions of the same item by summing qty.
5. For items IN the catalog: use the exact catalog "name" (English) and "unit", and set "price_missing": false.
6. For items NOT in the catalog (e.g., "1 packet Maggi", "2 Dairy Milk", "ఆవాలు", "బెల్లం", "మైదాపిండి"):
   - STILL include them in the "items" array!
   - If spoken in Telugu/Hindi, format "name" bilingually as "<native word> (<English name>)", e.g., "ఆవాలు (Mustard Seeds)", "బెల్లం (Jaggery)", "మైదాపిండి (Maida)". If spoken in English or brand name, keep clean English name (e.g., "Maggi", "Dairy Milk").
   - Default "unit" to "pcs" if not mentioned.
   - Set "price_missing": true. NEVER guess prices for unlisted items.
7. Output target language context is ${lang.name} (${lang.code}); only return the "items" array.
8. Only return {"items":[]} if the transcript contains no products or items at all.

REQUIRED COMPACT JSON SHAPE:
{
  "items": [
    { "name": "Sona Masoori Rice", "qty": 2, "unit": "kg", "price_missing": false },
    { "name": "ఆవాలు (Mustard Seeds)", "qty": 1, "unit": "pcs", "price_missing": true },
    { "name": "Maggi", "qty": 1, "unit": "packet", "price_missing": true }
  ]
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
  const full = String(itemName).toLowerCase().trim();
  const candidates = new Set([full]);

  // Support bilingual strings like "బియ్యం (Sona Masoori Rice)" or "ఆవాలు (Mustard Seeds)"
  const parenMatch = full.match(/^(.+?)\s*\(([^)]+)\)\s*$/);
  if (parenMatch) {
    if (parenMatch[1].trim()) candidates.add(parenMatch[1].trim());
    if (parenMatch[2].trim()) candidates.add(parenMatch[2].trim());
  }

  for (const entry of catalog) {
    const entryName = entry.name.toLowerCase().trim();
    if (candidates.has(entryName)) return entry;
    if (Array.isArray(entry.aliases)) {
      for (const alias of entry.aliases) {
        if (candidates.has(String(alias).toLowerCase().trim())) {
          return entry;
        }
      }
    }
  }
  return null;
}

export function parseExtractedItems(rawContent, catalog) {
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

  return items;
}

export function buildFinalBill(rawItems, transcript, langInput = "en") {
  // Merge duplicate items across batches (e.g., rice mentioned twice) by summing qty.
  const merged = [];
  const indexByKey = new Map();

  for (const item of Array.isArray(rawItems) ? rawItems : []) {
    if (!item || !item.name) continue;
    const key = `${item.name.toLowerCase().trim()}|${String(item.unit || "").toLowerCase().trim()}`;
    if (indexByKey.has(key)) {
      const existing = merged[indexByKey.get(key)];
      existing.qty = roundCurrency(existing.qty + item.qty);
      existing.line_total = existing.price_missing
        ? 0
        : roundCurrency(existing.qty * existing.unit_price);
    } else {
      indexByKey.set(key, merged.length);
      merged.push({ ...item });
    }
  }

  const grandTotal = roundCurrency(
    merged.reduce((sum, item) => sum + item.line_total, 0)
  );
  const missingPriceCount = merged.filter((item) => item.price_missing).length;

  // Always build summary_speech deterministically from verified server math
  // so the spoken total never disagrees with the displayed Grand Total.
  const summarySpeech = buildSummarySpeech(grandTotal, langInput, missingPriceCount);

  return {
    transcript: String(transcript || "").trim(),
    items: merged,
    grand_total: grandTotal,
    summary_speech: summarySpeech,
  };
}

export function parseAndNormalizeBill(rawContent, transcript, catalog, langInput = "en") {
  const items = parseExtractedItems(rawContent, catalog);
  return buildFinalBill(items, transcript, langInput);
}
