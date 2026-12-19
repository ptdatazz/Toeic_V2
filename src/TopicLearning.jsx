import { TOPIC_GENERAL_ID, isTopicCompleted } from "./toeicTopics";
import "./TopicLearning.css";

// Man hinh hoc tu vung theo 10 chu de TOEIC. Moi chu de gom tu da duoc he thong
// tu dong xep loai (theo ten tu va nghia tieng Viet) tu kho tu goc.
// Hoc xong (cham >= 80% so tu) tung chu de thi mo khoa che do "On tron":
// xao cac chu de lai voi nhau theo lich SM-2 de on tap va chong quen.

export default function TopicLearning({ stats = [], topicsDone = 0, totalTopics = 10, onBack, onStartTopic }) {
  const mixedUnlocked = topicsDone >= totalTopics;
  const hasAnyWords = stats.some((s) => s.total > 0);

  return (
    <div className="tl-shell">
      <div className="tl-wrap">
        <div className="tl-head">
          <button type="button" className="tl-back" onClick={onBack}>← Trang chủ</button>
          <h1 className="tl-title">📚 Học từ vựng theo chủ đề</h1>
        </div>
        <p className="tl-sub">
          TOEIC có <strong>10 nhóm chủ đề lớn</strong>. Mỗi thẻ học theo đúng thứ tự <strong>Nhìn → Nghe → Nhập lại → Đánh giá mức thuộc</strong>. Học chắc từng chủ đề trước (mỗi phiên ~15 từ, gồm từ đến hạn ôn trước, từ mới sau),
          khi đã chạm tới <strong>80% số từ của cả 10 chủ đề</strong> thì mở khóa <strong>Ôn trộn</strong> — xáo tất cả chủ đề với nhau để luyện phản xạ như khi thi thật.
          Các từ học thuật dùng chung mọi lĩnh vực nằm ở nhóm <strong>Tổng hợp</strong>.
        </p>

        {!hasAnyWords ? (
          <p className="tl-sub">⏳ Đang tải kho từ vựng từ Google Sheet, vui lòng đợi vài giây rồi quay lại đây nhé.</p>
        ) : (
          <>
            <div className="tl-grid">
              {stats.map((s) => {
                const pct = s.total > 0 ? Math.round((s.learned / s.total) * 100) : 0;
                const done = s.id !== TOPIC_GENERAL_ID && isTopicCompleted(s);
                return (
                  <div key={s.id} className="tl-card">
                    <div className="tl-card-icon">{s.icon}</div>
                    <div>
                      <div className="tl-card-label">{s.label}</div>
                      <div className="tl-card-en">{s.labelEn}</div>
                    </div>
                    <div className="tl-bar" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={`Tiến độ ${s.label}`}>
                      <div className="tl-bar-fill" style={{ width: `${pct}%` }} />
                    </div>
                    <div className="tl-meta">
                      Đã học <strong>{s.learned}/{s.total} từ</strong> ({pct}%) · Thuộc vững <strong>{s.mastered}</strong>
                      {s.due > 0 && <> · Đến hạn ôn <strong>{s.due}</strong></>}
                    </div>
                    {done && <div className="tl-done">✅ Đã học xong chủ đề này</div>}
                    <button
                      type="button"
                      className="tl-btn"
                      disabled={s.total === 0}
                      onClick={() => onStartTopic(s.id)}
                      aria-label={`Học chủ đề ${s.label}, ${s.total} từ`}
                    >
                      {s.due > 0 ? `🎯 Học ngay (${s.due} từ đến hạn)` : s.learned >= s.total && s.total > 0 ? "🔁 Ôn lại chủ đề này" : "🚀 Bắt đầu học"}
                    </button>
                  </div>
                );
              })}
            </div>

            <div className={`tl-mixed ${mixedUnlocked ? "tl-mixed-open" : "tl-mixed-locked"}`}>
              <div>
                <div className="tl-mixed-title">{mixedUnlocked ? "🎲 Ôn trộn tất cả chủ đề" : `🔒 Ôn trộn — đã mở ${topicsDone}/${totalTopics} chủ đề`}</div>
                <div className="tl-mixed-sub">
                  {mixedUnlocked
                    ? "Tất cả chủ đề đã học xong. Phiên ôn sẽ trộn từ của mọi chủ đề theo lịch SM-2 — giống cảm giác làm bài thi thật, giúp từ nhớ lâu và không bị quên theo cụm."
                    : `Học chạm tối thiểu 80% số từ của từng chủ đề để mở khóa. Hiện đã hoàn thành ${topicsDone}/${totalTopics} chủ đề — trộn chủ đề quá sớm sẽ làm loãng trí nhớ theo cụm.`}
                </div>
              </div>
              <button
                type="button"
                className="tl-btn"
                disabled={!mixedUnlocked}
                onClick={() => onStartTopic("mixed")}
                aria-label={mixedUnlocked ? "Bắt đầu ôn trộn tất cả chủ đề" : `Ôn trộn bị khóa, đã mở ${topicsDone} trên ${totalTopics} chủ đề`}
              >
                {mixedUnlocked ? "🎲 Bắt đầu ôn trộn" : `🔒 Còn ${totalTopics - topicsDone} chủ đề`}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
