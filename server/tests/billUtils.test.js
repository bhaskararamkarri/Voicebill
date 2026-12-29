import test from "node:test";
import assert from "node:assert/strict";
import {
  SUPPORTED_LANGUAGES,
  buildExtractionSystemPrompt,
  buildFinalBill,
  buildSummarySpeech,
  mergeCatalogs,
  parseAndBuildModifiedBill,
  parseAndNormalizeBill,
  parseScannedCatalogItems,
  resolveLanguage,
  splitTranscriptIntoBatches,
  stripCodeFences,
} from "../src/billUtils.js";

const SAMPLE_CATALOG = [
  {
    id: "sona-masoori-rice",
    name: "Sona Masoori Rice",
    unit: "kg",
    unit_price: 60,
    aliases: ["rice", "biyyam", "chawal"],
  },
  {
    id: "sunflower-oil",
    name: "Sunflower Oil",
    unit: "liter",
    unit_price: 145,
    aliases: ["oil", "tel"],
  },
  {
    id: "eggs",
    name: "Eggs",
    unit: "piece",
    unit_price: 7,
    aliases: ["egg", "anda", "gudlu"],
  },
];

test("stripCodeFences removes markdown json fences", () => {
  const input = '```json\n{"items":[]}\n```';
  assert.equal(stripCodeFences(input), '{"items":[]}');
  assert.equal(stripCodeFences('{"items":[]}'), '{"items":[]}');
});

test("parseAndNormalizeBill recomputes wrong LLM math and enforces catalog prices", () => {
  const llmOutput = `\`\`\`json
  {
    "transcript": "2 kg rice and half liter oil",
    "items": [
      { "name": "biyyam", "qty": 2, "unit": "kg", "unit_price": 999, "line_total": 1998, "price_missing": false },
      { "name": "Sunflower Oil", "qty": 0.5, "unit": "liter", "unit_price": 145, "line_total": 999, "price_missing": false },
      { "name": "Maggi Noodles", "qty": 2, "unit": "packet", "unit_price": 0, "line_total": 0, "price_missing": true }
    ],
    "grand_total": 2997,
    "summary_speech": "Wrong total"
  }\`\`\``;

  const bill = parseAndNormalizeBill(llmOutput, "2 kg rice and half liter oil", SAMPLE_CATALOG, "en");

  assert.equal(bill.items.length, 3);
  assert.equal(bill.items[0].name, "Sona Masoori Rice");
  assert.equal(bill.items[0].unit_price, 60);
  assert.equal(bill.items[0].line_total, 120);
  assert.equal(bill.items[0].price_missing, false);

  assert.equal(bill.items[1].line_total, 72.5);
  assert.equal(bill.items[2].name, "Maggi Noodles");
  assert.equal(bill.items[2].price_missing, true);
  assert.equal(bill.items[2].unit_price, 0);
  assert.equal(bill.items[2].line_total, 0);

  assert.equal(bill.grand_total, 192.5);
  assert.equal(bill.summary_speech, "Total bill is 192.50 rupees. 1 item needs a price.");
});

test("buildSummarySpeech generates natural Telugu, Hindi, and English strings", () => {
  assert.equal(buildSummarySpeech(120, "en"), "Total bill is 120 rupees.");
  assert.equal(buildSummarySpeech(120, "te"), "మొత్తం బిల్లు 120 రూపాయలు.");
  assert.equal(buildSummarySpeech(120, "hi"), "कुल बिल 120 रुपये है।");
  assert.match(buildSummarySpeech(120, "te", 2), /2 వస్తువులకు ధర నమోదు చేయాలి/);
  assert.match(buildSummarySpeech(120, "hi", 1), /1 सामान की कीमत/);
});

