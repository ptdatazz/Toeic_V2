// Quét thư mục Ebook (Test 1..10) thành kế hoạch upload lên Firebase Storage
// + manifest cho Trainer. Dùng chung bởi build-exams-manifest.mjs và upload-exams.mjs.
//
// Quy ước object trên Storage:
//   exams/test-01/Reading/RC-TEST 1.pdf
//   exams/test-01/Listening/LC-TEST 1.pdf, LC-TEST_SCRIPTS 1.pdf, <54 file mp3>
//   exams/test-01/reading.json            (JSON đã trích xuất sẵn, nếu có)
//   exams/shared/ANSWER KEY [LISTENING].pdf  (dedupe: cả 10 test dùng chung 1 file)
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const DEFAULT_EBOOK_DIR = process.env.EBOOK_DIR || resolve(ROOT, '..', 'Toeic', 'Ebook');
export const DEFAULT_BUCKET = process.env.FIREBASE_STORAGE_BUCKET || 'toeic-master-fbd74.firebasestorage.app';

const CONTENT_TYPES = {
  '.pdf': 'application/pdf', '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4',
  '.wav': 'audio/wav', '.ogg': 'audio/ogg', '.json': 'application/json',
};
export function contentTypeOf(name) {
  const ext = name.slice(name.lastIndexOf('.')).toLowerCase();
  return CONTENT_TYPES[ext] || 'application/octet-stream';
}

export function publicUrl(objectName, base, suffix) {
  const b = base.endsWith('/') ? base : base + '/';
  // Firebase Storage (/o/<object>) bat buoc encode ca dau /; CDN/R2 dung path-style: encode tung segment, giu nguyen /
  if (b.includes('firebasestorage.googleapis.com')) return b + encodeURIComponent(objectName) + (suffix || '');
  return b + objectName.split('/').map(encodeURIComponent).join('/') + (suffix || '');
}

export function defaultBaseAndSuffix(bucket) {
  return {
    base: `https://firebasestorage.googleapis.com/v0/b/${bucket}/o/`,
    suffix: '?alt=media',
  };
}

const sha1Hex16 = (buf) => createHash('sha1').update(buf).digest('hex').slice(0, 16);
const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

function listFiles(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true })
    .filter((e) => e.isFile())
    .map((e) => e.name)
    .sort(collator.compare);
}

/**
 * @returns {{ manifest: object, plan: Array<{object:string, localPath:string, contentType:string, size:number}> }}
 */
