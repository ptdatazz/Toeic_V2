// Chay bang: npm test   (khong can them thu vien test nao)
import assert from "node:assert/strict";
import {
  scheduleStudyAnswer,
  scheduleStudyGrade,
  getDueStudyItems,
  getStudyStats,
  getNextIntervalDays,
} from "../src/studyPlan.js";

const item = { word: "abandon (v)" };
const day0 = new Date("2026-01-01T08:00:00.000Z");
const entryOf = (schedule) => schedule[0];

// 1) Dung lan dau -> hen 1 ngay, reps tang dan qua cac ngay khac nhau
let s = scheduleStudyAnswer([], "vocab", item, true, day0);
assert.equal(entryOf(s).intervalDays, 1);
assert.equal(entryOf(s).reps, 1);
assert.equal(entryOf(s).correctStreak, 1);

s = scheduleStudyAnswer(s, "vocab", item, true, new Date("2026-01-02T08:00:00.000Z"));
assert.equal(entryOf(s).intervalDays, 3);
assert.equal(entryOf(s).reps, 2);

s = scheduleStudyAnswer(s, "vocab", item, true, new Date("2026-01-05T08:00:00.000Z"));
assert.equal(entryOf(s).intervalDays, 8); // 3 * ease 2.5 = 7.5 -> 8
assert.equal(entryOf(s).reps, 3);

// 2) Cham "Quen" (0): ve lai tu dau, tang lapses, do kho khong vuot san 1.3
let q = scheduleStudyGrade(s, "vocab", item, 0, day0);
assert.equal(entryOf(q).intervalDays, 1);
assert.equal(entryOf(q).reps, 0);
assert.equal(entryOf(q).lapses, 1);
assert.equal(entryOf(q).correctStreak, 0);
assert.ok(entryOf(q).ease < entryOf(s).ease);
for (let i = 0; i < 10; i++) q = scheduleStudyGrade(q, "vocab", item, 0, day0);
assert.equal(entryOf(q).ease, 1.3);

// 3) Cham "Rat de" (3) lan dau -> 4 ngay (khong phai 1 ngay nhu "Nho")
const easy = scheduleStudyGrade([], "vocab", item, 3, day0);
assert.equal(entryOf(easy).intervalDays, 4);

// 4) Cham "Kho" (1) sau khi da nho 3 ngay -> chi len ~1.2 lan, khong nhay co
const twoGood = scheduleStudyAnswer(
  scheduleStudyAnswer([], "vocab", item, true, day0),
  "vocab", item, true, day0,
);
const hard = scheduleStudyGrade(twoGood, "vocab", item, 1, day0);
assert.equal(entryOf(hard).intervalDays, 4); // round(3 * 1.2) = 4
assert.equal(getNextIntervalDays(entryOf(twoGood), 1), 4);

// 5) Hen gio dung: chua den han -> khong nam trong danh sach den han
const future = scheduleStudyAnswer([], "vocab", item, true, new Date("2026-01-10T08:00:00.000Z"));
assert.equal(getDueStudyItems(future, day0).length, 0);
assert.equal(getDueStudyItems(future, new Date("2026-01-12T08:00:00.000Z")).length, 1);

// 6) Entry cu (chi co correctStreak, khong co reps/ease) van len lich dung
const legacy = [{ id: "vocab:abandon", type: "vocab", item, correctStreak: 2, intervalDays: 3, nextReviewAt: day0.toISOString() }];
const upgraded = scheduleStudyAnswer(legacy, "vocab", item, true, day0);
assert.equal(entryOf(upgraded).reps, 3);
assert.equal(entryOf(upgraded).intervalDays, 8);

// 7) Thong ke trang chu: the vung chac khi reps >= 3 va khoang cach >= 21 ngay
const steady = [
  { id: "a", type: "vocab", item: { word: "x" }, reps: 4, intervalDays: 30, ease: 2.5, nextReviewAt: "2026-02-01T00:00:00.000Z" },
  { id: "b", type: "vocab", item: { word: "y" }, reps: 1, intervalDays: 1, ease: 2.5, nextReviewAt: "2026-01-01T00:00:00.000Z" },
];
const stats = getStudyStats(steady, day0);
assert.equal(stats.scheduledCount, 2);
assert.equal(stats.masteredCount, 1);
assert.equal(stats.dueCount, 1);

console.log("studyPlan: tat ca test PASS");