test("parseAndNormalizeBill keeps mixed listed and unlisted items and ignores guessed prices", () => {
  const prompt = buildExtractionSystemPrompt(SAMPLE_CATALOG, "en");
  assert.match(prompt, /NEVER drop or skip an item/i);
  assert.match(prompt, /"pcs"/i);
  assert.match(prompt, /ఉల్లిపాయలు/);

  const llmOutput = JSON.stringify({
    transcript: "2 kg rice, 1 packet Maggi, 2 Dairy Milk",
    items: [
      { name: "rice", qty: 2, unit: "kg", unit_price: 60, line_total: 120, price_missing: false },
      { name: "Maggi", qty: 1, unit: "packet", unit_price: 14, line_total: 14, price_missing: false },
      { name: "Dairy Milk", qty: 2, unit: "", unit_price: 0, line_total: 0, price_missing: true },
    ],
    grand_total: 134,
    summary_speech: "Total bill is 134 rupees.",
  });

  const bill = parseAndNormalizeBill(
    llmOutput,
    "2 kg rice, 1 packet Maggi, 2 Dairy Milk",
    SAMPLE_CATALOG,
    "en"
  );

  assert.equal(bill.items.length, 3);

  assert.equal(bill.items[0].name, "Sona Masoori Rice");
  assert.equal(bill.items[0].unit_price, 60);
  assert.equal(bill.items[0].line_total, 120);
  assert.equal(bill.items[0].price_missing, false);

  assert.equal(bill.items[1].name, "Maggi");
  assert.equal(bill.items[1].qty, 1);
  assert.equal(bill.items[1].unit, "packet");
  assert.equal(bill.items[1].unit_price, 0);
  assert.equal(bill.items[1].line_total, 0);
  assert.equal(bill.items[1].price_missing, true);

  assert.equal(bill.items[2].name, "Dairy Milk");
  assert.equal(bill.items[2].qty, 2);
  assert.equal(bill.items[2].unit, "pcs");
  assert.equal(bill.items[2].unit_price, 0);
  assert.equal(bill.items[2].line_total, 0);
  assert.equal(bill.items[2].price_missing, true);

  assert.equal(bill.grand_total, 120);
  assert.equal(bill.summary_speech, "Total bill is 120 rupees. 2 items need a price.");
});

test("splitTranscriptIntoBatches preserves all 32 Telugu items and decimal quantities", () => {
  const longTelugu =
    "బియ్యం, గోధుమపిండి 1 kg, మైదాపిండి 1 kg, శనగపిండి 1 kg, బియ్యంపిండి 1 kg, ఉప్మా రవ్వ, అటుకులు, సగ్గుబియ్యం, కందిపప్పు, మినపప్పు, పెసరపప్పు, పెసలు, శనగపప్పు, శనగలు, పట్నాల పప్పు, పసుపు, ఆవాలు, జీలకర్ర, ధనియాలు, మెంతులు, ఇంగువ, ఎండుమిర్చి, పంచదార, బెల్లం, నూనె, నువ్వులు, వేరుశెనగపప్పు, జీడిపప్పు, సబ్బు, tea పొడి, అగ్గిపిండి, అగరబత్తులు.";

  const batches = splitTranscriptIntoBatches(longTelugu, 15);
  assert.equal(batches.length, 3);

  const recombined = batches.flatMap((b) => b.split(",").map((s) => s.trim()).filter(Boolean));
  assert.equal(recombined.length, 32);

  // Decimal numbers stay intact
  const decimalBatches = splitTranscriptIntoBatches("1.5 kg rice, 0.5 liter oil", 15);
  assert.equal(decimalBatches.length, 1);
  assert.equal(decimalBatches[0], "1.5 kg rice, 0.5 liter oil");
});

