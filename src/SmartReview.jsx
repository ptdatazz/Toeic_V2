import { useEffect, useRef, useState } from "react";
import confetti from "canvas-confetti";
import { getStudyItemKey, getNextIntervalDays } from "./studyPlan";
import "./SmartReview.css";

// Phien on thong minh: moi the tu vung di qua dung 4 buoc:
//   1) NHIN tu + phien am (co nut nghe)
//   2) NGHE phat am khi am tu bi an (nghe-chua-nhin, nhu dictation)
//   3) NHAP LAI tu tieng Anh vua nghe (kiem tra chinh ta)
//   4) HIEN dap am kem ngu canh, ROI MOI hoi muc do da thuoc de xep lich SM-2
// The cham "Quen/Kho" quay lai cuoi phien. The ngu phap giu dang flashcard cu:
// nhin cau hoi -> hien dap an -> cham diem.

const cleanWord = (item) => {
  const raw = typeof item === "string" ? item : item?.word || "";
  return raw.replace(/\s*\([^)]*\)\s*/g, " ").replace(/\s+/g, " ").trim();
};

const getShownMeaning = (item) => {
  if (!item || typeof item === "string") return "";
  if (item.meaning && item.meaning.trim()) return item.meaning.trim();
  const parts = [
    item.noun_meaning && `(n) ${item.noun_meaning}`,
    item.verb_meaning && `(v) ${item.verb_meaning}`,
    item.adj_meaning && `(adj) ${item.adj_meaning}`,
  ].filter(Boolean);
  return parts.join(" / ");
};

