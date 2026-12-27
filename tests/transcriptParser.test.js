// Chay bang: npm test
// Kiem tra parser transcript Listening trong public/trainer/web-api.js
// (tach doan ham giua COMMON_ENGLISH va canvasToBlobPng de chay bang Node).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const src = readFileSync(new URL("../public/trainer/web-api.js", import.meta.url), "utf8");
const start = src.indexOf("var COMMON_ENGLISH");
const end = src.indexOf("function canvasToBlobPng");
assert.ok(start >= 0 && end > start, "khong tim thay doan parser transcript");
const parser = new Function(
  src.slice(start, end) +
    ";return { inferTestNumberFromName, inferTestNumberFromNames, detectTestNumberInText," +
    " splitOptionSegments, pdfTextContentToLines, extractEnglishScriptsFromPage," +
    " extractIndividualScriptsFromPage, findTranscriptScript, dedupeTranscriptScripts };"
)();

// ---- infer so test tu ten file: "TEST_SCRIPTS 2" truoc day khong khop mau cu
assert.equal(parser.inferTestNumberFromName("LC-TEST_SCRIPTS 2.pdf"), 2);
assert.equal(parser.inferTestNumberFromName("LC-TEST 2.pdf"), 2);
assert.equal(parser.inferTestNumberFromName("Test 02_Part 1_01.mp3"), 2);
assert.equal(parser.inferTestNumberFromName("scripts.pdf"), null);
assert.equal(
  parser.inferTestNumberFromNames(["Test 02_Part 1_01.mp3", "Test 02_Part 2_07.mp3"]),
  2
);

// ---- tach options inline, khong bat nham chu "A" dau cau
assert.deepEqual(parser.splitOptionSegments("A woman is here."), [
  { option: null, text: "A woman is here." },
]);
assert.deepEqual(parser.splitOptionSegments("(A) foo bar (B) baz qux"), [
  { option: "A", text: "foo bar" },
  { option: "B", text: "baz qux" },
]);

// Dung lines gia lap OCR/text-layer: moi dong gom cac word co bbox.
function makeLines(specs) {
  return specs.map((spec) => {
    let x = spec.x ?? 40;
    const words = spec.text.split(" ").map((w) => {
      const width = 6 * w.length + 4;
      const word = {
        text: w,
        confidence: 90,
        bbox: { x0: x, x1: x + width, y0: spec.y, y1: spec.y + 14 },
      };
      x += width + 6;
      return word;
    });
    return {
      words,
      text: spec.text,
      bbox: {
        x0: words[0].bbox.x0,
        x1: words[words.length - 1].bbox.x1,
        y0: spec.y,
        y1: spec.y + 14,
      },
    };
  });
}
const W = 1000;
const H = 1400;

// ---- Part 1: so cau va option (A) nam cung dong, khong co chu TEST nao tren trang
const part1 = parser.extractIndividualScriptsFromPage(
  makeLines([
    { text: "1. (A) A woman is putting clothes in a machine.", y: 100 },
    { text: "(B) A woman is folding towels on the table.", y: 130 },
    { text: "(C) A woman is standing by the dryer.", y: 160 },
    { text: "(D) A woman is holding a detergent bottle.", y: 190 },
    { text: "2. (A) A man is riding a bicycle.", y: 230 },
    { text: "(B) A man is fixing a car engine.", y: 260 },
    { text: "(C) A man is washing a car.", y: 290 },
    { text: "(D) A man is driving a truck.", y: 320 },
  ]),
  W, H, null
);
assert.equal(part1.length, 2, "Part 1 phai tach duoc ca cau 1 va 2");
assert.equal(part1[0].questionStart, 1);
assert.equal(part1[0].testNumber, null, "thieu so test van giu script (testNumber null)");
assert.match(part1[0].text, /\(D\) A woman is holding/);

// ---- Part 2: loi thoai + options inline
const part2 = parser.extractIndividualScriptsFromPage(
  makeLines([
    { text: "7. Where are you going this evening with them?", y: 400 },
    { text: "(A) To the gym near my house.", y: 430 },
    { text: "(B) With my friends from work.", y: 460 },
    { text: "(C) At six in the evening.", y: 490 },
  ]),
  W, H, 2
);
assert.equal(part2.length, 1);
assert.equal(part2[0].testNumber, 2);
assert.match(part2[0].text, /Where are you going/);
assert.match(part2[0].text, /\(C\) At six/);

