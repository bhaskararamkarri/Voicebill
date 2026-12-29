export const SUPPORTED_LANGUAGES = {
  en: { key: "en", code: "en-IN", name: "English", nativeLabel: "English" },
  te: { key: "te", code: "te-IN", name: "Telugu", nativeLabel: "తెలుగు" },
  hi: { key: "hi", code: "hi-IN", name: "Hindi", nativeLabel: "हिन्दी" },
  ta: { key: "ta", code: "ta-IN", name: "Tamil", nativeLabel: "தமிழ்" },
  kn: { key: "kn", code: "kn-IN", name: "Kannada", nativeLabel: "ಕನ್ನಡ" },
  ml: { key: "ml", code: "ml-IN", name: "Malayalam", nativeLabel: "മലയാളം" },
  bn: { key: "bn", code: "bn-IN", name: "Bengali", nativeLabel: "বাংলা" },
  mr: { key: "mr", code: "mr-IN", name: "Marathi", nativeLabel: "मराठी" },
  gu: { key: "gu", code: "gu-IN", name: "Gujarati", nativeLabel: "ગુજરાતી" },
  pa: { key: "pa", code: "pa-IN", name: "Punjabi", nativeLabel: "ਪੰਜਾਬੀ" },
  od: { key: "od", code: "od-IN", name: "Odia", nativeLabel: "ଓଡ଼ିଆ" },
};

const LANGUAGE_ALIASES = {
  en: "en", "en-in": "en", english: "en",
  te: "te", "te-in": "te", telugu: "te",
  hi: "hi", "hi-in": "hi", hindi: "hi",
  ta: "ta", "ta-in": "ta", tamil: "ta",
  kn: "kn", "kn-in": "kn", kannada: "kn",
  ml: "ml", "ml-in": "ml", malayalam: "ml",
  bn: "bn", "bn-in": "bn", bengali: "bn", bangla: "bn",
  mr: "mr", "mr-in": "mr", marathi: "mr",
  gu: "gu", "gu-in": "gu", gujarati: "gu",
  pa: "pa", "pa-in": "pa", punjabi: "pa",
  od: "od", "od-in": "od", or: "od", "or-in": "od", odia: "od", oriya: "od",
};

