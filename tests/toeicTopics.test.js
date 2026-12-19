// Chay bang: npm run test:topics  (khong can them thu vien test nao)
import assert from "node:assert/strict";
import {
  classifyWordTopic,
  buildTopicStats,
  isTopicCompleted,
  normalizeTopicWord,
  resolveTopicLabel,
  TOEIC_TOPICS,
} from "../src/toeicTopics.js";
import { TOPIC_WORD_BANK } from "../src/toeicTopicBank.js";

assert.equal(classifyWordTopic("budget"), "finance");
assert.equal(classifyWordTopic("invoice"), "finance");
assert.equal(classifyWordTopic("accountant"), "finance");
assert.equal(classifyWordTopic("resume (n)"), "hr");
assert.equal(classifyWordTopic("applicant"), "hr");
assert.equal(classifyWordTopic("itinerary"), "travel");
assert.equal(classifyWordTopic("luggage"), "travel");
assert.equal(classifyWordTopic("advertisement"), "marketing");
assert.equal(classifyWordTopic("smartphone"), "technology");
assert.equal(classifyWordTopic("database"), "technology");
assert.equal(classifyWordTopic("patient"), "health");
assert.equal(classifyWordTopic("pharmacy"), "health");
assert.equal(classifyWordTopic("scholarship"), "education");
assert.equal(classifyWordTopic("curriculum"), "education");
assert.equal(classifyWordTopic("factory"), "manufacturing");
assert.equal(classifyWordTopic("warehouse"), "manufacturing");
assert.equal(classifyWordTopic("apartment"), "realestate");
assert.equal(classifyWordTopic("contractor"), "realestate");
assert.equal(classifyWordTopic("memo"), "office");
assert.equal(classifyWordTopic("agenda"), "office");
assert.equal(classifyWordTopic("zebra"), "general");
assert.equal(classifyWordTopic(""), "general");

assert.equal(classifyWordTopic({ word: "zzzz", meaning: "khách hàng quan trọng" }), "marketing");
assert.equal(classifyWordTopic({ word: "zzzz", meaning: "đi khám tại bệnh viện" }), "health");

assert.equal(normalizeTopicWord("Achieve (v)"), "achieve");
assert.equal(normalizeTopicWord({ word: "A majority of (PHRASE)" }), "a majority of");

const words = [
  { word: "budget" }, { word: "invoice" }, { word: "memo" },
  { word: "zebra" }, { word: "Budget" }, // trung lap khong tinh 2 lan
];
const stats = buildTopicStats(words, {
  learnedKeys: new Set(["budget", "memo"]),
  masteredKeys: new Set(["budget"]),
  dueKeys: new Set(["memo"]),
});
const byId = Object.fromEntries(stats.map((s) => [s.id, s]));
assert.equal(byId.finance.total, 2);
assert.equal(byId.finance.learned, 1);
assert.equal(byId.finance.mastered, 1);
assert.equal(byId.office.total, 1);
assert.equal(byId.office.due, 1);
assert.equal(byId.general.total, 1);
assert.equal(isTopicCompleted(byId.finance), false); // 1/2 = 50%
assert.equal(isTopicCompleted({ total: 10, learned: 8 }), true);

// Nhan cu tu do duoc chuan hoa ve dung 10 chu de chuan
assert.equal(resolveTopicLabel("Công việc", { word: "zzzz" }), "Văn phòng & Hành chính");
assert.equal(resolveTopicLabel("Mua sắm", { word: "zzzz" }), "Kinh doanh & Tiếp thị");
assert.equal(resolveTopicLabel("Kỹ thuật", { word: "zzzz" }), "Sản xuất & Công nghiệp");
assert.equal(resolveTopicLabel("Tài chính & Ngân sách", { word: "zzzz" }), "Tài chính & Ngân sách");
assert.equal(resolveTopicLabel("Cảm xúc", { word: "zzzz" }), ""); // nhan la khong map duoc -> chua phan loai
assert.equal(resolveTopicLabel("", { word: "budget" }), "Tài chính & Ngân sách");

// Nhan chu de san co tren ban ghi duoc uu tien hon doan theo tu khoa
assert.equal(classifyWordTopic({ word: "company", topicId: "marketing" }), "marketing");
assert.equal(classifyWordTopic({ word: "zzzz", topic: "Y tế & Sức khỏe" }), "health");

// Ngan hang tu theo chu de: moi chu de deu co tu, khong trung lap giua cac chu de
const bankSeen = new Set();
for (const topic of TOEIC_TOPICS) {
  const entries = TOPIC_WORD_BANK[topic.id] || [];
  assert.ok(entries.length >= 40, `${topic.id} can it nhat 40 tu, hien co ${entries.length}`);
  for (const [word, meaning] of entries) {
    assert.ok(word && meaning, `${topic.id}: thieu word/meaning`);
    const k = normalizeTopicWord(word);
    assert.ok(!bankSeen.has(k), `Tu trung giua cac chu de: ${word}`);
    bankSeen.add(k);
  }
}

console.log("toeicTopics: tat ca test PASS");