// ---- Bang dap an dau trang (sach YBM) khong duoc sinh header gia; cau 1 that phai thang
const withGrid = parser.extractIndividualScriptsFromPage(
  makeLines([
    { text: "1 (C) 2 (A) 3 (B) 4 (C) 5 (C)", y: 60 },
    { text: "6 (A) 7 (A) 8 (A) 9 (A) 10 (B)", y: 90 },
    { text: "1", y: 200 },
    { text: "(A) She's standing in line.", y: 320 },
    { text: "(B) She's looking in her handbag.", y: 350 },
    { text: "(C) She's using a touch screen.", y: 380 },
    { text: "(D) She's tying her scarf.", y: 410 },
  ]),
  W, H, 8
);
assert.equal(withGrid.length, 1);
assert.match(withGrid[0].text, /touch screen/);

// ---- Header "1" gia nam tren khoi A-C (kieu cau 30 bi gan nham cau 1) phai bi loai
const fakeHeader = parser.extractIndividualScriptsFromPage(
  makeLines([
    { text: "1", y: 100 },
    { text: "(A) I should grab a few more lenses.", y: 140 },
    { text: "(B) Yes, the model is very talented.", y: 170 },
    { text: "(C) We will design the advertisements soon.", y: 200 },
  ]),
  W, H, 8
);
assert.equal(fakeHeader.length, 0, "khoi A-C khong co D khong duoc nhan la Part 1");

// ---- Part 2 thieu option C phai bi loai (tranh nhan khoi khac)
const incompletePart2 = parser.extractIndividualScriptsFromPage(
  makeLines([
    { text: "7. Where are you going this evening?", y: 100 },
    { text: "(A) To the gym near my house.", y: 140 },
    { text: "(B) With my friends from work.", y: 170 },
  ]),
  W, H, 8
);
assert.equal(incompletePart2.length, 0);

// ---- Marker (C) bi OCR doc sai thanh (©)/(0) van nhan duoc theo thu tu; Part 1 thieu (B) van duoc nhan neu co (D)
const misreadMarkers = parser.extractIndividualScriptsFromPage(
  makeLines([
    { text: "7. Where are you going this evening with them?", y: 100 },
    { text: "(A) To the gym near my house.", y: 140 },
    { text: "(0) At six in the evening.", y: 170 },
    { text: "8. When is the rent payment due now?", y: 220 },
    { text: "(A) Sorry, we only accept cash.", y: 260 },
    { text: "(c) Sounds reasonable to me.", y: 290 },
  ]),
  W, H, 8
);
// Cau 7 thieu (B) that (chi co A roi (0)->C) nen bi loai; cau 8 co A va (c) o vi tri B -> cung bi loai vi khong du ABC.
assert.equal(misreadMarkers.length, 0);

const misreadC = parser.extractIndividualScriptsFromPage(
  makeLines([
    { text: "28. Will the actors names be listed?", y: 100 },
    { text: "(A) About our musical.", y: 140 },
    { text: "(B) It hasnt arrived yet.", y: 170 },
    { text: "(©) Thats what I heard.", y: 200 },
  ]),
  W, H, 8
);
assert.equal(misreadC.length, 1);
assert.match(misreadC[0].text, /\(C\) Thats what I heard/);

const part1MissingB = parser.extractIndividualScriptsFromPage(
  makeLines([
    { text: "1", y: 100 },
    { text: "(A) She's standing in line.", y: 140 },
    { text: "(C) She's using a touch screen.", y: 170 },
    { text: "(D) She's tying her scarf.", y: 200 },
  ]),
  W, H, 8
);
assert.equal(part1MissingB.length, 1);

