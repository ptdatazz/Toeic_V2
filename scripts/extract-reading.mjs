// Trích xuất sẵn Reading (Part 5-7) từ RC-TEST n.pdf bằng Gemini, dùng lại prompt/logic
// y hệt public/trainer/web-api.js (EXTRACT_PROMPT, callJson, mergeResults...) để JSON đầu ra
// tương thích 100% với Trainer: { passages, questions[{number,part,stem,choices,passageId,solution}], missing, noPassage }
// cộng id = SHA-1(16 hex) của file PDF + solutionPromptVersion=1 (giống loadPdfExamByBuffer).
//
// Dùng: node scripts/extract-reading.mjs --test 1        (một đề)
//       node scripts/extract-reading.mjs --all           (cả 10 đề, checkpoint từng chunk)
//       node scripts/extract-reading.mjs --test 1 --force
// Key: .env (VITE_GEMINI_API_KEY, phân cách bằng dấu phẩy) hoặc env GEMINI_API_KEYS.
// Thư mục đề: env EBOOK_DIR, mặc định ../../Toeic/Ebook tính từ repo root.
// Đầu ra: scripts/output/reading/test-XX.json (+ checkpoint scripts/output/chunks/test-XX/chunk-i.json)
import { PDFDocument } from 'pdf-lib';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const EBOOK_DIR = process.env.EBOOK_DIR || resolve(ROOT, '..', 'Toeic', 'Ebook');
const OUT_DIR = join(ROOT, 'scripts', 'output');
const LETTERS = ['A', 'B', 'C', 'D'];
const DEFAULT_MODEL = 'gemini-3.8-flash';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function loadKeys() {
  const keys = [];
  const envPath = join(ROOT, '.env');
  if (existsSync(envPath)) {
    for (const line of readFileSync(envPath, 'utf8').split(/\r?\n/)) {
      const m = line.match(/^\s*(?:export\s+)?VITE_GEMINI_API_KEY\s*=\s*(.+?)\s*$/);
      if (m) keys.push(...m[1].replace(/^["']|["']$/g, '').split(','));
    }
  }
  if (process.env.GEMINI_API_KEYS) keys.push(...process.env.GEMINI_API_KEYS.split(','));
  if (process.env.GEMINI_API_KEY) keys.push(process.env.GEMINI_API_KEY);
  return keys.map((k) => k.trim()).filter(Boolean);
}
const KEYS = loadKeys();
if (!KEYS.length) { console.error('Chưa có Gemini API key (đặt VITE_GEMINI_API_KEY trong .env).'); process.exit(1); }
let activeKeyIndex = 0;

async function geminiGenerate(parts, model, temperature = 0.1) {
  let lastErr = null; let allQuota = true;
  for (let offset = 0; offset < KEYS.length; offset++) {
    const idx = (activeKeyIndex + offset) % KEYS.length;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 180000);
    try {
      const res = await fetch(
        'https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(model) +
        ':generateContent?key=' + encodeURIComponent(KEYS[idx]),
        { method: 'POST', signal: ctrl.signal, headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ contents: [{ role: 'user', parts }],
            generationConfig: { responseMimeType: 'application/json', temperature } }) });
      clearTimeout(timer);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const err = new Error((data?.error?.message) || res.statusText || ('HTTP ' + res.status));
        err.status = res.status; throw err;
      }
      if (idx !== activeKeyIndex) { activeKeyIndex = idx; console.log(`  [key] đã chuyển sang key ${idx + 1}/${KEYS.length}`); }
      return (((data?.candidates?.[0]?.content?.parts) || []).map((p) => p.text || '').join(''));
    } catch (e) {
      clearTimeout(timer); lastErr = e;
      const msg = String((e && e.message) || e);
      const quota = e.status === 429 || /\b429\b|RESOURCE_EXHAUSTED|quota/i.test(msg);
      const keyBad = /API key not valid|API_KEY_INVALID|PERMISSION_DENIED/i.test(msg);
      allQuota = allQuota && quota;
      if (!quota && !keyBad) throw e;
    }
  }
  throw allQuota ? new Error('GEMINI_QUOTA_EXCEEDED') : lastErr;
}

