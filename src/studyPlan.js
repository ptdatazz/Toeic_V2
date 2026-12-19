// Lich on tap cach quang (spaced repetition) thuat toan SM-2 rut gon.
//
// Nguyen ly de nho dai: mot tu chi duoc "len lich xa" khi da nho dung qua
// nhieu ngay khac nhau, khong phai dung lien tuc trong cung mot buoi hoc.
// Moi the co mot "do kho" (ease) rieng: hay quen -> do kho tang -> khoang
// cach ngan lai; de nhan -> do kho giam -> khoang cach dai ra.
//
// Grade: 0 = Quen (Again), 1 = Kho (Hard), 2 = Nho (Good), 3 = Rat de (Easy).

const DAY_MS = 24 * 60 * 60 * 1000;
const MIN_EASE = 1.3;
const MAX_EASE = 2.8;
const DEFAULT_EASE = 2.5;

const getItemText = (item) => {
  if (typeof item === "string") return item;
  if (!item || typeof item !== "object") return "";
  return item.word || item.question || "";
};

export const getStudyItemKey = (type, item) => {
  const text = getItemText(item)
    .replace(/\s*\([^)]*\)\s*/g, " ")
    .trim()
    .toLowerCase();
  return type && text ? `${type}:${text}` : "";
};

const toTimestamp = (value) => {
  const timestamp = typeof value === "number" ? value : Date.parse(value);
  return Number.isFinite(timestamp) ? timestamp : NaN;
};

const clampGrade = (grade) =>
  [0, 1, 2, 3].includes(grade) ? grade : 2;

// Chuan hoa mot entry lich cu (chi co correctStreak) sang day du thong so SM-2
const normalizeEntry = (entry) => {
  if (!entry || typeof entry !== "object") return null;
  const reps = Number.isFinite(entry.reps)
    ? entry.reps
    : Number.isFinite(entry.correctStreak)
      ? entry.correctStreak
      : 0;
  const intervalDays = Number.isFinite(entry.intervalDays)
    ? entry.intervalDays
    : reps > 0
      ? [1, 3, 7, 14, 30][Math.min(reps - 1, 4)]
      : 0;
  return {
    ease: Number.isFinite(entry.ease) ? entry.ease : DEFAULT_EASE,
    reps,
    lapses: Number.isFinite(entry.lapses) ? entry.lapses : 0,
    intervalDays,
    correctStreak: Number.isFinite(entry.correctStreak)
      ? entry.correctStreak
      : reps,
  };
};

// Tinh khoang cach lan on tiep theo cho mot grade, dua tren trang thai the hien tai.
// Dung chung cho ca viec len lich that lan xem truoc "lan sau: X ngay" tren giao dien.
export const computeNextReview = (previousEntry, grade) => {
  const g = clampGrade(grade);
  const prev = normalizeEntry(previousEntry) || {
    ease: DEFAULT_EASE,
    reps: 0,
    lapses: 0,
    intervalDays: 0,
    correctStreak: 0,
  };

  if (g === 0) {
    // Quen han: hoc lai tu dau, do kho tang, gap lai vao ngay mai
    return {
      intervalDays: 1,
      reps: 0,
      ease: Math.max(MIN_EASE, Math.round((prev.ease - 0.2) * 100) / 100),
      lapses: prev.lapses + 1,
      correctStreak: 0,
    };
  }

  if (g === 1) {
    // Kho: lap lai som hon mot chut so voi lan truoc
    const intervalDays =
      prev.reps === 0 ? 1 : Math.max(1, Math.round(prev.intervalDays * 1.2));
    return {
      intervalDays,
      reps: prev.reps + 1,
      ease: Math.max(MIN_EASE, Math.round((prev.ease - 0.15) * 100) / 100),
      lapses: prev.lapses,
      correctStreak: 0,
    };
  }

  if (g === 3) {
    // Rat de: buoc dau dai hon binh thuong va do kho giam
    const intervalDays =
      prev.reps === 0 ? 4 : prev.reps === 1 ? 7 : Math.round(prev.intervalDays * prev.ease * 1.3);
    return {
      intervalDays: Math.max(4, intervalDays),
      reps: prev.reps + 1,
      ease: Math.min(MAX_EASE, Math.round((prev.ease + 0.15) * 100) / 100),
      lapses: prev.lapses,
      correctStreak: prev.correctStreak + 1,
    };
  }

  // g === 2: Nho dung muc tieu chuan: 1 ngay -> 3 ngay -> nhan voi do kho
  const intervalDays =
    prev.reps === 0 ? 1 : prev.reps === 1 ? 3 : Math.round(prev.intervalDays * prev.ease);
  return {
    intervalDays: Math.max(1, intervalDays),
    reps: prev.reps + 1,
    ease: prev.ease,
    lapses: prev.lapses,
    correctStreak: prev.correctStreak + 1,
  };
};