// ---- OCR tra trung dong option (manh + day du) van nhan duoc, giu ban day du
const duplicateOptionLine = parser.extractIndividualScriptsFromPage(
  makeLines([
    { text: "29. You're in charge of the training, right?", y: 100 },
    { text: "(A) I've be", y: 140 },
    { text: "(A) I've been exercising every morning.", y: 165 },
    { text: "(B) That video game hasn't been released yet.", y: 195 },
    { text: "(C) Vance is who you should speak to.", y: 225 },
  ]),
  W, H, 8
);
assert.equal(duplicateOptionLine.length, 1);
assert.match(duplicateOptionLine[0].text, /\(A\) I've been exercising/);

// ---- Header gia o xa phia tren "om" options cua cau khac (cach >0.22 trang) phai bi loai
const farHeader = parser.extractIndividualScriptsFromPage(
  makeLines([
    { text: "2", y: 100 },
    { text: "some vocabulary words from above", y: 200 },
    { text: "(A) She is standing in line.", y: 520 },
    { text: "(B) She is looking in her bag.", y: 550 },
    { text: "(C) She is using a screen.", y: 580 },
    { text: "(D) She is tying her scarf.", y: 610 },
  ]),
  W, H, 8
);
assert.equal(farHeader.length, 0);

// ---- (D) rac khong phai tieng Anh (tu phan giai thich) khong duoc lam du option cuoi
const garbageLastOption = parser.extractIndividualScriptsFromPage(
  makeLines([
    { text: "3", y: 100 },
    { text: "(A) A traffic signal is being installed.", y: 140 },
    { text: "(B) A passenger bus has two levels.", y: 170 },
    { text: "(C) A motorcycle is locked to a post.", y: 200 },
    { text: "(D) BES AUC", y: 230 },
  ]),
  W, H, 8
);
assert.equal(garbageLastOption.length, 0);

// ---- Dedupe giu ban dung chuan (A..D) du ban sai dai hon
const deduped = parser.dedupeTranscriptScripts([
  { testNumber: 8, questionStart: 1, questionEnd: 1, text: "(A) I should grab a few more lenses.\n(B) Yes, the model is very talented.\n(C) We will design the advertisements soon.\nSH A eo) Ae?" },
  { testNumber: 8, questionStart: 1, questionEnd: 1, text: "(A) She's standing in line.\n(B) She's looking in her handbag.\n(D) She's tying her scarf." },
]);
assert.equal(deduped.length, 1);
assert.match(deduped[0].text, /standing in line/);

// ---- Cau hoi Part 3/4 bi gan nham thanh Part 1 (co stem la cau hoi + 4 options) phai bi loai
const part3AsPart1 = parser.extractIndividualScriptsFromPage(
  makeLines([
    { text: "1", y: 100 },
    { text: "What is the purpose of the announcement?", y: 140 },
    { text: "(A) To introduce new customer service agents", y: 180 },
    { text: "(B) To provide an update on a technology issue", y: 210 },
    { text: "(C) To present gifts to longtime employees", y: 240 },
    { text: "(D) To familiarize staff with a new sales item", y: 270 },
  ]),
  W, H, 8
);
assert.equal(part3AsPart1.length, 0);

// ---- Dedupe: ban that khong stem o trang dau thang ban dai hon bi gan nham o trang cuoi (kieu cau 98)
const deduped98 = parser.dedupeTranscriptScripts([
  { testNumber: 8, questionStart: 1, questionEnd: 1, page: 30, text: "What is the purpose of the announcement?\n(A) To introduce new customer service agents\n(B) To provide an update on a technology issue\n(C) To present gifts to longtime employees\n(D) To familiarize staff with a new sales item" },
  { testNumber: 8, questionStart: 1, questionEnd: 1, page: 1, text: "(A) She's standing in line.\n(B) She's looking in her handbag.\n(C) She's using a touch screen.\n(D) She's tying her scarf." },
]);
assert.equal(deduped98.length, 1);
assert.match(deduped98[0].text, /standing in line/);

// ---- Part 3: khoang cau 32-34
const part3 = parser.extractEnglishScriptsFromPage(
  makeLines([
    { text: "Questions 32-34 refer to the following conversation.", y: 100 },
    { text: "M: Hello, how can I help you today?", y: 140 },
    { text: "W: I would like to book a table for tonight.", y: 170 },
    { text: "M: Of course, what time would you like?", y: 210 },
  ]),
  W, H, 2
);
assert.equal(part3.length, 1);
assert.deepEqual([part3[0].questionStart, part3[0].questionEnd], [32, 34]);
assert.match(part3[0].text, /book a table/);

// ---- Lop chu san co trong PDF (pdf.js) -> lines -> script Part 1 cho test 2
const viewport = {
  width: W,
  height: H,
  convertToViewportPoint: (x, y) => [x, H - y],
};
const item = (str, x, yTop) => ({ str, transform: [12, 0, 0, 12, x, H - yTop] });
const textLines = parser.pdfTextContentToLines(
  {
    items: [
      item("TEST_SCRIPTS 2", 40, 40),
      item("1.", 40, 90),
      item("(A) A woman is putting clothes in a machine.", 70, 90),
      item("(B) A woman is folding towels on the table.", 70, 120),
      item("(C) A woman is standing by the dryer.", 70, 150),
      item("(D) A woman is holding a detergent bottle.", 70, 180),
    ],
  },
  viewport
);
const fromText = parser.extractIndividualScriptsFromPage(textLines, W, H, null);
assert.equal(fromText.length, 1);
assert.equal(fromText[0].testNumber, 2);
assert.match(fromText[0].text, /putting clothes/);

// ---- Khop script: lech so test / lech khoang van tim duoc o cac lop sau
const scripts = [
  { testNumber: 2, questionStart: 1, questionEnd: 1, text: "q1" },
  { testNumber: 2, questionStart: 32, questionEnd: 35, text: "g" },
];
assert.equal(parser.findTranscriptScript(scripts, 1, 1, 1).text, "q1");
assert.equal(parser.findTranscriptScript(scripts, 2, 32, 34).text, "g");
assert.equal(parser.findTranscriptScript(scripts, 2, 99, 99), null);

console.log("transcriptParser.test.js: OK");