function parseJson(text) {
  return JSON.parse(String(text || '').trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, ''));
}

async function callJson(parts, model, temperature) {
  const chain = [...new Set([model, 'gemini-3.8-flash', 'gemini-2.5-flash'].filter(Boolean))];
  let lastErr = null; let firstOverload = null;
  for (const m of chain) {
    let attempts = 0;
    while (true) {
      try { return parseJson(await geminiGenerate(parts, m, temperature)); }
      catch (e) {
        lastErr = e;
        const msg = String((e && e.message) || e); const status = e.status || 0;
        if (/API key not valid|API_KEY_INVALID|PERMISSION_DENIED|Chưa có Gemini/.test(msg)) throw e;
        if (status === 429 || /GEMINI_QUOTA_EXCEEDED|RESOURCE_EXHAUSTED/i.test(msg)) throw new Error('GEMINI_QUOTA_EXCEEDED');
        if (status === 404 || /not found|NOT_FOUND/i.test(msg)) break; // đổi model
        const overload = status >= 500 || /\b(429|500|503|504)\b|UNAVAILABLE|high demand|overloaded|DEADLINE_EXCEEDED/i.test(msg);
        if (overload && !firstOverload) firstOverload = e;
        const maxAttempts = overload ? 3 : 2;
        if (attempts < maxAttempts) { attempts++; await sleep(overload ? [5000, 15000][attempts - 1] : 1500 * attempts); continue; }
        break; // đổi model
      }
    }
  }
  throw firstOverload || lastErr;
}

// --- prompt + normalize + merge: chép nguyên từ public/trainer/web-api.js ---
const EXTRACT_PROMPT = 'The attached PDF pages are part of a TOEIC Reading test (Part 5, 6 and 7). Extract EVERY multiple-choice question that is fully visible in these pages. Skip direction/instruction boxes.\n\n' +
  'Return ONLY JSON. Extract the text and solve every extracted question during the same request:\n' +
  '{\n  "passages": [\n    { "id": "p1", "text": "full text of one reading text" }\n  ],\n  "questions": [\n    {\n      "number": 101,\n      "passage_id": null,\n      "stem": "question text",\n      "choices": { "A": "...", "B": "...", "C": "...", "D": "..." },\n      "solution": {\n        "answer": "A|B|C|D",\n        "topic": "question type / tested point",\n        "translation": "short Vietnamese translation of the question or relevant text",\n        "reasoning": "Vietnamese explanation for why the correct answer fits",\n        "choice_explanations": {\n          "A": "Vietnamese explanation of why A is right or wrong",\n          "B": "Vietnamese explanation of why B is right or wrong",\n          "C": "Vietnamese explanation of why C is right or wrong",\n          "D": "Vietnamese explanation of why D is right or wrong"\n        }\n      }\n    }\n  ]\n}\n\n' +
  'Rules:\n' +
  '- Copy passage, question, and choice text exactly as printed. Do not translate or correct the extracted English text.\n' +
  '- After extracting each question, determine its correct answer and provide the complete solution shown above. Explain all four choices in Vietnamese, including why the correct answer fits and why each other choice does not.\n' +
  '- Use the associated passage and the question wording as evidence. Do not invent facts; if the visible text is insufficient to determine an answer reliably, set "solution" to null.\n' +
  '- Part 5 (questions 101-130): passage_id = null. Keep the blank as "-------" in the stem.\n' +
  '- Part 6 (131-146): put the whole text (memo, e-mail, notice...) in "passages", writing each blank as "[131]", "[132]"... using the printed blank number. The question stem must be "Blank [131]". Choices can be words or whole sentences.\n' +
  '- Part 7 (147-200): each text set (single text or two/three texts) is ONE passage; separate multiple texts with a line "--- Text 2 ---". Convert tables, forms, receipts, schedules, order forms, text-message chats and ads into plain text; keep table rows one per line using " | " between columns; keep sender/date/subject headers; keep sentence-insertion markers like [1] [2] [3] [4] and "— [1] —" exactly.\n' +
  '- For "In which of the positions marked [1], [2], [3], and [4] does the following sentence best belong?" the stem MUST include the full sentence to insert.\n' +
  '- If a question has choices (A)-(D) but its reading text is not visible in these pages, still include the question with passage_id = null.\n' +
  '- If a question is cut off and you cannot see all four choices, omit it.\n' +
  '- Questions that refer to a "paragraph N, line M" or quote a word/phrase must keep that wording in the stem.';

