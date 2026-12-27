// Kiểm tra đề ôn mặc định: meta "thu muc ao" mà createBundledFolder() trong
// public/trainer/web-api.js tạo ra (tu manifest) phai duoc inspectFolderMeta()
// (code that cua Trainer) phan loai dung: Reading, Listening, transcript, answer key, 54 audio.
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const __dirname = path.dirname(fileURLToPath(import.meta.url));

const root = path.resolve(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'public', 'trainer', 'web-api.js'), 'utf8');
const start = src.indexOf('var AUDIO_RE');
const end = src.indexOf('function toPublicStudy');
assert.ok(start > 0 && end > start, 'khong tim thay vung classify/inspect trong web-api.js');
const factory = new Function(src.slice(start, end) + '\nreturn { inspectFolderMeta: inspectFolderMeta };');
const { inspectFolderMeta } = factory();

const manifest = JSON.parse(fs.readFileSync(path.join(root, 'public', 'trainer', 'exams-manifest.json'), 'utf8'));
assert.strictEqual(manifest.tests.length, 10, 'manifest phai co 10 test');

for (const test of manifest.tests) {
  // Mo phong dung cac addFile() trong createBundledFolder()
  const folderId = 'bundled:' + test.id;
  const files = [];
  const add = (rel, name, url) => { if (url) files.push({ name, relativePath: rel, virtualPath: folderId + '#' + rel, url }); };
  add('Reading/' + test.readingPdfName, test.readingPdfName, test.readingPdfUrl);
  add('Listening/' + test.listeningPdfName, test.listeningPdfName, test.listeningPdfUrl);
  add('Listening/' + test.transcriptPdfName, test.transcriptPdfName, test.transcriptPdfUrl);
  add('Listening/' + test.answerKeyPdfName, test.answerKeyPdfName, test.answerKeyPdfUrl);
  for (const a of test.audioFiles || []) add('Listening/' + a.name, a.name, a.url);

  const ins = inspectFolderMeta({ id: folderId, name: test.title, files });
  assert.strictEqual(ins.readingEntry && ins.readingEntry.name, test.readingPdfName, `${test.id}: reading`);
  assert.strictEqual(ins.listeningEntry && ins.listeningEntry.name, test.listeningPdfName, `${test.id}: listening`);
  assert.strictEqual(ins.transcriptEntry && ins.transcriptEntry.name, test.transcriptPdfName, `${test.id}: transcript`);
  assert.strictEqual(ins.answerKeyEntry && ins.answerKeyEntry.name, test.answerKeyPdfName, `${test.id}: answer key`);
  assert.strictEqual(ins.audioEntries.length, 54, `${test.id}: audio phai du 54, duoc ${ins.audioEntries.length}`);
  assert.ok(ins.audioEntries.every((e) => e.url), `${test.id}: moi audio phai co url Storage`);
  assert.ok(ins.readingEntry.url && ins.listeningEntry.url, `${test.id}: PDF phai co url`);
  if (test.readingExamUrl) assert.ok(test.readingExamId, `${test.id}: co readingExamUrl thi phai co readingExamId`);
}
console.log('bundledExams.test.js: OK (10 test phan loai dung)');
