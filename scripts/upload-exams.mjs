// Upload 10 đề (PDF + mp3 + reading.json đã trích xuất) lên Firebase Storage bằng
// JSON API + OAuth access token. File đã tồn tại với đúng dung lượng sẽ được bỏ qua.
//
// Cần access token, lấy bằng một trong các cách:
//   gcloud auth print-access-token                                (Google Cloud SDK)
//   npx firebase-tools login   (rồi dùng token trong ~/.config/configstore/firebase-tools.json
//                               -- trường "accesstoken", hết hạn sau ~1 giờ)
// Đặt biến môi trường trước khi chạy:
//   $env:FIREBASE_ACCESS_TOKEN = (...)
//   $env:FIREBASE_STORAGE_BUCKET = 'toeic-master-fbd74.firebasestorage.app'   (tuỳ chọn)
//
// Dùng: node scripts/upload-exams.mjs [--dry-run] [--force]
//       node scripts/upload-exams.mjs --only test-01,test-02
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { buildPlan, ROOT } from './exams-plan.mjs';

const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const force = args.includes('--force');
const onlyArg = args.includes('--only') ? args[args.indexOf('--only') + 1] : null;
const only = onlyArg ? onlyArg.split(',').map((s) => s.trim()).filter(Boolean) : null;

const bucket = process.env.FIREBASE_STORAGE_BUCKET || 'toeic-master-fbd74.firebasestorage.app';
const token = process.env.FIREBASE_ACCESS_TOKEN || process.env.GOOGLE_ACCESS_TOKEN || '';
if (!token && !dryRun) {
  console.error('Thiếu FIREBASE_ACCESS_TOKEN. Xem hướng dẫn trong EXAMS_DEPLOY.md (gcloud auth print-access-token).');
  process.exit(1);
}

const { plan } = buildPlan({ bucket });
const items = only ? plan.filter((p) => only.some((o) => p.object.startsWith(`exams/${o}/`) || p.object.startsWith('exams/shared/'))) : plan;
const totalMB = items.reduce((s, p) => s + p.size, 0) / 1048576;
console.log(`Bucket: ${bucket} — ${items.length} object, ${totalMB.toFixed(1)} MB${dryRun ? ' (dry-run)' : ''}`);
if (dryRun) {
  for (const p of items) console.log(`  ${p.object}  <- ${p.localPath} (${(p.size / 1048576).toFixed(2)} MB)`);
  process.exit(0);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function uploadJsonApi(path, init) {
  const res = await fetch('https://storage.googleapis.com' + path, {
    ...init,
    headers: { Authorization: 'Bearer ' + token, ...(init && init.headers) },
  });
  return res;
}

async function existsWithSize(object, size) {
  const res = await uploadJsonApi(`/storage/v1/b/${bucket}/o/${encodeURIComponent(object)}`, { method: 'GET' });
  if (!res.ok) return false;
  const meta = await res.json().catch(() => ({}));
  return Number(meta.size) === size;
}

async function uploadResumable(item) {
  const body = readFileSync(item.localPath);
  const sessionRes = await uploadJsonApi(
    `/upload/storage/v1/b/${bucket}/o?uploadType=resumable&name=${encodeURIComponent(item.object)}`,
    { method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Upload-Content-Type': item.contentType, 'X-Upload-Content-Length': String(item.size) },
      body: JSON.stringify({ name: item.object, contentType: item.contentType }) });
  if (!sessionRes.ok) throw new Error(`Tạo resumable session lỗi HTTP ${sessionRes.status}: ${(await sessionRes.text()).slice(0, 300)}`);
  const sessionUri = sessionRes.headers.get('location');
  if (!sessionUri) throw new Error('Thiếu header Location của resumable session');
  let lastErr = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const put = await fetch(sessionUri, { method: 'PUT', headers: { 'Content-Type': item.contentType, 'Content-Length': String(body.length) }, body });
      if (put.ok || put.status === 308) return;
      throw new Error(`PUT lỗi HTTP ${put.status}: ${(await put.text()).slice(0, 300)}`);
    } catch (e) { lastErr = e; await sleep(2000 * (attempt + 1)); }
  }
  throw lastErr;
}

let done = 0; let skipped = 0; let failed = 0; let nextIdx = 0;
async function worker() {
  while (true) {
    const i = nextIdx++;
    if (i >= items.length) return;
    const item = items[i];
    try {
      if (!force && await existsWithSize(item.object, item.size)) {
        skipped++; console.log(`[${i + 1}/${items.length}] bỏ qua (đã có): ${item.object}`);
        continue;
      }
      await uploadResumable(item);
      done++; console.log(`[${i + 1}/${items.length}] OK (${done + skipped}/${items.length}): ${item.object}`);
    } catch (e) {
      failed++; console.error(`[${i + 1}/${items.length}] LỖI ${item.object}: ${e.message}`);
    }
  }
}
await Promise.all([worker(), worker(), worker(), worker()]);
console.log(`\nXong: upload ${done}, bỏ qua ${skipped}, lỗi ${failed}/${items.length}.`);
if (failed) process.exitCode = 1;