export function resolveLanguage(input) {
  const normalized = String(input || "en").toLowerCase().trim();
  const key = LANGUAGE_ALIASES[normalized] || "en";
  return SUPPORTED_LANGUAGES[key];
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

const SUMMARY_TEMPLATES = {
  en: {
    base: (amt) => `Total bill is ${amt} rupees.`,
    missing: (amt, n) => `Total bill is ${amt} rupees. ${n} ${n === 1 ? "item needs" : "items need"} a price.`,
  },
  te: {
    base: (amt) => `మొత్తం బిల్లు ${amt} రూపాయలు.`,
    missing: (amt, n) => `మొత్తం బిల్లు ${amt} రూపాయలు. ${n} వస్తువులకు ధర నమోదు చేయాలి.`,
  },
  hi: {
    base: (amt) => `कुल बिल ${amt} रुपये है।`,
    missing: (amt, n) => `कुल बिल ${amt} रुपये है। कृपया ${n} सामान की कीमत जोड़ें।`,
  },
  ta: {
    base: (amt) => `மொத்த பில் ${amt} ரூபாய்.`,
    missing: (amt, n) => `மொத்த பில் ${amt} ரூபாய். ${n} பொருட்களுக்கு விலை சேர்க்கவும்.`,
  },
  kn: {
    base: (amt) => `ಒಟ್ಟು ಬಿಲ್ ${amt} ರೂಪಾಯಿ.`,
    missing: (amt, n) => `ಒಟ್ಟು ಬಿಲ್ ${amt} ರೂಪಾಯಿ. ${n} ವಸ್ತುಗಳಿಗೆ ಬೆಲೆ ಸೇರಿಸಿ.`,
  },
  ml: {
    base: (amt) => `ആകെ ബിൽ ${amt} രൂപ.`,
    missing: (amt, n) => `ആകെ ബിൽ ${amt} രൂപ. ${n} സാധനങ്ങൾക്ക് വില ചേർക്കുക.`,
  },
  bn: {
    base: (amt) => `মোট বিল ${amt} টাকা।`,
    missing: (amt, n) => `মোট বিল ${amt} টাকা। অনুগ্রহ করে ${n} টি জিনিসের দাম দিন।`,
  },
  mr: {
    base: (amt) => `एकूण बिल ${amt} रुपये आहे.`,
    missing: (amt, n) => `एकूण बिल ${amt} रुपये आहे. कृपया ${n} वस्तूंची किंमत जोडा.`,
  },
  gu: {
    base: (amt) => `કુલ બિલ ${amt} રૂપિયા છે.`,
    missing: (amt, n) => `કુલ બિલ ${amt} રૂપિયા છે. કૃપા કરીને ${n} વસ્તુની કિંમત ઉમેરો.`,
  },
  pa: {
    base: (amt) => `ਕੁੱਲ ਬਿੱਲ ${amt} ਰੁਪਏ ਹੈ।`,
    missing: (amt, n) => `ਕੁੱਲ ਬਿੱਲ ${amt} ਰੁਪਏ ਹੈ। ਕਿਰਪਾ ਕਰਕੇ ${n} ਚੀਜ਼ਾਂ ਦੀ ਕੀਮਤ ਜੋੜੋ।`,
  },
  od: {
    base: (amt) => `ମୋଟ ବିଲ୍ ${amt} ଟଙ୍କା।`,
    missing: (amt, n) => `ମୋଟ ବିଲ୍ ${amt} ଟଙ୍କା। ଦୟାକରି ${n} ଟି ଜିନିଷର ଦାମ ଯୋଡ଼ନ୍ତୁ।`,
  },
};

export function buildSummarySpeech(grandTotal, langInput = "en", missingPriceCount = 0) {
  const lang = resolveLanguage(langInput);
  const amountText = formatSpokenNumber(grandTotal);
  const missing = Math.max(0, Math.floor(Number(missingPriceCount) || 0));
  const template = SUMMARY_TEMPLATES[lang.key] || SUMMARY_TEMPLATES.en;
  return missing > 0 ? template.missing(amountText, missing) : template.base(amountText);
}

/**
 * Merges base catalog.json with shopkeeper's scanned custom catalog items.
 * Custom scanned items override base prices when names match.
 */
export function mergeCatalogs(baseCatalog = [], customCatalog = []) {
  const merged = [];
  const indexByName = new Map();

  for (const item of Array.isArray(baseCatalog) ? baseCatalog : []) {
    if (!item || !item.name) continue;
    const key = String(item.name).toLowerCase().trim();
    indexByName.set(key, merged.length);
    merged.push({ ...item });
  }

  for (const raw of Array.isArray(customCatalog) ? customCatalog : []) {
    if (!raw || typeof raw !== "object") continue;
    const name = String(raw.name || "").trim();
    const unitPrice = roundCurrency(raw.unit_price);
    if (!name || unitPrice <= 0) continue;

    const unit = String(raw.unit || "").trim() || "pcs";
    const key = name.toLowerCase();
    const aliases = Array.isArray(raw.aliases)
      ? raw.aliases.map((a) => String(a || "").trim()).filter(Boolean)
      : [];

    if (indexByName.has(key)) {
      const idx = indexByName.get(key);
      merged[idx] = {
        ...merged[idx],
        unit,
        unit_price: unitPrice,
        aliases: Array.from(new Set([...(merged[idx].aliases || []), ...aliases])),
        custom: true,
      };
    } else {
      indexByName.set(key, merged.length);
      merged.push({
        id: raw.id || `custom-${key.replace(/[^a-z0-9]+/g, "-")}`,
        name,
        category: raw.category || "Scanned Rate Card",
        unit,
        unit_price: unitPrice,
        aliases,
        custom: true,
      });
    }
  }

  return merged;
}

export function parseScannedCatalogItems(rawContent) {
  const cleaned = stripCodeFences(rawContent);
  let parsed;
  try {
    parsed = JSON.parse(cleaned);
  } catch (err) {
    console.error("[VoiceBill] Failed to parse scanned catalog JSON:", {
      error: err.message,
      rawPreview: String(rawContent || "").slice(0, 800),
    });
    throw new Error("Could not parse catalog items from the scanned image.");
  }

  const rawItems = Array.isArray(parsed)
    ? parsed
    : Array.isArray(parsed?.items)
    ? parsed.items
    : [];

  const seen = new Set();
  const result = [];

  for (const raw of rawItems) {
    if (!raw || typeof raw !== "object") continue;
    const name = String(raw.name || "").trim();
    const unitPrice = roundCurrency(raw.unit_price ?? raw.price ?? 0);
    if (!name || unitPrice <= 0) continue;

    const unit = String(raw.unit || "").trim() || "pcs";
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);

    result.push({ name, unit, unit_price: unitPrice });
  }

  return result;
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
    aliases: item.aliases || [],
  }));

  return `You extract grocery items from spoken Telugu, Hindi, English, or code-mixed text into JSON.

STORE CATALOG (use exact catalog "name", "unit", and "price_missing": false when matched):
${JSON.stringify(compactCatalog)}

RULES:
- Every comma-separated word, phrase, or product in the transcript is a bill item. Extract ALL of them in order.
- NEVER drop or skip an item because quantity/number is missing or because it is not in the catalog.
- If NO number/quantity is spoken (for example: "టమోటా, వంకాయ, carrot" or "ఉల్లిపాయలు kg"), ALWAYS include the item with "qty": 1 (use "unit": "kg" if kg is spoken, otherwise the catalog unit or "pcs").
- Convert spoken quantities carefully:
  - "half kg" / "aadha kilo" / "ara kilo" -> qty: 0.5, unit: "kg"
  - "quarter kg" / "paav kilo" / "250 grams" -> qty: 0.25, unit: "kg"
  - "half liter" / "500 ml" -> qty: 0.5, unit: "liter"
  - "1 dozen" / "ek darjan" / "oka dozen" -> qty: 12, unit: "piece"
- Identify Telugu, Hindi, and English item names accurately:
  - Catalog examples: ఉల్లిపాయలు -> "Onions", బంగాళదుంపలు -> "Potatoes", టమోటా -> "Tomatoes", పచ్చిమిర్చి -> "Green Chillies", అల్లం -> "Ginger", బియ్యం -> "Sona Masoori Rice", పంచదార -> "Sugar", నూనె -> "Sunflower Oil".
  - Unlisted examples: వంకాయ -> "Brinjal", బెండకాయ -> "Lady Finger", మునక్కాయ -> "Drumstick", వెల్లుల్లి -> "Garlic", నిమ్మకాయ -> "Lemon", పాలకూర -> "Spinach", కరివేపాకు -> "Curry Leaves".
- For items IN the catalog: use exact catalog "name" (English), catalog "unit", and "price_missing": false.
- For items NOT in the catalog: use a clean English display name, set "unit" to the spoken unit (or "pcs" if not mentioned), and set "price_missing": true.
- Target bill language context: ${lang.name} (${lang.code}).
- Return ONLY a valid JSON object: {"items":[{"name":"...","qty":1,"unit":"...","price_missing":false}]}`;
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
  } catch (err) {
    console.error("[VoiceBill] Failed to parse Sarvam 105B JSON:", {
      error: err.message,
      rawLength: String(rawContent || "").length,
      rawPreview: String(rawContent || "").slice(0, 1000),
    });
    throw new Error("Could not parse structured bill JSON from the AI response.");
  }

  if (!parsed || typeof parsed !== "object") {
    console.error("[VoiceBill] Unexpected Sarvam 105B payload type:", rawContent);
    throw new Error("AI response did not return a valid bill object.");
  }

  const rawItems = Array.isArray(parsed)
    ? parsed
    : Array.isArray(parsed.items)
    ? parsed.items
    : [];
  const items = [];

  for (const raw of rawItems) {
    if (!raw || typeof raw !== "object") continue;
    const rawName = String(raw.name || "").trim();
    if (!rawName) continue;

    const matched = findCatalogEntry(rawName, catalog);
    // Safe qty default: missing, null, non-numeric, or <= 0 all default to 1 (never drop the item).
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

export function buildModifySystemPrompt(currentItems, catalog, langInput = "en") {
  const lang = resolveLanguage(langInput);
  const compactCurrent = (Array.isArray(currentItems) ? currentItems : []).map((item) => ({
    name: item.name,
    qty: item.qty,
    unit: item.unit,
    unit_price: item.unit_price,
    price_missing: Boolean(item.price_missing),
  }));
  const compactCatalog = catalog.map((item) => ({
    name: item.name,
    unit: item.unit,
    unit_price: item.unit_price,
    aliases: item.aliases || [],
  }));

  return `You edit an existing Indian kirana store bill based on a spoken voice instruction (in English, Telugu, Hindi, or any Indian language mix).

CURRENT BILL ITEMS (JSON):
${JSON.stringify(compactCurrent)}

STORE CATALOG (JSON):
${JSON.stringify(compactCatalog)}

RULES:
- Apply ALL edits requested in the spoken instruction to the CURRENT BILL ITEMS:
  - Remove items (e.g., "remove milk", "delete onions", "పాలు తీసేయండి", "दूध हटा दो").
  - Update quantities (e.g., "make rice 3 kg", "change eggs to 12", "బియ్యం 3 కిలోలు చేయండి").
  - Add new items (match catalog name/unit/unit_price and price_missing:false when present; otherwise keep clean English name, unit default "pcs", unit_price:0, price_missing:true).
  - Apply flat rupee discount if requested (e.g., "give 20 rupees discount", "₹50 less", "20 रुपये छूट"). Keep discount: 0 if no discount is requested.
- Keep all OTHER existing items UNCHANGED (exact name, qty, unit, unit_price, price_missing).
- Target language context: ${lang.name} (${lang.code}).
- Return ONLY valid JSON: {"items":[{"name":"...","qty":1,"unit":"...","unit_price":60,"price_missing":false}],"discount":0}`;
}

export function parseAndBuildModifiedBill(
  rawContent,
  transcript,
  currentItems = [],
  catalog = [],
  langInput = "en"
) {
  const cleaned = stripCodeFences(rawContent);
  let parsed;
  try {
    parsed = JSON.parse(cleaned);
  } catch (err) {
    console.error("[VoiceBill][modify-bill] Failed to parse LLM JSON:", {
      error: err.message,
      rawPreview: String(rawContent || "").slice(0, 800),
    });
    throw new Error("Could not parse updated bill JSON from the AI response.");
  }

  const prevByName = new Map();
  for (const prev of Array.isArray(currentItems) ? currentItems : []) {
    if (!prev || !prev.name) continue;
    prevByName.set(String(prev.name).toLowerCase().trim(), prev);
  }

  const rawItems = Array.isArray(parsed)
    ? parsed
    : Array.isArray(parsed?.items)
    ? parsed.items
    : [];

  const normalized = [];
  for (const raw of rawItems) {
    if (!raw || typeof raw !== "object") continue;
    const rawName = String(raw.name || "").trim();
    if (!rawName) continue;

    const qtyNum = Number(raw.qty);
    const qty = Number.isFinite(qtyNum) && qtyNum > 0 ? roundCurrency(qtyNum) : 1;

    const prevMatch = prevByName.get(rawName.toLowerCase());
    const catalogMatch = findCatalogEntry(rawName, catalog);

    let name = rawName;
    let unit = String(raw.unit || "").trim() || prevMatch?.unit || catalogMatch?.unit || "pcs";
    let unitPrice = 0;
    let priceMissing = true;

    if (prevMatch && Number(prevMatch.unit_price) > 0 && !prevMatch.price_missing) {
      // Preserve existing manual or catalog rate when modifying qty/keeping an existing item
      name = prevMatch.name;
      unitPrice = roundCurrency(prevMatch.unit_price);
      priceMissing = false;
    } else if (catalogMatch) {
      name = catalogMatch.name;
      unit = catalogMatch.unit;
      unitPrice = roundCurrency(catalogMatch.unit_price);
      priceMissing = false;
    } else {
      const llmPrice = Number(raw.unit_price);
      if (Number.isFinite(llmPrice) && llmPrice > 0 && !raw.price_missing) {
        unitPrice = roundCurrency(llmPrice);
        priceMissing = false;
      } else {
        unitPrice = 0;
        priceMissing = true;
      }
    }

    const lineTotal = priceMissing ? 0 : roundCurrency(qty * unitPrice);
    normalized.push({
      name,
      qty,
      unit,
      unit_price: unitPrice,
      line_total: lineTotal,
      price_missing: priceMissing,
    });
  }

  const subtotal = roundCurrency(
    normalized.reduce((sum, item) => sum + item.line_total, 0)
  );
  const rawDiscount = Number(parsed?.discount);
  const discount =
    Number.isFinite(rawDiscount) && rawDiscount > 0
      ? Math.min(roundCurrency(rawDiscount), subtotal)
      : 0;
  const grandTotal = roundCurrency(subtotal - discount);
  const missingPriceCount = normalized.filter((item) => item.price_missing).length;
  const summarySpeech = buildSummarySpeech(grandTotal, langInput, missingPriceCount);

  return {
    transcript: String(transcript || "").trim(),
    items: normalized,
    subtotal,
    discount,
    grand_total: grandTotal,
    summary_speech: summarySpeech,
  };
}
