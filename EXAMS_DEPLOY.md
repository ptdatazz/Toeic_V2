# Đưa 10 đề Ebook lên làm đề ôn mặc định (host cùng web)

Trainer đã hỗ trợ sẵn "đề ôn mặc định": trang chủ hiện danh sách Test 1–10
(`public/trainer/exams-manifest.json`), bấm vào là học ngay Listening + Reading,
không cần chọn thư mục. File PDF/mp3/JSON nằm ngay trong bản build tại `/exams/...`
— deploy web là có đề, không cần dịch vụ lưu trữ ngoài, không cần thẻ thanh toán.

## 1. Trích xuất sẵn Reading cho 10 đề (không tốn quota lúc học)

Cần Gemini key trong `.env` (`VITE_GEMINI_API_KEY`, nhiều key cách nhau bằng dấu phẩy).
Script port nguyên prompt/logic của `public/trainer/web-api.js`, checkpoint từng chunk
(`scripts/output/chunks/`) nên lỗi giữa chừng chạy lại tiếp được:

```powershell
node scripts/extract-reading.mjs --test 1        # thử 1 đề trước (~6 chunk)
node scripts/extract-reading.mjs --all           # cả 10 đề
```

Đầu ra: `scripts/output/reading/test-01.json` … `test-10.json` (mỗi file gồm cả lời giải
từng câu 101–200). Kiểm tra dòng `XONG: 100/100 câu, có lời giải …, thiếu=[…]`.

## 2. Copy đề vào public/ và sinh manifest

```powershell
node scripts/copy-exams-to-public.mjs
```

Copy toàn bộ PDF/mp3 (và `reading.json` nếu đã trích xuất) vào `public/exams/`
612MB / 573 file, đồng thời sinh `public/trainer/exams-manifest.json`
với URL `/exams/test-01/Reading/RC-TEST%201.pdf` dạng này.
File đã có đúng dung lượng được bỏ qua — chạy lại sau khi trích xuất thêm đề mới là đủ.
Thư mục `public/exams/` nằm trong `.gitignore`: **không commit 612MB lên git**,
nó chỉ đi vào bản build `dist/` khi deploy.

## 3. Build và deploy như bình thường

```powershell
npm run build   # dist/ chứa cả exams/ (612MB) lẫn trainer/exams-manifest.json
```

Deploy thư mục `dist/` lên hosting hiện tại của web (Firebase Hosting / Vercel /
Netlify / VPS...). Mở web → **Luyện Nghe & Đọc — Đề PDF** → mục **Đề ôn mặc định**
(Test 1–10) → bấm vào học ngay: Reading mở từ JSON trích xuất sẵn, Listening phát
mp3 trực tiếp từ cùng origin (không cần CORS, không cần API key để trích xuất).

> **Giới hạn băng thông tùy hosting:** 1 lượt làm trọn một đề tải ~60MB.
> Firebase Hosting gói Spark chỉ cho 360MB tải/ngày (≈6 lượt/ngày cho toàn hệ thống) —
> nếu dùng hosting này mà nhiều người học cùng lúc sẽ chạm trần trong ngày.
> Netlify/Vercel gói free cho ~100GB/tháng thì dư dả. VPS riêng thì theo băng thông máy chủ.

## 4. Đồng bộ tiến độ làm bài theo tài khoản (Firestore)

Tiến độ Reading + Listening của Trainer được đồng bộ lên
`users/{userId}/trainerProgress/{progressId}` (IndexedDB vẫn là cache local;
đồng bộ là last-write-wins theo `updatedAt`). Thêm rule sau vào **Firestore Rules**
(file `firestore.rules` ở repo root đã gồm sẵn toàn bộ cùng rule cũ của web):

```
match /users/{userId}/trainerProgress/{progressId} {
  allow read, write: if request.auth != null && request.auth.uid == userId;
}
```

Không có rule này thì Trainer tự động dùng lưu local như cũ (không lỗi trang).
Mở Trainer khi đã đăng nhập ở web chính, gõ `__trainerDebug()` trong console trình duyệt
để xem `syncUid` / `hasSyncToken`.

## Ghi chú

- Tổng ~620MB gốc; sau khi bỏ thư mục cache `TOEIC_PDF_Cache` và dedupe
  `ANSWER KEY [LISTENING].pdf` (cả 10 bản giống hệt) còn ~612MB / 573 file.
- File mp3 được phát trực tiếp từ URL `/exams/...` (streaming), không tải cả 54 file về máy.
- Đề chưa trích xuất sẵn Reading (nếu build trước khi bước 1 xong) vẫn dùng được:
  web tự trích xuất bằng Gemini key dùng chung của web ở lần mở đầu.
- Phương án dự phòng ngoài hosting của web: Cloudflare R2
  (`scripts/upload-r2.mjs`, manifest `--base https://pub-xxx.r2.dev`) và
  Firebase Storage (`scripts/upload-exams.mjs` + `storage.rules`, đều cần thẻ để bật thu phí vượt quota).