const partOf = (n) => (n >= 101 && n <= 130 ? 5 : n >= 131 && n <= 146 ? 6 : n >= 147 && n <= 200 ? 7 : 0);

function normalizeChoices(ch) {
  const out = {};
  if (!ch || typeof ch !== 'object') return out;
  Object.entries(ch).forEach(([k, v]) => {
    const m = String(k).match(/[A-Da-d]/);
    if (m && v != null && String(v).trim() !== '') out[m[0].toUpperCase()] = String(v).trim();
  });
  return out;
}

function normalizeSolution(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const answer = String(raw.answer || '').trim().toUpperCase().match(/^[A-D]$/);
  if (!answer) return null;
  const explanations = raw.choice_explanations || raw.choiceExplanations || raw.wrong || {};
  const choiceExplanations = {};
  for (const letter of LETTERS) {
    const ex = explanations[letter];
    if (ex != null && String(ex).trim()) choiceExplanations[letter] = String(ex).trim();
  }
  if (Object.keys(choiceExplanations).length !== LETTERS.length) return null;
  return {
    answer: answer[0],
    topic: String(raw.topic || ''), translation: String(raw.translation || ''),
    reasoning: String(raw.reasoning || ''), choiceExplanations,
    wrong: raw.wrong && typeof raw.wrong === 'object' ? raw.wrong : {},
    vocab: Array.isArray(raw.vocab) ? raw.vocab : [],
  };
}

function mergeResults(results) {
  const best = new Map();
  results.forEach((data) => {
    const local = new Map();
    ((data && data.passages) || []).forEach((p) => { if (p && p.id != null && p.text) local.set(String(p.id), String(p.text).trim()); });
    ((data && data.questions) || []).forEach((raw) => {
      const number = parseInt(raw && raw.number, 10);
      if (!Number.isInteger(number) || number < 101 || number > 200) return;
      const choices = normalizeChoices(raw.choices);
      if (Object.keys(choices).length < 4) return;
      const passageText = raw.passage_id != null ? local.get(String(raw.passage_id)) || null : null;
      const part = partOf(number); const needsPassage = part !== 5;
      const solution = normalizeSolution(raw.solution);
      const score = 1000 + (needsPassage && passageText ? 500 + Math.min(passageText.length, 3000) / 10 : 0) +
        (solution ? 300 : 0) + Math.min(String(raw.stem || '').length, 300) / 100;
      const prev = best.get(number);
      if (!prev || score > prev.score) {
        best.set(number, { score, passageText,
          q: { number, part, stem: String(raw.stem || '').trim(), choices, solution } });
      }
    });
  });
  const passages = {}; const idByText = new Map(); const questions = [];
  Array.from(best.keys()).sort((a, b) => a - b).forEach((number) => {
    const entry = best.get(number); let passageId = null;
    if (entry.passageText) {
      const key = entry.passageText.replace(/\s+/g, ' ').slice(0, 160);
      if (!idByText.has(key)) {
        const id = 'p' + (Object.keys(passages).length + 1);
        idByText.set(key, id); passages[id] = entry.passageText;
      }
      passageId = idByText.get(key);
    }
    questions.push({ ...entry.q, passageId });
  });
  const have = new Set(questions.map((q) => q.number));
  const missing = [];
  for (let n = 101; n <= 200; n++) if (!have.has(n)) missing.push(n);
  const noPassage = questions.filter((q) => q.part !== 5 && !q.passageId).map((q) => q.number);
  return { passages, questions, missing, noPassage };
}

async function splitPdf(buffer) {
  const src = await PDFDocument.load(buffer, { ignoreEncryption: true });
  const total = src.getPageCount();
  const chunks = [];
  for (let start = 0; start < total; start += 5) {
    const end = Math.min(total, start + 6);
    const doc = await PDFDocument.create();
    const idxs = [];
    for (let i = start; i < end; i++) idxs.push(i);
    (await doc.copyPages(src, idxs)).forEach((p) => doc.addPage(p));
    chunks.push({ start: start + 1, end, base64: Buffer.from(await doc.save()).toString('base64') });
    if (end >= total) break;
  }
  return { total, chunks };
}