export const getNextIntervalDays = (previousEntry, grade) =>
  computeNextReview(previousEntry, grade).intervalDays;

// Len lich dua tren muc do tu cham (0-3). Day la ham chinh cua phien on thong minh.
export const scheduleStudyGrade = (schedule, type, item, grade, now = new Date()) => {
  const id = getStudyItemKey(type, item);
  if (!id) return Array.isArray(schedule) ? schedule : [];

  const currentSchedule = Array.isArray(schedule) ? schedule : [];
  const previous = currentSchedule.find((entry) => entry?.id === id);
  const next = computeNextReview(previous, grade);
  const timestamp = toTimestamp(now);
  const nowMs = Number.isFinite(timestamp) ? timestamp : Date.now();
  const nextReviewAt = new Date(nowMs + next.intervalDays * DAY_MS).toISOString();
  const nextEntry = {
    id,
    type,
    item,
    nextReviewAt,
    intervalDays: next.intervalDays,
    correctStreak: next.correctStreak,
    reps: next.reps,
    ease: next.ease,
    lapses: next.lapses,
    lastGrade: clampGrade(grade),
  };

  if (!previous) return [...currentSchedule, nextEntry];
  return currentSchedule.map((entry) => (entry?.id === id ? nextEntry : entry));
};

// Giu nguyen chu ky ham cu (Dung/Sai) de WordQuiz/GrammarQuiz hien tai khong bi pha:
// dung tuong duong cham "Nho" (2), sai tuong duong cham "Quen" (0).
export const scheduleStudyAnswer = (schedule, type, item, isCorrect, now = new Date()) =>
  scheduleStudyGrade(schedule, type, item, isCorrect ? 2 : 0, now);

export const getDueStudyItems = (schedule, now = new Date()) => {
  if (!Array.isArray(schedule)) return [];
  const timestamp = toTimestamp(now);
  const nowMs = Number.isFinite(timestamp) ? timestamp : Date.now();

  return schedule
    .filter((entry) => {
      const dueAt = toTimestamp(entry?.nextReviewAt);
      return Number.isFinite(dueAt) ? dueAt <= nowMs : true;
    })
    .slice()
    .sort((a, b) => {
      const aDue = toTimestamp(a?.nextReviewAt);
      const bDue = toTimestamp(b?.nextReviewAt);
      const safeA = Number.isFinite(aDue) ? aDue : Number.NEGATIVE_INFINITY;
      const safeB = Number.isFinite(bDue) ? bDue : Number.NEGATIVE_INFINITY;
      return safeA - safeB;
    });
};

// Tong quan cho trang chu: bao nhieu the den han, bao nhieu the da vung chac.
// "Vung chac" = da nho qua it nhat 3 lan-doc-cach va khoang cach >= 21 ngay.
export const getStudyStats = (schedule, now = new Date()) => {
  const list = Array.isArray(schedule) ? schedule : [];
  const mastered = list.filter((entry) => {
    const n = normalizeEntry(entry);
    return n && n.reps >= 3 && n.intervalDays >= 21;
  }).length;
  return {
    scheduledCount: list.length,
    dueCount: getDueStudyItems(list, now).length,
    masteredCount: mastered,
  };
};