export function buildPlan({ ebookDir = DEFAULT_EBOOK_DIR, bucket = DEFAULT_BUCKET, base, suffix, extractedDir, extractedListeningDir } = {}) {
  const def = defaultBaseAndSuffix(bucket);
  base = base || def.base;
  suffix = suffix === undefined ? def.suffix : suffix;
  extractedDir = extractedDir || join(ROOT, 'scripts', 'output', 'reading');
  extractedListeningDir = extractedListeningDir || join(ROOT, 'scripts', 'output', 'listening');

  const tests = [];
  const plan = [];
  const planByObject = new Map();
  const addToPlan = (object, localPath) => {
    if (planByObject.has(object)) return planByObject.get(object);
    const item = { object, localPath, contentType: contentTypeOf(object), size: statSync(localPath).size };
    planByObject.set(object, item);
    plan.push(item);
    return item;
  };

  // Gom ANSWER KEY: kiểm tra hash — chỉ các bản giống hệt mới dedupe về exams/shared/.
  const answerKeyByHash = new Map(); // hash -> {name, localPath}
  for (let n = 1; n <= 10; n++) {
    const dir = join(ebookDir, `Test ${n}`, 'Listening');
    const name = listFiles(dir).find((f) => /answer|key/i.test(f) && /\.pdf$/i.test(f));
    if (!name) continue;
    const localPath = join(dir, name);
    const hash = sha1Hex16(readFileSync(localPath));
    if (!answerKeyByHash.has(hash)) answerKeyByHash.set(hash, { name, localPath });
  }

  for (let n = 1; n <= 10; n++) {
    const pad = String(n).padStart(2, '0');
    const id = `test-${pad}`;
    const baseDir = join(ebookDir, `Test ${n}`);
    if (!existsSync(baseDir)) throw new Error(`Thiếu thư mục ${baseDir}`);
    const listeningDir = join(baseDir, 'Listening');
    const readingDir = join(baseDir, 'Reading');

    const readingFiles = listFiles(readingDir).filter((f) => /\.pdf$/i.test(f));
    const readingName = readingFiles.find((f) => /^rc[\s_.-]/i.test(f)) || readingFiles[0] || null;
    const listeningFiles = listFiles(listeningDir).filter((f) => /\.pdf$/i.test(f));
    const transcriptName = listeningFiles.find((f) => /script|transcript/i.test(f)) || null;
    const answerKeyName = listeningFiles.find((f) => /answer|key/i.test(f)) || null;
    const listeningName = listeningFiles.find((f) => f !== transcriptName && f !== answerKeyName &&
      (/^lc[\s_.-]/i.test(f) || !transcriptName)) || null;
    const audioNames = listFiles(listeningDir).filter((f) => /\.(mp3|m4a|wav|ogg)$/i.test(f));

    const entry = {
      id, number: n, title: `Test ${n}`,
      readingPdfName: readingName,
      listeningPdfName: listeningName,
      transcriptPdfName: transcriptName,
      answerKeyPdfName: answerKeyName,
      readingPdfUrl: null, listeningPdfUrl: null, transcriptPdfUrl: null, answerKeyPdfUrl: null,
      readingExamUrl: null, readingExamId: null,
      listeningExamUrl: null, listeningExamId: null,
      audioFiles: [],
    };

    if (readingName) {
      const localPath = join(readingDir, readingName);
      const object = `exams/${id}/Reading/${readingName}`;
      addToPlan(object, localPath);
      entry.readingPdfUrl = publicUrl(object, base, suffix);
      entry.readingExamId = sha1Hex16(readFileSync(localPath)); // khớp sha1Hex16() trong web-api.js
    }
    if (listeningName) {
      const object = `exams/${id}/Listening/${listeningName}`;
      const lcPath = join(listeningDir, listeningName);
      addToPlan(object, lcPath);
      entry.listeningPdfUrl = publicUrl(object, base, suffix);
      entry.listeningExamId = sha1Hex16(readFileSync(lcPath)); // khóa cache IndexedDB 'listeningQuestions'
    }
    if (transcriptName) {
      const object = `exams/${id}/Listening/${transcriptName}`;
      addToPlan(object, join(listeningDir, transcriptName));
      entry.transcriptPdfUrl = publicUrl(object, base, suffix);
    }
    if (answerKeyName) {
      const localPath = join(listeningDir, answerKeyName);
      const hash = sha1Hex16(readFileSync(localPath));
      const shared = answerKeyByHash.get(hash);
      // Cùng hash với bản đầu tiên -> dùng chung 1 object exams/shared/ (addToPlan tự dedupe)
      const object = shared
        ? 'exams/shared/ANSWER KEY [LISTENING].pdf'
        : `exams/${id}/Listening/${answerKeyName}`;
      addToPlan(object, localPath);
      entry.answerKeyPdfUrl = publicUrl(object, base, suffix);
    }
    for (const name of audioNames) {
      const object = `exams/${id}/Listening/${name}`;
      addToPlan(object, join(listeningDir, name));
      entry.audioFiles.push({ name, url: publicUrl(object, base, suffix) });
    }
    const extractedPath = join(extractedDir, `${id}.json`);
    if (existsSync(extractedPath)) {
      const object = `exams/${id}/reading.json`;
      addToPlan(object, extractedPath);
      entry.readingExamUrl = publicUrl(object, base, suffix);
    }
    const extractedListeningPath = join(extractedListeningDir, `${id}.json`);
    if (existsSync(extractedListeningPath)) {
      const object = `exams/${id}/listening.json`;
      addToPlan(object, extractedListeningPath);
      entry.listeningExamUrl = publicUrl(object, base, suffix);
    }
    tests.push(entry);
  }

  const manifest = {
    version: 1,
    generatedAt: new Date().toISOString(),
    bucket,
    tests,
  };
  return { manifest, plan };
}