test("parseAndNormalizeBill matches bilingual catalog names and merges duplicate items", () => {
  const llmOutput = JSON.stringify({
    items: [
      { name: "బియ్యం (Sona Masoori Rice)", qty: 2, unit: "kg", price_missing: false },
      { name: "ఆవాలు (Mustard Seeds)", qty: 1, unit: "pcs", price_missing: true },
    ],
  });

  const bill = parseAndNormalizeBill(llmOutput, "2 kg biyyam, mustard seeds", SAMPLE_CATALOG, "te");
  assert.equal(bill.items.length, 2);
  assert.equal(bill.items[0].name, "Sona Masoori Rice");
  assert.equal(bill.items[0].unit_price, 60);
  assert.equal(bill.items[0].line_total, 120);
  assert.equal(bill.items[1].name, "ఆవాలు (Mustard Seeds)");
  assert.equal(bill.items[1].price_missing, true);
  assert.equal(bill.grand_total, 120);

  // Merging duplicates across batches
  const merged = buildFinalBill(
    [
      { name: "Sona Masoori Rice", qty: 2, unit: "kg", unit_price: 60, line_total: 120, price_missing: false },
      { name: "Sona Masoori Rice", qty: 1, unit: "kg", unit_price: 60, line_total: 60, price_missing: false },
    ],
    "rice x3",
    "en"
  );
  assert.equal(merged.items.length, 1);
  assert.equal(merged.items[0].qty, 3);
  assert.equal(merged.items[0].line_total, 180);
  assert.equal(merged.grand_total, 180);
});

test("parseAndNormalizeBill handles 14-item Telugu/English vegetable list without quantities", () => {
  const transcript =
    "ఉల్లిపాయలు kg, బంగాళదుంపలు, టమోటా, వంకాయ, బెండకాయ, మునక్కాయ, పచ్చిమిర్చి, అల్లం, వెల్లుల్లి, నిమ్మకాయ, carrot, cabbage, పాలకూర, కరివేపాకు.";

  const vegCatalog = [
    { name: "Onions", unit: "kg", unit_price: 40, aliases: ["ఉల్లిపాయలు", "onion"] },
    { name: "Potatoes", unit: "kg", unit_price: 30, aliases: ["బంగాళదుంపలు", "potato"] },
    { name: "Tomatoes", unit: "kg", unit_price: 35, aliases: ["టమాటాలు", "టమోటా", "tomato"] },
    { name: "Green Chillies", unit: "kg", unit_price: 80, aliases: ["పచ్చిమిర్చి", "green chilli"] },
    { name: "Ginger", unit: "kg", unit_price: 120, aliases: ["అల్లం", "ginger"] },
  ];

  // Simulate missing, null, 0, and non-numeric quantities (like Sarvam occasionally emitting strings)
  const llmOutput = JSON.stringify({
    items: [
      { name: "Onions", qty: 1, unit: "kg", price_missing: false },
      { name: "Potatoes", qty: null, unit: "kg", price_missing: false },
      { name: "Tomatoes", qty: 0, unit: "kg", price_missing: false },
      { name: "Brinjal", price_missing: true },
      { name: "Lady Finger", qty: null, unit: "pcs", price_missing: true },
      { name: "Drumstick", qty: -2, unit: "pcs", price_missing: true },
      { name: "Green Chillies", qty: "pachi mirchi", unit: "kg", price_missing: false },
      { name: "Ginger", unit: "kg", price_missing: false },
      { name: "Garlic", qty: 1, unit: "pcs", price_missing: true },
      { name: "Lemon", qty: 1, unit: "pcs", price_missing: true },
      { name: "Carrot", qty: 1, unit: "pcs", price_missing: true },
      { name: "Cabbage", qty: 1, unit: "pcs", price_missing: true },
      { name: "Spinach", qty: 1, unit: "pcs", price_missing: true },
      { name: "Curry Leaves", qty: 1, unit: "pcs", price_missing: true },
    ],
  });

  const bill = parseAndNormalizeBill(llmOutput, transcript, vegCatalog, "te");
  assert.equal(bill.items.length, 14);
  for (const item of bill.items) {
    assert.equal(item.qty, 1, `Expected qty=1 for ${item.name}`);
  }

  // Catalog items matched with real prices
  assert.equal(bill.items[0].name, "Onions");
  assert.equal(bill.items[0].unit_price, 40);
  assert.equal(bill.items[0].price_missing, false);
  assert.equal(bill.items[6].name, "Green Chillies");
  assert.equal(bill.items[6].unit_price, 80);

  // Unlisted items preserved with price_missing: true and unit_price: 0
  assert.equal(bill.items[3].name, "Brinjal");
  assert.equal(bill.items[3].unit, "pcs");
  assert.equal(bill.items[3].unit_price, 0);
  assert.equal(bill.items[3].line_total, 0);
  assert.equal(bill.items[3].price_missing, true);

  // 40 + 30 + 35 + 80 + 120 = 305; 9 unlisted items
  assert.equal(bill.grand_total, 305);
  assert.match(bill.summary_speech, /305/);
  assert.match(bill.summary_speech, /9 వస్తువులకు/);
});

