// Copy 10 đề vào public/exams/ để nằm chung trong bản build (dist/exams/)
// và sinh lại public/trainer/exams-manifest.json với URL tương đối /exams/...
// Bộ đề vì thế được host cùng chỗ với web — không cần dịch vụ lưu trữ ngoài.
//
// Dùng: node scripts/copy-exams-to-public.mjs
// File đã tồn tại đúng dung lượng sẽ được bỏ qua (chạy lại sau khi trích xuất
// thêm Reading mới chỉ bổ sung file còn thiếu). public/exams/ đã nằm trong
// .gitignore — không commit 612MB lên git, chỉ deploy thư mục dist đã build.
import { copyFileSync, existsSync, mkdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { buildPlan, ROOT } from './exams-plan.mjs';

const PUBLIC_DIR = join(ROOT, 'public');
// Object name da co tien to "exams/..." nen base la "/" de URL thanh /exams/test-01/...
const { manifest, plan } = buildPlan({ base: '/', suffix: '', bucket: 'same-host' });

let copied = 0; let skipped = 0; let bytes = 0;
for (const item of plan) {
  const dest = join(PUBLIC_DIR, ...item.object.split('/'));
  if (existsSync(dest) && statSync(dest).size === item.size) { skipped++; bytes += item.size; continue; }
  mkdirSync(dirname(dest), { recursive: true });
  copyFileSync(item.localPath, dest);
  copied++; bytes += item.size;
  console.log(`copy ${item.object} (${(item.size / 1048576).toFixed(2)} MB)`);
}

const manifestPath = join(ROOT, 'public', 'trainer', 'exams-manifest.json');
writeFileSync(manifestPath, JSON.stringify(manifest, null, 1) + '\n');
console.log(`\nXong: copy mới ${copied}, bỏ qua ${skipped}/${plan.length} file — ${(bytes / 1048576).toFixed(1)} MB trong public/exams/`);
console.log(`Manifest: ${manifestPath}`);
for (const t of manifest.tests) {
  console.log(`${t.id}: audio=${t.audioFiles.length} readingExam=${t.readingExamUrl ? 'đã trích xuất' : 'chưa (web sẽ trích xuất bằng Gemini lần đầu)'}`);
}
