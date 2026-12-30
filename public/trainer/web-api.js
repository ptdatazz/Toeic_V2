/* TOEIC Trainer — web compatibility layer (thay cho Electron IPC/preload).
   Implement window.api bang cong nghe trinh duyet:
   - Gemini goi truc tiep qua REST (key luu o localStorage, tu xoay key khi het quota)
   - Chon PDF/thu muc bang File System Access API (Chrome/Edge) hoac input file du phong
   - Trich xuat Reading bang pdf-lib (chia nho PDF) + Gemini giong ban Electron
   - Doc dap an Listening bang pdf.js; anh cau hoi Listening render bang pdf.js canvas
   - Luu de da trich xuat / tien do / file da chon bang IndexedDB
   Scripts Listening: OCR bang Tesseract tren trinh duyet, tach doan thoai theo khoang cau (port lib/listening-transcript.js), cache IndexedDB. */
(function () {
  'use strict';

  var DEFAULT_MODEL = 'gemini-3.8-flash';
  var PDFJS_URL = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.2.67/build/pdf.min.mjs';
  var PDFJS_WORKER = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.2.67/build/pdf.worker.min.mjs';
  var PDFLIB_URL = 'https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/dist/pdf-lib.esm.js';
  var LETTERS = ['A', 'B', 'C', 'D'];

  var pdfjsPromise = null;
  var pdflibPromise = null;
  function loadPdfJs() {
    if (!pdfjsPromise) {
      pdfjsPromise = import(PDFJS_URL).then(function (m) {
        // Worker dung file cung origin trong /trainer/ (module worker chuan cua pdf.js);
        // blob URL khong co duoi .mjs se bi pdf.js tao classic worker -> chet treo.
        try { m.GlobalWorkerOptions.workerSrc = new URL('pdf.worker.min.mjs', window.location.href).href; }
        catch (e) { try { m.GlobalWorkerOptions.workerSrc = PDFJS_WORKER; } catch (e2) { /* fallback fake worker */ } }
        return m;
      });
    }
    return pdfjsPromise;
  }
  function loadPdfLib() {
    if (!pdflibPromise) pdflibPromise = import(PDFLIB_URL);
    return pdflibPromise;
  }

  /* ---------------- Su kien ---------------- */
  var progressCbs = [];
  var cacheProgressCbs = [];
  var rotatedCbs = [];
  function emitProgress(d) { progressCbs.forEach(function (cb) { try { cb(d); } catch (e) { /* noop */ } }); }
  function emitCacheProgress(d) { cacheProgressCbs.forEach(function (cb) { try { cb(d); } catch (e) { /* noop */ } }); }
  function emitRotated(index, total) { rotatedCbs.forEach(function (cb) { try { cb({ index: index + 1, total: total }); } catch (e) { /* noop */ } }); }

  /* ---------------- IndexedDB ---------------- */
  var DB_NAME = 'toeic-trainer-web-v1';
  var dbPromise = null;
  function idb() {
    if (!dbPromise) {
      dbPromise = new Promise(function (resolve, reject) {
        var req = indexedDB.open(DB_NAME, 4);
        req.onupgradeneeded = function () {
          var db = req.result;
          ['exams', 'progress', 'folders', 'files', 'chunks', 'listeningQuestions', 'listeningImages'].forEach(function (s) {
            if (!db.objectStoreNames.contains(s)) db.createObjectStore(s);
          });
        };
        req.onsuccess = function () { resolve(req.result); };
        req.onerror = function () { reject(req.error); };
      });
    }
    return dbPromise;
  }
  function idbGet(store, key) {
    return idb().then(function (db) {
      return new Promise(function (res, rej) {
        var rq = db.transaction(store, 'readonly').objectStore(store).get(key);
        rq.onsuccess = function () { res(rq.result); };
        rq.onerror = function () { rej(rq.error); };
      });
    });
  }
  function idbSet(store, key, val) {
    return idb().then(function (db) {
      return new Promise(function (res, rej) {
        var tx = db.transaction(store, 'readwrite');
        tx.objectStore(store).put(val, key);
        tx.oncomplete = function () { res(); };
        tx.onerror = function () { rej(tx.error); };
      });
    });
  }
  function idbDel(store, key) {
    return idb().then(function (db) {
      return new Promise(function (res, rej) {
        var tx = db.transaction(store, 'readwrite');
        tx.objectStore(store).delete(key);
        tx.oncomplete = function () { res(); };
        tx.onerror = function () { rej(tx.error); };
      });
    }).catch(function () { /* bo qua loi xoa */ });
  }
  function idbAll(store) {
    return idb().then(function (db) {
      return new Promise(function (res, rej) {
        var out = [];
        var rq = db.transaction(store, 'readonly').objectStore(store).openCursor();
        rq.onsuccess = function () {
          var c = rq.result;
          if (c) { out.push({ key: c.key, value: c.value }); c.continue(); } else res(out);
        };
        rq.onerror = function () { rej(rq.error); };
      });
    });
  }

  /* ---------------- Cau hinh & Gemini ---------------- */
  var CFG_KEY = 'toeic-trainer-web-config-v1';
  function loadCfg() {
    try { return JSON.parse(localStorage.getItem(CFG_KEY) || '{}') || {}; } catch (e) { return {}; }
  }
  function saveCfg(c) { try { localStorage.setItem(CFG_KEY, JSON.stringify(c)); } catch (e) { /* noop */ } }
  function cfg() {
    var c = loadCfg();
    if (!Array.isArray(c.apiKeys)) c.apiKeys = [];
    return c;
  }
  var activeKeyIndex = 0;
  try { activeKeyIndex = parseInt(localStorage.getItem(CFG_KEY + ':activeIdx') || '0', 10) || 0; } catch (e) { /* noop */ }

  /* Dung chung Gemini API voi web chinh: web truyen key qua postMessage (cung origin).
     Key dung chung duoc uu tien truoc key rieng nguoi dung tu nhap trong Trainer. */
  var sharedKeys = [];
  var hiddenShared = new Set();
  try { hiddenShared = new Set(JSON.parse(localStorage.getItem(CFG_KEY + ':hiddenShared') || '[]')); } catch (e) { hiddenShared = new Set(); }
  window.addEventListener('message', function (e) {
    if (e.origin !== window.location.origin) return;
    var d = e.data || {};
    if (d.type === 'toeic-master:gemini-config' && Array.isArray(d.keys)) {
      sharedKeys = d.keys.filter(Boolean);
    }
  });
  if (window.parent && window.parent !== window) {
    try { window.parent.postMessage({ type: 'toeic-trainer:ready' }, window.location.origin); } catch (e) { /* noop */ }
  }
  function allKeyValues() {
    var userKeys = cfg().apiKeys.map(function (e) { return e.key; }).filter(Boolean);
    var shared = sharedKeys.filter(function (k) { return !hiddenShared.has(k); });
    var out = [];
    shared.forEach(function (k) { if (!out.includes(k)) out.push(k); });
    userKeys.forEach(function (k) { if (!out.includes(k)) out.push(k); });
    return out;
  }

  function models() {
    var c = cfg();
    return {
      extract: String(c.extractModel || '').trim() || DEFAULT_MODEL,
      solve: String(c.solveModel || '').trim() || DEFAULT_MODEL,
    };
  }

  function parseJson(text) {
    var t = String(text || '').trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
    return JSON.parse(t);
  }

  function geminiGenerate(parts, model, temperature) {
    var keys = allKeyValues();
    if (!keys.length) return Promise.reject(new Error('Chưa có Gemini API key. Hãy nhập trong Cài đặt.'));
    var lastErr = null;
    var allQuota = true;
    var chain = Promise.resolve();
    // Thu lan luot tung key (xoay vong bat dau tu key dang active)
    function attempt(offset) {
      if (offset >= keys.length) {
        if (allQuota) throw new Error('GEMINI_QUOTA_EXCEEDED');
        throw lastErr;
      }
      var idx = (activeKeyIndex + offset) % keys.length;
      var controller = new AbortController();
      var timer = setTimeout(function () { controller.abort(); }, 90000);
      return fetch(
        'https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(model) + ':generateContent?key=' + encodeURIComponent(keys[idx]),
        {
          method: 'POST',
          signal: controller.signal,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ role: 'user', parts: parts }],
            generationConfig: { responseMimeType: 'application/json', temperature: temperature == null ? 0.1 : temperature },
          }),
        }
      ).then(function (res) {
        clearTimeout(timer);
        return res.json().catch(function () { return {}; }).then(function (data) {
          if (!res.ok) {
            var msg = (data && data.error && data.error.message) || res.statusText || ('HTTP ' + res.status);
            var err = new Error(msg);
            err.status = res.status;
            throw err;
          }
          if (idx !== activeKeyIndex) {
            activeKeyIndex = idx;
            try { localStorage.setItem(CFG_KEY + ':activeIdx', String(idx)); } catch (e) { /* noop */ }
            emitRotated(idx, keys.length);
          }
          var partsOut = (((data || {}).candidates || [])[0] || {}).content || {};
          return (((partsOut.parts || []).map(function (p) { return p.text || ''; }).join('')));
        });
      }).catch(function (e) {
        clearTimeout(timer);
        lastErr = e;
        var msg = String((e && e.message) || e);
        var quota = e.status === 429 || /\b429\b|RESOURCE_EXHAUSTED|quota/i.test(msg);
        var keyBad = /API key not valid|API_KEY_INVALID|PERMISSION_DENIED/i.test(msg);
        allQuota = allQuota && quota;
        if (!quota && !keyBad) throw e;
        return attempt(offset + 1);
      });
    }
    return attempt(0);
  }

  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function withTimeout(promise, ms, fallback) {
    return Promise.race([promise, sleep(ms).then(function () {
      return typeof fallback === 'function' ? fallback() : fallback;
    })]);
  }

  function callJson(parts, model, temperature) {
    // Chuoi model du phong: model chinh qua tai/khong ton tai thi tu chuyen model khac
    // (gemini-2.0-flash da bi Google khai tu — khong dua vao chuoi nua)
    var modelChain = [];
    [model, 'gemini-3.8-flash', 'gemini-2.5-flash'].forEach(function (m) {
      if (m && modelChain.indexOf(m) < 0) modelChain.push(m);
    });
    var modelIdx = 0;
    var lastErr = null;
    var firstOverloadErr = null;
    function tryNextModel() {
      if (modelIdx >= modelChain.length) return Promise.reject(firstOverloadErr || lastErr);
      var m = modelChain[modelIdx++];
      var attempts = 0;
      function run() {
        return geminiGenerate(parts, m, temperature).then(function (text) {
          return parseJson(text);
        }).catch(function (e) {
          lastErr = e;
          var msg = String((e && e.message) || e);
          var status = e.status || 0;
          if (/API key not valid|API_KEY_INVALID|PERMISSION_DENIED|Chưa có Gemini/.test(msg)) throw e;
          if (status === 429 || /GEMINI_QUOTA_EXCEEDED|RESOURCE_EXHAUSTED/i.test(msg)) {
            throw new Error('GEMINI_QUOTA_EXCEEDED');
          }
          var missing = status === 404 || /not found|NOT_FOUND/i.test(msg);
          if (missing) return tryNextModel();
          var overload = status >= 500 || /\b(429|500|503|504)\b|UNAVAILABLE|high demand|overloaded|DEADLINE_EXCEEDED/i.test(msg);
          if (overload && !firstOverloadErr) firstOverloadErr = e;
          var maxAttempts = overload ? 3 : 2;
          if (attempts < maxAttempts) {
            attempts++;
            var wait = overload ? [5000, 15000, 40000][attempts - 1] : 1500 * attempts;
            return sleep(wait).then(run);
          }
          // Model nay qua tai lien tuc: thu model du phong ke tiep
          return tryNextModel();
        });
      }
      return run();
    }
    return tryNextModel();
  }

  /* ---------------- Giai bai (port lib/solve.js) ---------------- */
  function contextOf(question, passage) {
    var ch = LETTERS.map(function (L) { return '(' + L + ') ' + (question.choices[L] || ''); }).join('\n');
    return (passage ? 'READING TEXT:\n' + passage + '\n\n' : '') + 'QUESTION ' + question.number + ': ' + question.stem + '\n' + ch;
  }
  var SOLVE_PROMPT = 'Bạn là giáo viên TOEIC giàu kinh nghiệm. Hãy giải câu hỏi TOEIC Reading dưới đây.\n' +
    'Trả về DUY NHẤT JSON theo đúng dạng:\n' +
    '{\n' +
    '  "answer": "A|B|C|D",\n' +
    '  "topic": "dạng bài / điểm kiểm tra, ví dụ: Từ loại – tính từ; Giới từ; Từ vựng; Suy luận; Chi tiết; Từ đồng nghĩa; Chèn câu",\n' +
    '  "translation": "dịch nghĩa ngắn gọn câu hỏi hoặc câu/đoạn liên quan sang tiếng Việt",\n' +
    '  "reasoning": "giải thích bằng tiếng Việt vì sao đáp án đúng, nêu căn cứ trong văn bản nếu có",\n' +
    '  "choice_explanations": { "A": "vì sao lựa chọn A đúng hoặc sai", "B": "...", "C": "...", "D": "..." },\n' +
    '  "vocab": [ { "word": "từ/cụm từ tiếng Anh", "meaning": "nghĩa tiếng Việt" } ]\n' +
    '}\n' +
    'Chỉ chọn một đáp án. Bắt buộc giải thích riêng cả bốn lựa chọn A, B, C, D: đáp án đúng phải nêu vì sao phù hợp; mỗi đáp án sai phải nêu cụ thể vì sao không phù hợp. Với câu cần văn bản, hãy dựa vào văn bản được cung cấp, không bịa thông tin.';

  function solveQuestion(question, passage) {
    return callJson([{ text: SOLVE_PROMPT + '\n\n' + contextOf(question, passage) }], models().solve).then(function (res) {
      var answer = String(res.answer || '').trim().toUpperCase().match(/[A-D]/);
      var explanations = res.choice_explanations || res.choiceExplanations || res.wrong || {};
      var choiceExplanations = {};
      LETTERS.forEach(function (letter) {
        if (explanations[letter] != null) choiceExplanations[letter] = String(explanations[letter]);
      });
      return {
        answer: answer ? answer[0] : '?',
        topic: res.topic || '',
        translation: res.translation || '',
        reasoning: res.reasoning || '',
        choiceExplanations: choiceExplanations,
        wrong: res.wrong && typeof res.wrong === 'object' ? res.wrong : {},
        vocab: Array.isArray(res.vocab) ? res.vocab : [],
      };
    });
  }

  function followUp(question, passage, prev, userText) {
    var prompt =
      'Bạn là giáo viên TOEIC, trả lời bằng tiếng Việt, ngắn gọn, dễ hiểu. ' +
      'Trả về JSON {"reply":"câu trả lời"}.\n\n' +
      contextOf(question, passage) + '\n\n' +
      'Lời giải trước đó: ' + JSON.stringify(prev || {}) + '\n\n' +
      'Học viên hỏi thêm: ' + userText;
    return callJson([{ text: prompt }], models().solve, 0.3).then(function (res) {
      return String(res.reply || res.explanation || '');
    });
  }

  /* ---------------- Trich xuat Reading (port lib/extract.js) ---------------- */
  var EXTRACT_PROMPT = 'The attached PDF pages are part of a TOEIC Reading test (Part 5, 6 and 7). Extract EVERY multiple-choice question that is fully visible in these pages. Skip direction/instruction boxes.\n\n' +
    'Return ONLY JSON. Extract the text and solve every extracted question during the same request:\n' +
    '{\n' +
    '  "passages": [\n' +
    '    { "id": "p1", "text": "full text of one reading text" }\n' +
    '  ],\n' +
    '  "questions": [\n' +
    '    {\n' +
    '      "number": 101,\n' +
    '      "passage_id": null,\n' +
    '      "stem": "question text",\n' +
    '      "choices": { "A": "...", "B": "...", "C": "...", "D": "..." },\n' +
    '      "solution": {\n' +
    '        "answer": "A|B|C|D",\n' +
    '        "topic": "question type / tested point",\n' +
    '        "translation": "short Vietnamese translation of the question or relevant text",\n' +
    '        "reasoning": "Vietnamese explanation for why the correct answer fits",\n' +
    '        "choice_explanations": {\n' +
    '          "A": "Vietnamese explanation of why A is right or wrong",\n' +
    '          "B": "Vietnamese explanation of why B is right or wrong",\n' +
    '          "C": "Vietnamese explanation of why C is right or wrong",\n' +
    '          "D": "Vietnamese explanation of why D is right or wrong"\n' +
    '        }\n' +
    '      }\n' +
    '    }\n' +
    '  ]\n' +
    '}\n\n' +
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

  function partOf(n) {
    if (n >= 101 && n <= 130) return 5;
    if (n >= 131 && n <= 146) return 6;
    if (n >= 147 && n <= 200) return 7;
    return 0;
  }

  function toBase64(bytes) {
    var bin = '';
    var CHUNK = 0x8000;
    for (var i = 0; i < bytes.length; i += CHUNK) {
      bin += String.fromCharCode.apply(null, bytes.subarray(i, i + CHUNK));
    }
    return btoa(bin);
  }

  function splitPdf(buffer) {
    return loadPdfLib().then(function (lib) {
      var PDFDocument = lib.PDFDocument;
      return PDFDocument.load(buffer, { ignoreEncryption: true }).then(function (src) {
        var total = src.getPageCount();
        var chunks = [];
        var chain = Promise.resolve();
        for (var start = 0; start < total; start += 5) {
          (function (s0) {
            chain = chain.then(function () {
              var end = Math.min(total, s0 + 6);
              return PDFDocument.create().then(function (doc) {
                var idxs = [];
                for (var i = s0; i < end; i++) idxs.push(i);
                return doc.copyPages(src, idxs).then(function (pages) {
                  pages.forEach(function (p) { doc.addPage(p); });
                  return doc.save().then(function (bytes) {
                    chunks.push({ start: s0 + 1, end: end, base64: toBase64(bytes) });
                  });
                });
              });
            });
          })(start);
          if (Math.min(total, start + 6) >= total) break;
        }
        return chain.then(function () { return { total: total, chunks: chunks }; });
      });
    });
  }

  function normalizeChoices(ch) {
    var out = {};
    if (!ch || typeof ch !== 'object') return out;
    Object.entries(ch).forEach(function (entry) {
      var m = String(entry[0]).match(/[A-Da-d]/);
      if (m && entry[1] != null && String(entry[1]).trim() !== '') out[m[0].toUpperCase()] = String(entry[1]).trim();
    });
    return out;
  }

  function normalizeSolution(raw) {
    if (!raw || typeof raw !== 'object') return null;
    var answer = String(raw.answer || '').trim().toUpperCase().match(/^[A-D]$/);
    if (!answer) return null;
    var explanations = raw.choice_explanations || raw.choiceExplanations || raw.wrong || {};
    var choiceExplanations = {};
    for (var i = 0; i < LETTERS.length; i++) {
      var letter = LETTERS[i];
      var ex = explanations[letter];
      if (ex != null && String(ex).trim()) choiceExplanations[letter] = String(ex).trim();
    }
    if (Object.keys(choiceExplanations).length !== LETTERS.length) return null;
    return {
      answer: answer[0],
      topic: String(raw.topic || ''),
      translation: String(raw.translation || ''),
      reasoning: String(raw.reasoning || ''),
      choiceExplanations: choiceExplanations,
      wrong: raw.wrong && typeof raw.wrong === 'object' ? raw.wrong : {},
      vocab: Array.isArray(raw.vocab) ? raw.vocab : [],
    };
  }

  function mergeResults(results) {
    var best = new Map();
    results.forEach(function (data) {
      var local = new Map();
      ((data && data.passages) || []).forEach(function (p) {
        if (p && p.id != null && p.text) local.set(String(p.id), String(p.text).trim());
      });
      ((data && data.questions) || []).forEach(function (raw) {
        var number = parseInt(raw && raw.number, 10);
        if (!Number.isInteger(number) || number < 101 || number > 200) return;
        var choices = normalizeChoices(raw.choices);
        if (Object.keys(choices).length < 4) return;
        var passageText = raw.passage_id != null ? local.get(String(raw.passage_id)) || null : null;
        var part = partOf(number);
        var needsPassage = part !== 5;
        var solution = normalizeSolution(raw.solution);
        var score = 1000 +
          (needsPassage && passageText ? 500 + Math.min(passageText.length, 3000) / 10 : 0) +
          (solution ? 300 : 0) +
          Math.min(String(raw.stem || '').length, 300) / 100;
        var prev = best.get(number);
        if (!prev || score > prev.score) {
          best.set(number, {
            score: score,
            passageText: passageText,
            q: { number: number, part: part, stem: String(raw.stem || '').trim(), choices: choices, solution: solution },
          });
        }
      });
    });
    var passages = {};
    var idByText = new Map();
    var questions = [];
    Array.from(best.keys()).sort(function (a, b) { return a - b; }).forEach(function (number) {
      var entry = best.get(number);
      var passageId = null;
      if (entry.passageText) {
        var key = entry.passageText.replace(/\s+/g, ' ').slice(0, 160);
        if (!idByText.has(key)) {
          var id = 'p' + (Object.keys(passages).length + 1);
          idByText.set(key, id);
          passages[id] = entry.passageText;
        }
        passageId = idByText.get(key);
      }
      var q = Object.assign({}, entry.q, { passageId: passageId });
      questions.push(q);
    });
    var have = new Set(questions.map(function (q) { return q.number; }));
    var missing = [];
    for (var n = 101; n <= 200; n++) if (!have.has(n)) missing.push(n);
    var noPassage = questions.filter(function (q) { return q.part !== 5 && !q.passageId; }).map(function (q) { return q.number; });
    return { passages: passages, questions: questions, missing: missing, noPassage: noPassage };
  }

  function extractExam(buffer, onProgressCb, resumeExamId) {
    function reportProgress(msg, ratio) {
      emitProgress({ msg: msg, ratio: ratio });
      if (onProgressCb) { try { onProgressCb(msg, ratio); } catch (e) { /* noop */ } }
    }
    reportProgress('Đang chia nhỏ PDF…', 0.02);
    return splitPdf(buffer).then(function (split) {
      var total = split.total;
      var chunks = split.chunks;
      var done = 0;
      var active = new Set();
      function report() {
        var waiting = Array.from(active).map(function (c) { return c.start + '-' + c.end + '/' + total; }).join(', ');
        reportProgress('Đã đọc ' + done + '/' + chunks.length + ' phần' + (waiting ? '; đang xử lý trang ' + waiting : ''), 0.05 + 0.93 * (done / Math.max(1, chunks.length)));
      }
      // Song song 2 chunk (ban Electron chay tuan tu de tiet kiem quota — ban web tang toc do phan hoi)
      var results = new Array(chunks.length);
      var nextIdx = 0;
      var firstError = null;
      function worker() {
        if (firstError) return Promise.resolve();
        var i = nextIdx++;
        if (i >= chunks.length) return Promise.resolve();
        var c = chunks[i];
        active.add(c);
        report();
        var chunkKey = resumeExamId ? resumeExamId + ':' + i : null;
        var cachedChunk = chunkKey ? idbGet('chunks', chunkKey).catch(function () { return null; }) : Promise.resolve(null);
        return cachedChunk.then(function (cachedData) {
          if (cachedData) return cachedData;
          return callJson(
            [{ inlineData: { mimeType: 'application/pdf', data: c.base64 } }, { text: EXTRACT_PROMPT }],
            models().extract
          ).then(function (data) {
            if (chunkKey) {
              // Checkpoint tung chunk: chuyen trang giua chung van noi tiep duoc, khong lam lai tu dau
              return idbSet('chunks', chunkKey, data).then(function () { return data; });
            }
            return data;
          });
        }).then(function (data) {
          results[i] = data;
          done++;
          active.delete(c);
          report();
          return worker();
        }).catch(function (e) {
          active.delete(c);
          if (!firstError) firstError = e;
          report();
        });
      }
      return Promise.all([worker(), worker()]).then(function () {
        if (firstError) throw firstError;
        var exam = mergeResults(results.filter(Boolean));
        reportProgress('Hoàn tất trích xuất', 1);
        return exam;
      });
    });
  }

  function sha1Hex16(buffer) {
    return crypto.subtle.digest('SHA-1', buffer).then(function (digest) {
      return Array.from(new Uint8Array(digest)).map(function (b) { return b.toString(16).padStart(2, '0'); }).join('').slice(0, 16);
    });
  }

  /* ---------------- File registry (IndexedDB) ---------------- */
  var memFiles = new Map(); // virtualPath -> {name, file?, handle?, blob?}
  var memFolders = new Map(); // folderId -> meta {id,name,files:[{name,relativePath,virtualPath}]}

  function resolveBlob(virtualPath) {
    var mem = memFiles.get(virtualPath);
    function fromEntry(entry) {
      if (entry.handle) {
        var h = entry.handle;
        // Thu doc thang truoc (handle vua chon duoc quyen san); chi khi bi chan quyen moi xin lai quyen
        return h.getFile().catch(function (e) {
          if (h.requestPermission) {
            return h.requestPermission({ mode: 'read' }).then(function () { return h.getFile(); }).catch(function () { throw e; });
          }
          throw e;
        });
      }
      if (entry.url) {
        // File cua de on mac dinh tren Firebase Storage: tai qua URL khi can (PDF/dap an/transcript)
        return fetch(entry.url).then(function (r) {
          if (!r.ok) throw new Error('Không tải được file từ Storage (HTTP ' + r.status + '). Kiểm tra mạng hoặc storage.rules.');
          return r.blob();
        });
      }
      if (entry.file) return Promise.resolve(entry.file);
      return Promise.resolve(entry.blob);
    }
    if (mem) return fromEntry(mem);
    return idbGet('files', virtualPath).then(function (rec) {
      if (!rec) throw new Error('Không tìm thấy file đã chọn. Hãy mở lại PDF/thư mục đề.');
      var entry = rec.handle
        ? { name: (rec.name || ''), handle: rec.handle }
        : rec.url
          ? { name: (rec.name || ''), url: rec.url }
          : { name: (rec.name || ''), blob: rec.blob };
      memFiles.set(virtualPath, entry);
      return fromEntry(entry);
    });
  }

  function registerFile(virtualPath, entry) {
    memFiles.set(virtualPath, entry);
    var rec = entry.handle
      ? { handle: entry.handle, name: entry.name }
      : entry.url
        ? { url: entry.url, name: entry.name }
        : { blob: entry.file || entry.blob, name: entry.name };
    return idbSet('files', virtualPath, rec).catch(function () { /* IDB day (file qua lon) thi van dung duoc trong phien nay */ });
  }

  function saveFolderMeta(meta) {
    memFolders.set(meta.id, meta);
    return idbSet('folders', meta.id, meta);
  }
  function loadFolderMeta(id) {
    if (memFolders.has(id)) return Promise.resolve(memFolders.get(id));
    return idbGet('folders', id).then(function (meta) {
      if (meta) memFolders.set(id, meta);
      return meta || null;
    });
  }

  function pickFileViaInput(accept) {
    return new Promise(function (resolve) {
      var input = document.createElement('input');
      input.type = 'file';
      input.accept = accept;
      input.style.display = 'none';
      document.body.appendChild(input);
      input.addEventListener('change', function () {
        var f = input.files && input.files[0];
        input.remove();
        resolve(f || null);
      });
      input.click();
    });
  }

  function makeVirtualId(prefix) {
    return prefix + ':' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
  }

  function pickPdf() {
    return pickFileViaInput('application/pdf').then(function (file) {
      if (!file) return null;
      var vp = makeVirtualId('pdf');
      return registerFile(vp, { name: file.name, file: file }).then(function () { return vp; });
    });
  }

  function walkDirHandle(handle, prefix, out, depth) {
    if (depth > 3) return Promise.resolve();
    var chain = Promise.resolve();
    var iter = handle.values();
    function step() {
      return iter.next().then(function (res) {
        if (res.done) return;
        var entry = res.value;
        var rel = prefix ? prefix + '/' + entry.name : entry.name;
        if (entry.kind === 'file') {
          // Chi thu thap PDF + audio: bo qua thu muc cache anh cua ban Electron (hang tram PNG) va file rac
          if (/\.pdf$/i.test(entry.name) || AUDIO_RE.test(entry.name)) {
            out.push({ name: entry.name, relativePath: rel, handle: entry });
          }
          return step();
        }
        if (entry.kind === 'directory') {
          if (entry.name.toLowerCase() === 'toeic_pdf_cache') return step();
          return walkDirHandle(entry, rel, out, depth + 1).then(step);
        }
        return step();
      });
    }
    return step();
  }

  function createFolder(name, rawFiles) {
    // rawFiles: [{name, relativePath, handle?, file?}]
    var folderId = makeVirtualId('folder');
    var metaFiles = [];
    var chain = Promise.resolve();
    rawFiles.forEach(function (rf) {
      var vp = folderId + '#' + rf.relativePath;
      metaFiles.push({ name: rf.name, relativePath: rf.relativePath, virtualPath: vp });
      chain = chain.then(function () {
        return registerFile(vp, { name: rf.name, handle: rf.handle || null, file: rf.file || null });
      });
    });
    return chain.then(function () {
      var meta = { id: folderId, name: name, files: metaFiles };
      return saveFolderMeta(meta).then(function () { return folderId; });
    });
  }

  function pickStudyFolder() {
    if (window.showDirectoryPicker) {
      return window.showDirectoryPicker({ mode: 'read' }).then(function (handle) {
        var out = [];
        return walkDirHandle(handle, '', out, 0).then(function () {
          return createFolder(handle.name, out);
        });
      }).catch(function (e) {
        if (e && e.name === 'AbortError') return null;
        return pickFolderViaInput();
      });
    }
    return pickFolderViaInput();
  }

  function pickFolderViaInput() {
    return new Promise(function (resolve) {
      var input = document.createElement('input');
      input.type = 'file';
      input.setAttribute('webkitdirectory', '');
      input.style.display = 'none';
      document.body.appendChild(input);
      input.addEventListener('change', function () {
        var files = Array.from(input.files || []);
        input.remove();
        if (!files.length) { resolve(null); return; }
        var firstRel = files[0].webkitRelativePath || files[0].name;
        var folderName = firstRel.split('/')[0] || 'Thư mục đề';
        var raw = files.map(function (f) {
          var rel = f.webkitRelativePath || f.name;
          var idx = rel.indexOf('/');
          return { name: f.name, relativePath: idx >= 0 ? rel.slice(idx + 1) : rel, file: f };
        }).filter(function (r) {
          return r.relativePath && !r.relativePath.includes('TOEIC_PDF_Cache') && (/\.pdf$/i.test(r.name) || AUDIO_RE.test(r.name));
        });
        createFolder(folderName, raw).then(resolve);
      });
      input.click();
    });
  }

  /* ---------------- Phan loai thu muc (port study-folder.js) ---------------- */
  var AUDIO_RE = /\.(mp3|m4a|wav|ogg|aac|flac)$/i;
  var collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

  function classifyPdfNames(names) {
    var pdfs = names.filter(function (n) { return /\.pdf$/i.test(n); }).sort(collator.compare);
    var answerKeyName = pdfs.find(function (n) { return /answer|key|đáp.?án/i.test(n); }) || null;
    var candidates = pdfs.filter(function (n) { return n !== answerKeyName; });
    var readingPdfName = candidates.find(function (n) { return /(?:^|[\s_.-])(reading|read|rc|đọc)(?:[\s_.-]|$)/i.test(n); }) || null;
    var listeningPdfName = candidates.find(function (n) { return /(?:^|[\s_.-])(listening|listen|lc|nghe)(?:[\s_.-]|$)/i.test(n); }) || null;
    return { answerKeyName: answerKeyName, readingPdfName: readingPdfName, listeningPdfName: listeningPdfName };
  }

  function inspectFolderMeta(meta) {
    var entries = meta.files || [];
    var hasReadingDir = entries.some(function (f) { return /^Reading\//i.test(f.relativePath); });
    var hasListeningDir = entries.some(function (f) { return /^Listening\//i.test(f.relativePath); });
    var pdfEntries = entries.filter(function (f) { return /\.pdf$/i.test(f.name); })
      .slice().sort(function (a, b) { return collator.compare(a.relativePath, b.relativePath); });
    var transcriptEntry = pdfEntries.find(function (f) { return /transcript|script|lời.?thoại/i.test(f.name); }) || null;
    var answerKeyEntry = pdfEntries.find(function (f) { return f !== transcriptEntry && /answer|key|đáp.?án/i.test(f.name); }) || null;
    var candidates = pdfEntries.filter(function (f) { return f !== answerKeyEntry && f !== transcriptEntry; });
    var byName = classifyPdfNames(candidates.map(function (f) { return f.name; }));
    function findNamed(name) { return candidates.find(function (f) { return f.name === name; }) || null; }
    var readingEntry = candidates.find(function (f) { return /^Reading\//i.test(f.relativePath); }) || findNamed(byName.readingPdfName) || (candidates.length === 1 && !hasListeningDir ? candidates[0] : null);
    var listeningEntry = candidates.find(function (f) { return /^Listening\//i.test(f.relativePath); }) || findNamed(byName.listeningPdfName) || (candidates.length === 1 && !hasReadingDir ? candidates[0] : null);
    var audioEntries = entries.filter(function (f) {
      return AUDIO_RE.test(f.name) && (/^Listening\//i.test(f.relativePath) || !f.relativePath.includes('/'));
    }).slice().sort(function (a, b) { return collator.compare(a.relativePath, b.relativePath); });
    // Du phong: neu ten file khong khop mau quy uoc, PDF con thua duy nhat ngoai de/daap an/dap an diem chinh la scripts
    if (!transcriptEntry) {
      var leftoverPdfs = pdfEntries.filter(function (f) {
        return f !== answerKeyEntry && f !== readingEntry && f !== listeningEntry;
      });
      if (leftoverPdfs.length === 1) transcriptEntry = leftoverPdfs[0];
    }
    return {
      meta: meta,
      folder: meta.id,
      pdfEntries: pdfEntries,
      readingEntry: readingEntry,
      listeningEntry: listeningEntry,
      answerKeyEntry: answerKeyEntry,
      transcriptEntry: transcriptEntry,
      audioEntries: audioEntries,
    };
  }

  function toPublicStudy(inspection, audioFiles) {
    return {
      folder: inspection.folder,
      pdfFiles: inspection.pdfEntries.map(function (f) { return { name: f.name, path: f.relativePath, relativePath: f.relativePath }; }),
      readingPdfName: inspection.readingEntry ? inspection.readingEntry.relativePath : null,
      listeningPdfName: inspection.listeningEntry ? inspection.listeningEntry.relativePath : null,
      answerKeyName: inspection.answerKeyEntry ? inspection.answerKeyEntry.relativePath : null,
      transcriptName: inspection.transcriptEntry ? inspection.transcriptEntry.relativePath : null,
      audioFiles: audioFiles || [],
    };
  }

  function buildAudioFiles(inspection) {
    var chain = Promise.resolve([]);
    inspection.audioEntries.forEach(function (entry) {
      chain = chain.then(function (acc) {
        // De mac dinh: dung thang URL Storage, khong tai blob ca 54 file mp3 ve trinh duyet
        if (entry.url) {
          var m2 = entry.name.match(/_Part\s*(\d+)_([0-9]+)(?:-([0-9]+))?/i);
          acc.push({
            name: entry.name,
            relativePath: entry.relativePath,
            url: entry.url,
            testNumber: Number((entry.name.match(/(?:^|[_\s-])Test\s*0*(\d+)(?!\d)/i) || [])[1]) || null,
            part: m2 ? Number(m2[1]) : null,
            questionNumber: m2 ? Number(m2[2]) : null,
            questionEnd: m2 ? Number(m2[3] || m2[2]) : null,
          });
          return acc;
        }
        return resolveBlob(entry.virtualPath).then(function (blob) {
          var match = entry.name.match(/_Part\s*(\d+)_([0-9]+)(?:-([0-9]+))?/i);
          acc.push({
            name: entry.name,
            relativePath: entry.relativePath,
            url: URL.createObjectURL(blob),
            testNumber: Number((entry.name.match(/(?:^|[_\s-])Test\s*0*(\d+)(?!\d)/i) || [])[1]) || null,
            part: match ? Number(match[1]) : null,
            questionNumber: match ? Number(match[2]) : null,
            questionEnd: match ? Number(match[3] || match[2]) : null,
          });
          return acc;
        }).catch(function () { return acc; });
      });
    });
    return chain;
  }

  function inspectStudyFolder(folderId) {
    return loadFolderMeta(folderId).then(function (meta) {
      if (!meta) throw new Error('Không tìm thấy thư mục đã chọn. Hãy mở lại thư mục đề.');
      var inspection = inspectFolderMeta(meta);
      return buildAudioFiles(inspection).then(function (audioFiles) {
        return { inspection: inspection, study: toPublicStudy(inspection, audioFiles) };
      });
    });
  }

  /* ---------------- Exam luu tru ---------------- */
  function loadPdfExamByBuffer(buffer, title, force) {
    return sha1Hex16(buffer).then(function (id) {
      return idbGet('exams', id).then(function (cachedExam) {
        if (!force && cachedExam && cachedExam.solutionPromptVersion === 1) {
          return { exam: cachedExam, cached: true };
        }
        return extractExam(buffer, function (msg, ratio) {
          if (typeof activeStudy !== 'undefined' && activeStudy && activeStudy.reading && activeStudy.reading.status === 'processing') {
            activeStudy.reading.progress = { msg: msg, ratio: ratio };
          }
        }, id).then(function (exam) {
          exam.solutionPromptVersion = 1;
          exam.id = id;
          exam.title = title;
          exam._savedAt = new Date().toISOString();
          if (!exam.questions.length) throw new Error('Không trích xuất được câu hỏi nào. Kiểm tra lại API key / model trong Cài đặt.');
          return idbSet('exams', id, exam).then(function () {
            // Don checkpoint chunk sau khi gop xong de khoi day IndexedDB
            var cleanup = Promise.resolve();
            for (var ci = 0; ci < 60; ci++) {
              (function (n) { cleanup = cleanup.then(function () { return idbDel('chunks', id + ':' + n); }); })(ci);
            }
            return cleanup.then(function () { return { exam: exam, cached: false }; });
          });
        });
      });
    });
  }

  function loadPdfByVirtualPath(virtualPath, force) {
    return resolveBlob(virtualPath).then(function (blob) {
      return blob.arrayBuffer().then(function (buffer) {
        return loadPdfExamByBuffer(buffer, blob.name || virtualPath, force);
      });
    });
  }

  /* ---------------- Answer key Listening (port bang pdf.js) ---------------- */
  function readAnswerKeyFromBuffer(buffer) {
    return loadPdfJs().then(function (pdfjs) {
      return pdfjs.getDocument({ data: new Uint8Array(buffer) }).promise.then(function (document) {
        var answerSets = {};
        var chain = Promise.resolve();
        for (var pageNumber = 1; pageNumber <= document.numPages; pageNumber++) {
          (function (pn) {
            chain = chain.then(function () {
              return document.getPage(pn).then(function (page) {
                return page.getTextContent().then(function (content) {
                  var text = content.items.map(function (item) { return item.str; }).join(' ');
                  var headings = Array.from(text.matchAll(/\bTEST\s*(\d{1,2})\b/gi));
                  headings.forEach(function (heading, index) {
                    var start = heading.index + heading[0].length;
                    var end = index + 1 < headings.length ? headings[index + 1].index : text.length;
                    var answerText = text.slice(start, end);
                    var answers = {};
                    Array.from(answerText.matchAll(/\b(\d{1,3})\s*\(\s*([A-D])\s*\)/gi)).forEach(function (match) {
                      var q = Number(match[1]);
                      if (q >= 1 && q <= 100) answers[String(q)] = match[2].toUpperCase();
                    });
                    if (Object.keys(answers).length === 100) answerSets[String(Number(heading[1]))] = answers;
                  });
                });
              });
            });
          })(pageNumber);
        }
        return chain.then(function () { return document.destroy().then(function () { return answerSets; }); });
      });
    });
  }

  /* ---------------- Study session ---------------- */
  var STUDY_KEY = 'toeic-trainer-web-study-v1';
  var activeStudy = null;
  var activeListeningVirtualPath = null;
  var RECENTS_KEY = 'toeic-trainer-web-recents-v1';

  function persistStudy() {
    if (!activeStudy) return;
    try {
      localStorage.setItem(STUDY_KEY, JSON.stringify({
        folder: activeStudy.folder,
        readingPdfPath: activeStudy.readingPdfPath,
        readingPdfRelativePath: activeStudy.readingPdfRelativePath,
        listeningPdfRelativePath: activeStudy.listeningPdfRelativePath,
        readingId: activeStudy.reading && activeStudy.reading.id ? activeStudy.reading.id : null,
        readingTitle: activeStudy.reading && activeStudy.reading.title ? activeStudy.reading.title : null,
      }));
    } catch (e) { /* noop */ }
  }

  function studyStatusShape(study) {
    if (!study) return null;
    return {
      folder: study.folder,
      reading: Object.assign({}, study.reading),
      listening: Object.assign({}, study.listening),
      readingPdfPath: study.readingPdfPath,
      readingPdfRelativePath: study.readingPdfRelativePath,
      listeningPdfRelativePath: study.listeningPdfRelativePath,
      listeningAudioCount: study.listeningAudioCount,
    };
  }

  function restoreStudy() {
    if (activeStudy) return Promise.resolve(activeStudy);
    var saved = null;
    try { saved = JSON.parse(localStorage.getItem(STUDY_KEY) || 'null'); } catch (e) { saved = null; }
    if (!saved || !saved.folder) return Promise.resolve(null);
    return loadFolderMeta(saved.folder).then(function (meta) {
      if (!meta) return null;
      var inspection = inspectFolderMeta(meta);
      var readyPromise = saved.readingId
        ? idbGet('exams', saved.readingId)
        : Promise.resolve(null);
      return readyPromise.then(function (exam) {
        activeStudy = {
          folder: saved.folder,
          readingPdfPath: saved.readingPdfPath || null,
          readingPdfRelativePath: saved.readingPdfRelativePath || null,
          listeningPdfRelativePath: saved.listeningPdfRelativePath || null,
          listeningAudioCount: inspection.audioEntries.length,
          reading: exam
            ? { status: 'ready', error: null, cached: true, title: exam.title || saved.readingTitle, id: exam.id || saved.readingId }
            : saved.readingPdfPath
              ? { status: 'processing', error: null, cached: false, title: null }
              : { status: 'unavailable', error: null, cached: false, title: null },
          listening: {
            status: inspection.audioEntries.length ? 'ready' : 'unavailable',
            error: null,
            progress: null,
            cached: false,
            questionCount: inspection.listeningEntry ? 100 : 0,
            answerCount: 0,
          },
        };
        if (inspection.listeningEntry) {
          activeListeningVirtualPath = inspection.listeningEntry.virtualPath;
        }
        // Noi tiep trich xuat Reading neu trang truoc chua xong (chunk da checkpoint trong IndexedDB)
        var resumeExtraction = function () {
          if (exam || !saved.readingPdfPath || window.__trainerResumeStarted) return;
          window.__trainerResumeStarted = true;
          loadPdfByVirtualPath(saved.readingPdfPath, false).then(function (res) {
            if (activeStudy && activeStudy.folder === saved.folder) {
              activeStudy.reading = { status: 'ready', error: null, cached: res.cached, title: res.exam.title, id: res.exam.id };
              persistStudy();
            }
          }).catch(function (e) {
            if (activeStudy && activeStudy.folder === saved.folder) {
              activeStudy.reading = { status: 'failed', error: String((e && e.message) || e) };
            }
          });
        };
        if (!exam && saved.readingPdfPath) {
          // Phien khoi phuc (reload/mo lai shell) chua qua createBundledFolder nen chua seed
          // reading.json tu manifest: thu seed truoc, chi trich xuat Gemini khi khong co san.
          seedBundledReadingByFolderId(saved.folder).then(function (seeded) {
            if (seeded && activeStudy && activeStudy.folder === saved.folder) {
              activeStudy.reading = { status: 'ready', error: null, cached: true, title: seeded.title || saved.readingTitle, id: seeded.id };
              persistStudy();
            } else {
              resumeExtraction();
            }
          });
        }
        return activeStudy;
      });
    });
  }

  function rememberRecent(folderId, name) {
    var list = [];
    try { list = JSON.parse(localStorage.getItem(RECENTS_KEY) || '[]'); } catch (e) { list = []; }
    list = list.filter(function (e) { return e.path !== folderId; });
    list.unshift({ path: folderId, name: name, lastOpened: new Date().toISOString() });
    try { localStorage.setItem(RECENTS_KEY, JSON.stringify(list.slice(0, 12))); } catch (e) { /* noop */ }
  }

  function metaOf(folderId) {
    return loadFolderMeta(folderId);
  }

  function virtualPathOf(meta, relativePath) {
    if (!meta || !relativePath) return null;
    var f = (meta.files || []).find(function (x) { return x.relativePath === relativePath; });
    return f ? f.virtualPath : null;
  }

  function prepareListening(inspection) {
    var answerKey = {};
    var answerKeyError = null;
    var chain = Promise.resolve(answerKey);
    if (inspection.answerKeyEntry) {
      chain = resolveBlob(inspection.answerKeyEntry.virtualPath)
        .then(function (blob) { return blob.arrayBuffer(); })
        .then(function (buffer) { return withTimeout(readAnswerKeyFromBuffer(buffer), 45000, function () { throw new Error('Đọc PDF đáp án quá lâu (timeout 45s).'); }); })
        .then(function (sets) { answerKey = sets || {}; })
        .catch(function (e) { answerKeyError = String((e && e.message) || e); });
    }
    return chain.then(function () {
      return {
        answerKey: answerKey,
        answerKeyError: answerKeyError,
        answerCount: Object.keys(answerKey).length,
      };
    });
  }

  function startStudy(folderId) {
    return inspectStudyFolder(folderId).then(function (result) {
      var study = result.study;
      var inspection = result.inspection;
      var meta = inspection.meta;
      return metaOf(folderId).then(function () {
        rememberRecent(folderId, meta.name);
        var readingVirtual = inspection.readingEntry ? inspection.readingEntry.virtualPath : null;
        activeStudy = {
          folder: folderId,
          readingPdfPath: readingVirtual,
          readingPdfRelativePath: study.readingPdfName,
          listeningPdfRelativePath: study.listeningPdfName,
          listeningAudioCount: study.audioFiles.length,
          reading: {
            status: inspection.readingEntry ? 'processing' : 'unavailable',
            error: null,
            cached: false,
            title: inspection.readingEntry ? inspection.readingEntry.name : null,
          },
          listening: {
            status: study.audioFiles.length ? (inspection.listeningEntry ? 'processing' : 'ready') : 'unavailable',
            error: null,
            progress: null,
            cached: false,
            questionCount: 0,
            answerCount: 0,
          },
        };
        persistStudy();
        var session = activeStudy;
        if (inspection.readingEntry) {
          loadPdfByVirtualPath(readingVirtual, false).then(function (res) {
            if (activeStudy !== session) return;
            session.reading = { status: 'ready', error: null, cached: res.cached, title: res.exam.title, id: res.exam.id };
            persistStudy();
          }).catch(function (e) {
            if (activeStudy !== session) return;
            session.reading = { status: 'failed', error: String((e && e.message) || e) };
          });
        }
        if (study.audioFiles.length && inspection.listeningEntry) {
          activeListeningVirtualPath = inspection.listeningEntry.virtualPath;
          prepareListening(inspection).then(function (res) {
            if (activeStudy !== session) return;
            session.listening = {
              status: 'ready',
              error: res.answerKeyError,
              progress: null,
              cached: false,
              questionCount: 100,
              answerCount: res.answerCount,
            };
          }).catch(function (e) {
            if (activeStudy !== session) return;
            session.listening = Object.assign({}, session.listening, { status: 'failed', error: String((e && e.message) || e) });
          });
        }
        return studyStatusShape(session);
      });
    });
  }

  /* ---------------- Anh cau hoi Listening (pdf.js render trang) ---------------- */
  var questionImageCache = new Map();
  var pdfDocPromise = null;
  function getListeningDoc() {
    if (!activeListeningVirtualPath) return Promise.resolve(null);
    if (!pdfDocPromise) {
      pdfDocPromise = getListeningBuffer()
        .then(function (buffer) {
          return loadPdfJs().then(function (pdfjs) {
            return pdfjs.getDocument({ data: new Uint8Array(buffer) }).promise;
          });
        })
        .catch(function () { pdfDocPromise = null; return null; });
    }
    return pdfDocPromise;
  }

  function getQuestionImage(questionNumber, part) {
    var cacheKey = questionNumber + ':' + part + ':' + activeListeningVirtualPath;
    if (questionImageCache.has(cacheKey)) return Promise.resolve(questionImageCache.get(cacheKey));
    return getListeningDoc().then(function (doc) {
      if (!doc) return null;
      var re = new RegExp('(^|[^0-9])' + questionNumber + '([^0-9]|$)');
      var chain = Promise.resolve(null);
      for (var pn = 1; pn <= doc.numPages; pn++) {
        (function (pageNum) {
          chain = chain.then(function (found) {
            if (found) return found;
            if (part === 1 && questionNumber <= 6 && pageNum > 3) return null;
            return doc.getPage(pageNum).then(function (page) {
              return page.getTextContent().then(function (content) {
                var text = content.items.map(function (i) { return i.str; }).join(' ');
                if (!re.test(text)) return null;
                var viewport = page.getViewport({ scale: 1.15 });
                var canvas = document.createElement('canvas');
                canvas.width = Math.floor(viewport.width);
                canvas.height = Math.floor(viewport.height);
                var ctx = canvas.getContext('2d');
                ctx.fillStyle = '#fff';
                ctx.fillRect(0, 0, canvas.width, canvas.height);
                return Promise.resolve().then(function () {
                  try { return page.render({ canvasContext: ctx, viewport: viewport }).promise; }
                  catch (e1) { return page.render({ canvas: canvas, viewport: viewport }).promise; }
                }).then(function () {
                  return canvas.toDataURL('image/jpeg', 0.82);
                });
              });
            });
          });
        })(pn);
      }
      return chain.then(function (dataUrl) {
        if (dataUrl) questionImageCache.set(cacheKey, dataUrl);
        return dataUrl;
      });
    }).catch(function () { return null; });
  }

  /* ---------------- AI trich xuat cau hoi Listening tu PDF (nhu Reading) ---------------- */
  var LC_EXTRACT_PROMPT = 'The attached PDF pages are part of a TOEIC Listening test booklet (Part 1-4, questions 1-100). Extract EVERY listening question visible in these pages.\n\n' +
    'Return ONLY JSON:\n' +
    '{"questions":[{"number":1,"part":1,"stem":"printed question text or null","choices":{"A":"...","B":"...","C":"...","D":"..."},"photo_description":"Part 1 only: one-sentence description of the photo in English; otherwise null","graphic_text":"transcribed table/graphic for this question group, otherwise null"}]}\n\n' +
    'Rules:\n' +
    '- Copy printed question stems and choices exactly as printed. Never invent options.\n' +
    '- Part 1 (questions 1-6): photos only, usually no printed stem/options: set choices={} and describe each photo briefly in photo_description.\n' +
    '- Part 2 (7-31): the question is printed but response choices are usually NOT printed: set choices={} unless choices are actually printed on the page.\n' +
    '- Part 3 (32-70) and Part 4 (71-100): copy each printed question stem and all printed choices A-D.\n' +
    '- Tables, order forms, schedules, ads or other graphics belonging to a question group: transcribe them into a "graphic_text" field on the FIRST question of that group only (other questions in the group get graphic_text=null). Convert tables to plain text, one row per line, columns separated by " | ", including titles and header lines like client/date.\n' +
    '- Omit questions cut off at page edges with incomplete choices.';

  var activeListeningHash = null;
  var activeListeningFolderKey = null; // folderId + '#' + relativePath — khoa cache IDB doc lap, vao lai la dung ngay
  var listeningBlobPromise = null;
  function getListeningBlob() {
    if (!listeningBlobPromise) {
      listeningBlobPromise = resolveBlob(activeListeningVirtualPath)
        .catch(function (e) { listeningBlobPromise = null; throw e; });
    }
    return listeningBlobPromise;
  }
  // Moi lan goi tra ve MỘT ArrayBuffer moi: pdf.js "rut ruot" buffer khi transfer sang worker,
  // dung lai buffer cu se loi "detached ArrayBuffer" o pdf-lib.
  function getListeningBuffer() {
    return getListeningBlob().then(function (blob) { return blob.arrayBuffer(); });
  }
  var activeListeningHashPromise = null;
  function getActiveListeningHash() {
    if (activeListeningHash) return Promise.resolve(activeListeningHash);
    if (!activeListeningHashPromise) {
      activeListeningHashPromise = getListeningBuffer().then(function (buffer) {
        return sha1Hex16(buffer).then(function (h) { activeListeningHash = h; return h; });
      }).catch(function () { activeListeningHashPromise = null; return null; });
    }
    return activeListeningHashPromise;
  }

  var listeningQuestionsMap = new Map();
  var listeningExtractionPromise = null;
  var activeCacheRequestId = null;

  function lcPartOf(n) {
    if (n >= 1 && n <= 6) return 1;
    if (n >= 7 && n <= 31) return 2;
    if (n >= 32 && n <= 70) return 3;
    if (n >= 71 && n <= 100) return 4;
    return 0;
  }

  function mergeListeningResults(results) {
    var best = new Map();
    results.forEach(function (data) {
      // Model doi khi tra mang truc tiep thay vi boc {questions:[...]} — chap nhan ca hai
      (Array.isArray(data) ? data : (data && data.questions) || []).forEach(function (raw) {
        var number = parseInt(raw && raw.number, 10);
        if (!Number.isInteger(number) || number < 1 || number > 100) return;
        var choices = normalizeChoices(raw.choices);
        var q = {
          number: number,
          part: lcPartOf(number),
          stem: raw.stem ? String(raw.stem).trim() : '',
          choices: choices,
          photoDescription: raw.photo_description ? String(raw.photo_description).trim() : '',
          graphicText: raw.graphic_text ? String(raw.graphic_text).trim() : '',
        };
        var score = Object.keys(choices).length * 100 + q.stem.length + (q.photoDescription ? 10 : 0) + (q.graphicText ? 50 : 0);
        var prev = best.get(number);
        if (!prev || score > prev.score) best.set(number, { score: score, q: q });
      });
    });
    return Array.from(best.values()).map(function (e) { return e.q; }).sort(function (a, b) { return a.number - b.number; });
  }

  function extractListeningQuestions(buffer, hash) {
    return splitPdf(buffer).then(function (split) {
      var chunks = split.chunks;
      var total = split.total;
      var results = new Array(chunks.length);
      var nextIdx = 0;
      var firstError = null;
      function worker() {
        if (firstError) return Promise.resolve();
        var i = nextIdx++;
        if (i >= chunks.length) return Promise.resolve();
        var c = chunks[i];
        var chunkKey = 'lc:' + hash + ':' + i;
        return idbGet('chunks', chunkKey).catch(function () { return null; }).then(function (cachedData) {
          if (cachedData) return cachedData;
          return callJson(
            [{ inlineData: { mimeType: 'application/pdf', data: c.base64 } }, { text: LC_EXTRACT_PROMPT }],
            models().extract
          ).then(function (data) {
            return idbSet('chunks', chunkKey, data).then(function () { return data; });
          });
        }).then(function (data) {
          results[i] = data;
          if (activeCacheRequestId != null) emitCacheProgress({ requestId: activeCacheRequestId, current: c.end, total: total });
          return worker();
        }).catch(function (e) {
          if (!firstError) firstError = e;
        });
      }
      return Promise.all([worker(), worker()]).then(function () {
        if (firstError) throw firstError;
        return mergeListeningResults(results.filter(Boolean));
      });
    });
  }

  // De on mac dinh: tai listening.json da trich xuat san tren host (manifest
  // listeningExamUrl) vao cache 'listeningQuestions' theo hash PDF + folderKey,
  // giong cach reading.json duoc seed. Co san thi khong bao gio phai goi Gemini.
  function seedBundledListeningQuestions(folderKey) {
    if (!folderKey || folderKey.indexOf('bundled:') !== 0) return Promise.resolve(null);
    var testId = folderKey.slice('bundled:'.length).split('#')[0];
    return loadExamsManifest().then(function (m) {
      var test = (m.tests || []).find(function (t) { return t.id === testId; });
      if (!test || !test.listeningExamUrl) return null;
      var hashPromise = test.listeningExamId
        ? idbGet('listeningQuestions', test.listeningExamId).catch(function () { return null; })
        : Promise.resolve(null);
      return hashPromise.then(function (cached) {
        if (cached && Array.isArray(cached.questions) && cached.questions.length) return cached.questions;
        return fetch(test.listeningExamUrl).then(function (r) {
          if (!r.ok) throw new Error('HTTP ' + r.status);
          return r.json();
        }).then(function (data) {
          var questions = (data && data.questions) || [];
          if (!questions.length) return null;
          var payload = { questions: questions, savedAt: new Date().toISOString() };
          var writes = [];
          if (test.listeningExamId) writes.push(idbSet('listeningQuestions', test.listeningExamId, payload).catch(function () { /* noop */ }));
          if (folderKey) writes.push(idbSet('listeningQuestions', folderKey, payload).catch(function () { /* noop */ }));
          return Promise.all(writes).then(function () { return questions; });
        });
      });
    }).catch(function () { return null; });
  }

  function ensureListeningExtraction() {
    if (listeningExtractionPromise) return listeningExtractionPromise;
    if (!activeListeningVirtualPath) return Promise.resolve(null);
    listeningExtractionPromise = (activeListeningFolderKey
      ? idbGet('listeningQuestions', activeListeningFolderKey).catch(function () { return null; })
      : Promise.resolve(null)
    ).then(function (cachedByFolder) {
      if (cachedByFolder && Array.isArray(cachedByFolder.questions) && cachedByFolder.questions.length) {
        cachedByFolder.questions.forEach(function (q) { listeningQuestionsMap.set(q.number, q); });
        return cachedByFolder.questions;
      }
      // Chua co cache: thu tai listening.json trich xuat san truoc, chi goi Gemini khi khong co.
      return seedBundledListeningQuestions(activeListeningFolderKey).then(function (seeded) {
        if (seeded && seeded.length) {
          seeded.forEach(function (q) { listeningQuestionsMap.set(q.number, q); });
          return seeded;
        }
        // Vua het quota gan day: dung loi goi AI lien tuc (spam 429 + dot quota)
        try {
          if (Number(sessionStorage.getItem('toeic-lc-ai-skip-until') || 0) > Date.now()) return null;
        } catch (ignored) { /* noop */ }
        return getListeningBuffer()
        .then(function (buffer) {
          return sha1Hex16(buffer).then(function (hash) {
            activeListeningHash = hash;
            return idbGet('listeningQuestions', hash).catch(function () { return null; }).then(function (cached) {
              if (cached && Array.isArray(cached.questions) && cached.questions.length) {
                cached.questions.forEach(function (q) { listeningQuestionsMap.set(q.number, q); });
                if (activeListeningFolderKey) idbSet('listeningQuestions', activeListeningFolderKey, cached).catch(function () { /* noop */ });
                return cached.questions;
              }
              return extractListeningQuestions(buffer, hash).then(function (questions) {
                questions.forEach(function (q) { listeningQuestionsMap.set(q.number, q); });
                var payload = { questions: questions, savedAt: new Date().toISOString() };
                return idbSet('listeningQuestions', hash, payload)
                  .then(function () { if (activeListeningFolderKey) return idbSet('listeningQuestions', activeListeningFolderKey, payload); })
                  .then(function () {
                    var cleanup = Promise.resolve();
                    for (var ci = 0; ci < 60; ci++) {
                      (function (n) { cleanup = cleanup.then(function () { return idbDel('chunks', 'lc:' + hash + ':' + n); }); })(ci);
                    }
                    return cleanup.then(function () { return questions; });
                  });
              });
            });
          });
        });
      });
    })
      .catch(function (e) {
        listeningExtractionPromise = null;
        if (/QUOTA|429/.test(String((e && e.message) || e))) {
          try { sessionStorage.setItem('toeic-lc-ai-skip-until', String(Date.now() + 10 * 60 * 1000)); } catch (ignored) { /* noop */ }
        }
        try { window.__trainerLastError = String((e && e.message) || e); } catch (ignored) { /* noop */ }
        console.warn('[trainer] AI trich xuat Listening that bai:', e);
        var st = document.getElementById('pdf-status');
        if (st) st.textContent = '⚠️ AI trích xuất chữ thất bại: ' + window.__trainerLastError + ' (mở lại thư mục để thử lại)';
        return null;
      });
    return listeningExtractionPromise;
  }

  /* ---------------- Cat anh rieng tung cau Part 1 tu trang PDF ----------------
     Port tu lib/listening-pdf-images.js ban Electron: render trang, tim vung anh
     lon bang phan tich pixel, gan vung anh voi so cau gan nhat (lop chu PDF),
     khong co nhan thi xep theo thu tu doc. Khac ban Electron: dung text layer
     thay vi OCR nen nhanh va khong can tai them gi. */
  function findImageRegions(canvas, minPixelRatio) {
    var ratio = minPixelRatio == null ? 0.015 : minPixelRatio;
    var width = 500;
    var height = Math.round(width * canvas.height / canvas.width);
    var small = document.createElement('canvas');
    small.width = width;
    small.height = height;
    var context = small.getContext('2d', { willReadFrequently: true });
    context.drawImage(canvas, 0, 0, width, height);
    var pixels = context.getImageData(0, 0, width, height).data;
    var visited = new Uint8Array(width * height);
    var queue = new Int32Array(width * height);
    var regions = [];
    var minPixels = width * height * ratio;
    for (var y = 0; y < height; y++) {
      for (var x = 0; x < width; x++) {
        var start = y * width + x;
        var offset = start * 4;
        if (visited[start] || pixels[offset] + pixels[offset + 1] + pixels[offset + 2] > 696) continue;
        var head = 0;
        var tail = 0;
        var count = 0;
        var left = x;
        var right = x;
        var top = y;
        var bottom = y;
        visited[start] = 1;
        queue[tail++] = start;
        while (head < tail) {
          var current = queue[head++];
          var currentX = current % width;
          var currentY = (current / width) | 0;
          count++;
          if (currentX < left) left = currentX;
          if (currentX > right) right = currentX;
          if (currentY < top) top = currentY;
          if (currentY > bottom) bottom = currentY;
          for (var dy = -1; dy <= 1; dy++) {
            for (var dx = -1; dx <= 1; dx++) {
              var nextX = currentX + dx;
              var nextY = currentY + dy;
              if (nextX < 0 || nextX >= width || nextY < 0 || nextY >= height) continue;
              var next = nextY * width + nextX;
              if (visited[next]) continue;
              var nextOffset = next * 4;
              if (pixels[nextOffset] + pixels[nextOffset + 1] + pixels[nextOffset + 2] <= 696) {
                visited[next] = 1;
                queue[tail++] = next;
              }
            }
          }
        }
        var regionWidth = right - left + 1;
        var regionHeight = bottom - top + 1;
        if (count >= minPixels && regionWidth >= width * 0.22 && regionHeight >= height * 0.14) {
          regions.push({ left: left, right: right, top: top, bottom: bottom, width: regionWidth, height: regionHeight });
        }
      }
    }
    regions.sort(function (a, b) { return a.top - b.top || a.left - b.left; });
    return { regions: regions, width: width, height: height };
  }

  function cropRegion(canvas, region, width, height) {
    var scaleX = canvas.width / width;
    var scaleY = canvas.height / height;
    var left = Math.max(0, Math.floor(region.left * scaleX) - 3);
    var top = Math.max(0, Math.floor(region.top * scaleY) - 3);
    var right = Math.min(canvas.width, Math.ceil((region.right + 1) * scaleX) + 3);
    var bottom = Math.min(canvas.height, Math.ceil((region.bottom + 1) * scaleY) + 3);
    var crop = document.createElement('canvas');
    crop.width = right - left;
    crop.height = bottom - top;
    crop.getContext('2d').drawImage(canvas, left, top, crop.width, crop.height, 0, 0, crop.width, crop.height);
    return crop.toDataURL('image/png');
  }

  var part1ScanPromise = null;
  var part1ImagesMap = new Map();

  function scanPart1Images() {
    return getListeningDoc().then(function (doc) {
      var images = new Map();
      if (!doc) return images;
      var records = [];
      var chain = Promise.resolve();
      var maxPages = Math.min(doc.numPages, 24);
      for (var pageNumber = 1; pageNumber <= maxPages; pageNumber++) {
        (function (pn) {
          chain = chain.then(function () {
            if (records.length >= 6) return null;
            return doc.getPage(pn).then(function (page) {
              var viewport = page.getViewport({ scale: 2 });
              var canvas = document.createElement('canvas');
              canvas.width = Math.ceil(viewport.width);
              canvas.height = Math.ceil(viewport.height);
              var ctx = canvas.getContext('2d');
              ctx.fillStyle = '#fff';
              ctx.fillRect(0, 0, canvas.width, canvas.height);
              var renderPromise;
              try { renderPromise = page.render({ canvasContext: ctx, viewport: viewport }).promise; }
              catch (e1) { renderPromise = page.render({ canvas: canvas, viewport: viewport }).promise; }
              return renderPromise.then(function () {
                var found = findImageRegions(canvas);
                if (!found.regions.length) return null;
                var pageRecords = found.regions.map(function (region) {
                  return { pageNumber: pn, region: region, canvas: canvas, width: found.width, height: found.height, questionNumber: null, labelDistance: Infinity };
                });
                return page.getTextContent().then(function (content) {
                  var scaleX = viewport.width / found.width;
                  var scaleY = viewport.height / found.height;
                  content.items.forEach(function (item) {
                    var m = String(item.str || '').trim().match(/^([1-6])[.)](?:\s|$)/);
                    if (!m || !item.transform) return;
                    var qn = Number(m[1]);
                    var pt = viewport.convertToViewportPoint(item.transform[4], item.transform[5]);
                    var lx = pt[0] / scaleX;
                    var ly = pt[1] / scaleY;
                    var nearest = null;
                    pageRecords.forEach(function (rec) {
                      var dx = Math.max(rec.region.left - lx, 0, lx - rec.region.right) / found.width;
                      var dy = Math.max(rec.region.top - ly, 0, ly - rec.region.bottom) / found.height;
                      var d = Math.hypot(dx, dy);
                      if (!nearest || d < nearest.distance) nearest = { record: rec, distance: d };
                    });
                    if (nearest && nearest.distance < 0.18 && nearest.distance < nearest.record.labelDistance) {
                      nearest.record.questionNumber = qn;
                      nearest.record.labelDistance = nearest.distance;
                    }
                  });
                  return pageRecords;
                }).catch(function () { return pageRecords; });
              }).then(function (pageRecords) {
                if (pageRecords) records.push.apply(records, pageRecords);
              });
            });
          });
        })(pageNumber);
      }
      return chain.then(function () {
        records.forEach(function (rec) {
          if (rec.questionNumber && !images.has(rec.questionNumber)) {
            images.set(rec.questionNumber, cropRegion(rec.canvas, rec.region, rec.width, rec.height));
          }
        });
        var nextQ = 1;
        records.forEach(function (rec) {
          if (rec.questionNumber && images.has(rec.questionNumber)) return;
          while (images.has(nextQ) && nextQ <= 6) nextQ++;
          if (nextQ > 6) return;
          images.set(nextQ, cropRegion(rec.canvas, rec.region, rec.width, rec.height));
          nextQ++;
        });
        if (activeListeningFolderKey) {
          images.forEach(function (dataUrl, qn) {
            idbSet('listeningImages', activeListeningFolderKey + ':p' + qn, dataUrl).catch(function () { /* noop */ });
          });
        }
        return images;
      });
    });
  }

  function getPart1Image(questionNumber) {
    if (part1ImagesMap.has(questionNumber)) return Promise.resolve(part1ImagesMap.get(questionNumber));
    if (activeListeningFolderKey) {
      return idbGet('listeningImages', activeListeningFolderKey + ':p' + questionNumber).catch(function () { return null; }).then(function (cached) {
        if (cached) { part1ImagesMap.set(questionNumber, cached); return cached; }
        return getPart1ImageFromScan(questionNumber);
      });
    }
    return getPart1ImageFromScan(questionNumber);
  }

  function getPart1ImageFromScan(questionNumber) {
    if (part1ImagesMap.has(questionNumber)) return Promise.resolve(part1ImagesMap.get(questionNumber));
    if (!part1ScanPromise) {
      part1ScanPromise = scanPart1Images().then(function (map) {
        part1ImagesMap = map;
        return map;
      }).catch(function () {
        part1ScanPromise = null;
        return new Map();
      });
    }
    return part1ScanPromise.then(function (map) { return map.get(questionNumber) || null; });
  }

  /* ---------------- Cat vung bang/hinh theo cum Part 3/4 tu trang PDF ----------------
     Dung lai findImageRegions: render trang, tim vung lon (bang bieu, form, anh)
     roi gan voi cum cau gan nhat phia duoi vung do. Ket qua cache theo so cau dau cum. */
  var groupScanPromise = null;
  var groupImagesMap = new Map();
  var labelPositions = new Map(); // so cau -> {page, x, y} (tu text layer hoac OCR, dung cho fallback cat anh)

  function lcGroupStart(q) {
    if (q >= 32 && q <= 70) return 32 + 3 * Math.floor((q - 32) / 3);
    if (q >= 71 && q <= 100) return 71 + 3 * Math.floor((q - 71) / 3);
    return q;
  }

    function findHorizontalSeparator(canvas, left, right, startY, endY) {
    var context = canvas.getContext('2d');
    var width = right - left;
    var top = Math.max(0, Math.ceil(startY));
    var height = Math.max(0, Math.min(canvas.height, Math.floor(endY)) - top);
    if (!height || width <= 0) return null;
    var pixels = context.getImageData(left, top, width, height).data;
    for (var rowIndex = 0; rowIndex < height; rowIndex++) {
      var longestRun = 0;
      var currentRun = 0;
      for (var x = 0; x < width; x++) {
        var offset = (rowIndex * width + x) * 4;
        if (pixels[offset] < 210 && pixels[offset + 1] < 210 && pixels[offset + 2] < 210) {
          currentRun++;
          if (currentRun > longestRun) longestRun = currentRun;
        } else {
          currentRun = 0;
        }
      }
      if (longestRun >= width * 0.38) return top + rowIndex;
    }
    return null;
  }

  function findAssociatedImage(graphics, canvas, label, column) {
    var scaleX = canvas.width / graphics.width;
    var scaleY = canvas.height / graphics.height;
    var candidates = graphics.regions.map(function (region) {
      return {
        left: region.left * scaleX,
        right: (region.right + 1) * scaleX,
        top: region.top * scaleY,
        bottom: (region.bottom + 1) * scaleY,
      };
    }).filter(function (region) {
      var centerX = (region.left + region.right) / 2;
      return (centerX < canvas.width / 2 ? 0 : 1) === column &&
        region.bottom <= label.y && label.y - region.bottom <= canvas.height * 0.22;
    }).sort(function (a, b) { return b.bottom - a.bottom; });
    return candidates[0] || null;
  }

  function cropCanvasRegion(canvas, left, top, right, bottom) {
    var l = Math.max(0, Math.floor(left));
    var t = Math.max(0, Math.floor(top));
    var r = Math.min(canvas.width, Math.ceil(right));
    var b = Math.min(canvas.height, Math.ceil(bottom));
    var crop = document.createElement('canvas');
    crop.width = Math.max(1, r - l);
    crop.height = Math.max(1, b - t);
    crop.getContext('2d').drawImage(canvas, l, t, crop.width, crop.height, 0, 0, crop.width, crop.height);
    return crop.toDataURL('image/png');
  }

  // Cat khoi 1 cum 3 cau giong ban Electron: tra ve anh vung bang/hinh lien quan (hoac null)
    var ocrWorkerPromise = null;
  function loadTesseractWorker() {
    if (!ocrWorkerPromise) {
      ocrWorkerPromise = new Promise(function (resolve) {
        if (window.Tesseract && window.Tesseract.createWorker) {
          window.Tesseract.createWorker('eng').then(resolve).catch(function () { resolve(null); });
          return;
        }
        var s = document.createElement('script');
        s.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
        s.onload = function () {
          if (window.Tesseract && window.Tesseract.createWorker) {
            window.Tesseract.createWorker('eng').then(resolve).catch(function () { resolve(null); });
          } else resolve(null);
        };
        s.onerror = function () {
          var s2 = document.createElement('script');
          s2.src = 'https://unpkg.com/tesseract.js@5.1.1/dist/tesseract.min.js';
          s2.onload = function () {
            if (window.Tesseract && window.Tesseract.createWorker) {
              window.Tesseract.createWorker('eng').then(resolve).catch(function (e) { console.warn('[trainer] Khong khoi tao duoc OCR worker:', e); resolve(null); });
            } else resolve(null);
          };
          s2.onerror = function () { console.warn('[trainer] Khong tai duoc tesseract.js tu CDN'); resolve(null); };
          document.head.appendChild(s2);
        };
        document.head.appendChild(s);
      });
    }
    return ocrWorkerPromise;
  }

  function getTextLabels(content, viewport) {
    var labels = [];
    (content.items || []).forEach(function (item) {
      var m = String(item.str || '').trim().match(/^(\d{1,3})[.)](?:\s|$)/);
      if (!m || !item.transform) return;
      var qn = Number(m[1]);
      if (qn < 1 || qn > 100) return;
      var pt = viewport.convertToViewportPoint(item.transform[4], item.transform[5]);
      labels.push({ questionNumber: qn, x: pt[0], y: pt[1] });
    });
    return labels;
  }

  function ocrLabelsForPage(canvas, viewport) {
    return loadTesseractWorker().then(function (worker) {
      if (!worker) return [];
      return new Promise(function (resolve) {
        canvas.toBlob(function (blob) {
          if (!blob) { resolve([]); return; }
          withTimeout(worker.recognize(blob), 20000, { data: { words: [] } }).then(function (res) {
            var scaleX = viewport.width / canvas.width;
            var scaleY = viewport.height / canvas.height;
            var out = [];
            ((res && res.data && res.data.words) || []).forEach(function (w) {
              if (!w.confidence || w.confidence < 40) return;
              var m = String(w.text || '').trim().match(/^(\d{1,3})[.)]?$/);
              if (!m || !w.bbox) return;
              var qn = Number(m[1]);
              if (qn < 1 || qn > 100) return;
              out.push({
                questionNumber: qn,
                x: ((w.bbox.x0 + w.bbox.x1) / 2) * scaleX,
                y: ((w.bbox.y0 + w.bbox.y1) / 2) * scaleY,
              });
            });
            resolve(out);
          }).catch(function () { resolve([]); });
        }, 'image/png');
      });
    });
  }

  function scanListeningGroups() {
    return getListeningDoc().then(function (doc) {
      var images = new Map(); // groupStart -> anh vung bang/hinh (dataURL)
      var pagesPersisted = new Set(); // cac cum da luu IDB trong lan quet nay (luu dan theo trang, xem duoi)
      if (!doc) return images;
      var chain = Promise.resolve();
      for (var pageNumber = 1; pageNumber <= doc.numPages; pageNumber++) {
        (function (pn) {
          chain = chain.then(function () {
            if (images.size >= 23) return null;
            return doc.getPage(pn).then(function (page) {
              var viewport = page.getViewport({ scale: 1.5 });
              var canvas = document.createElement('canvas');
              canvas.width = Math.ceil(viewport.width);
              canvas.height = Math.ceil(viewport.height);
              var ctx = canvas.getContext('2d');
              ctx.fillStyle = '#fff';
              ctx.fillRect(0, 0, canvas.width, canvas.height);
              var renderPromise;
              try { renderPromise = page.render({ canvasContext: ctx, viewport: viewport }).promise; }
              catch (e1) { renderPromise = page.render({ canvas: canvas, viewport: viewport }).promise; }
              return renderPromise.then(function () {
                return page.getTextContent().then(function (content) {
                  var labels = getTextLabels(content, viewport);
                  if (labels.length >= 3) return labels;
                  // Trang scan khong co lop chu: dung OCR tim so cau (giong ban Electron)
                  return ocrLabelsForPage(canvas, viewport);
                }).catch(function () { return []; }).then(function (labels) {
                  if (labels.length < 3) return null;
                  labels.forEach(function (l) {
                    if (!labelPositions.has(l.questionNumber)) labelPositions.set(l.questionNumber, { page: pn, x: l.x, y: l.y });
                  });
                  var graphics = findImageRegions(canvas, 0.002);
                  var byNumber = new Map();
                  labels.forEach(function (l) { if (!byNumber.has(l.questionNumber)) byNumber.set(l.questionNumber, l); });
                  var ordered = Array.from(byNumber.values()).sort(function (a, b) { return a.questionNumber - b.questionNumber; });
                  var usedRegions = new Set();
                  for (var i = 0; i + 2 < ordered.length;) {
                    var first = ordered[i];
                    var second = ordered[i + 1];
                    var third = ordered[i + 2];
                    if (second.questionNumber !== first.questionNumber + 1 ||
                        third.questionNumber !== first.questionNumber + 2 ||
                        lcGroupStart(first.questionNumber) !== first.questionNumber) {
                      i++;
                      continue;
                    }
                    var centerX = (first.x + second.x + third.x) / 3;
                    var column = centerX < viewport.width / 2 ? 0 : 1;
                    if (Math.max(first.x, second.x, third.x) - Math.min(first.x, second.x, third.x) > viewport.width * 0.24) {
                      i++;
                      continue;
                    }
                    var graphic = findAssociatedImage(graphics, canvas, first, column);
                    if (graphic && !images.has(first.questionNumber)) {
                      usedRegions.add(graphic);
                      images.set(first.questionNumber, cropCanvasRegion(canvas, graphic.left - 8, graphic.top - 8, graphic.right + 8, graphic.bottom + 8));
                    }
                    i += 3;
                  }
                  // Du phong: vung do thi chua gan -> gan cho cum co nhan nam ngay duoi no trong cung cot
                  graphics.regions.forEach(function (region) {
                    var rLeft = region.left * (canvas.width / graphics.width);
                    var rRight = (region.right + 1) * (canvas.width / graphics.width);
                    var rTop = region.top * (canvas.height / graphics.height);
                    var rBottom = (region.bottom + 1) * (canvas.height / graphics.height);
                    if (usedRegions.has(region)) return;
                    var centerX = (rLeft + rRight) / 2;
                    var col = centerX < canvas.width / 2 ? 0 : 1;
                    var best = null;
                    labels.forEach(function (label) {
                      var labelCol = label.x < viewport.width / 2 ? 0 : 1;
                      if (labelCol !== col) return;
                      if (label.y < rBottom) return;
                      var gap = label.y - rBottom;
                      if (gap > canvas.height * 0.35) return;
                      if (!best || gap < best.gap) best = { label: label, gap: gap };
                    });
                    if (best) {
                      var gs = lcGroupStart(best.label.questionNumber);
                      if (gs >= 32 && !images.has(gs)) {
                        images.set(gs, cropCanvasRegion(canvas, rLeft - 8, rTop - 8, rRight + 8, rBottom + 8));
                      }
                    }
                  });
                  // Lưu ngay các cụm vừa tìm được trên trang này: trước đây chỉ lưu khi quét xong
                  // cả cuốn — chuyển trang giữa chừng (vd sang Reading) là mất sạch phần đã quét,
                  // lần sau vào lại phải quét từ đầu. Lưu dần giúp vào lại là có sẵn dùng ngay.
                  images.forEach(function (dataUrl, gs2) {
                    if (pagesPersisted.has(gs2)) return;
                    pagesPersisted.add(gs2);
                    if (activeListeningFolderKey) idbSet('listeningImages', activeListeningFolderKey + ':g3' + gs2, dataUrl).catch(function () { /* noop */ });
                    getActiveListeningHash().then(function (h) { if (h) idbSet('listeningImages', h + ':g3' + gs2, dataUrl).catch(function () { /* noop */ }); }).catch(function () { /* noop */ });
                  });
                  return null;
                });
              });
            });
          });
        })(pageNumber);
      }
      return chain.then(function () {
        var persistGroupImages = function (prefix) {
          if (!prefix) return;
          images.forEach(function (dataUrl, gs) {
            idbSet('listeningImages', prefix + ':g3' + gs, dataUrl).catch(function () { /* noop */ });
          });
        };
        persistGroupImages(activeListeningFolderKey);
        getActiveListeningHash().then(function (h) { persistGroupImages(h); }).catch(function () { /* noop */ });
        return images;
      });
    });
  }

function getListeningGroupImage(startQuestion) {
    if (groupImagesMap.has(startQuestion)) return Promise.resolve(groupImagesMap.get(startQuestion));
    var tryHashCache = function () {
      return getActiveListeningHash().then(function (h) {
        if (!h) return null;
        return idbGet('listeningImages', h + ':g3' + startQuestion).catch(function () { return null; });
      }).then(function (cached2) {
        if (cached2) { groupImagesMap.set(startQuestion, cached2); return cached2; }
        return getListeningGroupImageFromScan(startQuestion);
      });
    };
    if (activeListeningFolderKey) {
      return idbGet('listeningImages', activeListeningFolderKey + ':g3' + startQuestion).catch(function () { return null; }).then(function (cached) {
        if (cached) { groupImagesMap.set(startQuestion, cached); return cached; }
        return tryHashCache();
      });
    }
    return tryHashCache();
  }

  // Du phong cuoi: cat thang vung phia tren nhan cau dau cua cum neu co muc (bang/hinh)
  function fallbackGroupCrop(startQuestion) {
    var anchor = labelPositions.get(startQuestion) || null;
    if (!anchor) {
      for (var dq = 1; dq <= 3 && !anchor; dq++) {
        anchor = labelPositions.get(startQuestion + dq) || labelPositions.get(startQuestion - dq) || null;
      }
    }
    if (!anchor) return Promise.resolve(null);
    return getListeningDoc().then(function (doc) {
      if (!doc) return null;
      return doc.getPage(anchor.page).then(function (page) {
        var viewport = page.getViewport({ scale: 2 });
        var canvas = document.createElement('canvas');
        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);
        var ctx = canvas.getContext('2d');
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        var renderPromise;
        try { renderPromise = page.render({ canvasContext: ctx, viewport: viewport }).promise; }
        catch (e1) { renderPromise = page.render({ canvas: canvas, viewport: viewport }).promise; }
        return renderPromise.then(function () {
          var col = anchor.x < viewport.width / 2 ? 0 : 1;
          var colLeft = col === 0 ? 0 : Math.floor(canvas.width / 2);
          var colRight = col === 0 ? Math.floor(canvas.width / 2) : canvas.width;
          var prevY = canvas.height * 0.04;
          labelPositions.forEach(function (pos, qn) {
            if (pos.page !== anchor.page) return;
            var c2 = pos.x < viewport.width / 2 ? 0 : 1;
            if (c2 === col && pos.y < anchor.y && pos.y > prevY) prevY = pos.y;
          });
          var left = colLeft + Math.round((colRight - colLeft) * 0.06);
          var right = colRight - Math.round((colRight - colLeft) * 0.06);
          // Khoang cho phep nam DUOI duong ke phan cach voi cum truoc (neu co) va tren nhan cau dau.
          // Chi cat khi do duoc vung do thi that trong khoang nay — khong cat ca khoi chu cua cum truoc.
          var separator = findHorizontalSeparator(canvas, left, right, prevY + 10, anchor.y - 8);
          var areaTop = separator !== null ? separator + 8 : Math.floor(prevY + 10);
          var areaBottom = Math.floor(anchor.y - 8);
          if (areaBottom - areaTop < 40) return null;
          var graphics = findImageRegions(canvas, 0.002);
          var scaleX = canvas.width / graphics.width;
          var scaleY = canvas.height / graphics.height;
          var candidates = graphics.regions.map(function (r) {
            return { left: r.left * scaleX, right: (r.right + 1) * scaleX, top: r.top * scaleY, bottom: (r.bottom + 1) * scaleY };
          }).filter(function (r) {
            var centerX = (r.left + r.right) / 2;
            var rCol = centerX < canvas.width / 2 ? 0 : 1;
            return rCol === col && r.bottom <= anchor.y + 6 && r.top >= areaTop - 12 && (r.bottom - r.top) >= (areaBottom - areaTop) * 0.35;
          }).sort(function (a, b) {
            return (b.right - b.left) * (b.bottom - b.top) - (a.right - a.left) * (a.bottom - a.top);
          });
          if (!candidates.length) {
            // Sơ đồ dạng ô/mũi tên rời rạc có thể không tạo thành một vùng liền — khi đã có đường kẻ
            // phân cách, cắt cả khoảng giữa đường kẻ và nhãn câu đầu nếu khoảng đó có mực (đồ thị thật)
            if (separator === null) return null;
            var areaData = ctx.getImageData(left, areaTop, right - left, areaBottom - areaTop).data;
            var inkCount = 0;
            var sampled = 0;
            for (var ai2 = 0; ai2 < areaData.length; ai2 += 16) {
              sampled++;
              if (areaData[ai2] + areaData[ai2 + 1] + areaData[ai2 + 2] <= 696) inkCount++;
            }
            if (sampled && inkCount / sampled >= 0.012) {
              return cropCanvasRegion(canvas, left, areaTop, right, areaBottom);
            }
            return null;
          }
          var g = candidates[0];
          return cropCanvasRegion(canvas, g.left - 8, g.top - 8, g.right + 8, g.bottom + 8);
        });
      });
    }).catch(function () { return null; });
  }

  // Choi den khi quet ghi nhan duoc nhan cua cum (hoac het 180s) roi cat du phong — khong cho ca luot quet
  function fallbackGroupCropWhenReady(startQuestion) {
    return new Promise(function (resolve) {
      var tries = 0;
      var timer = setInterval(function () {
        tries++;
        var hasLabel = labelPositions.has(startQuestion) ||
          labelPositions.has(startQuestion + 1) || labelPositions.has(startQuestion + 2);
        if (hasLabel || tries >= 180) {
          clearInterval(timer);
          if (hasLabel) {
            fallbackGroupCrop(startQuestion).then(function (crop) {
              if (crop) {
                groupImagesMap.set(startQuestion, crop);
                if (activeListeningFolderKey) {
                  idbSet('listeningImages', activeListeningFolderKey + ':g3' + startQuestion, crop).catch(function () { /* noop */ });
            getActiveListeningHash().then(function (h) {
              if (h) idbSet('listeningImages', h + ':g3' + startQuestion, crop).catch(function () { /* noop */ });
            }).catch(function () { /* noop */ });
                }
              }
              resolve(crop);
            }).catch(function () { resolve(null); });
          } else {
            resolve(null);
          }
        }
      }, 1000);
    });
  }

  function getListeningGroupImageFromScan(startQuestion) {
    if (groupImagesMap.has(startQuestion)) return Promise.resolve(groupImagesMap.get(startQuestion));
    if (!groupScanPromise) {
      groupScanPromise = scanListeningGroups().then(function (map) {
        groupImagesMap = map;
        return map;
      }).catch(function () {
        groupScanPromise = null;
        return new Map();
      });
    }
    var scanResult = groupScanPromise.then(function (map) {
      if (map.has(startQuestion)) return map.get(startQuestion);
      return fallbackGroupCrop(startQuestion).then(function (crop) {
        if (crop) {
          groupImagesMap.set(startQuestion, crop);
          if (activeListeningFolderKey) {
            idbSet('listeningImages', activeListeningFolderKey + ':g3' + startQuestion, crop).catch(function () { /* noop */ });
            getActiveListeningHash().then(function (h) {
              if (h) idbSet('listeningImages', h + ':g3' + startQuestion, crop).catch(function () { /* noop */ });
            }).catch(function () { /* noop */ });
          }
        }
        return crop;
      });
    });
    // CHỈ dùng kết quả quét toàn bộ cuốn: đường cắt dự phòng theo dữ liệu quét dở dang
    // (bản cũ chạy đua Promise.race) cho ảnh cắt lệch tùy thời điểm — quét xong thì
    // vùng cắt xác định giống hệt mỗi lần, và được cache theo hash PDF ở trên.
    return scanResult.then(function (found) {
      return found || groupImagesMap.get(startQuestion) || null;
    });
  }

  /* ---------------- Scripts Listening: OCR PDF transcript (port lib/listening-transcript.js) ---------------- */
  var COMMON_ENGLISH = new Set('a an and are as at be been but by can did do does for from get got had has have he her here him his how i if in into is it its just let like me more my no not now of on one our out she so some that the their them then there they this to up us was we were what when where which who will with you your yes'.split(' '));
  var TRANSCRIPT_CACHE_VERSION = 'v6';
  var activeTranscriptVirtualPath = null;
  var activeTranscriptTestNumber = null;
  var transcriptScripts = [];
  var transcriptStatus = null; // 'processing' | 'ready' | 'failed'
  var transcriptError = null;
  var transcriptProgressState = null;
  var transcriptExtractionPromise = null;

  // Ten file transcript thuong dang "LC-TEST_SCRIPTS 2.pdf" / "TEST 02 - Scripts.pdf":
  // so test co the cach chu TEST bang ca tu khac, khong phai chi khoang trang.
  function inferTestNumberFromName(name) {
    var s = String(name || '');
    var m = s.match(/\bTEST\D{0,24}?0*(\d{1,2})(?!\d)/i) || s.match(/[_\s-](\d{1,2})\s*\.pdf$/i);
    return m ? Number(m[1]) : null;
  }
  function detectTestNumberInText(text) {
    var m = String(text || '').match(/\bTEST\D{0,24}?0*(\d{1,2})(?!\d)/i);
    return m ? Number(m[1]) : null;
  }
  function inferTestNumberFromNames(names) {
    var found = {};
    (names || []).forEach(function (n) {
      var t = inferTestNumberFromName(n);
      if (t) found[t] = true;
    });
    var keys = Object.keys(found).map(Number);
    return keys.length === 1 ? keys[0] : null;
  }
  // Tach cac muc dap an nam inline trong dong, vd: "...? (A) foo (B) bar (C) baz"
  // Chi nhan marker co ngoac/dau cham ( (A) / A. / A) ) de khong bat nham chu "A" dau cau.
  function splitOptionSegments(text) {
    var segments = [];
    var re = /(?:^|\s)(?:\(([A-D])\)|([A-D])[.)])\s+/g;
    var lastIndex = 0;
    var lastOption = null;
    var found = false;
    var m;
    while ((m = re.exec(text)) !== null) {
      var markerStart = m.index + (m[0].charAt(0) === ' ' || m[0].charAt(0) === '\t' ? 1 : 0);
      var before = text.slice(lastIndex, markerStart).trim();
      if (before) segments.push({ option: lastOption, text: before });
      lastOption = (m[1] || m[2]).toUpperCase();
      lastIndex = re.lastIndex;
      found = true;
      if (re.lastIndex === m.index) re.lastIndex++;
    }
    if (!found) return [{ option: null, text: text }];
    var tail = text.slice(lastIndex).trim();
    if (tail) segments.push({ option: lastOption, text: tail });
    return segments;
  }
  // Gop lop chu san co trong PDF (pdf.js) thanh cac "dong" cung dang voi dong OCR
  // (words + bbox theo toa do viewport scale 1) de dung lai 2 bo tach script ben duoi.
  function pdfTextContentToLines(content, viewport) {
    var raw = [];
    (content.items || []).forEach(function (item) {
      var str = String(item.str || '');
      if (!str.trim() || !item.transform) return;
      var pt = viewport.convertToViewportPoint(item.transform[4], item.transform[5]);
      var d = Math.abs(item.transform[3]) || 0;
      var fontH = d > 1 ? d : 10;
      var charW = fontH * 0.5;
      var cursorX = pt[0];
      str.split(/(\s+)/).forEach(function (part) {
        if (!part) return;
        var w = Math.max(charW, charW * part.length);
        if (part.trim()) {
          raw.push({
            text: part,
            confidence: 100,
            _fh: fontH,
            bbox: { x0: cursorX, x1: cursorX + w, y0: pt[1] - fontH, y1: pt[1] + fontH * 0.25 },
          });
        }
        cursorX += w;
      });
    });
    raw.sort(function (a, b) { return a.bbox.y0 - b.bbox.y0 || a.bbox.x0 - b.bbox.x0; });
    var lines = [];
    raw.forEach(function (word) {
      var cur = lines.length ? lines[lines.length - 1] : null;
      var tolerance = Math.max(2, (word._fh || 10) * 0.55);
      if (!cur || Math.abs(word.bbox.y0 - cur.bbox.y0) > tolerance) {
        cur = {
          words: [],
          _fh: word._fh,
          bbox: { x0: word.bbox.x0, x1: word.bbox.x1, y0: word.bbox.y0, y1: word.bbox.y1 },
          text: '',
        };
        lines.push(cur);
      }
      cur.words.push(word);
      cur.bbox.x0 = Math.min(cur.bbox.x0, word.bbox.x0);
      cur.bbox.x1 = Math.max(cur.bbox.x1, word.bbox.x1);
      cur.bbox.y1 = Math.max(cur.bbox.y1, word.bbox.y1);
    });
    lines.forEach(function (line) {
      line.words.sort(function (a, b) { return a.bbox.x0 - b.bbox.x0; });
      line.text = line.words.map(function (w) { return w.text; }).join(' ');
      delete line._fh;
    });
    return lines;
  }
  // Diem chat luong 1 script: du bo options chuan (Part 1: A+D, Part 2: A+B+C) la quan trong nhat,
  // sau do uu tien ban khong co stem (Part 1) va o trang som hon (khoi bi gan nham thuong o trang cuoi).
  // Do dai chi la tieu chi phu cuoi cung - tranh giu phai khoi rac dai hon cua mot cau khac nhu cau 98.
  function transcriptScriptScore(s) {
    var letters = {};
    var re = /\(([A-D])\)/g;
    var m;
    var text = String((s && s.text) || '');
    while ((m = re.exec(text)) !== null) letters[m[1]] = true;
    var distinct = Object.keys(letters).length;
    var full = 0;
    if (s && s.questionStart <= 6) full = letters.A && letters.D ? 1 : 0;
    else if (s && s.questionStart <= 31) full = letters.A && letters.B && letters.C ? 1 : 0;
    var score = full * 100000 + distinct * 1000;
    if (s && s.questionStart <= 6 && /^\s*\(A\)/.test(text)) score += 5000;
    if (s && s.page) score -= s.page * 10;
    score += Math.min(text.length, 300) / 100;
    return score;
  }
  function dedupeTranscriptScripts(scripts) {
    var byKey = {};
    (scripts || []).forEach(function (s) {
      var key = (s.testNumber == null ? '*' : s.testNumber) + ':' + s.questionStart + '-' + s.questionEnd;
      if (!byKey[key] || transcriptScriptScore(s) > transcriptScriptScore(byKey[key])) byKey[key] = s;
    });
    return Object.keys(byKey).map(function (k) { return byKey[k]; });
  }
  // Khop theo nhieu lop: dung khoang+test -> dung khoang -> chua khoang -> giao nhau.
  // Lop cu chi khop dung ca khoang lan test nen lech so test la mat script.
  function findTranscriptScript(scripts, testNumber, questionStart, questionEnd) {
    function testOk(s) { return testNumber == null || s.testNumber === testNumber; }
    function testNull(s) { return s.testNumber == null; }
    var passes = [
      function (s) { return s.questionStart === questionStart && s.questionEnd === questionEnd && testOk(s); },
      function (s) { return s.questionStart === questionStart && s.questionEnd === questionEnd && testNull(s); },
      function (s) { return s.questionStart === questionStart && s.questionEnd === questionEnd; },
      function (s) { return s.questionStart <= questionStart && s.questionEnd >= questionEnd && testOk(s); },
      function (s) { return s.questionStart <= questionStart && s.questionEnd >= questionEnd; },
      function (s) { return s.questionStart <= questionEnd && s.questionEnd >= questionStart && testOk(s); },
      function (s) { return s.questionStart <= questionEnd && s.questionEnd >= questionStart; },
    ];
    for (var i = 0; i < passes.length; i++) {
      var hit = (scripts || []).filter(passes[i]);
      if (hit.length) {
        hit.sort(function (a, b) {
          return (a.questionEnd - a.questionStart) - (b.questionEnd - b.questionStart);
        });
        return hit[0];
      }
    }
    return null;
  }
  function isEnglishWord(text) {
    // Token ngoac ngan (vd "(A)") luon cho qua, ke ca khi OCR doc sai marker thanh "(©)"/"(0)".
    return /^\(?[A-Za-z][A-Za-z'’-]*[A-Za-z.!?,';:)]?\)?$/.test(text) || /^\(\S{1,2}\)$/.test(text);
  }
  function lineTextOf(line, width, maxXRatio) {
    return (line.words || [])
      .filter(function (word) {
        return word.bbox.x0 <= width * maxXRatio &&
          word.confidence >= 12 &&
          (isEnglishWord(word.text) || /^[MW]:?$/i.test(word.text));
      })
      .sort(function (a, b) { return a.bbox.x0 - b.bbox.x0; })
      .map(function (word) { return word.text; }).join(' ').replace(/\s+([,.?!;:])/g, '$1').trim();
  }
  function hasEnglishContext(text) {
    var words = text.toLowerCase().match(new RegExp("[a-z][a-z'\u2019-]*", "g")) || [];
    return words.length >= 2 && words.some(function (w) { return COMMON_ENGLISH.has(w); });
  }
  function columnTextOf(line, width, column) {
    var left = column === 'left' ? 0 : width * 0.5;
    var right = column === 'left' ? width * 0.49 : width;
    return (line.words || [])
      .filter(function (word) {
        return word.bbox.x0 >= left && word.bbox.x1 <= right && word.confidence >= 12 && isEnglishWord(word.text);
      })
      .sort(function (a, b) { return a.bbox.x0 - b.bbox.x0; })
      .map(function (word) { return word.text; }).join(' ').replace(/\s+([,.?!;:])/g, '$1').trim();
  }
  function cleanTranscriptLine(text) {
    return text
      .replace(/^[|:;,.]+\s*/, '')
      .replace(/\b([a-z][a-z'-]*[,])\s+\d{1,3}\s+(?=[a-z])/gi, '$1 ')
      .replace(/\s+\d{1,3}\s+(?=[a-z])/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }
  function parseQuestionRange(text) {
    var match = text.match(/\b(\d{1,3})\s*(?:[-–—]|\bto\b)\s*(\d{1,3})\b/);
    if (!match) return null;
    var start = Number(match[1]);
    var end = Number(match[2]);
    return start >= 32 && end <= 100 && end >= start ? { start: start, end: end } : null;
  }
  function extractEnglishScriptsFromPage(lines, width, height, fallbackTestNumber) {
    var groups = [];
    var headerLines = lines
      .map(function (line) {
        return {
          line: line,
          text: (line.words || [])
            .filter(function (word) { return word.bbox.x0 <= width * 0.53; })
            .sort(function (a, b) { return a.bbox.x0 - b.bbox.x0; })
            .map(function (word) { return word.text; }).join(' '),
        };
      })
      .map(function (entry) { return { line: entry.line, text: entry.text, range: parseQuestionRange(entry.text) }; })
      .filter(function (entry) { return entry.range; });
    var sortedHeaders = headerLines.slice().sort(function (a, b) { return a.line.bbox.y0 - b.line.bbox.y0; });
    headerLines.forEach(function (header) {
      var minY = header.line.bbox.y0;
      var nextHeader = null;
      sortedHeaders.forEach(function (h) {
        if (h.line.bbox.y0 > minY + 2 && (!nextHeader || h.line.bbox.y0 < nextHeader.line.bbox.y0)) nextHeader = h;
      });
      var maxY = nextHeader
        ? Math.min(height * 0.99, nextHeader.line.bbox.y0)
        : Math.min(height * 0.99, minY + height * 0.45);
      var utterances = [];
      var activeUtterance = null;
      var started = false;
      lines.forEach(function (line) {
        if (line.bbox.y0 <= minY || line.bbox.y0 > maxY) return;
        var text = cleanTranscriptLine(lineTextOf(line, width, 0.53));
        if (!text) return;
        if (/^(paraphrasing|part\s+[1-4]|test\s+\d+)/i.test(text)) return;
        var speaker = text.match(/^([MW])(?::\s*|\s+|$)(.*)$/i);
        if (speaker) {
          started = true;
          if (activeUtterance) utterances.push(activeUtterance);
          activeUtterance = (speaker[1].toUpperCase() + ': ' + speaker[2]).trimEnd();
        } else if (started || hasEnglishContext(text)) {
          started = true;
          if (!activeUtterance) { activeUtterance = text; return; }
          activeUtterance += ' ' + text;
        }
      });
      if (activeUtterance) utterances.push(activeUtterance);
      var script = utterances
        .map(function (u) { return u.replace(/\s+/g, ' ').trim(); })
        .filter(function (u) { return hasEnglishContext(u.replace(/^[MW]:\s*/, '')); })
        .join('\n\n');
      if (!script) return;
      var fullPageText = lines.map(function (line) { return line.text || ''; }).join(' ');
      var testNumber = detectTestNumberInText(fullPageText) || fallbackTestNumber || null;
      groups.push({ testNumber: testNumber, questionStart: header.range.start, questionEnd: header.range.end, text: script });
    });
    return groups;
  }
  function extractIndividualScriptsFromPage(lines, width, height, fallbackTestNumber) {
    var scripts = [];
    var testText = lines.map(function (line) { return line.text || ''; }).join(' ');
    var testNumber = detectTestNumberInText(testText) || fallbackTestNumber || null;
    ['left', 'right'].forEach(function (column) {
      var columnLines = lines.map(function (line) { return { line: line, text: columnTextOf(line, width, column) }; });
      var headers = [];
      columnLines.forEach(function (entry) {
        (entry.line.words || []).forEach(function (word) {
          var m = String(word.text || '').match(/^\(?(\d{1,2})[.)]?$/);
          if (!m) return;
          var number = Number(m[1]);
          var inColumn = column === 'left'
            ? word.bbox.x0 < width * 0.18
            : word.bbox.x0 >= width * 0.5 && word.bbox.x0 < width * 0.66;
          // So cau that dung dau dong va dong do ngan (vd "30 M-Au / W-Br" o sach YBM).
          // Loai so nam giua cau van va bang dap an (dong "1 (C) 2 (A) 3 (B) ..." tren trang dau).
          var bucketWords = (entry.line.words || []).filter(function (w) {
            var cx = (w.bbox.x0 + w.bbox.x1) / 2;
            return column === 'left' ? cx < width * 0.5 : cx >= width * 0.5;
          }).sort(function (a, b) { return a.bbox.x0 - b.bbox.x0; });
          var isFirstInBucket = bucketWords.length > 0 && bucketWords[0] === word;
          var bucketNumberCount = bucketWords.filter(function (w) {
            return /^\(?\d{1,2}[.)]?$/.test(String(w.text || ''));
          }).length;
          if (inColumn && isFirstInBucket && bucketNumberCount === 1 && bucketWords.length <= 12 && word.confidence >= 40 && Number.isInteger(number) && number >= 1 && number <= 31) {
            headers.push({ questionNumber: number, y: word.bbox.y0, column: column });
          }
        });
      });
      headers.sort(function (a, b) { return a.y - b.y; });
      headers.forEach(function (header, headerIndex) {
        // Chi cuot cua so tai header lien tiep that (so = cau nay + 1):
        // header gia trong vung anh/noi dung khong duoc cat mat options cua cau truoc.
        var endY = Math.min(height, header.y + height * 0.37);
        for (var nh = headerIndex + 1; nh < headers.length; nh++) {
          if (headers[nh].questionNumber === header.questionNumber + 1) {
            endY = Math.min(endY, headers[nh].y);
            break;
          }
        }
        if (endY <= header.y + 2) endY = Math.min(height, header.y + height * 0.37);
        // Gom ca dong chua so cau (options/loi thoai thuong nam tren cung dong do).
        var inQuestion = columnLines.filter(function (entry) { return entry.line.bbox.y0 >= header.y - height * 0.004 && entry.line.bbox.y0 <= endY; });
        var segments = [];
        inQuestion.forEach(function (entry) {
          var cleaned = cleanTranscriptLine(entry.text);
          if (!cleaned) return;
          splitOptionSegments(cleaned).forEach(function (seg) {
            seg._y = entry.line.bbox.y0;
            segments.push(seg);
          });
        });
        var expectedLastOption = header.questionNumber <= 6 ? 'D' : 'C';
        var expectedSeqWalk = header.questionNumber <= 6 ? 'ABCD' : 'ABC';
        var selectedLines = [];
        var stemLines = [];
        var optionOrder = [];
        var sawOption = false;
        var stemBeforeOption = false;
        var lastOptionLineIdx = -1;
        var lastOptionText = '';
        var firstOptionY = null;
        for (var li = 0; li < segments.length; li++) {
          var seg = segments[li];
          var segText = cleanTranscriptLine(seg.text);
          if (!segText) continue;
          // Marker dap an bi OCR doc sai (vd "(C)" xam thanh "(©)" hoac "(0)"):
          // gan theo thu tu mong doi trong khoi (marker thu k = chu cai thu k).
          if (!seg.option && optionOrder.length < expectedSeqWalk.length) {
            var bracketMatch = segText.match(/^\(\s*([^()\s]{1,2})\s*\)\s+(.*)$/);
            if (bracketMatch) {
              seg = { option: expectedSeqWalk.charAt(optionOrder.length), text: bracketMatch[2], _y: seg._y };
              segText = cleanTranscriptLine(seg.text);
              if (!segText) continue;
            }
          }
          if (seg.option) {
            // Text cua option phai la tieng Anh that (loai (D) rac tu phan giai thich tieng Han).
            var optWords = segText.match(/[A-Za-z]+/g) || [];
            if (optWords.length < 2 || (!hasEnglishContext(segText) && optWords.length < 3)) continue;
            if (firstOptionY === null) firstOptionY = seg._y != null ? seg._y : header.y;
            // OCR doi khi tra cung mot dong option thanh hai dong (mot manh + mot day du):
            // gop lai, giu ban dai hon thay vi bao thu tu A,A,B bi loai.
            if (optionOrder.length && optionOrder[optionOrder.length - 1] === seg.option && lastOptionLineIdx >= 0) {
              if (segText.length > lastOptionText.length) {
                selectedLines[lastOptionLineIdx] = ('(' + seg.option + ') ' + segText).trim();
                lastOptionText = segText;
              }
            } else {
              sawOption = true;
              optionOrder.push(seg.option);
              lastOptionLineIdx = selectedLines.length;
              lastOptionText = segText;
              selectedLines.push(('(' + seg.option + ') ' + segText).trim());
            }
            if (seg.option === expectedLastOption) break;
          } else if (hasEnglishContext(segText)) {
            if (!sawOption) { stemBeforeOption = true; stemLines.push(segText); }
            selectedLines.push(segText);
          }
        }
        var text = selectedLines.join('\n').trim();
        if (!text || !hasEnglishContext(text)) return;
        // Kiem tra hinh dang khoi: options phai dung thu tu A->... va du bo chuan.
        // Chan khoi cua cau khac bi gan nham so cau (vd options A-C cua cau 30 nam duoi so "1" gia).
        var orderStr = optionOrder.join('');
        var expectedSeq = header.questionNumber <= 6 ? 'ABCD' : 'ABC';
        var lastIdx = -1;
        var orderOk = orderStr.length > 0 && orderStr.charAt(0) === 'A';
        for (var oi = 0; oi < orderStr.length && orderOk; oi++) {
          var seqIdx = expectedSeq.indexOf(orderStr.charAt(oi));
          if (seqIdx <= lastIdx) orderOk = false;
          lastIdx = seqIdx;
        }
        if (!orderOk) return;
        // Option dau tien phai nam gan header (anh Part 1 cao toi da ~0.2 trang):
        // chan header gia nam cach xa roi "om" options cua mot cau khac o duoi.
        if (firstOptionY !== null && firstOptionY - header.y > height * 0.22) return;
        if (header.questionNumber <= 6) {
          // Bat buoc thay (D) cuoi khoi (co the thieu (B)/(C) do OCR doc sai chu xam),
          // dong thoi chan khoi A-C dung chat cua Part 2 bi gan nham so cau Part 1.
          if (orderStr.indexOf('D') < 0) return;
          // Part 1 khong co stem: cau hoi dan truoc options la cua Part 3/4 bi gan nham (vd cau 98 -> "1").
          var stemText = stemLines.join(' ').trim();
          var stemWordCount = (stemText.match(/[A-Za-z]+/g) || []).length;
          if (/\?\s*$/.test(stemText) || stemWordCount >= 5) return;
        } else if (orderStr !== 'ABC' || !stemBeforeOption) {
          return;
        }
        var candidate = { testNumber: testNumber, questionStart: header.questionNumber, questionEnd: header.questionNumber, text: text };
        var existingIdx = scripts.findIndex(function (s) {
          return (s.testNumber == null || testNumber == null || s.testNumber === testNumber) && s.questionStart === header.questionNumber;
        });
        if (existingIdx >= 0) {
          // Trung so cau (vd bang dap an/so gia): giu ban dung chuan hon thay vi ban thay truoc.
          if (transcriptScriptScore(candidate) > transcriptScriptScore(scripts[existingIdx])) scripts[existingIdx] = candidate;
          return;
        }
        scripts.push(candidate);
      });
    });
    return scripts;
  }

  function canvasToBlobPng(canvas) {
    return new Promise(function (resolve) { canvas.toBlob(function (b) { resolve(b); }, 'image/png'); });
  }

  function ensureTranscriptExtraction() {
    if (transcriptExtractionPromise) return transcriptExtractionPromise;
    if (!activeTranscriptVirtualPath) return Promise.resolve(null);
    transcriptStatus = 'processing';
    transcriptError = null;
    var folderKey = activeListeningFolderKey ? activeListeningFolderKey + '#transcript:' + TRANSCRIPT_CACHE_VERSION : null;
    transcriptExtractionPromise = (folderKey
      ? idbGet('listeningQuestions', folderKey).catch(function () { return null; })
      : Promise.resolve(null)
    ).then(function (cached) {
      if (cached && Array.isArray(cached.scripts) && cached.scripts.length) {
        transcriptScripts = cached.scripts;
        transcriptStatus = 'ready';
        transcriptProgressState = { current: cached.pageCount || 0, total: cached.pageCount || 0, cached: true };
        return transcriptScripts;
      }
      return resolveBlob(activeTranscriptVirtualPath).then(function (blob) {
        var fileName = blob.name || '';
        return blob.arrayBuffer().then(function (buffer) {
          return sha1Hex16(buffer.slice(0)).then(function (hash) {
            return idbGet('listeningQuestions', 'transcript:' + TRANSCRIPT_CACHE_VERSION + ':' + hash).catch(function () { return null; }).then(function (byHash) {
              if (byHash && byHash.done && Array.isArray(byHash.scripts) && byHash.scripts.length) {
                transcriptScripts = byHash.scripts;
                transcriptStatus = 'ready';
                transcriptProgressState = { current: byHash.pageCount || 0, total: byHash.pageCount || 0, cached: true };
                if (folderKey) idbSet('listeningQuestions', folderKey, byHash).catch(function () { /* noop */ });
                return transcriptScripts;
              }
              // Cache cu da chay xong ma rong (done + 0 script) la cache "doc": phai quet lai tu trang 1,
              // khong resume o nextPage = numPages+1 roi bao ready voi 0 script mai mai.
              var resumeScripts = (byHash && !byHash.done && Array.isArray(byHash.scripts)) ? byHash.scripts.slice() : [];
              var resumeNextPage = (byHash && !byHash.done && byHash.nextPage) ? byHash.nextPage : 1;
              var fallbackTestNumber = inferTestNumberFromName(fileName)
                || inferTestNumberFromName(activeTranscriptVirtualPath)
                || activeTranscriptTestNumber
                || null;
              return loadPdfJs().then(function (pdfjs) {
                  return pdfjs.getDocument({ data: new Uint8Array(buffer.slice(0)) }).promise.then(function (doc) {
                    var scripts = resumeScripts;
                    var chain = Promise.resolve();
                    for (var pn = resumeNextPage; pn <= doc.numPages; pn++) {
                      (function (pageNum) {
                        chain = chain.then(function () {
                          return doc.getPage(pageNum).then(function (page) {
                            var finishPage = function (pageScripts) {
                              (pageScripts || []).forEach(function (s) { if (s.page == null) s.page = pageNum; });
                              scripts.push.apply(scripts, pageScripts);
                              transcriptProgressState = { current: pageNum, total: doc.numPages, cached: false };
                              // Checkpoint tung trang: chuyen trang giua chung khong mat tien do xu ly
                              return idbSet('listeningQuestions', 'transcript:' + TRANSCRIPT_CACHE_VERSION + ':' + hash, { scripts: scripts.slice(), pageCount: doc.numPages, nextPage: pageNum + 1, done: false, savedAt: new Date().toISOString() }).catch(function () { return null; });
                            };
                            var extractFromLines = function (pageLines, w, h) {
                              return extractEnglishScriptsFromPage(pageLines, w, h, fallbackTestNumber)
                                .concat(extractIndividualScriptsFromPage(pageLines, w, h, fallbackTestNumber));
                            };
                            // Uu tien lop chu san co trong PDF (nhanh + chinh xac hon OCR nhieu).
                            var textViewport = page.getViewport({ scale: 1 });
                            return page.getTextContent().then(function (content) {
                              var pageLines = pdfTextContentToLines(content, textViewport);
                              return pageLines.length ? extractFromLines(pageLines, textViewport.width, textViewport.height) : [];
                            }).catch(function () { return []; }).then(function (textPageScripts) {
                              if (textPageScripts.length) return finishPage(textPageScripts);
                              // Trang scan khong co lop chu (hoac khong tach duoc script): OCR.
                              // Khong tien xu ly anh: nhi phan hoa/lam toi deu lam OCR tren sach scan
                              // nay te hon (vung anh halftone bi vo, marker bi meo).
                              // Ket qua OCR rat nhay voi scale render: chay 1.7 truoc, neu trang
                              // chua tach duoc script hoac options chua du bo thi chay them 2.8
                              // (dung do phan giai goc ~200dpi cua anh scan) roi dedupe chon ban tot nhat.
                              var ocrAtScale = function (scale) {
                                return loadTesseractWorker().then(function (worker) {
                                  if (!worker) return [];
                                  var viewport = page.getViewport({ scale: scale });
                                  var canvas = document.createElement('canvas');
                                  canvas.width = Math.ceil(viewport.width);
                                  canvas.height = Math.ceil(viewport.height);
                                  var ctx = canvas.getContext('2d');
                                  ctx.fillStyle = '#fff';
                                  ctx.fillRect(0, 0, canvas.width, canvas.height);
                                  var renderPromise;
                                  try { renderPromise = page.render({ canvasContext: ctx, viewport: viewport }).promise; }
                                  catch (e1) { renderPromise = page.render({ canvas: canvas, viewport: viewport }).promise; }
                                  return renderPromise.then(function () {
                                    return canvasToBlobPng(canvas).then(function (pngBlob) {
                                      if (!pngBlob) return [];
                                      return withTimeout(worker.recognize(pngBlob), 90000, { data: { lines: [] } });
                                    });
                                  }).then(function (recognized) {
                                    return extractFromLines((recognized.data && recognized.data.lines) || [], canvas.width, canvas.height);
                                  });
                                });
                              };
                              return ocrAtScale(1.7).then(function (firstScripts) {
                                var indiv = firstScripts.filter(function (s) {
                                  return s.questionStart >= 1 && s.questionStart <= 31 && s.questionStart === s.questionEnd;
                                });
                                var incomplete = indiv.some(function (s) {
                                  var letters = {};
                                  var mm;
                                  var re = /\(([A-D])\)/g;
                                  while ((mm = re.exec(s.text || '')) !== null) letters[mm[1]] = true;
                                  var need = s.questionStart <= 6 ? 4 : 3;
                                  return Object.keys(letters).length < need;
                                });
                                if (!firstScripts.length || incomplete) {
                                  return ocrAtScale(2.8).then(function (secondScripts) {
                                    return finishPage(firstScripts.concat(secondScripts));
                                  });
                                }
                                return finishPage(firstScripts);
                              });
                            });
                          });
                        });
                      })(pn);
                    }
                    return chain.then(function () {
                      return doc.destroy().then(function () {
                        scripts = dedupeTranscriptScripts(scripts);
                        transcriptScripts = scripts;
                        console.log('[trainer] transcript:', scripts.length, 'scripts' + (fallbackTestNumber ? ' (test ' + fallbackTestNumber + ')' : ''));
                        transcriptStatus = 'ready';
                        transcriptProgressState = { current: doc.numPages, total: doc.numPages, cached: false };
                        var payload = { scripts: scripts, pageCount: doc.numPages, nextPage: doc.numPages + 1, done: true, savedAt: new Date().toISOString() };
                        return idbSet('listeningQuestions', 'transcript:' + TRANSCRIPT_CACHE_VERSION + ':' + hash, payload)
                          .then(function () { if (folderKey) return idbSet('listeningQuestions', folderKey, payload); })
                          .then(function () { return scripts; });
                      });
                    });
                  });
                });
            });
          });
        });
      });
    }).catch(function (e) {
      transcriptStatus = 'failed';
      transcriptError = String((e && e.message) || e);
      transcriptExtractionPromise = null;
      console.warn('[trainer] Trich xuat Scripts that bai:', e);
      return null;
    });
    return transcriptExtractionPromise;
  }

  /* ---------------- De on mac dinh (Firebase Storage) ---------------- */
  // Manifest do scripts/build-exams-manifest.mjs sinh ra: public/trainer/exams-manifest.json
  // Moi de la 1 "thu muc ao" deterministic (bundled:test-XX) gom cac file URL tren Storage,
  // dung lai nguyen luong startStudy/inspectFolderMeta cu. Reading da trich xuat san
  // (reading.json) duoc seed vao IndexedDB theo exam id = SHA-1(16) cua PDF Reading.
  var examsManifestPromise = null;
  function loadExamsManifest() {
    if (!examsManifestPromise) {
      examsManifestPromise = fetch(new URL('exams-manifest.json', window.location.href).href)
        .then(function (r) {
          if (!r.ok) throw new Error('Không tải được exams-manifest.json (HTTP ' + r.status + ')');
          return r.json();
        })
        .catch(function (e) { examsManifestPromise = null; throw e; });
    }
    return examsManifestPromise;
  }

  // Seed reading.json (da trich xuat san tren host) vao IndexedDB theo folderId dang
  // 'bundled:test-XX'. Dung cho restoreStudy() khi phien hoc duoc khoi phuc ma chua qua
  // createBundledFolder(). Tra ve exam neu seed/cache thanh cong, null neu khong co san.
  function seedBundledReadingByFolderId(folderId) {
    if (!folderId || folderId.indexOf('bundled:') !== 0) return Promise.resolve(null);
    var testId = folderId.slice('bundled:'.length);
    return loadExamsManifest().then(function (m) {
      var test = (m.tests || []).find(function (t) { return t.id === testId; });
      if (!test || !test.readingExamUrl || !test.readingExamId) return null;
      return idbGet('exams', test.readingExamId).then(function (cached) {
        if (cached) return cached;
        return fetch(test.readingExamUrl).then(function (r) {
          if (!r.ok) throw new Error('HTTP ' + r.status);
          return r.json();
        }).then(function (exam) {
          exam.id = test.readingExamId;
          exam.solutionPromptVersion = 1;
          if (!exam.title) exam.title = test.readingPdfName || test.title;
          return idbSet('exams', test.readingExamId, exam).then(function () { return exam; });
        });
      });
    }).catch(function () { return null; });
  }

  function createBundledFolder(test) {
    var folderId = 'bundled:' + test.id;
    var metaFiles = [];
    var chain = Promise.resolve();
    function addFile(relativePath, name, url) {
      if (!url) return;
      var vp = folderId + '#' + relativePath;
      metaFiles.push({ name: name, relativePath: relativePath, virtualPath: vp, url: url });
      chain = chain.then(function () { return registerFile(vp, { name: name, url: url }); });
    }
    addFile('Reading/' + (test.readingPdfName || 'RC.pdf'), test.readingPdfName || 'RC.pdf', test.readingPdfUrl);
    addFile('Listening/' + (test.listeningPdfName || 'LC.pdf'), test.listeningPdfName || 'LC.pdf', test.listeningPdfUrl);
    addFile('Listening/' + (test.transcriptPdfName || 'LC-TEST_SCRIPTS.pdf'), test.transcriptPdfName || 'LC-TEST_SCRIPTS.pdf', test.transcriptPdfUrl);
    addFile('Listening/' + (test.answerKeyPdfName || 'ANSWER KEY [LISTENING].pdf'), test.answerKeyPdfName || 'ANSWER KEY [LISTENING].pdf', test.answerKeyPdfUrl);
    (test.audioFiles || []).forEach(function (a) { addFile('Listening/' + a.name, a.name, a.url); });
    return chain.then(function () {
      var meta = { id: folderId, name: (test.title || test.id) + ' (đề ôn mặc định)', files: metaFiles };
      return saveFolderMeta(meta).then(function () {
        if (!test.readingExamUrl || !test.readingExamId) return folderId;
        // Seed JSON da trich xuat san vao cache exams: loadPdfExamByBuffer se thay
        // cachedExam (solutionPromptVersion=1) sau khi hash PDF nen khong goi Gemini nua.
        return idbGet('exams', test.readingExamId).then(function (cached) {
          if (cached) return folderId;
          return fetch(test.readingExamUrl).then(function (r) {
            if (!r.ok) throw new Error('HTTP ' + r.status);
            return r.json();
          }).then(function (exam) {
            exam.id = test.readingExamId;
            exam.solutionPromptVersion = 1;
            if (!exam.title) exam.title = test.readingPdfName || test.title;
            return idbSet('exams', test.readingExamId, exam).then(function () { return folderId; });
          }).catch(function () { return folderId; }); // loi seed: van mo duoc, se trich xuat bang Gemini nhu cu
        }).catch(function () { return folderId; });
      });
    });
  }

  function listBundledExams() {
    return loadExamsManifest().then(function (m) {
      return (m.tests || []).map(function (t) {
        return {
          id: t.id,
          number: t.number,
          title: t.title || ('Test ' + t.number),
          hasReadingExam: !!t.readingExamUrl,
          hasReading: !!t.readingPdfUrl,
          hasListening: !!t.listeningPdfUrl,
          audioCount: (t.audioFiles || []).length,
        };
      });
    });
  }

  function openBundledExam(id) {
    return loadExamsManifest().then(function (m) {
      var test = (m.tests || []).find(function (t) { return t.id === id; });
      if (!test) throw new Error('Không tìm thấy đề mặc định "' + id + '" trong exams-manifest.json.');
      return createBundledFolder(test);
    });
  }

  /* ---------------- Dong bo tien do theo tai khoan (Firestore REST) ---------------- */
  // Web chinh gui {uid, projectId} kem gemini-config; idToken xin theo yeu cau qua postMessage
  // (token song ~1 gio nen khong gui san). Luu o: users/{uid}/trainerProgress/{progressId}
  // gom {dataJson, updatedAt}. IndexedDB van la cache local; cloud la lop dong bo
  // last-write-wins theo updatedAt. Khong co parent/token (mo trainer truc tiep) -> chi dung local.
  var trainerUser = null;
  var trainerInShell = false; // true khi chạy trong shell.html (2 iframe) — chuyển Reading/Listening bằng ẩn/hiện khung
  var trainerAuthToken = null;
  var trainerAuthTokenAt = 0;
  var authTokenWaiters = {};
  var cloudSaveTimers = {};

  window.addEventListener('message', function (e) {
    if (e.origin !== window.location.origin) return;
    var d = e.data || {};
    if (d.type === 'toeic-trainer:shell-ready') {
      trainerInShell = true;
      window.__trainerInShell = true;
    }
    if (d.type === 'toeic-master:gemini-config' && d.userContext && d.userContext.uid) {
      trainerUser = { uid: String(d.userContext.uid), projectId: String(d.userContext.projectId || '') };
    }
    if (d.type === 'toeic-master:auth-token' && d.requestId && authTokenWaiters[d.requestId]) {
      var resolveWaiter = authTokenWaiters[d.requestId];
      delete authTokenWaiters[d.requestId];
      if (d.token) { trainerAuthToken = d.token; trainerAuthTokenAt = Date.now(); }
      if (d.uid) trainerUser = { uid: String(d.uid), projectId: (trainerUser && trainerUser.projectId) || '' };
      resolveWaiter(trainerAuthToken);
    }
  });

  function canSyncCloud() {
    return !!(trainerUser && trainerUser.uid && trainerUser.projectId);
  }

  function requestAuthToken() {
    if (!canSyncCloud() || !window.parent || window.parent === window) return Promise.resolve(trainerAuthToken);
    if (trainerAuthToken && Date.now() - trainerAuthTokenAt < 45 * 60 * 1000) return Promise.resolve(trainerAuthToken);
    var requestId = 'tok' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    return new Promise(function (resolve) {
      authTokenWaiters[requestId] = resolve;
      setTimeout(function () {
        if (authTokenWaiters[requestId]) { delete authTokenWaiters[requestId]; resolve(trainerAuthToken); }
      }, 4000);
      try {
        window.parent.postMessage({ type: 'toeic-trainer:request-auth-token', requestId: requestId }, window.location.origin);
      } catch (err) {
        delete authTokenWaiters[requestId];
        resolve(trainerAuthToken);
      }
    });
  }

  function progressDocUrl(progressId) {
    return 'https://firestore.googleapis.com/v1/projects/' + trainerUser.projectId +
      '/databases/(default)/documents/users/' + encodeURIComponent(trainerUser.uid) +
      '/trainerProgress/' + encodeURIComponent(progressId);
  }

  function cloudSaveProgress(progressId, data) {
    if (!canSyncCloud()) return Promise.resolve(false);
    var json;
    try { json = JSON.stringify(data); } catch (e) { return Promise.resolve(false); }
    if (json.length > 900000) {
      console.warn('[trainer-sync] tien do qua lon, bo qua dong bo cloud:', progressId);
      return Promise.resolve(false);
    }
    return requestAuthToken().then(function (token) {
      if (!token) return false;
      var body = {
        fields: {
          dataJson: { stringValue: json },
          updatedAt: { timestampValue: data.updatedAt || new Date().toISOString() },
        },
      };
      return fetch(progressDocUrl(progressId) + '?updateMask.fieldPaths=dataJson&updateMask.fieldPaths=updatedAt', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
        body: JSON.stringify(body),
      }).then(function (r) {
        if (!r.ok) throw new Error('Firestore HTTP ' + r.status);
        return true;
      }).catch(function (e) {
        console.warn('[trainer-sync] loi luu cloud', progressId, e.message);
        return false;
      });
    });
  }

  function scheduleCloudSave(progressId, data) {
    if (!canSyncCloud()) return;
    clearTimeout(cloudSaveTimers[progressId]);
    cloudSaveTimers[progressId] = setTimeout(function () { cloudSaveProgress(progressId, data); }, 1200);
  }

  function cloudLoadProgress(progressId) {
    if (!canSyncCloud()) return Promise.resolve(null);
    return requestAuthToken().then(function (token) {
      if (!token) return null;
      var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, 6000) : null;
      return fetch(progressDocUrl(progressId), {
        headers: { Authorization: 'Bearer ' + token },
        signal: ctrl ? ctrl.signal : undefined,
      }).then(function (r) {
        if (timer) clearTimeout(timer);
        if (r.status === 404) return null;
        if (!r.ok) throw new Error('Firestore HTTP ' + r.status);
        return r.json();
      }).then(function (doc) {
        if (!doc || !doc.fields || !doc.fields.dataJson) return null;
        try { return JSON.parse(doc.fields.dataJson.stringValue || '{}'); } catch (e) { return null; }
      }).catch(function (e) {
        console.warn('[trainer-sync] loi tai cloud', progressId, e.message);
        return null;
      });
    });
  }

  function isNewerProgress(a, b) {
    var ta = a && a.updatedAt ? Date.parse(a.updatedAt) : NaN;
    var tb = b && b.updatedAt ? Date.parse(b.updatedAt) : NaN;
    return isFinite(ta) && (!isFinite(tb) || ta > tb);
  }

  /* ---------------- window.api ---------------- */
  window.api = {
    getConfig: function () {
      // Neu nhung trong web chinh: cho key dung chung tu parent gui sang (toi da ~1.2s) roi moi tra ve
      if (window.parent && window.parent !== window && sharedKeys.length === 0 && !window.__trainerSharedWaitDone) {
        return new Promise(function (resolve) {
          var waited = 0;
          var timer = setInterval(function () {
            waited += 100;
            if (sharedKeys.length > 0 || waited >= 1200) {
              clearInterval(timer);
              window.__trainerSharedWaitDone = true;
              resolve(window.api.getConfig());
            }
          }, 100);
        });
      }
      var c = cfg();
      var sharedEntries = sharedKeys
        .map(function (key, i) { return { id: 'shared:' + i, key: key }; })
        .filter(function (e) { return !hiddenShared.has(e.key); })
        .map(function (entry) {
          return { id: entry.id, hint: '••••' + String(entry.key || '').slice(-4) + ' (web)', shared: true };
        });
      var userEntries = c.apiKeys.map(function (entry) {
        return { id: entry.id, hint: '••••' + String(entry.key || '').slice(-4) };
      });
      var allEntries = sharedEntries.concat(userEntries);
      return Promise.resolve({
        hasKey: allEntries.length > 0,
        activeApiKeyId: allEntries[0] ? allEntries[0].id : null,
        apiKeys: allEntries,
        extractModel: models().extract,
        solveModel: models().solve,
        defaultModel: DEFAULT_MODEL,
      });
    },
    setConfig: function (input) {
      var c = cfg();
      c.extractModel = String((input && input.extractModel) || '').trim() || DEFAULT_MODEL;
      c.solveModel = String((input && input.solveModel) || '').trim() || DEFAULT_MODEL;
      saveCfg(c);
      return Promise.resolve(true);
    },
    addApiKey: function (apiKey) {
      var key = String(apiKey || '').trim();
      if (!key) return Promise.reject(new Error('Hãy nhập API key.'));
      var c = cfg();
      var entry = { id: 'k' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8), key: key };
      c.apiKeys.push(entry);
      if (c.apiKeys.length === 1) { c.activeApiKeyId = entry.id; activeKeyIndex = 0; }
      saveCfg(c);
      return Promise.resolve(entry.id);
    },
    removeApiKey: function (id) {
      // Key dung chung cua web: an khoi danh sach trong Trainer (khong xoa key o web chinh)
      if (String(id).indexOf('shared:') === 0) {
        var sharedIdx = parseInt(String(id).slice('shared:'.length), 10);
        var sharedKey = sharedKeys[sharedIdx];
        if (sharedKey) {
          hiddenShared.add(sharedKey);
          try { localStorage.setItem(CFG_KEY + ':hiddenShared', JSON.stringify(Array.from(hiddenShared))); } catch (e) { /* noop */ }
        }
        return Promise.resolve(true);
      }
      var c = cfg();
      var idx = c.apiKeys.findIndex(function (e) { return e.id === id; });
      if (idx < 0) return Promise.reject(new Error('Không tìm thấy API key cần xóa.'));
      c.apiKeys.splice(idx, 1);
      if (idx === activeKeyIndex) activeKeyIndex = 0;
      if (c.activeApiKeyId === id) c.activeApiKeyId = c.apiKeys[0] ? c.apiKeys[0].id : null;
      saveCfg(c);
      return Promise.resolve(true);
    },
    pickPdf: pickPdf,
    pickStudyFolder: pickStudyFolder,
    listBundledExams: listBundledExams,
    openBundledExam: openBundledExam,
    listRecentFolders: function () {
      var list = [];
      try { list = JSON.parse(localStorage.getItem(RECENTS_KEY) || '[]'); } catch (e) { list = []; }
      var chain = Promise.resolve([]);
      list.forEach(function (entry) {
        chain = chain.then(function (acc) {
          return loadFolderMeta(entry.path).then(function (meta) {
            acc.push({ path: entry.path, name: entry.name || (meta && meta.name) || entry.path, lastOpened: entry.lastOpened, available: !!meta });
            return acc;
          });
        });
      });
      return chain;
    },
    inspectStudyFolder: function (folderId) {
      return inspectStudyFolder(folderId).then(function (r) { return r.study; });
    },
    startStudy: startStudy,
    getStudyStatus: function () {
      return restoreStudy().then(function (study) { return studyStatusShape(study); });
    },
    openListening: function (folderId, pdfRelativePath) {
      return inspectStudyFolder(folderId).then(function (result) {
        var study = result.study;
        if (!study.audioFiles.length) throw new Error('Thư mục này không có file audio hỗ trợ.');
        if (pdfRelativePath && !study.pdfFiles.some(function (f) { return f.relativePath === pdfRelativePath && f.relativePath !== study.answerKeyName; })) {
          throw new Error('PDF Listening không nằm trong thư mục đã chọn.');
        }
        var rel = pdfRelativePath || study.listeningPdfName || '';
        try {
          var saved = JSON.parse(localStorage.getItem(STUDY_KEY) || 'null') || {};
          saved.folder = folderId;
          saved.listeningPdfRelativePath = rel;
          localStorage.setItem(STUDY_KEY, JSON.stringify(saved));
        } catch (e) { /* noop */ }
        var listenQuery = 'folder=' + encodeURIComponent(folderId) + '&pdfRelativePath=' + encodeURIComponent(rel) + '&studySession=1';
        if (trainerInShell) {
          // Trong shell: chỉ hiện khung Listening, trang Reading ở khung bên cạnh vẫn sống nguyên
          try { window.parent.postMessage({ type: 'toeic-trainer:show-frame', frame: 'listening', query: listenQuery }, window.location.origin); return true; } catch (e) { /* roi xuong dieu huong cu */ }
        }
        window.location.href = 'listening.html?' + listenQuery;
        return true;
      });
    },
    showReading: function () {
      return restoreStudy().then(function (study) {
        if (!study || study.reading.status !== 'ready') throw new Error('Reading chưa sẵn sàng.');
        var params = new URLSearchParams();
        params.set('studySession', '1');
        params.set('studyFolder', study.folder);
        params.set('examId', study.reading.id || '');
        params.set('readingPdfPath', study.readingPdfPath || '');
        params.set('listeningPdfRelativePath', study.listeningPdfRelativePath || '');
        if (trainerInShell) {
          // Trong shell: hiện khung Reading, trang Listening ở khung bên cạnh vẫn trích xuất tiếp ở nền
          try { window.parent.postMessage({ type: 'toeic-trainer:show-frame', frame: 'reading', query: params.toString() }, window.location.origin); return true; } catch (e) { /* roi xuong dieu huong cu */ }
        }
        window.location.href = 'index.html?' + params.toString();
        return true;
      });
    },
    loadListeningFolder: function (folderId, pdfRelativePath) {
      return inspectStudyFolder(folderId).then(function (result) {
        var study = result.study;
        var inspection = result.inspection;
        if (pdfRelativePath && !study.pdfFiles.some(function (f) { return f.relativePath === pdfRelativePath && f.relativePath !== study.answerKeyName; })) {
          throw new Error('PDF Listening không nằm trong thư mục đã chọn.');
        }
        var selectedRel = pdfRelativePath || study.listeningPdfName || (study.pdfFiles.length === 1 && !study.readingPdfName ? study.pdfFiles[0].relativePath : null);
        var selectedEntry = selectedRel ? inspection.pdfEntries.find(function (f) { return f.relativePath === selectedRel; }) : null;
        activeListeningVirtualPath = selectedEntry ? selectedEntry.virtualPath : null;
        activeListeningFolderKey = selectedEntry ? (folderId + '#' + selectedRel) : null;
        listeningBlobPromise = null;
        listeningExtractionPromise = null;
        listeningQuestionsMap.clear();
        activeListeningHash = null;
        activeListeningHashPromise = null;
        pdfDocPromise = null;
        questionImageCache.clear();
        part1ScanPromise = null;
        part1ImagesMap.clear();
        groupScanPromise = null;
        groupImagesMap.clear();
        labelPositions.clear();
        activeTranscriptVirtualPath = inspection.transcriptEntry ? inspection.transcriptEntry.virtualPath : null;
        activeTranscriptTestNumber = inferTestNumberFromName(inspection.transcriptEntry && inspection.transcriptEntry.name)
          || inferTestNumberFromName(inspection.listeningEntry && inspection.listeningEntry.name)
          || inferTestNumberFromNames((inspection.audioEntries || []).map(function (f) { return f.name; }));
        transcriptScripts = [];
        transcriptStatus = activeTranscriptVirtualPath ? 'processing' : null;
        transcriptError = null;
        transcriptProgressState = null;
        transcriptExtractionPromise = null;
        if (activeTranscriptVirtualPath) {
          ensureTranscriptExtraction().catch(function () { return null; });
        }
        console.log('[trainer] loadListeningFolder:', {
          folderKey: activeListeningFolderKey,
          pdfs: study.pdfFiles.map(function (f) { return f.relativePath; }),
          transcriptName: study.transcriptName,
          hasTranscript: !!study.transcriptName,
        });
        return prepareListening(inspection).then(function (res) {
          return Object.assign({}, study, {
            hasPdf: !!selectedEntry,
            hasAnswerKey: !!study.answerKeyName,
            hasTranscript: !!study.transcriptName,
            answerKeyLoaded: Object.keys(res.answerKey).length > 0,
            answerKeyError: res.answerKeyError,
            answerKey: res.answerKey,
          });
        });
      });
    },
    getTranscriptScript: function (testNumber, questionStart, questionEnd) {
      if (!activeTranscriptVirtualPath) return Promise.resolve({ available: false, script: null, total: 0 });
      return ensureTranscriptExtraction().then(function () {
        var script = findTranscriptScript(transcriptScripts, testNumber, questionStart, questionEnd);
        var testNumbers = [];
        transcriptScripts.forEach(function (s) {
          if (s.testNumber != null && testNumbers.indexOf(s.testNumber) < 0) testNumbers.push(s.testNumber);
        });
        return { available: true, script: script, total: transcriptScripts.length, testNumbers: testNumbers };
      }).catch(function () { return { available: true, script: null, total: transcriptScripts.length }; });
    },
    getTranscriptStatus: function () {
      if (!activeTranscriptVirtualPath) return Promise.resolve(null);
      return Promise.resolve({ status: transcriptStatus || 'processing', error: transcriptError, progress: transcriptProgressState, count: transcriptScripts.length });
    },
    prepareQuestionCache: function (requestId) {
      if (!activeListeningVirtualPath) return Promise.resolve({ available: false });
      activeCacheRequestId = requestId;
      // Tai san PDF (toi da 120s) + chay AI trich xuat cau hoi Listening nen: anh trang van la du phong,
      // chu sach cua AI se thay the khi trich xong. Loi trich xuat khong chan viec nghe/cham dap an.
      return withTimeout(getListeningDoc(), 120000, null).then(function (doc) {
        if (!doc) return { available: false };
        // Quet cat anh Part 1 trong nen de cau dau tien hien ngay anh rieng cua no
        getPart1Image(1).catch(function () { return null; });
        emitCacheProgress({ requestId: requestId, current: 0, total: doc.numPages });
        // Quet cat vung bang/hinh cac cum Part 3/4 trong nen (gom ca OCR neu la PDF scan)
        getListeningGroupImage(32).catch(function () { return null; });
        return ensureListeningExtraction().then(function (questions) {
          emitCacheProgress({ requestId: requestId, current: doc.numPages, total: doc.numPages });
          if (!questions && window.__trainerLastError) {
            setTimeout(function () {
              var st = document.getElementById('pdf-status');
              if (st) st.textContent = '⚠️ AI trich xuat chu that bai: ' + window.__trainerLastError + ' (mo lai thu muc de thu lai)';
            }, 800);
          }
          return { available: true, cached: true, questionCount: (questions && questions.length) || 100 };
        }).catch(function () {
          return { available: true, cached: true, questionCount: 100 };
        });
      }).catch(function () { return { available: false }; });
    },
    getListeningQuestionText: function (questionNumber, part) {
      var hit = listeningQuestionsMap.get(questionNumber);
      if (hit) return Promise.resolve(hit);
      // Cache theo thu muc de: vao lai la doc ngay tu IndexedDB, khong can hash/tai lai PDF
      var fromCache = activeListeningFolderKey
        ? idbGet('listeningQuestions', activeListeningFolderKey).catch(function () { return null; }).then(function (cached) {
            if (cached && Array.isArray(cached.questions)) {
              cached.questions.forEach(function (q) { listeningQuestionsMap.set(q.number, q); });
            }
            return listeningQuestionsMap.get(questionNumber) || null;
          })
        : Promise.resolve(null);
      return fromCache.then(function (cachedHit) {
        if (cachedHit) return cachedHit;
        if (!listeningExtractionPromise) return null;
        // Cho trich xuat chay xong (neu dang chay) roi moi ket luan co hay khong — khong cat ngang 6s
        return listeningExtractionPromise.then(function () {
          return listeningQuestionsMap.get(questionNumber) || null;
        });
      }).catch(function () { return null; });
    },
    getQuestionImage: function (questionNumber, part) {
      if (!Number.isInteger(questionNumber) || questionNumber < 1 || questionNumber > 100) return Promise.resolve(null);
      var canTry = (part === 1 && questionNumber <= 6) || part === 2 || part === 3 || part === 4;
      if (!canTry) return Promise.resolve(null);
      // Part 1: uu tien anh cat rieng cua tung cau (tu PDF goc), khong duoc thi lui ve anh ca trang
      if (part === 1 && questionNumber <= 6) {
        return getPart1Image(questionNumber).then(function (img) {
          return img || getQuestionImage(questionNumber, part);
        });
      }
      return getQuestionImage(questionNumber, part).then(function (img) {
        // Lan dau co the chua tai xong tai lieu PDF: thu lai 1 lan khi tai lieu da san sang
        return img || getQuestionImage(questionNumber, part);
      });
    },
    getListeningGroupImage: function (startQuestion, endQuestion) {
      if (!Number.isInteger(startQuestion) || startQuestion < 32 || startQuestion > 100) return Promise.resolve(null);
      return getListeningGroupImage(startQuestion);
    },
    loadPdf: function (virtualPath, force) {
      return loadPdfByVirtualPath(virtualPath, !!force);
    },
    listSavedExams: function () {
      return idbAll('exams').then(function (rows) {
        return rows.map(function (r) { return r.value; })
          .filter(function (exam) { return exam && Array.isArray(exam.questions) && exam.passages; })
          .map(function (exam) {
            return {
              id: exam.id,
              title: exam.title || exam.id,
              questionCount: exam.questions.length,
              savedAt: exam._savedAt || new Date().toISOString(),
            };
          })
          .sort(function (a, b) { return String(b.savedAt).localeCompare(String(a.savedAt)); });
      });
    },
    openSavedExam: function (id) {
      if (typeof id !== 'string' || !/^[a-f0-9]{16}$/i.test(id)) {
        return Promise.reject(new Error('Mã đề đã lưu không hợp lệ.'));
      }
      return idbGet('exams', id).then(function (exam) {
        if (!exam || !Array.isArray(exam.questions) || !exam.passages) {
          throw new Error('Không tìm thấy đề đã lưu hoặc dữ liệu đề không hợp lệ.');
        }
        if (!exam.id) exam.id = id;
        return exam;
      });
    },
    loadProgress: function (id) {
      return idbGet('progress', id).then(function (local) {
        if (!canSyncCloud()) return local || null;
        return cloudLoadProgress(id).then(function (cloud) {
          if (cloud && isNewerProgress(cloud, local)) {
            idbSet('progress', id, cloud).catch(function () { /* cache loi thi van dung cloud */ });
            return cloud;
          }
          return local || cloud || null;
        });
      });
    },
    saveProgress: function (id, data) {
      var stamped = Object.assign({}, data, { updatedAt: new Date().toISOString() });
      return idbSet('progress', id, stamped).then(function () {
        scheduleCloudSave(id, stamped);
        return true;
      });
    },
    solve: function (question, passage) { return solveQuestion(question, passage); },
    followUp: function (question, passage, prev, text) { return followUp(question, passage, prev, text); },
    onProgress: function (cb) { progressCbs.push(cb); },
    onQuestionCacheProgress: function (cb) { cacheProgressCbs.push(cb); },
    onApiKeyRotated: function (cb) { rotatedCbs.push(cb); },
  };

  // Chan doan nhanh trong console trinh duyet: go __trainerDebug() de xem trang thai trich xuat
  window.__trainerDebug = function () {
    return {
      folderKey: activeListeningFolderKey,
      pdfHash: activeListeningHash,
      extractedCount: listeningQuestionsMap.size,
      extracting: !!listeningExtractionPromise,
      lastError: window.__trainerLastError || null,
      sharedKeys: sharedKeys.length,
      syncUid: trainerUser ? trainerUser.uid : null,
      hasSyncToken: !!trainerAuthToken,
      userKeys: cfg().apiKeys.length,
      transcriptVirtualPath: activeTranscriptVirtualPath,
      transcriptStatus: transcriptStatus,
      transcriptCount: transcriptScripts.length,
      transcriptError: transcriptError,
    };
  };
})();
