import test from "node:test";
import assert from "node:assert/strict";
import {
  buildExtractionSystemPrompt,
  buildSummarySpeech,
  parseAndNormalizeBill,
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
  assert.match(prompt, /NEVER drop or ignore an item/i);
  assert.match(prompt, /default to "pcs"/i);
  assert.match(prompt, /"Maggi"/);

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
