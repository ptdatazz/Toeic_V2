// Upload 10 đề (PDF + mp3 + reading.json đã trích xuất) lên Cloudflare R2 bằng S3 API.
// File đã tồn tại với đúng dung lượng sẽ được bỏ qua nên chạy lại an toàn.
//
// Biến môi trường cần có (PowerShell):
//   $env:R2_ACCOUNT_ID       = '...'   (trang R2 Overview / Manage R2 API Tokens)
//   $env:R2_ACCESS_KEY_ID    = '...'   (Manage R2 API Tokens -> Create API token, Object Read & Write)
//   $env:R2_SECRET_ACCESS_KEY= '...'
//   $env:R2_BUCKET           = 'toeic-exams'                          (tuỳ chọn, mặc định toeic-exams)
//   $env:R2_PUBLIC_BASE      = 'https://pub-xxx.r2.dev'               (để sinh URL nhất quán với manifest)
//
// Dùng: node scripts/upload-r2.mjs [--dry-run] [--force]
//       node scripts/upload-r2.mjs --only test-01,test-02
import { HeadObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { readFileSync } from 'node:fs';
import { buildPlan } from './exams-plan.mjs';

const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const force = args.includes('--force');
const onlyArg = args.includes('--only') ? args[args.indexOf('--only') + 1] : null;
const only = onlyArg ? onlyArg.split(',').map((s) => s.trim()).filter(Boolean) : null;

const bucket = process.env.R2_BUCKET || 'toeic-exams';
const accountId = process.env.R2_ACCOUNT_ID || '';
const accessKeyId = process.env.R2_ACCESS_KEY_ID || '';
const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY || '';
const publicBase = process.env.R2_PUBLIC_BASE || 'https://pub-REPLACE.r2.dev/';
if (!dryRun && (!accountId || !accessKeyId || !secretAccessKey)) {
  console.error('Thiếu R2_ACCOUNT_ID / R2_ACCESS_KEY_ID / R2_SECRET_ACCESS_KEY. Xem EXAMS_DEPLOY.md.');
  process.exit(1);
}

const { plan } = buildPlan({ base: publicBase, suffix: '', bucket });
const items = only ? plan.filter((p) => only.some((o) => p.object.startsWith(`exams/${o}/`) || p.object.startsWith('exams/shared/'))) : plan;
const totalMB = items.reduce((s, p) => s + p.size, 0) / 1048576;
console.log(`Bucket R2: ${bucket} — ${items.length} object, ${totalMB.toFixed(1)} MB${dryRun ? ' (dry-run)' : ''}`);
if (dryRun) {
  for (const p of items) console.log(`  ${p.object}  <- ${p.localPath} (${(p.size / 1048576).toFixed(2)} MB)`);
  process.exit(0);
}

const client = new S3Client({
  region: 'auto',
  endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
  credentials: { accessKeyId, secretAccessKey },
});

async function existsWithSize(object, size) {
  try {
    const head = await client.send(new HeadObjectCommand({ Bucket: bucket, Key: object }));
    return head.ContentLength === size;
  } catch { return false; }
}

async function uploadOne(item) {
  const body = readFileSync(item.localPath);
  let lastErr = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      await client.send(new PutObjectCommand({
        Bucket: bucket, Key: item.object, Body: body,
        ContentType: item.contentType, ContentLength: body.length,
        CacheControl: 'public, max-age=86400',
      }));
      return;
    } catch (e) {
      lastErr = e;
      await new Promise((r) => setTimeout(r, 2000 * (attempt + 1)));
    }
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
      await uploadOne(item);
      done++; console.log(`[${i + 1}/${items.length}] OK (${done + skipped}/${items.length}): ${item.object}`);
    } catch (e) {
      failed++; console.error(`[${i + 1}/${items.length}] LỖI ${item.object}: ${e.message}`);
    }
  }
}
await Promise.all([worker(), worker(), worker(), worker()]);
console.log(`\nXong: upload ${done}, bỏ qua ${skipped}, lỗi ${failed}/${items.length}.`);
if (failed) process.exitCode = 1;