const sha1Hex16 = (buf) => createHash('sha1').update(buf).digest('hex').slice(0, 16);

async function extractTest(n, force) {
  const pad = String(n).padStart(2, '0');
  const pdfPath = join(EBOOK_DIR, `Test ${n}`, 'Reading', `RC-TEST ${n}.pdf`);
  if (!existsSync(pdfPath)) throw new Error(`Không thấy ${pdfPath}`);
  const buffer = readFileSync(pdfPath);
  const examId = sha1Hex16(buffer);
  const outPath = join(OUT_DIR, 'reading', `test-${pad}.json`);
  if (!force && existsSync(outPath)) {
    const old = JSON.parse(readFileSync(outPath, 'utf8'));
    console.log(`Test ${n}: đã có ${outPath} (${old.questions?.length} câu) — bỏ qua (--force để làm lại)`);
    return old;
  }
  console.log(`Test ${n}: ${pdfPath} (${(buffer.length / 1048576).toFixed(1)} MB, id=${examId})`);
  const { total, chunks } = await splitPdf(buffer);
  console.log(`  ${total} trang -> ${chunks.length} chunk`);
  const chunkDir = join(OUT_DIR, 'chunks', `test-${pad}`);
  mkdirSync(chunkDir, { recursive: true });
  const results = new Array(chunks.length);
  let done = 0; let nextIdx = 0; let firstError = null;
  async function worker() {
    if (firstError) return;
    const i = nextIdx++;
    if (i >= chunks.length) return;
    const c = chunks[i];
    const ckPath = join(chunkDir, `chunk-${i}.json`);
    try {
      let data = null;
      if (!force && existsSync(ckPath)) data = JSON.parse(readFileSync(ckPath, 'utf8'));
      if (!data) {
        data = await callJson(
          [{ inlineData: { mimeType: 'application/pdf', data: c.base64 } }, { text: EXTRACT_PROMPT }],
          DEFAULT_MODEL);
        writeFileSync(ckPath, JSON.stringify(data));
      }
      results[i] = data; done++;
      console.log(`  chunk ${i + 1}/${chunks.length} (trang ${c.start}-${c.end}) xong: ${done}/${chunks.length}`);
      await worker();
    } catch (e) { if (!firstError) firstError = e; }
  }
  await Promise.all([worker(), worker()]);
  if (firstError) throw firstError;
  const exam = mergeResults(results.filter(Boolean));
  exam.id = examId;
  exam.title = `RC-TEST ${n}.pdf`;
  exam.solutionPromptVersion = 1;
  exam._savedAt = new Date().toISOString();
  if (!exam.questions.length) throw new Error(`Test ${n}: không trích xuất được câu nào`);
  mkdirSync(join(OUT_DIR, 'reading'), { recursive: true });
  writeFileSync(outPath, JSON.stringify(exam, null, 1));
  const solved = exam.questions.filter((q) => q.solution).length;
  console.log(`Test ${n} XONG: ${exam.questions.length}/100 câu, có lời giải ${solved}, thiếu=[${exam.missing.join(',')}] chưa đoạn=[${exam.noPassage.join(',')}] -> ${outPath}`);
  return exam;
}

const args = process.argv.slice(2);
const force = args.includes('--force');
const testArg = args.find((a) => a.startsWith('--test')) ? Number((args.find((a) => a.startsWith('--test'))).split('=')[1] ?? args[args.indexOf('--test') + 1]) : null;
const tests = args.includes('--all') ? [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] : testArg ? [testArg] : [];
if (!tests.length) { console.error('Dùng: node scripts/extract-reading.mjs (--test <1-10> | --all) [--force]'); process.exit(1); }
console.log(`Keys: ${KEYS.length}, thư mục đề: ${EBOOK_DIR}`);
for (const n of tests) {
  try { await extractTest(n, force); }
  catch (e) { console.error(`Test ${n} LỖI: ${e.message}`); if (!args.includes('--all')) process.exitCode = 1; }
}
