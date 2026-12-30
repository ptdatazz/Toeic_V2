// Trích xuất sẵn câu hỏi Listening (Part 1-4) từ LC-TEST n.pdf bằng Gemini,
// port nguyên LC_EXTRACT_PROMPT + mergeListeningResults của public/trainer/web-api.js
// để JSON đầu ra khớp 100% với cache IndexedDB 'listeningQuestions' của Trainer:
// { id = SHA-1(16 hex) của PDF Listening, questions: [{number, part, stem, choices,
//   photoDescription, graphicText}] }.
// Nhờ vậy web tải listening.json có sẵn trên host thay vì gọi AI mỗi lần vào đề.
//
// Dùng: node scripts/extract-listening.mjs --test 1        (một đề)
//       node scripts/extract-listening.mjs --all           (cả 10 đề, checkpoint từng chunk)
//       node scripts/extract-listening.mjs --test 1 --force
// Key: .env (VITE_GEMINI_API_KEY, phân cách bằng dấu phẩy) hoặc env GEMINI_API_KEYS.
// Thư mục đề: env EBOOK_DIR, mặc định ../../Toeic/Ebook tính từ repo root.
// Đầu ra: scripts/output/listening/test-XX.json (+ checkpoint scripts/output/lc-chunks/test-XX/)
import { PDFDocument } from 'pdf-lib';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const EBOOK_DIR = process.env.EBOOK_DIR || resolve(ROOT, '..', 'Toeic', 'Ebook');
const OUT_DIR = join(ROOT, 'scripts', 'output');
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
      return (((data?.candidates?.[0]?.content?.parts) || []).map((p) => p.text || []).join(''));
    } catch (e) {
      clearTimeout(timer); lastErr = e;
      const quota = e.status === 429 || /\b429\b|RESOURCE_EXHAUSTED|quota/i.test(e.message);
      const keyBad = /API key not valid|API_KEY_INVALID|PERMISSION_DENIED/i.test(e.message);
      allQuota = allQuota && quota;
      if (!quota && !keyBad) throw e;
    }
  }
  throw allQuota ? new Error('GEMINI_QUOTA_EXCEEDED') : lastErr;
}

function parseJson(text) {
  return JSON.parse(String(text || '').trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, ''));
}

async function callJson(parts, model, temperature = 0.1) {
  const chain = [...new Set([model, 'gemini-3.8-flash', 'gemini-2.5-flash'].filter(Boolean))];
  let lastErr = null; let firstOverload = null;
  for (const m of chain) {
    let attempts = 0;
    while (true) {
      try { return parseJson(await geminiGenerate(parts, m, temperature)); }
      catch (e) {
        lastErr = e; const status = e.status || 0;
        if (/API key not valid|API_KEY_INVALID|PERMISSION_DENIED|Chưa có Gemini/.test(e.message)) throw e;
        if (status === 429 || /GEMINI_QUOTA_EXCEEDED/.test(e.message)) { lastErr = new Error('GEMINI_QUOTA_EXCEEDED'); break; } // het quota model nay -> thu model du phong (quota tinh theo model)
        if (status === 404 || /not found|NOT_FOUND/i.test(e.message)) break;
        const overload = status >= 500 || /\b(429|500|503|504)\b|UNAVAILABLE|high demand|overloaded|DEADLINE_EXCEEDED/i.test(e.message);
        if (overload && !firstOverload) firstOverload = e;
        const maxAttempts = overload ? 3 : 2;
        if (attempts < maxAttempts) { attempts++; await sleep(overload ? [5000, 15000][attempts - 1] : 1500 * attempts); continue; }
        break;
      }
    }
  }
  throw firstOverload || lastErr;
}

// --- prompt + merge: chép nguyên từ public/trainer/web-api.js ---
const LC_EXTRACT_PROMPT = 'The attached PDF pages are part of a TOEIC Listening test booklet (Part 1-4, questions 1-100). Extract EVERY listening question visible in these pages.\n\n' +
  'Return ONLY JSON:\n' +
  '{"questions":[{"number":1,"part":1,"stem":"printed question text or null","choices":{"A":"...","B":"...","C":"...","D":"..."},"photo_description":"Part 1 only: one-sentence description of the photo in English; otherwise null","graphic_text":"transcribed table/graphic for this question group, otherwise null"}]}\n\n' +
  'Rules:\n' +
  '- Copy printed question stems and choices exactly as printed. Never invent options.\n' +
  '- Part 1 (questions 1-6): photos only, usually no printed stem/options: set choices={} and describe each photo briefly in photo_description.\n' +
  '- Part 2 (7-31): the question is printed but response choices are usually NOT printed: set choices={} unless choices are actually printed on the page.\n' +
  '- Part 3 (32-70) and Part 4 (71-100): copy each printed question stem and all printed choices A-D.\n' +
  '- Tables, order forms, schedules, ads or other graphics belonging to a question group: transcribe them into a "graphic_text" field on the FIRST question of that group only (other questions in the group get graphic_text=null). Convert tables to plain text, one row per line, columns separated by " | ", including titles and header lines like client/date.\n' +
  '- Omit questions cut off at page edges with incomplete choices.';

