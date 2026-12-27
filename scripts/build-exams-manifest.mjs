// Tạo public/trainer/exams-manifest.json (danh sách 10 đề mặc định cho Trainer)
// và scripts/output/upload-plan.json (map object trên Storage -> file local).
//
// Dùng: node scripts/build-exams-manifest.mjs [--bucket <bucket>] [--base <url-prefix>] [--suffix <sfx>]
// Mặc định từ env R2_PUBLIC_BASE (vd https://pub-xxx.r2.dev) — suffix rỗng kiểu Cloudflare R2.
// Không truyền --base/R2_PUBLIC_BASE thì dùng URL Firebase Storage .../v0/b/<bucket>/o/<encoded object>?alt=media.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildPlan, ROOT } from './exams-plan.mjs';

const args = process.argv.slice(2);
const opt = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : null;
};
const baseArg = opt('--base') || process.env.R2_PUBLIC_BASE || null;
const suffixArg = opt('--suffix');
const usingR2 = !!baseArg;
const { manifest, plan } = buildPlan({
  bucket: opt('--bucket') || (usingR2 ? (process.env.R2_BUCKET || 'toeic-exams') : undefined),
  base: baseArg || undefined,
  suffix: suffixArg !== null ? suffixArg : (usingR2 ? '' : undefined),
});
const manifestPath = join(ROOT, 'public', 'trainer', 'exams-manifest.json');
writeFileSync(manifestPath, JSON.stringify(manifest, null, 1) + '\n');
mkdirSync(join(ROOT, 'scripts', 'output'), { recursive: true });
const planPath = join(ROOT, 'scripts', 'output', 'upload-plan.json');
writeFileSync(planPath, JSON.stringify(plan, null, 1) + '\n');

const totalMB = plan.reduce((s, p) => s + p.size, 0) / 1048576;
for (const t of manifest.tests) {
  console.log(`${t.id}: reading=${t.readingPdfName ? 'OK' : 'THIEU'} listening=${t.listeningPdfName ? 'OK' : 'THIEU'} ` +
    `transcript=${t.transcriptPdfName ? 'OK' : '-'} audio=${t.audioFiles.length} readingExam=${t.readingExamUrl ? 'da trich xuat' : 'CHUA (se trich xuat bang Gemini o trinh duyet)'}`);
}
console.log(`\nManifest: ${manifestPath}`);
console.log(`Upload plan: ${planPath} — ${plan.length} object, ${totalMB.toFixed(1)} MB`);