const normalizeAnswer = (value) =>
  String(value || "")
    .toLowerCase()
    .replace(/[.,"'!?;:()]/g, "")
    .trim()
    .replace(/\s+/g, " ");

const speak = (text, rate = 0.92) => {
  try {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "en-US";
    u.rate = rate;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
  } catch {
    /* trinh duyet khong ho tro phat am */
  }
};

const TYPE_LABEL = { vocab: "Tu vung", collocation: "Collocation", grammar: "Ngu phap" };

const GRADES = [
  { grade: 0, name: "Quen", cls: "sr-g0" },
  { grade: 1, name: "Kho", cls: "sr-g1" },
  { grade: 2, name: "Nho", cls: "sr-g2" },
  { grade: 3, name: "Rat de", cls: "sr-g3" },
];

const STEP_DEFS = [
  { id: "look", label: "1 · Nhìn" },
  { id: "listen", label: "2 · Nghe" },
  { id: "type", label: "3 · Nhập lại" },
  { id: "reveal", label: "4 · Đánh giá" },
];

export default function SmartReview({ entries = [], onGrade, onExit, playSound }) {
  const initialEntriesRef = useRef(entries);
  const [queue, setQueue] = useState(entries);
  const [idx, setIdx] = useState(0);
  const [phase, setPhase] = useState("look"); // look -> listen -> type -> reveal
  const [typed, setTyped] = useState("");
  const [typedResult, setTypedResult] = useState(null); // true | false | null
  const [grading, setGrading] = useState(false);
  const attemptsRef = useRef(new Map());
  const firstGradesRef = useRef(new Map());
  const finalGradesRef = useRef(new Map());
  const startedRef = useRef(Date.now());
  const celebratedRef = useRef(false);
  const spokenRef = useRef("");

  const current = queue[idx] || null;
  const done = queue.length > 0 && idx >= queue.length;

  const item = current?.item;
  const isGrammar = current?.type === "grammar" || Boolean(item?.question);
  const word = cleanWord(item);
  const reps = current?.entry?.reps ?? current?.entry?.correctStreak ?? 0;

  // Buoc NGHE: tu dong phat am 1 lan khi chuyen sang buoc nay (tu bi an di)
  useEffect(() => {
    if (phase !== "listen" || !current || isGrammar || !word) return;
    const speakKey = `${current.key || word}:${idx}:${attemptsRef.current.get(current.key || word) || 0}`;
    if (spokenRef.current === speakKey) return;
    spokenRef.current = speakKey;
    speak(word);
  }, [phase, idx, current, isGrammar, word]);

  useEffect(() => {
    if (!done || celebratedRef.current) return;
    celebratedRef.current = true;
    playSound?.("finish");
    try {
      confetti({ particleCount: 120, spread: 75, origin: { y: 0.72 } });
    } catch {
      /* khong sao */
    }
  }, [done, playSound]);

  const resetCard = () => {
    setPhase("look");
    setTyped("");
    setTypedResult(null);
  };

  const checkTyped = (e) => {
    e?.preventDefault();
    if (typedResult !== null) return;
    setTypedResult(normalizeAnswer(typed) === normalizeAnswer(word) && normalizeAnswer(typed) !== "");
    setPhase("reveal");
  };

  const handleGrade = async (grade) => {
    if (!current || grading) return;
    setGrading(true);
    const key = current.key || getStudyItemKey(current.type, current.item) || `${current.type}:${word}`;
    const attempts = (attemptsRef.current.get(key) || 0) + 1;
    attemptsRef.current.set(key, attempts);
    if (!firstGradesRef.current.has(key)) firstGradesRef.current.set(key, grade);
    finalGradesRef.current.set(key, grade);

    try {
      await onGrade?.(current.type, current.item, grade);
    } catch (err) {
      console.error("Loi luu diem phien on:", err);
    }

    // Quen/Kho: day the xuong cuoi phien, toi da on lai 2 lan trong phien
    if (grade < 2 && attempts <= 2) {
      setQueue((q) => [...q, current]);
    }
    playSound?.(grade >= 2 ? "correct" : "wrong");
    setIdx((i) => i + 1);
    resetCard();
    setGrading(false);
  };

  // Phim tat: Space/Enter qua buoc, phim 1-4 de cham diem o buoc danh gia
  useEffect(() => {
    const onKey = (e) => {
      if (done || grading) return;
      if (e.target?.tagName === "INPUT") return;
      if (phase === "look") {
        if (e.code === "Space" || e.key === "Enter") {
          e.preventDefault();
          setPhase(isGrammar ? "reveal" : "listen");
        }
      } else if (phase === "listen") {
        if (e.code === "Space" || e.key === "Enter") {
          e.preventDefault();
          setPhase("type");
        }
      } else if (phase === "reveal" && ["1", "2", "3", "4"].includes(e.key)) {
        handleGrade(Number(e.key) - 1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, done, grading, idx, isGrammar]);

  const restart = () => {
    attemptsRef.current.clear();
    firstGradesRef.current.clear();
    finalGradesRef.current.clear();
    spokenRef.current = "";
    startedRef.current = Date.now();
    celebratedRef.current = false;
    setQueue(initialEntriesRef.current);
    setIdx(0);
    resetCard();
  };

  if (queue.length === 0) {
    return (
      <div className="sr-shell">
        <div className="sr-card" style={{ textAlign: "center" }}>
          <div style={{ fontSize: 44 }}>🎉</div>
          <h2>Chưa có thẻ nào để ôn</h2>
          <p className="sr-hint">Hãy học một lượt từ vựng/collocation trước, hoặc lưu từ vào Sổ tay — các từ đó sẽ xuất hiện ở đây.</p>
          <div className="sr-actions" style={{ justifyContent: "center" }}>
            <button type="button" className="sr-btn sr-btn-primary" onClick={onExit}>← Về trang chủ</button>
          </div>
        </div>
      </div>
    );
  }

  if (done) {
    const unique = finalGradesRef.current.size;
    let firstGood = 0;
    firstGradesRef.current.forEach((g) => { if (g >= 2) firstGood += 1; });
    let stillWeak = 0;
    finalGradesRef.current.forEach((g) => { if (g < 2) stillWeak += 1; });
    const retention = unique > 0 ? Math.round((firstGood / unique) * 100) : 0;
    const minutes = Math.max(1, Math.round((Date.now() - startedRef.current) / 60000));
    return (
      <div className="sr-shell">
        <div className="sr-card" style={{ textAlign: "center" }}>
          <div style={{ fontSize: 46 }}>🏆</div>
          <h2>Hoàn thành phiên ôn!</h2>
          <p className="sr-hint" style={{ marginBottom: 18 }}>
            {stillWeak === 0
              ? "Tất cả các thẻ đều đã qua vòng nhớ ngay trong phiên này. Hẹn gặp lại đúng ngày hệ thống nhắc nhé!"
              : `Còn ${stillWeak} thẻ vẫn hơi yếu — hệ thống đã xếp lịch ôn gần hơn, đừng lo, ôn đều sẽ nhớ chắc.`}
          </p>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 10, marginBottom: 20 }}>
            <div className="sr-summary-stat"><strong>{unique}</strong><span>thẻ đã ôn</span></div>
            <div className="sr-summary-stat"><strong>{retention}%</strong><span>nhớ ngay lần đầu</span></div>
            <div className="sr-summary-stat"><strong>{minutes}′</strong><span>thời gian</span></div>
          </div>
          <div className="sr-actions" style={{ justifyContent: "center" }}>
            <button type="button" className="sr-btn sr-btn-primary" onClick={onExit}>← Về trang chủ</button>
            <button type="button" className="sr-btn sr-btn-ghost" onClick={restart}>🔁 Ôn lại phiên này</button>
          </div>
        </div>
      </div>
    );
  }

  const meaning = getShownMeaning(item);
  const currentInterval = current.entry?.intervalDays;
  const stepIndex = STEP_DEFS.findIndex((s) => s.id === phase);

  return (
    <div className="sr-shell">
      <div className="sr-topbar">
        <button type="button" className="sr-back" onClick={onExit}>← Thoát</button>
        <div className="sr-title">Phiên ôn thông minh</div>
        <div className="sr-count">Thẻ {Math.min(idx + 1, queue.length)}/{queue.length}</div>
      </div>
      <div className="sr-progress" role="progressbar" aria-valuenow={idx} aria-valuemin={0} aria-valuemax={queue.length}>
        <div className="sr-progress-fill" style={{ width: `${(idx / Math.max(1, queue.length)) * 100}%` }} />
      </div>

      {!isGrammar && (
        <ol className="sr-steps" aria-label="Các bước học của thẻ">
          {STEP_DEFS.map((s, i) => (
            <li key={s.id} className={i === stepIndex ? "sr-step sr-step-active" : i < stepIndex ? "sr-step sr-step-done" : "sr-step"}>
              {s.label}
            </li>
          ))}
        </ol>
      )}

      <div className="sr-card">
        <div className="sr-badge-row">
          <span className="sr-badge">{TYPE_LABEL[current.type] || current.type}</span>
          {reps === 0 && <span className="sr-badge sr-badge-warm">Thẻ mới</span>}
          {Number.isFinite(currentInterval) && currentInterval > 0 && (
            <span className="sr-badge">Ôn cách ~{currentInterval} ngày</span>
          )}
        </div>

        {isGrammar ? (
          <>
            <div className="sr-prompt-label">{phase === "reveal" ? "Đáp án" : "Đọc câu hỏi — chọn đáp án trong đầu trước nhé"}</div>
            <p className="sr-grammar-q">{item.question}</p>
            {phase === "reveal" && (
              <>
                <div className="sr-meaning">{item.answer}</div>
                {item.explanation && <div className="sr-example" style={{ whiteSpace: "pre-line" }}>{item.explanation}</div>}
              </>
            )}
            {phase !== "reveal" && (
              <div className="sr-actions">
                <button type="button" className="sr-btn sr-btn-primary" onClick={() => setPhase("reveal")}>Hiện đáp án</button>
              </div>
            )}
          </>
        ) : phase === "look" ? (
          <>
            <div className="sr-prompt-label">👁 Bước 1 — Nhìn từ và đọc thầm</div>
            <div className="sr-word">
              {word || item?.word}
              <button type="button" className="sr-speaker" onClick={() => speak(word)} aria-label="Nghe phát âm">🔊 Nghe</button>
            </div>
            {item?.phonetic && <div className="sr-phonetic">{item.phonetic}</div>}
            <p className="sr-hint">Nghĩ thầm nghĩa của từ này, rồi sang bước nghe để kiểm tra bằng tai.</p>
            <div className="sr-actions">
              <button type="button" className="sr-btn sr-btn-primary" onClick={() => setPhase("listen")}>🎧 Sang bước Nghe</button>
            </div>
          </>
        ) : phase === "listen" ? (
          <>
            <div className="sr-prompt-label">🎧 Bước 2 — Nghe và đoán từ</div>
            <div className="sr-word" aria-hidden="true" style={{ letterSpacing: 6 }}>••••••</div>
            <p className="sr-hint">Từ đang bị ẩn — nghe phát âm rồi đoán xem đó là từ nào trước khi nhập lại.</p>
            <div className="sr-actions">
              <button type="button" className="sr-btn sr-btn-ghost" onClick={() => speak(word)}>🔊 Nghe lại</button>
              <button type="button" className="sr-btn sr-btn-primary" onClick={() => setPhase("type")}>✍️ Tôi nghe rồi — nhập lại từ</button>
            </div>
          </>
        ) : phase === "type" ? (
          <>
            <div className="sr-prompt-label">⌨️ Bước 3 — Nhập lại từ vừa nghe</div>
            <div className="sr-word" aria-hidden="true" style={{ letterSpacing: 6 }}>••••••</div>
            <p className="sr-hint">Gõ lại từ tiếng Anh bạn vừa nghe (không phân biệt hoa thường). Bấm “Nghe lại” nếu cần nghe thêm lần nữa.</p>
            <form className="sr-input-row" onSubmit={checkTyped}>
              <input
                className="sr-input"
                value={typed}
                autoFocus
                autoComplete="off"
                autoCapitalize="off"
                spellCheck={false}
                placeholder="Gõ lại từ vừa nghe..."
                aria-label="Nhập lại từ vừa nghe"
                onChange={(e) => setTyped(e.target.value)}
              />
              <button type="submit" className="sr-btn sr-btn-primary" disabled={!typed.trim()}>Kiểm tra</button>
            </form>
            <div className="sr-actions">
              <button type="button" className="sr-btn sr-btn-ghost" onClick={() => speak(word)}>🔊 Nghe lại</button>
            </div>
          </>
        ) : (
          <>
            <div className="sr-prompt-label">👀 Đáp án — đối chiếu từ đã nhập</div>
            <div className="sr-word">
              {word || item?.word}
              <button type="button" className="sr-speaker" onClick={() => speak(word)} aria-label="Nghe phát âm">🔊 Nghe</button>
            </div>
            {item?.phonetic && <div className="sr-phonetic">{item.phonetic}</div>}
            <div className="sr-meaning">{meaning || "(chưa có nghĩa)"}</div>
            {item?.usage && (
              <div className="sr-example">
                {item.usage}
                <button type="button" className="sr-speaker" onClick={() => speak(item.usage, 0.85)} aria-label="Đọc câu ví dụ">🔊 Đọc</button>
              </div>
            )}
            {item?.synonym && <div className="sr-syn">Đồng nghĩa: {item.synonym}</div>}
            {typedResult !== null && (
              <div className={typedResult ? "sr-check-ok" : "sr-check-bad"}>
                {typedResult
                  ? `✅ Nhập đúng "${typed.trim()}" — nghe và gõ đều chuẩn!`
                  : `❌ Bạn nhập "${typed.trim() || "…"}" — đáp án chuẩn: "${word}". Nghe lại và nhìn kỹ cách viết nhé.`}
              </div>
            )}
          </>
        )}

        {phase === "reveal" && (
          <>
            <div className="sr-grade-title">⭐ Bước 4 — Mức độ đã thuộc của bạn là?</div>
            <div className="sr-grades">
              {GRADES.map(({ grade, name, cls }, i) => (
                <button
                  key={grade}
                  type="button"
                  disabled={grading}
                  className={`sr-grade ${cls}`}
                  onClick={() => handleGrade(grade)}
                  aria-label={`Chấm ${name}, hẹn ôn sau ${getNextIntervalDays(current.entry, grade)} ngày`}
                >
                  <span className="sr-grade-name">{name}</span>
                  <span className="sr-grade-next">hẹn {getNextIntervalDays(current.entry, grade)} ngày</span>
                  <span className="sr-grade-key">phím {i + 1}</span>
                </button>
              ))}
            </div>
            <p className="sr-note">“Quên” và “Khó” sẽ quay lại ở cuối phiên này — học đến khi nhớ được mới thôi.</p>
          </>
        )}
      </div>
    </div>
  );
}
