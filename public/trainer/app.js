'use strict';
(() => {
  const $ = (id) => document.getElementById(id);
  const LETTERS = ['A', 'B', 'C', 'D'];
  const PARTS = [
    { part: 5, from: 101, to: 130, label: 'Part 5 · Điền từ vào câu' },
    { part: 6, from: 131, to: 146, label: 'Part 6 · Điền vào đoạn văn' },
    { part: 7, from: 147, to: 200, label: 'Part 7 · Đọc hiểu' },
  ];
  const EXAM_SECONDS = 75 * 60;

  const state = {
    exam: null,
    byNum: new Map(),
    pdfPath: null,
    studyFolder: null,
    listeningPdfRelativePath: null,
    studyPollHandle: null,
    openReadingWhenReady: false,
    idx: 0,
    answers: {}, // số câu -> chữ cái người dùng chọn
    ai: {}, // số câu -> kết quả AI
    revealed: {}, // số câu -> đã bấm chấm để xem lời giải
    chats: {}, // số câu -> [{q, a}]
    solving: new Set(),
    resetting: false,
    mutationGeneration: 0,
    busy: false,
    timer: { left: EXAM_SECONDS, running: false, handle: null },
  };

  // ------------------------------------------------------------ tiện ích DOM
  function h(tag, attrs = {}, ...kids) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      if (k === 'class') e.className = v;
      else if (k === 'text') e.textContent = v;
      else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else e.setAttribute(k, v === true ? '' : v);
    }
    for (const kid of kids.flat()) {
      if (kid == null || kid === false) continue;
      e.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
    }
    return e;
  }
  const clear = (node) => {
    while (node.firstChild) node.removeChild(node.firstChild);
  };
  const openDialog = (dlg) => {
    if (dlg.open) return;
    if (dlg.showModal) dlg.showModal();
    else dlg.setAttribute('open', '');
  };
  const closeDialog = (dlg) => (dlg.close ? dlg.close() : dlg.removeAttribute('open'));
  const anyDialogOpen = () => document.querySelector('dialog[open]') != null;

  function setStatus(text, ratio) {
    $('statusText').textContent = text;
    const wrap = $('progressWrap');
    if (typeof ratio === 'number' && ratio < 1) {
      wrap.hidden = false;
      $('progressBar').style.width = Math.round(ratio * 100) + '%';
    } else {
      wrap.hidden = true;
    }
  }

  function showHome() {
    document.body.classList.add('home-screen');
    $('homeView').hidden = false;
  }

  function showWorkspace() {
    document.body.classList.remove('home-screen');
    $('homeView').hidden = true;
  }

  // Về màn hình chọn đề của Trainer (để chọn đề khác), không phải trang chủ web chính
  function goHome() {
    document.body.classList.remove('study-mode');
    clearInterval(state.studyPollHandle);
    state.studyFolder = null;
    $('studyNav').hidden = true;
    showHome();
    refreshBundledExams();
    refreshRecentFolders();
  }

  // ------------------------------------------------------------ tiến độ làm bài
  let saveTimer = null;
  function persist() {
    if (!state.exam) return;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      window.api
        .saveProgress(state.exam.id, { answers: state.answers, ai: state.ai, revealed: state.revealed, chats: state.chats, idx: state.idx })
        .catch(() => {});
    }, 400);
  }

  // ------------------------------------------------------------ trạng thái câu hỏi
  const cur = () => state.exam && state.exam.questions[state.idx];
  const correctLetter = (n) => (state.revealed[n] && state.ai[n] ? state.ai[n].answer : null);

  function updateSolveButton(q = cur()) {
    const btn = $('btnSolve');
    const selected = q && state.answers[q.number];
    btn.disabled = !state.exam || state.resetting || !selected || state.solving.has(q && q.number);
    btn.textContent = q && state.revealed[q.number] ? 'Đã chấm · xem lời giải' : 'Chấm & xem lời giải';
  }

  function updateFollowForm(q = cur()) {
    $('followForm').hidden = !state.exam || !q || !state.revealed[q.number];
  }

  function chipClass(n) {
    const mine = state.answers[n];
    const right = correctLetter(n);
    if (mine && right && right !== '?') return mine === right ? 'correct' : 'wrong';
    return mine ? 'answered' : '';
  }

  function renderSidebar() {
    const side = $('sidebar');
    clear(side);
    if (!state.exam) {
      side.append(h('div', { class: 'empty-hint', text: 'Danh sách câu hỏi sẽ hiện ở đây.' }));
      return;
    }
    for (const p of PARTS) {
      side.append(h('div', { class: 'part-title', text: p.label }));
      const grid = h('div', { class: 'grid' });
      for (let n = p.from; n <= p.to; n++) {
        const q = state.byNum.get(n);
        grid.append(
          h('div', {
            class: 'chip',
            'data-n': n,
            text: n,
            title: q ? '' : 'Chưa trích xuất được câu này',
            onclick: q ? () => goToNumber(n) : null,
          }),
        );
        if (!q) grid.lastChild.classList.add('missing');
      }
      side.append(grid);
    }
    updateChips();
  }

  function updateChips() {
    const q = cur();
    document.querySelectorAll('#sidebar .chip').forEach((c) => {
      const n = Number(c.dataset.n);
      c.classList.remove('answered', 'correct', 'wrong', 'current');
      const k = chipClass(n);
      if (k) c.classList.add(k);
      if (q && q.number === n) c.classList.add('current');
    });
  }

  // ------------------------------------------------------------ hiển thị câu hỏi
  function renderPassage(q) {
    const box = $('passage');
    clear(box);
    const text = q.passageId ? state.exam.passages[q.passageId] : null;
    box.classList.toggle('empty', !text);
    document.querySelector('.layout')?.classList.toggle('no-passage', q.part === 5 && !text);
    $('passageTitle').textContent = q.part === 5 ? 'Part 5' : q.part === 6 ? 'Part 6 · Đoạn văn' : 'Part 7 · Đoạn văn';
    if (!text) {
      box.textContent = q.part === 5 ? '(Câu hỏi độc lập – không có đoạn văn)' : '(Chưa có đoạn văn cho câu này. Thử “Trích xuất lại” hoặc sửa file JSON.)';
      return;
    }
    const marker = `[${q.number}]`;
    for (const piece of text.split(/(\[\d{3}\])/)) {
      box.append(piece === marker ? h('mark', { text: piece }) : document.createTextNode(piece));
    }
    const m = box.querySelector('mark');
    if (m && m.scrollIntoView) m.scrollIntoView({ block: 'center' });
    else box.scrollTop = 0;
  }

  function renderChoices(q) {
    const box = $('choices');
    clear(box);
    const mine = state.answers[q.number];
    const right = correctLetter(q.number);
    for (const L of LETTERS) {
      let cls = 'choice';
      if (right && right !== '?') {
        if (L === right) cls += ' correct';
        else if (L === mine) cls += ' wrong';
      } else if (L === mine) cls += ' selected';
      box.append(
        h(
          'button',
          { class: cls, type: 'button', onclick: () => selectAnswer(L) },
          h('span', { class: 'letter', text: `(${L})` }),
          h('span', { text: q.choices[L] || '' }),
        ),
      );
    }
    updateSolveButton(q);
  }

  function aiSection(title, body) {
    return [h('h4', { text: title }), body];
  }

  function renderAi(q) {
    const box = $('aiBox');
    clear(box);
    const res = state.ai[q.number];
    const chat = state.chats[q.number] || [];
    if ((!res || !state.revealed[q.number]) && !chat.length) {
      box.hidden = true;
      return;
    }
    box.hidden = false;
    if (res && state.revealed[q.number]) {
      const mine = state.answers[q.number];
      const selectedExplanation =
        mine && res.choiceExplanations && res.choiceExplanations[mine]
          ? res.choiceExplanations[mine]
          : mine && res.wrong && res.wrong[mine]
            ? res.wrong[mine]
            : '';
      let verdictText = '';
      let cls = 'verdict';
      if (mine && res.answer !== '?') {
        if (mine === res.answer) {
          verdictText = `Bạn chọn (${mine}) đúng 🎉`;
          cls += ' ok';
        } else {
          verdictText = `Bạn chọn (${mine}) chưa đúng. Đáp án đúng: ${res.answer}.`;
          cls += ' bad';
        }
      } else {
        verdictText = `Chưa xác định được đáp án chính xác${mine ? ` cho lựa chọn (${mine})` : ''}.`;
      }
      box.append(h('div', { class: cls, text: verdictText }));
      if (selectedExplanation) {
        box.append(...aiSection(mine === res.answer ? `Vì sao lựa chọn ${mine} đúng` : `Vì sao lựa chọn ${mine} chưa đúng`, h('p', { text: selectedExplanation })));
      }
      if (res.topic) box.append(...aiSection('Dạng bài', h('p', { text: res.topic })));
      if (res.translation) box.append(...aiSection('Dịch nghĩa', h('p', { text: res.translation })));
      const correctExplanation =
        res.reasoning ||
        (res.choiceExplanations && res.choiceExplanations[res.answer]) ||
        '';
      if (correctExplanation) box.append(...aiSection(`Vì sao đáp án ${res.answer} đúng`, h('p', { text: correctExplanation })));
      const choiceItems = LETTERS.map((L) => {
        const explanation =
          (res.choiceExplanations && res.choiceExplanations[L]) ||
          (res.wrong && res.wrong[L]) ||
          'Chưa có giải thích riêng cho lựa chọn này.';
        const label = L === res.answer ? `(${L}) · Đáp án đúng` : L === mine ? `(${L}) · Bạn đã chọn` : `(${L})`;
        return h('li', {}, h('b', { text: label + ': ' }), String(explanation));
      });
      if (choiceItems.length) box.append(...aiSection('Phân tích từng đáp án A–D', h('ul', {}, choiceItems)));
      const vocab = (res.vocab || [])
        .filter((v) => v && v.word)
        .map((v) => h('li', {}, h('b', { text: String(v.word) }), ' – ', String(v.meaning || '')));
      if (vocab.length) box.append(...aiSection('Từ vựng', h('ul', {}, vocab)));
    }
    if (chat.length) {
      const c = h('div', { class: 'chat' });
      for (const m of chat) {
        c.append(h('div', { class: 'you', text: `Bạn: ${m.q}` }));
        c.append(h('p', { class: m.error ? 'error' : '', text: m.a }));
      }
      box.append(c);
    }
  }

  function showQuestion(i) {
    if (!state.exam || state.resetting) return;
    const n = state.exam.questions.length;
    state.idx = Math.max(0, Math.min(i, n - 1));
    const q = cur();
    $('qHead').textContent = `Câu ${q.number} · Part ${q.part}`;
    $('qStem').textContent = q.stem || '';
    renderPassage(q);
    renderChoices(q);
    renderAi(q);
    updateFollowForm(q);
    updateChips();
    persist();
  }

  function goToNumber(n) {
    const i = state.exam.questions.findIndex((q) => q.number === n);
    if (i >= 0) showQuestion(i);
  }

  function selectAnswer(L) {
    const q = cur();
    if (!q || state.resetting) return;
    state.answers[q.number] = L;
    renderChoices(q);
    renderAi(q);
    updateChips();
    persist();
  }

  // ------------------------------------------------------------ AI
  const passageOf = (q) => (q.passageId ? state.exam.passages[q.passageId] : null);

  function friendlyError(e) {
    const msg = String((e && e.message) || e);
    if (/API key|Chưa có Gemini/i.test(msg)) return msg + ' (mở Cài đặt để nhập key)';
    if (/GEMINI_QUOTA_EXCEEDED|429|RESOURCE_EXHAUSTED|quota/i.test(msg)) {
      return 'Gemini API đã chạm giới hạn quota. App đã dừng thử lại để tránh gửi thêm request. Kiểm tra mục Usage/Rate limits của project trong Google AI Studio; nếu là giới hạn theo phút, hãy đợi quota được làm mới. Nếu quota ngày đã hết hoặc bằng 0, cần chờ kỳ reset hoặc dùng project/API key có quota.';
    }
    if (/timeout|timed out|aborted/i.test(msg)) {
      return 'Gemini phản hồi quá lâu nên app đã dừng chờ. Hãy kiểm tra kết nối mạng rồi thử lại.';
    }
    if (/\b503\b|UNAVAILABLE|high demand|overloaded/i.test(msg)) {
      return 'Gemini đang quá tải tạm thời (lỗi 503). App đã tự thử lại nhiều lần và model dự phòng nhưng dịch vụ vẫn chưa phản hồi. Hãy đợi vài phút rồi trích xuất lại; nếu vẫn gặp lỗi, thử giảm số request bằng cách đóng các ứng dụng khác đang dùng chung API key hoặc kiểm tra trạng thái dịch vụ Gemini.';
    }
    return msg;
  }

  async function solve() {
    const q = cur();
    if (!q || state.resetting || !state.answers[q.number] || state.solving.has(q.number)) return;
    const generation = state.mutationGeneration;
    if (state.ai[q.number]) {
      state.revealed[q.number] = true;
      persist();
      renderChoices(q);
      renderAi(q);
      updateFollowForm(q);
      updateChips();
      return;
    }
    state.solving.add(q.number);
    updateSolveButton(q);
    const box = $('aiBox');
    box.hidden = false;
    clear(box);
    box.append(h('div', { class: 'loading', text: 'Đang hỏi Gemini…' }));
    try {
      const res = await window.api.solve(q, passageOf(q));
      if (generation !== state.mutationGeneration) return;
      state.ai[q.number] = res;
      state.revealed[q.number] = true;
      persist();
      if (cur() && cur().number === q.number) {
        renderChoices(q);
        renderAi(q);
        updateFollowForm(q);
      }
      updateChips();
    } catch (e) {
      if (generation !== state.mutationGeneration) return;
      if (cur() && cur().number === q.number) {
        clear(box);
        box.append(h('div', { class: 'error', text: 'Lỗi: ' + friendlyError(e) }));
      }
    } finally {
      state.solving.delete(q.number);
      if (cur() && cur().number === q.number) updateSolveButton(q);
    }
  }

  async function follow(ev) {
    ev.preventDefault();
    if (state.resetting) return;
    const input = $('followInput');
    const text = input.value.trim();
    const q = cur();
    if (!text || !q) return;
    const generation = state.mutationGeneration;
    input.value = '';
    const list = (state.chats[q.number] = state.chats[q.number] || []);
    const entry = { q: text, a: 'Đang hỏi Gemini…' };
    list.push(entry);
    renderAi(q);
    try {
      entry.a = await window.api.followUp(q, passageOf(q), state.ai[q.number] || null, text);
      entry.error = false;
    } catch (e) {
      if (generation !== state.mutationGeneration) return;
      entry.a = 'Lỗi: ' + friendlyError(e);
      entry.error = true;
    }
    if (generation !== state.mutationGeneration) return;
    persist();
    if (cur() && cur().number === q.number) renderAi(q);
  }

  // ------------------------------------------------------------ nạp đề
  async function loadExam(exam) {
    state.exam = exam;
    state.byNum = new Map(exam.questions.map((q) => [q.number, q]));
    state.answers = {};
    state.ai = Object.fromEntries(
      exam.questions.filter((q) => q.solution).map((q) => [q.number, q.solution]),
    );
    state.revealed = {};
    state.chats = {};
    state.idx = 0;
    try {
      const p = await window.api.loadProgress(exam.id);
      if (p) {
        state.answers = p.answers || {};
        state.ai = { ...state.ai, ...(p.ai || {}) };
        state.revealed =
          p.revealed ||
          Object.fromEntries(Object.keys(p.ai || {}).map((n) => [n, true]));
        state.chats = p.chats || {};
        state.idx = Math.min(p.idx || 0, exam.questions.length - 1);
      }
    } catch {
      /* bỏ qua */
    }
    $('btnSummary').disabled = false;
    $('btnResetExam').disabled = false;
    $('btnReextract').disabled = !state.pdfPath;
    renderSidebar();
    showQuestion(state.idx);
  }

  async function resetExam() {
    if (!state.exam || state.resetting) return;
    if (!confirm('Xóa toàn bộ đáp án, trạng thái chấm và trao đổi của đề này, đồng thời đặt lại thời gian? Thao tác này không thể hoàn tác.')) return;

    state.resetting = true;
    $('btnResetExam').disabled = true;
    clearTimeout(saveTimer);
    state.mutationGeneration++;
    state.answers = {};
    state.revealed = {};
    state.chats = {};
    state.idx = 0;
    state.solving.clear();
    resetTimer();

    state.resetting = false;
    renderSidebar();
    showQuestion(0);
    clearTimeout(saveTimer);
    state.resetting = true;

    try {
      await window.api.saveProgress(state.exam.id, {
        answers: {},
        ai: state.ai,
        revealed: {},
        chats: {},
        idx: 0,
      });
      setStatus('Đã xóa tiến độ làm bài. Bạn có thể bắt đầu lại từ đầu.');
    } catch (e) {
      setStatus('Đã làm mới giao diện nhưng không lưu được tiến độ: ' + e.message);
      alert('Đã làm mới giao diện nhưng không thể lưu tiến độ: ' + e.message);
    } finally {
      state.resetting = false;
      $('btnResetExam').disabled = !state.exam;
      updateSolveButton();
    }
  }

  function describeExam(exam, prefix) {
    let msg = `${prefix}${exam.title || 'Đề'} – ${exam.questions.length} câu.`;
    const solved = exam.questions.filter(
      (q) => state.ai[q.number] && /^[A-D]$/.test(state.ai[q.number].answer),
    ).length;
    msg += ` Có lời giải sẵn ${solved}/${exam.questions.length} câu`;
    msg += solved === exam.questions.length ? '.' : '; câu chưa có lời giải sẽ chỉ gọi AI khi bạn bấm chấm.';
    if (exam.missing && exam.missing.length) {
      const shown = exam.missing.slice(0, 15).join(', ');
      msg += ` Thiếu: ${shown}${exam.missing.length > 15 ? '…' : ''}.`;
    }
    if (exam.noPassage && exam.noPassage.length) {
      msg += ` Chưa có đoạn văn: ${exam.noPassage.slice(0, 10).join(', ')}.`;
    }
    return msg;
  }

  function setBusy(b) {
    state.busy = b;
    for (const id of ['btnOpenFolder', 'btnOpenPdf', 'btnSavedExams', 'btnReextract']) $(id).disabled = b || (id === 'btnReextract' && !state.pdfPath);
  }

  function studyProgressText(status) {
    if (!status) return 'Đang chuẩn bị đề…';
    const reading = status.reading;
    const listening = status.listening;
    const readingText = reading.status === 'ready'
      ? 'Reading sẵn sàng'
      : reading.status === 'failed'
        ? `Reading lỗi: ${reading.error}`
        : reading.status === 'unavailable'
          ? 'Không có PDF Reading'
          : reading.progress?.msg
            ? `Đang trích xuất Reading · ${reading.progress.msg}`
            : 'Đang trích xuất Reading';
    const listeningText = listening.status === 'ready'
      ? `Listening sẵn sàng${listening.questionCount ? ` · ${listening.questionCount} câu` : ''}`
      : listening.status === 'failed'
        ? `Listening lỗi: ${listening.error}`
        : listening.status === 'unavailable'
          ? 'Không có file Listening'
          : listening.progress
            ? `Đang xử lý Listening PDF ${listening.progress.current}/${listening.progress.total}`
            : 'Đang xử lý Listening PDF';
    return `${readingText} · ${listeningText}`;
  }

  async function refreshStudyNavigation() {
    if (!state.studyFolder) return;
    try {
      const status = await window.api.getStudyStatus();
      const text = studyProgressText(status);
      $('studyProgress').textContent = text;
      $('navReading').disabled = !status || status.reading.status !== 'ready';
      $('navListening').disabled = !status || status.listening.status === 'unavailable';
      if (state.openReadingWhenReady && status && status.reading.status === 'ready') {
        state.openReadingWhenReady = false;
        await window.api.showReading();
      }
    } catch (e) {
      $('studyProgress').textContent = 'Không thể cập nhật trạng thái chuẩn bị.';
      console.error('Không thể cập nhật trạng thái đề:', e);
    }
  }

  function beginStudyStatusPolling() {
    clearInterval(state.studyPollHandle);
    refreshStudyNavigation();
    state.studyPollHandle = setInterval(refreshStudyNavigation, 1500);
  }

  async function switchToListening() {
    if (!state.studyFolder) return;
    try {
      await window.api.openListening(state.studyFolder, state.listeningPdfRelativePath);
    } catch (e) {
      alert('Không thể mở Listening: ' + e.message);
    }
  }

  async function openStudyFolderAt(folder) {
    if (state.busy) return;
    try {
      state.busy = true;
      const status = await window.api.startStudy(folder);
      state.studyFolder = status.folder;
      state.listeningPdfRelativePath = status.listeningPdfRelativePath;
      state.openReadingWhenReady = status.listeningAudioCount === 0;
      showWorkspace();
      document.body.classList.add('study-mode');
      $('studyNav').hidden = false;
      setBusy(false);
      beginStudyStatusPolling();
      refreshRecentFolders();
      if (status.listeningAudioCount > 0) {
        await switchToListening();
      } else if (status.reading.status === 'ready') {
        state.openReadingWhenReady = false;
        await window.api.showReading();
      } else {
        setStatus('Đang chuẩn bị Reading và Listening trong nền…');
        alert('Không tìm thấy file audio Listening. Reading sẽ sẵn sàng khi hoàn tất trích xuất.');
      }
    } catch (e) {
      alert('Không thể mở thư mục đề: ' + e.message);
    } finally {
      setBusy(false);
    }
  }

  async function openStudyFolder() {
    if (state.busy) return;
    try {
      const folder = await window.api.pickStudyFolder();
      if (folder) await openStudyFolderAt(folder);
    } catch (e) {
      alert('Không thể chọn thư mục đề: ' + e.message);
    }
  }

  async function refreshRecentFolders() {
    const list = $('recentFoldersList');
    clear(list);
    try {
      const folders = await window.api.listRecentFolders();
      $('recentFolderCount').textContent = folders.length ? `${folders.length} thư mục` : '';
      if (!folders.length) {
        list.append(h('div', {
          class: 'recent-empty',
          text: 'Chưa có thư mục nào. Chọn “Mở thư mục đề” để bắt đầu học.',
        }));
        return;
      }
      for (const folder of folders) {
        const details = h('span', { class: 'recent-folder-details' },
          h('span', { class: 'recent-folder-name', text: folder.name }),
          h('span', {
            class: folder.available ? 'recent-folder-path' : 'recent-folder-unavailable',
            text: folder.available ? folder.path : 'Thư mục không còn tồn tại hoặc không thể truy cập',
          }),
          h('span', {
            class: 'recent-folder-date',
            text: `Mở gần nhất: ${new Date(folder.lastOpened).toLocaleString('vi-VN')}`,
          }),
        );
        list.append(h('button', {
          type: 'button',
          class: 'recent-folder',
          disabled: !folder.available || state.busy,
          onclick: () => openStudyFolderAt(folder.path),
          'aria-label': `Mở thư mục ${folder.name}`,
        },
        h('span', { class: 'recent-folder-icon', text: '📁', 'aria-hidden': 'true' }),
        details,
        h('span', { class: 'recent-folder-arrow', text: '›', 'aria-hidden': 'true' }),
        ));
      }
    } catch (e) {
      $('recentFolderCount').textContent = '';
      list.append(h('div', { class: 'recent-empty', text: `Không thể tải lịch sử thư mục: ${e.message}` }));
    }
  }

  async function refreshBundledExams() {
    const list = $('bundledExamsList');
    if (!list) return;
    clear(list);
    try {
      const exams = await window.api.listBundledExams();
      $('bundledExamCount').textContent = exams.length ? `${exams.length} đề · Listening + Reading` : '';
      if (!exams.length) {
        list.append(h('div', { class: 'recent-empty', text: 'Chưa có đề ôn mặc định nào trong exams-manifest.json.' }));
        return;
      }
      for (const exam of exams) {
        list.append(h('button', {
          type: 'button',
          class: 'bundled-exam',
          disabled: state.busy || (!exam.hasReading && !exam.hasListening),
          onclick: async () => {
            if (state.busy) return;
            try {
              setStatus(`Đang tải ${exam.title} từ đề ôn mặc định…`);
              const folderId = await window.api.openBundledExam(exam.id);
              await openStudyFolderAt(folderId);
            } catch (e) {
              alert(`Không mở được ${exam.title}: ${e.message}`);
            }
          },
          'aria-label': `Mở đề ôn mặc định ${exam.title}`,
        },
        h('span', { class: 'bundled-exam-name', text: exam.title }),
        h('span', {
          class: 'bundled-exam-meta',
          text: exam.hasReadingExam
            ? 'Reading đã trích xuất sẵn'
            : exam.hasReading
              ? 'Reading: trích xuất lần đầu bằng AI'
              : 'Chỉ Listening',
        }),
        ));
      }
    } catch (e) {
      $('bundledExamCount').textContent = '';
      list.append(h('div', { class: 'recent-empty', text: `Không tải được danh sách đề mặc định: ${e.message}` }));
    }
  }

  async function openPdf(force, selectedPath) {
    if (state.busy) return;
    try {
      const p = selectedPath || (force ? state.pdfPath : await window.api.pickPdf());
      if (!p) return;
      showWorkspace();
      if (!selectedPath && !force) {
        state.studyFolder = null;
        state.openReadingWhenReady = false;
        clearInterval(state.studyPollHandle);
        $('studyNav').hidden = true;
      }
      state.pdfPath = p;
      setBusy(true);
      setStatus('Đang xử lý PDF…', 0.01);
      const { exam, cached } = await window.api.loadPdf(p, !!force);
      await loadExam(exam);
      setStatus(describeExam(exam, cached ? 'Đã mở từ bản lưu: ' : 'Đã trích xuất: '));
    } catch (e) {
      const msg = friendlyError(e);
      setStatus('Lỗi: ' + msg);
      alert('Lỗi: ' + msg);
      if (/API key|Chưa có Gemini/i.test(msg)) openSettings();
    } finally {
      setBusy(false);
    }
  }

  async function openSavedExams() {
    const list = $('savedExamsList');
    clear(list);
    try {
      const exams = await window.api.listSavedExams();
      if (!exams.length) {
        list.append(h('div', { class: 'empty-hint', text: 'Chưa có đề nào được trích xuất và lưu tự động.' }));
      }
      for (const saved of exams) {
        const savedDate = new Date(saved.savedAt).toLocaleString('vi-VN');
        list.append(
          h(
            'button',
            {
              type: 'button',
              class: 'saved-exam',
              onclick: async () => {
                try {
                  const exam = await window.api.openSavedExam(saved.id);
                  showWorkspace();
                  state.pdfPath = null;
                  closeDialog($('savedExamsDlg'));
                  await loadExam(exam);
                  setStatus(describeExam(exam, 'Đã mở bản tự lưu: '));
                } catch (e) {
                  alert('Không thể mở đề đã lưu: ' + e.message);
                }
              },
            },
            h('b', { text: saved.title }),
            h('span', { text: `${saved.questionCount} câu · Lưu lúc ${savedDate}` }),
          ),
        );
      }
      openDialog($('savedExamsDlg'));
    } catch (e) {
      alert('Không thể tải danh sách đề đã lưu: ' + e.message);
    }
  }

  // ------------------------------------------------------------ đồng hồ
  const fmt = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  function drawTimer() {
    const t = $('timerText');
    t.textContent = fmt(state.timer.left);
    t.classList.toggle('warn', state.timer.left <= 300 && state.timer.left > 0);
    $('btnTimer').textContent = state.timer.running ? 'Tạm dừng' : state.timer.left === 0 ? 'Hết giờ' : 'Bắt đầu';
  }
  function toggleTimer() {
    const t = state.timer;
    if (t.running) {
      clearInterval(t.handle);
      t.running = false;
    } else if (t.left > 0) {
      t.running = true;
      t.handle = setInterval(() => {
        t.left -= 1;
        if (t.left <= 0) {
          t.left = 0;
          clearInterval(t.handle);
          t.running = false;
          setStatus('⏰ Hết 75 phút! Bạn có thể bấm “Tổng kết”.');
        }
        drawTimer();
      }, 1000);
    }
    drawTimer();
  }
  function resetTimer() {
    clearInterval(state.timer.handle);
    state.timer.running = false;
    state.timer.left = EXAM_SECONDS;
    drawTimer();
  }

  // ------------------------------------------------------------ tổng kết
  function summary() {
    if (!state.exam) return;
    const body = $('summaryBody');
    clear(body);
    const qs = state.exam.questions;
    const answered = qs.filter((q) => state.answers[q.number]);
    const graded = answered.filter((q) => state.revealed[q.number] && state.ai[q.number] && state.ai[q.number].answer !== '?');
    const right = graded.filter((q) => state.answers[q.number] === state.ai[q.number].answer);
    const wrong = graded.filter((q) => state.answers[q.number] !== state.ai[q.number].answer);

    body.append(h('h3', { text: 'Tổng kết' }));
    body.append(
      h(
        'div',
        { class: 'sum-grid' },
        h('div', { class: 'sum-card' }, h('b', { text: `${answered.length}/${qs.length}` }), h('span', { text: 'Đã làm' })),
        h('div', { class: 'sum-card' }, h('b', { text: String(graded.length) }), h('span', { text: 'Đã chấm bằng AI' })),
        h('div', { class: 'sum-card' }, h('b', { text: graded.length ? `${right.length}/${graded.length}` : '–' }), h('span', { text: 'Đúng' })),
      ),
    );

    const rows = PARTS.map((p) => {
      const inPart = (q) => q.part === p.part;
      const a = answered.filter(inPart).length;
      const g = graded.filter(inPart);
      const r = g.filter((q) => state.answers[q.number] === state.ai[q.number].answer).length;
      return h('tr', {}, h('td', { text: p.label }), h('td', { text: String(a) }), h('td', { text: g.length ? `${r}/${g.length}` : '–' }));
    });
    body.append(h('table', { class: 'parts' }, h('tr', {}, h('th', { text: 'Phần' }), h('th', { text: 'Đã làm' }), h('th', { text: 'Đúng/đã chấm' })), rows));

    if (wrong.length) {
      body.append(h('h4', { text: 'Các câu sai (bấm để xem lại)' }));
      body.append(
        h(
          'div',
          { class: 'sum-wrong' },
          wrong.map((q) =>
            h('div', {
              class: 'chip wrong',
              text: q.number,
              onclick: () => {
                closeDialog($('summaryDlg'));
                goToNumber(q.number);
              },
            }),
          ),
        ),
      );
    }
    body.append(h('p', { class: 'hint', text: 'Lưu ý: đúng/sai được tính theo đáp án do AI giải. Hãy đối chiếu thêm với đáp án chính thức của đề.' }));
    openDialog($('summaryDlg'));
  }

  // ------------------------------------------------------------ cài đặt
  async function openSettings() {
    try {
      const c = await window.api.getConfig();
      $('setKey').value = '';
      $('setExtractModel').value = c.extractModel;
      $('setSolveModel').value = c.solveModel;
      renderApiKeys(c);
      openDialog($('settingsDlg'));
    } catch (e) {
      alert('Lỗi: ' + e.message);
    }
  }

  function renderApiKeys(config) {
    const list = $('apiKeyList');
    clear(list);
    config.apiKeys.forEach((key, index) => {
      list.append(
        h(
          'div',
          { class: `api-key-row${key.id === config.activeApiKeyId ? ' active' : ''}` },
          h('span', {
            text: `Key ${index + 1} · ${key.hint}${key.id === config.activeApiKeyId ? ' · đang dùng' : ''}`,
          }),
          h('button', { type: 'button', text: 'Xóa', onclick: () => removeApiKey(key.id) }),
        ),
      );
    });
    if (!config.apiKeys.length && config.hasKey) {
      list.append(h('div', { class: 'api-key-row', text: 'Đang dùng GEMINI_API_KEY từ môi trường' }));
    }
    $('apiKeyHint').textContent = config.apiKeys.length
      ? 'Khi gặp quota, app tự thử lần lượt các key trong danh sách.'
      : 'Chưa có API key được lưu.';
  }

  async function addApiKey() {
    const keyInput = $('setKey');
    try {
      await window.api.addApiKey(keyInput.value);
      keyInput.value = '';
      const config = await window.api.getConfig();
      renderApiKeys(config);
      setStatus('Đã thêm API key vào danh sách tự chuyển đổi.');
    } catch (e) {
      alert('Không thể thêm API key: ' + e.message);
    }
  }

  async function removeApiKey(id) {
    if (!id || !confirm('Xóa API key này khỏi danh sách?')) return;
    try {
      await window.api.removeApiKey(id);
      renderApiKeys(await window.api.getConfig());
      setStatus('Đã xóa API key.');
    } catch (e) {
      alert('Không thể xóa API key: ' + e.message);
    }
  }

  async function saveSettings(ev) {
    ev.preventDefault();
    try {
      await window.api.setConfig({
        extractModel: $('setExtractModel').value,
        solveModel: $('setSolveModel').value,
      });
      closeDialog($('settingsDlg'));
      setStatus('Đã lưu cài đặt.');
    } catch (e) {
      alert('Lỗi: ' + e.message);
    }
  }

  async function restoreStudySession() {
    const params = new URLSearchParams(location.search);
    if (params.get('studySession') !== '1') {
      showHome();
      refreshBundledExams();
      refreshRecentFolders();
      return;
    }
    showWorkspace();
    document.body.classList.add('study-mode');
    state.studyFolder = params.get('studyFolder');
    state.pdfPath = params.get('readingPdfPath');
    state.listeningPdfRelativePath = params.get('listeningPdfRelativePath');
    $('studyNav').hidden = false;
    beginStudyStatusPolling();
    try {
      const exam = await window.api.openSavedExam(params.get('examId'));
      await loadExam(exam);
      setStatus(describeExam(exam, 'Đã mở Reading: '));
    } catch (e) {
      setStatus('Không thể mở Reading: ' + e.message);
      alert('Không thể mở Reading đã chuẩn bị: ' + e.message);
    }
  }

  // ------------------------------------------------------------ sự kiện
  function init() {
    $('btnHome').addEventListener('click', goHome);
    // Shell (shell.html) yeu cau ve man hinh chon de khi bam "Chọn đề khác" o Listening
    // Web chinh gui 'toeic-master:open-settings' khi bam muc Cai dat o menu tai khoan
    window.addEventListener('message', (e) => {
      if (e.origin !== window.location.origin) return;
      if (e.data?.type === 'toeic-trainer:go-home') goHome();
      else if (e.data?.type === 'toeic-master:open-settings') openSettings();
    });
    $('btnOpenFolder').addEventListener('click', openStudyFolder);
    $('homeOpenFolder').addEventListener('click', openStudyFolder);
    $('homeOpenPdf').addEventListener('click', () => openPdf(false));
    $('homeSavedExams').addEventListener('click', openSavedExams);
    $('navListening').addEventListener('click', switchToListening);
    $('navReading').addEventListener('click', async () => {
      try {
        await window.api.showReading();
      } catch (e) {
        $('studyProgress').textContent = e.message;
      }
    });
    $('btnOpenPdf').addEventListener('click', () => openPdf(false));
    $('btnSavedExams').addEventListener('click', openSavedExams);
    $('btnReextract').addEventListener('click', () => {
      if (state.pdfPath && confirm('Trích xuất lại bằng Gemini sẽ tốn lượt gọi API. Tiến độ làm bài hiện có vẫn được giữ. Tiếp tục?')) openPdf(true);
    });
    $('btnResetExam').addEventListener('click', resetExam);
    $('btnSummary').addEventListener('click', summary);
    $('btnPrev').addEventListener('click', () => showQuestion(state.idx - 1));
    $('btnNext').addEventListener('click', () => showQuestion(state.idx + 1));
    $('btnSolve').addEventListener('click', solve);
    $('btnTimer').addEventListener('click', toggleTimer);
    $('btnTimerReset').addEventListener('click', resetTimer);
    $('followForm').addEventListener('submit', follow);
    $('settingsForm').addEventListener('submit', saveSettings);
    $('btnAddApiKey').addEventListener('click', addApiKey);
    $('setCancel').addEventListener('click', () => closeDialog($('settingsDlg')));
    $('sumClose').addEventListener('click', () => closeDialog($('summaryDlg')));
    $('savedExamsClose').addEventListener('click', () => closeDialog($('savedExamsDlg')));
    window.api.onProgress(({ msg, ratio }) => setStatus(msg, ratio));
    window.api.onApiKeyRotated(({ index, total }) => {
      setStatus(`Key hiện tại đã chạm quota; app tự chuyển sang key ${index}/${total}.`);
      window.api.getConfig().then(renderApiKeys).catch((e) => {
        setStatus('Đã chuyển API key, nhưng không thể cập nhật danh sách: ' + e.message);
      });
    });

    document.addEventListener('keydown', (e) => {
      if (!state.exam || anyDialogOpen()) return;
      const tag = (e.target && e.target.tagName) || '';
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key.toUpperCase();
      if (LETTERS.includes(k)) selectAnswer(k);
      else if (e.key === 'ArrowRight') showQuestion(state.idx + 1);
      else if (e.key === 'ArrowLeft') showQuestion(state.idx - 1);
    });

    drawTimer();
    // Vuot tu web chinh: muc "Cai dat" o menu tai khoan dat co nay roi chuyen sang Trainer
    try {
      if (sessionStorage.getItem('toeic-open-trainer-settings') === '1') {
        sessionStorage.removeItem('toeic-open-trainer-settings');
        openSettings();
      }
    } catch { /* book nho khong kha dung */ }
    renderSidebar();
    window.api
      .getConfig()
      .then((c) => {
        if (!c.hasKey) {
          setStatus('Chưa có API key. Hãy nhập Gemini API key trong Cài đặt.');
          openSettings();
        }
      })
      .catch(() => {});
  }

  init();
  restoreStudySession();
})();