function lcPartOf(n) {
  if (n >= 1 && n <= 6) return 1;
  if (n >= 7 && n <= 31) return 2;
  if (n >= 32 && n <= 70) return 3;
  if (n >= 71 && n <= 100) return 4;
  return 0;
}

function normalizeChoices(ch) {
  const out = {};
  if (!ch || typeof ch !== 'object') return out;
  for (const [k, v] of Object.entries(ch)) {
    const m = String(k).match(/[A-Da-d]/);
    if (m && v != null && String(v).trim() !== '') out[m[0].toUpperCase()] = String(v).trim();
  }
  return out;
}

function mergeListeningResults(results) {
  const best = new Map();
  results.forEach((data) => {
    // Model đôi khi trả mảng trực tiếp thay vì bọc {questions:[...]} — chấp nhận cả hai
    (Array.isArray(data) ? data : (data && data.questions) || []).forEach((raw) => {
      const number = parseInt(raw && raw.number, 10);
      if (!Number.isInteger(number) || number < 1 || number > 100) return;
      const choices = normalizeChoices(raw.choices);
      const q = {
        number,
        part: lcPartOf(number),
        stem: raw.stem ? String(raw.stem).trim() : '',
        choices,
        photoDescription: raw.photo_description ? String(raw.photo_description).trim() : '',
        graphicText: raw.graphic_text ? String(raw.graphic_text).trim() : '',
      };
      const score = Object.keys(choices).length * 100 + q.stem.length + (q.photoDescription ? 10 : 0) + (q.graphicText ? 50 : 0);
      const prev = best.get(number);
      if (!prev || score > prev.score) best.set(number, { score, q });
    });
  });
  return [...best.values()].map((e) => e.q).sort((a, b) => a.number - b.number);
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
  const pdfPath = join(EBOOK_DIR, `Test ${n}`, 'Listening', `LC-TEST ${n}.pdf`);
  if (!existsSync(pdfPath)) throw new Error(`Không thấy ${pdfPath}`);
  const buffer = readFileSync(pdfPath);
  const examId = sha1Hex16(buffer);
  const outPath = join(OUT_DIR, 'listening', `test-${pad}.json`);
  if (!force && existsSync(outPath)) {
    const old = JSON.parse(readFileSync(outPath, 'utf8'));
    console.log(`Test ${n}: đã có ${outPath} (${old.questions?.length} câu) — bỏ qua (--force để làm lại)`);
    return old;
  }
  console.log(`Test ${n}: ${pdfPath} (${(buffer.length / 1048576).toFixed(1)} MB, id=${examId})`);
  const { total, chunks } = await splitPdf(buffer);
  console.log(`  ${total} trang -> ${chunks.length} chunk`);
  const chunkDir = join(OUT_DIR, 'lc-chunks', `test-${pad}`);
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
          [{ inlineData: { mimeType: 'application/pdf', data: c.base64 } }, { text: LC_EXTRACT_PROMPT }],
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
  const questions = mergeListeningResults(results.filter(Boolean));
  if (!questions.length) throw new Error(`Test ${n}: không trích xuất được câu nào`);
  const have = new Set(questions.map((q) => q.number));
  const missing = [];
  for (let qn = 1; qn <= 100; qn++) if (!have.has(qn)) missing.push(qn);
  const withChoices = questions.filter((q) => Object.keys(q.choices || {}).length >= 4).length;
  const exam = { id: examId, title: `LC-TEST ${n}.pdf`, questions, _savedAt: new Date().toISOString() };
  mkdirSync(join(OUT_DIR, 'listening'), { recursive: true });
  writeFileSync(outPath, JSON.stringify(exam, null, 1));
  console.log(`Test ${n} XONG: ${questions.length}/100 câu, đủ 4 lựa chọn ${withChoices} câu, thiếu=[${missing.join(',')}] -> ${outPath}`);
  return exam;
}

const args = process.argv.slice(2);
const force = args.includes('--force');
const testArg = args.find((a) => a.startsWith('--test')) ? Number((args.find((a) => a.startsWith('--test'))).split('=')[1] ?? args[args.indexOf('--test') + 1]) : null;
const tests = args.includes('--all') ? [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] : testArg ? [testArg] : [];
if (!tests.length) { console.error('Dùng: node scripts/extract-listening.mjs (--test <1-10> | --all) [--force]'); process.exit(1); }
console.log(`Keys: ${KEYS.length}, thư mục đề: ${EBOOK_DIR}`);
for (const n of tests) {
  try { await extractTest(n, force); }
  catch (e) { console.error(`Test ${n} LỖI: ${e.message}`); if (!args.includes('--all')) process.exitCode = 1; }
}