test("all 11 languages resolve cleanly (including od-IN) with summary speech templates", () => {
  const keys = Object.keys(SUPPORTED_LANGUAGES);
  assert.equal(keys.length, 11);
  assert.equal(resolveLanguage("od-IN").code, "od-IN");
  assert.equal(resolveLanguage("odia").code, "od-IN");
  assert.equal(resolveLanguage("or-IN").code, "od-IN");
  assert.equal(resolveLanguage("ta").code, "ta-IN");
  assert.equal(resolveLanguage("bn").code, "bn-IN");

  for (const key of keys) {
    const base = buildSummarySpeech(250, key, 0);
    const missing = buildSummarySpeech(250, key, 2);
    assert.ok(base.includes("250"), `Missing amount in ${key}: ${base}`);
    assert.ok(missing.includes("250") && missing.includes("2"), `Missing count in ${key}: ${missing}`);
  }
});

test("mergeCatalogs overrides base prices and parseScannedCatalogItems sanitizes OCR output", () => {
  const scanned = parseScannedCatalogItems(
    JSON.stringify({
      items: [
        { name: "Sona Masoori Rice", unit: "kg", unit_price: 72 },
        { name: "Maggi Noodles", unit: "packet", unit_price: 14 },
        { name: "Bad Row", unit: "kg", unit_price: 0 },
        { name: "maggi noodles", unit: "packet", unit_price: 15 },
      ],
    })
  );
  assert.equal(scanned.length, 2);
  assert.equal(scanned[0].unit_price, 72);
  assert.equal(scanned[1].name, "Maggi Noodles");

  const merged = mergeCatalogs(SAMPLE_CATALOG, scanned);
  const rice = merged.find((i) => i.name === "Sona Masoori Rice");
  const maggi = merged.find((i) => i.name === "Maggi Noodles");
  assert.equal(rice.unit_price, 72);
  assert.equal(rice.custom, true);
  assert.equal(maggi.unit_price, 14);
  assert.equal(maggi.custom, true);
});

test("parseAndBuildModifiedBill handles remove, qty update, manual price preserve, add, and discount", () => {
  const currentItems = [
    { name: "Sona Masoori Rice", qty: 2, unit: "kg", unit_price: 60, line_total: 120, price_missing: false },
    { name: "Milk", qty: 1, unit: "packet", unit_price: 34, line_total: 34, price_missing: false },
    { name: "Custom Masala", qty: 1, unit: "packet", unit_price: 50, line_total: 50, price_missing: false },
  ];

  const llmOutput = JSON.stringify({
    items: [
      { name: "Sona Masoori Rice", qty: 3, unit: "kg", unit_price: 0, price_missing: false },
      { name: "Custom Masala", qty: 2, unit: "packet", unit_price: 0, price_missing: false },
      { name: "Biscuits", qty: 2, unit: "packet", price_missing: true },
    ],
    discount: 20,
  });

  const bill = parseAndBuildModifiedBill(
    llmOutput,
    "remove milk, make rice 3 kg, custom masala 2, add 2 biscuits, give 20 discount",
    currentItems,
    SAMPLE_CATALOG,
    "en"
  );

  assert.equal(bill.items.length, 3);
  assert.equal(bill.items[0].line_total, 180); // 3 * 60
  assert.equal(bill.items[1].unit_price, 50); // preserved manual price
  assert.equal(bill.items[1].line_total, 100);
  assert.equal(bill.items[2].price_missing, true);
  assert.equal(bill.subtotal, 280);
  assert.equal(bill.discount, 20);
  assert.equal(bill.grand_total, 260);
  assert.match(bill.summary_speech, /260/);
});
