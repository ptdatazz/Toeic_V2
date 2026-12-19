<<<<<<< HEAD
import { useState, useEffect, useRef, useMemo, lazy, Suspense } from "react";
import confetti from "canvas-confetti";
// Nông Trại (~6.000 dòng) chỉ tải khi người dùng thật sự mở màn hình này,
// không bắt mọi người tải về từ trang đăng nhập.
const FarmGame = lazy(() => import("./FarmGame"));
const SmartReview = lazy(() => import("./SmartReview"));
const TopicLearning = lazy(() => import("./TopicLearning"));
=======
import { useState, useEffect, useRef, useMemo } from "react";
import confetti from "canvas-confetti";
import FarmGame from "./FarmGame";
>>>>>>> db61ebddcc0367505d9b208cf01cdd45017a13e1
import "./App.css";

// Import Firebase
import { auth, db } from "./firebase";
import { 
  createUserWithEmailAndPassword, 
  signInWithEmailAndPassword, 
  signOut, 
  onAuthStateChanged,
  updateProfile,
  sendEmailVerification,
<<<<<<< HEAD
  sendPasswordResetEmail,
=======
>>>>>>> db61ebddcc0367505d9b208cf01cdd45017a13e1
  RecaptchaVerifier,
  signInWithPhoneNumber
} from "firebase/auth";
import { doc, getDoc, setDoc, updateDoc, arrayUnion, arrayRemove } from "firebase/firestore";
<<<<<<< HEAD
import { getDueStudyItems, scheduleStudyAnswer, scheduleStudyGrade, getStudyItemKey, getStudyStats } from "./studyPlan";
import { TOEIC_TOPICS, TOPIC_GENERAL_ID, classifyWordTopic, normalizeTopicWord, buildTopicStats, isTopicCompleted, resolveTopicLabel } from "./toeicTopics";
import { TOPIC_WORD_BANK } from "./toeicTopicBank";
=======
>>>>>>> db61ebddcc0367505d9b208cf01cdd45017a13e1

// --- HỆ THỐNG TRẠM ĐIỆN TỔNG QUẢN LÝ API KEY CHỐNG SẬP QUOTA ---
// --- HỆ THỐNG TRẠM ĐIỆN TỔNG QUẢN LÝ API KEY CHỐNG SẬP QUOTA (FIX) ---
const RAW_KEYS = import.meta.env.VITE_GEMINI_API_KEY || "";
const GLOBAL_API_KEYS = RAW_KEYS.split(',').map(k => k.trim()).filter(k => k);
let globalKeyIndex = 0;
let isRotating = false;
const exhaustedKeys = new Set(); // Track keys that hit quota

const isAllKeysExhausted = () => exhaustedKeys.size >= GLOBAL_API_KEYS.length;

const markKeyExhausted = () => {
    exhaustedKeys.add(globalKeyIndex);
    if (!isAllKeysExhausted()) {
        // Find next non-exhausted key
        for (let i = 1; i <= GLOBAL_API_KEYS.length; i++) {
            const nextIdx = (globalKeyIndex + i) % GLOBAL_API_KEYS.length;
            if (!exhaustedKeys.has(nextIdx)) {
                globalKeyIndex = nextIdx;
                return true; // Found a good key
            }
        }
    }
    return false; // All keys exhausted
};

// Lấy key hiện tại
const getActiveKey = () => {
    if (GLOBAL_API_KEYS.length === 0) return "";
    return GLOBAL_API_KEYS[globalKeyIndex % GLOBAL_API_KEYS.length];
};

// Chuyển sang key tiếp theo và trả về key mới
const rotateToNextKey = () => {
    const oldIndex = globalKeyIndex;
    globalKeyIndex = (globalKeyIndex + 1) % GLOBAL_API_KEYS.length;
    console.log(`[HỆ THỐNG] 🔄 Đã chuyển từ Key ${oldIndex + 1} sang Key ${globalKeyIndex + 1}`);
    return getActiveKey();
};

// Hàm thử lại với key mới khi gặp lỗi quota - thử tất cả key có sẵn
const retryWithNewKey = async (apiCall, maxRetries = Math.max(1, GLOBAL_API_KEYS.length)) => {
    let lastError = null;
    
    for (let attempt = 0; attempt < maxRetries; attempt++) {
        try {
            return await apiCall(getActiveKey());
        } catch (error) {
            lastError = error;
            const errorMsg = error.message?.toLowerCase() || "";
            const isQuotaError = errorMsg.includes("quota") || 
                                 errorMsg.includes("exhausted") || 
                                 errorMsg.includes("429") ||
                                 errorMsg.includes("rate limit") ||
                                 errorMsg.includes("billing");
            
            if (isQuotaError && attempt < maxRetries - 1) {
                const hasNext = markKeyExhausted();
                if (!hasNext) break; // Tất cả key đã hết quota
                await new Promise(r => setTimeout(r, 1000));
            } else {
                throw error;
            }
        }
    }
    throw lastError;
};

const parseGeminiResponse = async (response) => {
  let data;
  try {
    data = await response.json();
  } catch {
    throw new Error(`Gemini trả về dữ liệu không hợp lệ (HTTP ${response.status}).`);
  }

  if (!response.ok || data.error) {
    const message = data.error?.message || `Gemini từ chối yêu cầu (HTTP ${response.status}).`;
    const error = new Error(message);
    error.status = data.error?.code || response.status;
    error.isQuotaError = error.status === 429 || /quota|rate limit|billing|resource exhausted/i.test(message);
    error.isModelUnavailable = error.status === 404 || /not found|no longer available|deprecated|unsupported model/i.test(message);
    error.isTemporaryUnavailable = error.status === 500 || error.status === 503 || /high demand|temporarily unavailable|service unavailable/i.test(message);
    throw error;
  }

  const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) {
    throw new Error("Gemini không trả về nội dung. Hãy kiểm tra API key, quyền truy cập model và quota.");
  }
  return text;
};

const chooseGeminiFlashModel = (models) => {
  const available = (models || []).filter(model =>
    model.name && model.supportedGenerationMethods?.includes("generateContent")
  );
  const flashModels = available.filter(model => /flash/i.test(model.name));
  const preferred = ["gemini-3.6-flash", "gemini-3.5-flash", "gemini-3-flash"];
  const preferredModel = preferred
    .map(version => flashModels.find(model => model.name.includes(version)))
    .find(Boolean);
  if (preferredModel) return preferredModel.name;

  const currentFlash = flashModels.find(model => !/gemini-(1\.5|2\.5)-flash/i.test(model.name));
  return currentFlash?.name || available[0]?.name || "models/gemini-3.6-flash";
};
// --- ÂM THANH HIỆU ỨNG (SFX) ---
const playSound = (type) => {
  let url = "";
  if (type === "wrong") url = "https://assets.mixkit.co/active_storage/sfx/2003/2003-preview.mp3"; 
  else if (type === "timeout") url = "https://assets.mixkit.co/active_storage/sfx/2570/2570-preview.mp3"; 
  else if (type === "finish") url = "https://assets.mixkit.co/active_storage/sfx/2018/2018-preview.mp3"; 
  else if (type === "click") url = "https://assets.mixkit.co/active_storage/sfx/2568/2568-preview.mp3"; 
  else if (type === "combo_1") url = "https://assets.mixkit.co/active_storage/sfx/2000/2000-preview.mp3"; 
  else if (type === "combo_2") url = "https://assets.mixkit.co/active_storage/sfx/2014/2014-preview.mp3"; 
  else if (type === "combo_3") url = "https://assets.mixkit.co/active_storage/sfx/2013/2013-preview.mp3"; 
  else if (type === "combo_4") url = "https://assets.mixkit.co/active_storage/sfx/2019/2019-preview.mp3"; 
  else if (type === "combo_max") url = "https://assets.mixkit.co/active_storage/sfx/1434/1434-preview.mp3"; 
  
  if (url) {
    const audio = new Audio(url);
    audio.volume = type === "finish" ? 0.6 : (type === "click" ? 0.5 : 1.0);
    audio.play().catch(e => console.log("Trình duyệt chặn âm thanh:", e));
  }
};

// --- HÀM ĐỌC TỪ VỰNG & CÂU HỎI (HỖ TRỢ SONG NGỮ) ---
const speakWord = (rawText, lang = 'en-US') => {
  if ('speechSynthesis' in window) {
    window.speechSynthesis.cancel(); 
    const cleanText = rawText.replace(/\s*\(.*?\)\s*/g, '').trim();
    const utterance = new SpeechSynthesisUtterance(cleanText);
    utterance.lang = lang; // Tự động đổi giọng theo ngôn ngữ
    utterance.rate = 0.85;    
    window.speechSynthesis.speak(utterance);
  } else {
    alert("Trình duyệt của bạn không hỗ trợ tính năng đọc âm thanh!");
  }
};

// --- CÁC HÀM HỖ TRỢ CHUNG ---
const shuffleArray = (array) => {
  const arr = [...array];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
};

const getMeaning = (item) => {
  if (item.meaning && item.meaning.trim()) return item.meaning.trim();
  const parts = [
    item.noun_meaning && `(n) ${item.noun_meaning}`,
    item.verb_meaning && `(v) ${item.verb_meaning}`,
    item.adj_meaning && `(adj) ${item.adj_meaning}`,
  ].filter(Boolean);
  return parts.join(" / ") || "";
};

const getVocabularyWordKey = (item) =>
  (item?.word || '').replace(/\s*\([^)]*\)\s*/g, '').trim().toLowerCase();

const uniqueVocabularyWords = (words) => {
  const seen = new Set();
  return words.filter((item) => {
    const key = getVocabularyWordKey(item);
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};

const normalizeStoryWord = (value) =>
  String(value || '').replace(/\s*\([^)]*\)\s*/g, '').trim().toUpperCase();

// --- TÁCH 1 TỪ NHIỀU NGHĨA THÀNH TỪNG NGHĨA RIÊNG (để ôn từng nghĩa 1) ---
// Trả về mảng [{ tag: "n"|"v"|"adj"|null, meaning: "..." }, ...]
const getMeaningParts = (item) => {
  const parts = [
    item.noun_meaning && item.noun_meaning.trim() && { tag: "n", meaning: item.noun_meaning.trim() },
    item.verb_meaning && item.verb_meaning.trim() && { tag: "v", meaning: item.verb_meaning.trim() },
    item.adj_meaning && item.adj_meaning.trim() && { tag: "adj", meaning: item.adj_meaning.trim() },
  ].filter(Boolean);
  if (parts.length > 0) return parts;
  if (item.meaning && item.meaning.trim()) return [{ tag: null, meaning: item.meaning.trim() }];
  return [{ tag: null, meaning: "" }];
};

const getRandomWrongOptions = (fullData, currentItem, fieldToGet) => {
  const wrongOptions = [];
  let attempts = 0; 
  while (wrongOptions.length < 3 && attempts < 100) {
    const randomItem = fullData[Math.floor(Math.random() * fullData.length)];
    if (randomItem[fieldToGet] !== currentItem[fieldToGet] && !wrongOptions.includes(randomItem[fieldToGet])) {
      wrongOptions.push(randomItem[fieldToGet]);
    }
    attempts++;
  }
  return wrongOptions;
};

const getDisplayMeaning = (item) => {
  const raw = getMeaning(item);
  return raw.replace(/^\s*\([^)]*\)\s*[-–]\s*/, '').trim();
};

// --- BỘ MÁY TẠO ĐỀ THI ĐA DẠNG (TỪ VỰNG) ---
// Mỗi từ có nhiều nghĩa (n)/(v)/(adj) sẽ được tách thành NHIỀU câu hỏi riêng,
// mỗi câu hỏi chỉ hỏi đúng 1 nghĩa để ôn kỹ từng nghĩa của từ.
const generateVocabQuestions = (selectedData, fullData, level) => {
  // Gộp toàn bộ nghĩa (đã tách riêng) của cả kho từ, dùng để rút đáp án nhiễu
  const meaningPool = fullData.flatMap((d) =>
    getMeaningParts(d)
      .filter((p) => p.meaning)
      .map((p) => ({ word: d.word, meaning: p.meaning }))
  );

  // 🎯 LEVEL 0 (Chế độ học 5 giai đoạn: Quiz -> Song ngữ -> Flashcard -> Bắn từ -> Crossword)
  // Giai đoạn Quiz (trắc nghiệm chọn nghĩa) và Flashcard đều dùng CHUNG 1 bộ từ, ghép nối tiếp nhau trong 1 mảng.
  // Giai đoạn Song ngữ và Bắn từ được chèn xen giữa (xử lý riêng trong component WordQuiz), không nằm trong mảng này.
  if (level === 0) {
    // Giai đoạn 1: QUIZ — trắc nghiệm chọn nghĩa đơn giản (như Level 1)
    const quizQs = selectedData.map((item) => {
      const displayAnswer = getDisplayMeaning(item);
      const correctLen = displayAnswer.length || 1;
      const similarPool = meaningPool.filter((p) => {
        if (p.word === item.word || !p.meaning || p.meaning === displayAnswer) return false;
        const ratio = p.meaning.length / correctLen;
        return ratio >= 0.5 && ratio <= 2.0;
      });
      const pool = similarPool.length >= 3
        ? similarPool
        : meaningPool.filter((p) => p.word !== item.word && p.meaning && p.meaning !== displayAnswer);
      const wrongOptions = pool
        .sort(() => Math.random() - 0.5)
        .slice(0, 3)
        .map((p) => p.meaning);
      return {
        ...item,
        type: "en_to_vn",
        meaning: displayAnswer,
        meaningTag: null,
        options: shuffleArray([...wrongOptions, displayAnswer]),
        answer: displayAnswer,
      };
    });

    // Giai đoạn 3: FLASHCARD — mỗi từ = đúng 1 thẻ, gộp hết nghĩa n/v/adj lại
    const flashcardQs = selectedData.map((item) => {
      const combinedMeaning = getDisplayMeaning(item);
      const cleanAnswer = item.word.replace(/\s*\(.*?\)\s*/g, '').trim();
      return { ...item, type: "flashcard", meaning: combinedMeaning, meaningTag: null, answer: cleanAnswer };
    });

    return [...quizQs, ...flashcardQs];
  }

  return selectedData.flatMap((item) => {
    const meaningParts = getMeaningParts(item);

    return meaningParts.map((part) => {
      let qType = "en_to_vn";

      if (level === 1) {
        if (Math.random() > 0.5) qType = "vn_to_en";
      }
      else if (level >= 2) {
        const types = ["en_to_vn", "vn_to_en", "typing", "listening"];
        if (!item.word.includes(' ')) types.push("scramble");

        // --- TÍNH NĂNG MỚI: TẠO CÂU HỎI PART 5 TỪ CÂU VÍ DỤ ---
        if (item.usage && item.usage.toLowerCase().includes(item.word.toLowerCase())) {
            types.push("part5_vocab"); // Đục lỗ câu ví dụ
        }

        qType = types[Math.floor(Math.random() * types.length)];
      }

      const displayMeaning = part.meaning ? part.meaning.replace(/^\s*\([^)]*\)\s*[-–]\s*/, '').trim() : "";
      const tagLabel = part.tag ? `(${part.tag}) ` : "";
      let questionObj = { ...item, type: qType, meaning: `${tagLabel}${displayMeaning}`, meaningTag: part.tag };

     if (qType === "en_to_vn" || qType === "listening") {
      const displayAnswer = displayMeaning;
      const correctLen = displayAnswer.length || 1;
      const similarPool = meaningPool.filter((p) => {
        if (p.word === item.word || !p.meaning || p.meaning === displayAnswer) return false;
        const ratio = p.meaning.length / correctLen;
        return ratio >= 0.5 && ratio <= 2.0;
      });
      const pool = similarPool.length >= 3
        ? similarPool
        : meaningPool.filter((p) => p.word !== item.word && p.meaning && p.meaning !== displayAnswer);
      const wrongOptions = pool
        .sort(() => Math.random() - 0.5)
        .slice(0, 3)
        .map((p) => p.meaning);
      questionObj.options = shuffleArray([...wrongOptions, displayAnswer]);
      questionObj.answer = displayAnswer;
    } else if (qType === "vn_to_en" || qType === "part5_vocab") {
        const wrongOptions = getRandomWrongOptions(fullData, item, "word");
        questionObj.options = shuffleArray([...wrongOptions, item.word]);
        questionObj.answer = item.word;
      } else if (qType === "typing" || qType === "scramble") {
        const cleanAnswer = item.word.replace(/\s*\(.*?\)\s*/g, '').trim();
        questionObj.answer = cleanAnswer;
      }

      return questionObj;
    });
  });
};

// --- COMPONENT: BẢNG HƯỚNG DẪN SỬ DỤNG ---
function WelcomeTutorial({ onDismiss }) {
  return (
    <div style={{ position: "fixed", top: 0, left: 0, width: "100%", height: "100%", backgroundColor: "rgba(0,0,0,0.6)", zIndex: 999, display: "flex", justifyContent: "center", alignItems: "center", padding: "20px", boxSizing: "border-box" }}>
      <div style={{ backgroundColor: "white", padding: "30px", borderRadius: "15px", maxWidth: "450px", width: "100%", textAlign: "center", boxShadow: "0 10px 30px rgba(0,0,0,0.2)", animation: "popIn 0.3s ease-out" }}>
        <h2 style={{ color: "#2c3e50", marginTop: 0, fontSize: "1.8rem" }}>Chào mừng bạn mới! 👋</h2>
        
        <div style={{ textAlign: "left", color: "#444", fontSize: "15px", lineHeight: "1.6", marginBottom: "25px" }}>
          <p><strong>🎯 Luật chơi để trở thành TOEIC Master:</strong></p>
          <ul style={{ paddingLeft: "20px" }}>
            <li style={{ marginBottom: "10px" }}><strong>Học Từ Vựng & Collocation:</strong> Trả lời nhanh trước khi hết giờ. Làm sai bị phạt. Combo càng cao, hiệu ứng càng cháy!</li>
            <li style={{ marginBottom: "10px" }}><strong>Ngữ Pháp bằng AI:</strong> Hệ thống tự động tạo câu hỏi vô tận và giải thích chi tiết như một giáo viên thực thụ.</li>
            <li style={{ marginBottom: "10px" }}><strong>Nút Quay Lại:</strong> Bị khóa lúc đang làm bài. Phải làm đúng <strong>chuỗi câu (Streak)</strong> thì mới mở được 🔓.</li>
          </ul>
        </div>

        <button 
          onClick={() => { playSound("click"); onDismiss(); }} 
          style={{ width: "100%", padding: "12px", fontSize: "16px", backgroundColor: "#4CAF50", color: "white", borderRadius: "8px", border: "none", cursor: "pointer", fontWeight: "bold" }}
        >
          🚀 Đã hiểu, Vào học ngay!
        </button>
      </div>
    </div>
  );
}

<<<<<<< HEAD
// --- CHUYỂN MÃ LỖI FIREBASE SANG THÔNG BÁO TIẾNG VIỆT DỄ HIỂU ---
const getAuthErrorMessage = (err) => {
  switch (err?.code) {
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
      return "Sai thông tin đăng nhập. Kiểm tra lại email/username và mật khẩu (chú ý phím Caps Lock).";
    case "auth/email-already-in-use":
      return "Email này đã được sử dụng. Hãy đăng nhập hoặc dùng “Quên mật khẩu?” nếu bạn đã quên mật khẩu.";
    case "auth/weak-password":
      return "Mật khẩu quá yếu. Hãy dùng tối thiểu 8 ký tự gồm chữ hoa, chữ thường, số và ký tự đặc biệt.";
    case "auth/invalid-email":
      return "Địa chỉ email không hợp lệ. Hãy kiểm tra lại và thử tiếp.";
    case "auth/too-many-requests":
      return "Bạn đã thử quá nhiều lần. Hãy đợi vài phút rồi thử lại.";
    case "auth/network-request-failed":
      return "Mạng có vẻ không ổn định. Kiểm tra kết nối rồi thử lại nhé.";
    case "auth/quota-exceeded":
      return "Hệ thống đang quá tải (hết quota OTP). Hãy thử lại sau ít phút.";
    case "auth/captcha-check-failed":
    case "auth/invalid-app-credential":
      return "Xác thực bảo mật (reCAPTCHA) chưa đạt. Hãy tải lại trang rồi thử lại.";
    case "auth/invalid-phone-number":
      return "Số điện thoại chưa đúng định dạng. Hãy nhập số Việt Nam 10 số, ví dụ 0987654321.";
    case "auth/invalid-verification-code":
    case "auth/code-expired":
      return "Mã OTP không đúng hoặc đã hết hạn. Hãy yêu cầu gửi mã mới rồi thử lại.";
    case "auth/operation-not-allowed":
      return "Phương thức đăng nhập này hiện chưa được bật. Hãy liên hệ quản trị viên.";
    default:
      return err?.message || "Có lỗi xảy ra, vui lòng thử lại!";
  }
};

=======
>>>>>>> db61ebddcc0367505d9b208cf01cdd45017a13e1
// --- COMPONENT: ĐĂNG NHẬP / ĐĂNG KÝ ---
function AuthScreen() {
  const [isLoginMode, setIsLoginMode] = useState(true);
  const [authMethod, setAuthMethod] = useState("email"); // "email" | "phone"
  const [step, setStep] = useState("form"); // "form" -> "otp" -> "username"
  const [loginId, setLoginId] = useState(""); // dùng khi đăng nhập: email hoặc username hoặc sđt
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [username, setUsername] = useState("");
  const [pendingUser, setPendingUser] = useState(null); // user vừa tạo, chờ đặt username
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
<<<<<<< HEAD
  const [notice, setNotice] = useState(""); // thông báo thành công (xanh), tách riêng với lỗi (đỏ)
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [capsLockOn, setCapsLockOn] = useState(false);
  const [resetId, setResetId] = useState(""); // email/username dùng cho luồng quên mật khẩu
  const [resetCooldown, setResetCooldown] = useState(0); // giây chờ giữa 2 lần gửi email đặt lại mật khẩu
  const confirmationResultRef = useRef(null);
  const recaptchaRef = useRef(null);

  // Đếm ngược thời gian chờ gửi lại email đặt lại mật khẩu
  useEffect(() => {
    if (resetCooldown <= 0) return;
    const t = setTimeout(() => setResetCooldown((s) => Math.max(0, s - 1)), 1000);
    return () => clearTimeout(t);
  }, [resetCooldown]);

=======
  const [loading, setLoading] = useState(false);
  const confirmationResultRef = useRef(null);
  const recaptchaRef = useRef(null);

>>>>>>> db61ebddcc0367505d9b208cf01cdd45017a13e1
  const normalizeGmail = (value) => {
    const input = value.trim().toLowerCase();
    if (/^\d{9,15}$/.test(input)) return `${input}@gmail.com`;
    if (!input.includes("@")) return `${input}@gmail.com`;
    return input;
  };

    const getPasswordChecks = (value) => ({
    length: value.length >= 8,
    lower: /[a-z]/.test(value),
    upper: /[A-Z]/.test(value),
    digit: /\d/.test(value),
    special: /[^A-Za-z0-9]/.test(value),
  });

  const isStrongPassword = (value) => {
    const c = getPasswordChecks(value);
    return c.length && c.lower && c.upper && c.digit && c.special;
  };

  const getPasswordStrength = (value) => {
    if (!value) return { score: 0, label: "", color: "" };
    const c = getPasswordChecks(value);
    const score = [c.length, c.lower, c.upper, c.digit, c.special].filter(Boolean).length;
    if (score <= 2) return { score, label: "Yếu", color: "#e53935" };
    if (score <= 4) return { score, label: "Trung bình", color: "#fb8c00" };
    return { score, label: "Mạnh", color: "#43a047" };
  };

    const usernameRegex = /^[a-zA-Z0-9_]{3,20}$/;

  const isUsernameTaken = async (name) => {
    const snap = await getDoc(doc(db, "usernames", name.toLowerCase()));
    return snap.exists();
  };

  const saveUsername = async (user, name) => {
    await setDoc(doc(db, "usernames", name.toLowerCase()), { uid: user.uid, email: user.email || null });
    await updateProfile(user, { displayName: name });
  };

  const resolveLoginEmail = async (id) => {
    const trimmed = id.trim();
    if (trimmed.includes("@")) return normalizeGmail(trimmed);
    if (/^\d{9,15}$/.test(trimmed)) return null; // đăng nhập bằng SĐT xử lý riêng, không quy về email
    const snap = await getDoc(doc(db, "usernames", trimmed.toLowerCase()));
    if (!snap.exists()) throw { code: "auth/invalid-credential" };
    return snap.data().email;
  };

<<<<<<< HEAD
  // --- QUÊN MẬT KHẨU: gửi email đặt lại mật khẩu qua Firebase ---
  // Trả lời chung chung ("nếu tài khoản tồn tại...") để không lộ email nào đã đăng ký hay chưa.
  const handleSendPasswordReset = async () => {
    const id = resetId.trim() || loginId.trim();
    setError("");
    setNotice("");
    if (!id) return setError("Hãy nhập email hoặc username của bạn trước nhé.");
    if (/^\d{9,15}$/.test(id)) {
      return setError("Tài khoản đăng nhập bằng số điện thoại không đặt lại mật khẩu qua email được. Hãy dùng nút “Nhận mã OTP” để đăng nhập lại.");
    }
    if (id.includes("@") && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(id)) {
      return setError("Địa chỉ email không hợp lệ. Hãy kiểm tra lại nhé.");
    }
    if (resetCooldown > 0) return;
    setLoading(true);
    try {
      let targetEmail = null;
      try {
        targetEmail = await resolveLoginEmail(id);
      } catch {
        targetEmail = null; // username không tồn tại -> vẫn báo chung ở dưới
      }
      if (targetEmail) {
        await sendPasswordResetEmail(auth, targetEmail);
      }
      setNotice("📩 Nếu tài khoản này tồn tại, email đặt lại mật khẩu đã được gửi. Kiểm tra cả mục Spam và làm theo link trong email nhé.");
      setResetCooldown(60);
    } catch (err) {
      console.error(err);
      // user-not-found/invalid-email vẫn giữ thông báo chung để không lộ thông tin tài khoản
      if (err?.code === "auth/too-many-requests" || err?.code === "auth/network-request-failed") {
        setError(getAuthErrorMessage(err));
      } else {
        setNotice("📩 Nếu tài khoản này tồn tại, email đặt lại mật khẩu đã được gửi. Kiểm tra cả mục Spam và làm theo link trong email nhé.");
        setResetCooldown(60);
      }
    } finally {
      setLoading(false);
    }
  };

=======
>>>>>>> db61ebddcc0367505d9b208cf01cdd45017a13e1
    const handleSubmit = async (e) => {
    e.preventDefault();
    playSound("click");
    setError("");
<<<<<<< HEAD
    setNotice("");
=======
>>>>>>> db61ebddcc0367505d9b208cf01cdd45017a13e1
    setLoading(true);

    try {
      if (isLoginMode) {
        const resolvedEmail = await resolveLoginEmail(loginId);
        if (!resolvedEmail) { setLoading(false); return setError("Đăng nhập bằng SĐT: dùng nút 'Nhận mã OTP' bên dưới."); }
        const userCredential = await signInWithEmailAndPassword(auth, resolvedEmail, password);
        if (!userCredential.user.emailVerified) {
          window.__skipAuthGuard = true;
          setEmail(resolvedEmail);
          setPendingUser(userCredential.user);
          setPendingIsLogin(true);
          setStep("waiting");
          try {
            await sendEmailVerification(userCredential.user);
          } catch (e) { /* để người dùng tự bấm nút gửi lại */ }
          setLoading(false);
          return;
        }
      } else {
        // Đăng ký bằng email — giữ nguyên logic cũ, sau khi tạo xong chuyển sang bước đặt username
        const normalizedEmail = normalizeGmail(email);
        if (!/^[a-z0-9][a-z0-9.\-_]{2,63}@gmail\.com$/.test(normalizedEmail)) {
          setLoading(false);
          return setError("Vui lòng nhập Gmail hợp lệ.");
        }
        if (!isStrongPassword(password)) { setLoading(false); return setError("Mật khẩu chưa đủ mạnh."); }
        if (password !== confirmPassword) { setLoading(false); return setError("Mật khẩu xác nhận không khớp."); }

        window.__skipAuthGuard = true;
        const userCredential = await createUserWithEmailAndPassword(auth, normalizedEmail, password);
        await sendEmailVerification(userCredential.user);
        setPendingUser(userCredential.user);
        setPendingIsLogin(false); 
        setStep("waiting"); // 👈 chờ người dùng bấm link trong Gmail, chưa cho vào bước username
      }
    } catch (err) {
      console.error(err);
<<<<<<< HEAD
      setError(getAuthErrorMessage(err));
=======
      if (err.code === 'auth/email-already-in-use') setError("Email này đã được sử dụng!");
      else if (err.code === 'auth/invalid-credential') setError("Sai thông tin đăng nhập!");
      else setError(err.message || "Có lỗi xảy ra, vui lòng thử lại!");
>>>>>>> db61ebddcc0367505d9b208cf01cdd45017a13e1
    } finally {
      setLoading(false);
    }
  };

    const [checkingVerify, setCheckingVerify] = useState(false);
    const [pendingIsLogin, setPendingIsLogin] = useState(false); 

  const checkEmailVerified = async () => {
    if (!pendingUser) return;
    setCheckingVerify(true);
    try {
      await pendingUser.reload(); // bắt buộc phải reload() thì SDK mới cập nhật emailVerified mới nhất
      if (pendingUser.emailVerified) {
        if (pendingIsLogin) {
          window.__skipAuthGuard = false;
          setPendingUser(null);
          setPendingIsLogin(false);
          setStep("form");
          setIsLoginMode(true);
          setPassword("");
          await signOut(auth);
<<<<<<< HEAD
          setError(""); setNotice("✅ Email đã xác thực thành công! Hãy đăng nhập lại.");
=======
          setError("✅ Email đã xác thực thành công! Hãy đăng nhập lại.");
>>>>>>> db61ebddcc0367505d9b208cf01cdd45017a13e1
        } else {
          setStep("username");
        }
      } else {
        setError("Chưa xác nhận. Hãy mở Gmail và bấm vào link xác thực trước.");
      }
    } catch (err) {
      setError("Không kiểm tra được trạng thái, thử lại.");
    } finally {
      setCheckingVerify(false);
    }
  };

  const handleResendVerification = async () => {
    if (!pendingUser) return;
    setError("");
    try {
      await sendEmailVerification(pendingUser);
      setError("Đã gửi lại link xác thực. Kiểm tra hộp thư (kể cả mục Spam).");
    } catch (err) {
      setError("Gửi lại link thất bại, thử lại sau.");
    }
  };

  // Tự động dò mỗi 3 giây trong lúc đang ở bước "waiting", không cần người dùng tự bấm
  useEffect(() => {
    if (step !== "waiting" || !pendingUser) return;
    const interval = setInterval(async () => {
      try {
        await pendingUser.reload();
        if (pendingUser.emailVerified) {
          clearInterval(interval);
          if (pendingIsLogin) {
            window.__skipAuthGuard = false;
            setPendingUser(null);
            setPendingIsLogin(false);
            setStep("form");
            setIsLoginMode(true);
            setPassword("");
            await signOut(auth);
<<<<<<< HEAD
            setError(""); setNotice("✅ Email đã xác thực thành công! Hãy đăng nhập lại.");
=======
            setError("✅ Email đã xác thực thành công! Hãy đăng nhập lại.");
>>>>>>> db61ebddcc0367505d9b208cf01cdd45017a13e1
          } else {
            setStep("username");
          }
        }
      } catch { /* bỏ qua lỗi mạng tạm thời, thử lại lần sau */ }
    }, 3000);
    return () => clearInterval(interval);
  }, [step, pendingUser]);

    const setupRecaptcha = () => {
    if (!window.recaptchaVerifier) {
      window.recaptchaVerifier = new RecaptchaVerifier(auth, recaptchaRef.current, { size: "invisible" });
    }
    return window.recaptchaVerifier;
  };

    const handleSendOtp = async () => {
<<<<<<< HEAD
    setError(""); setNotice("");
    const digits = phone.replace(/\D/g, "");
    if (digits.length < 9 || digits.length > 11) {
      return setError("Số điện thoại chưa đúng. Hãy nhập số Việt Nam 10 số, ví dụ 0987654321.");
    }
    setLoading(true);
    try {
      const phoneE164 = phone.trim().startsWith("+") ? phone.trim() : `+84${digits.replace(/^0/, "")}`;
      const verifier = setupRecaptcha();
      await verifier.render(); // đảm bảo recaptcha render xong trước khi gửi OTP
      confirmationResultRef.current = await signInWithPhoneNumber(auth, phoneE164, verifier);
      setStep("otp");
      setNotice("📩 Đã gửi mã OTP. Kiểm tra tin nhắn SMS rồi nhập mã ở ô bên dưới nhé.");
    } catch (err) {
      console.error("OTP ERROR:", err.code, err.message);
      setError(getAuthErrorMessage(err));
=======
    setError(""); setLoading(true);
    try {
      const phoneE164 = phone.startsWith("+") ? phone.trim() : `+84${phone.replace(/^0/, "").trim()}`;
      const verifier = setupRecaptcha();
      await verifier.render(); // 👈 đảm bảo recaptcha render xong trước khi gửi OTP
      confirmationResultRef.current = await signInWithPhoneNumber(auth, phoneE164, verifier);
      setStep("otp");
    } catch (err) {
      console.error("OTP ERROR:", err.code, err.message);
      setError(`Lỗi: ${err.code || err.message}`); // 👈 hiện mã lỗi thật lên UI luôn
>>>>>>> db61ebddcc0367505d9b208cf01cdd45017a13e1
    } finally { setLoading(false); }
  };

  const handleVerifyOtp = async () => {
<<<<<<< HEAD
    setError(""); setNotice("");
    if (!/^\d{6}$/.test(otp.trim())) return setError("Mã OTP gồm 6 chữ số. Hãy nhập lại mã trong tin nhắn nhé.");
    setLoading(true);
=======
    setError(""); setLoading(true);
>>>>>>> db61ebddcc0367505d9b208cf01cdd45017a13e1
    try {
      const result = await confirmationResultRef.current.confirm(otp);
      setPendingUser(result.user);
      setStep("username"); // đăng ký mới -> bắt đặt username
    } catch (err) {
      setError("Mã OTP không đúng hoặc đã hết hạn.");
    } finally { setLoading(false); }
  };

  const handleConfirmUsername = async () => {
    setError(""); setLoading(true);
    try {
      const name = username.trim();
      if (!usernameRegex.test(name)) { setLoading(false); return setError("Username 3-20 ký tự, chỉ gồm chữ, số, gạch dưới."); }
      if (await isUsernameTaken(name)) { setLoading(false); return setError("Username đã có người dùng."); }

      await saveUsername(pendingUser, name);
      await setDoc(doc(db, "users", pendingUser.uid), {
        username: name,
        vocab: { correct: 0, total: 0, learnedWords: [] },
        collocation: { correct: 0, total: 0, learnedWords: [] },
        grammar: { correct: 0, total: 0, learnedWords: [] }
      });

      window.__skipAuthGuard = false;
      if (authMethod === "email") {
<<<<<<< HEAD
        // Tới được bước này nghĩa là email ĐÃ xác thực xong, chỉ cần đăng nhập lại là vào học được.
        await signOut(auth);
        setNotice("✅ Tài khoản đã được tạo và xác thực thành công! Hãy đăng nhập lại để vào học ngay.");
        setIsLoginMode(true);
        setStep("form");
        setPassword("");
        setConfirmPassword("");
=======
        await signOut(auth);
        setError("Đã tạo tài khoản. Hãy mở Gmail và bấm link xác thực trước khi đăng nhập.");
        setIsLoginMode(true);
        setStep("form");
>>>>>>> db61ebddcc0367505d9b208cf01cdd45017a13e1
      }
      // Với SĐT: đã signInWithPhoneNumber xác thực xong nên user đã đăng nhập luôn, không cần làm gì thêm.
    }catch (err) {
      window.__skipAuthGuard = false;
      console.error("USERNAME SAVE ERROR:", err.code, err.message);
<<<<<<< HEAD
      setError(getAuthErrorMessage(err));
=======
      setError(`Lỗi: ${err.code || err.message}`);
>>>>>>> db61ebddcc0367505d9b208cf01cdd45017a13e1
    } finally { setLoading(false); }
  };

  return (
    <div className="auth-shell">
      <div className="auth-panel">
        <section className="auth-intro">
          <div className="auth-brand-mark"><img src="/logo_4.png" alt="TOEIC Master" /></div>
          <div className="auth-kicker">YOUR DAILY SCOREBOARD</div>
          <h1>Vocab Master</h1>
          <p>Luyện thi thông minh, từng từ vựng và từng điểm số đều có dấu ấn của bạn.</p>
          <div className="auth-promise">
            <span>01</span><div><strong>Học có chiến lược</strong><small>Từ vựng, collocation và ngữ pháp trong một nơi.</small></div>
          </div>
          <div className="auth-promise">
            <span>02</span><div><strong>Tiến bộ có thể nhìn thấy</strong><small>Lưu lại hành trình và chinh phục mục tiêu mỗi ngày.</small></div>
          </div>
        </section>

                <section className="auth-form-wrap">
          <div className="auth-form-heading">
            <div className="auth-eyebrow">WELCOME BACK</div>
<<<<<<< HEAD
            <h2>{step === "reset" ? "Đặt lại mật khẩu" : isLoginMode ? "Chào mừng bạn trở lại" : "Bắt đầu hành trình mới"}</h2>
          </div>
          {error && <div className="auth-error" role="alert">{error}</div>}
          {notice && <div className="auth-notice" role="status">{notice}</div>}
=======
            <h2>{isLoginMode ? "Chào mừng bạn trở lại" : "Bắt đầu hành trình mới"}</h2>
          </div>
          {error && <div className="auth-error" role="alert">{error}</div>}
>>>>>>> db61ebddcc0367505d9b208cf01cdd45017a13e1

          {!isLoginMode && step === "form" && (
            <div className="auth-method-tabs">
              <button type="button" className={authMethod === "email" ? "active" : ""} onClick={() => setAuthMethod("email")}>Email</button>
              <button type="button" className={authMethod === "phone" ? "active" : ""} onClick={() => setAuthMethod("phone")}>Số điện thoại</button>
            </div>
          )}

          {step === "form" && (isLoginMode || authMethod === "email") && (
            <form onSubmit={handleSubmit} className="auth-form">
              <label>{isLoginMode ? "Email / Username" : "Gmail"}
<<<<<<< HEAD
                <input type="text" required autoFocus autoComplete={isLoginMode ? "username" : "email"} inputMode={isLoginMode ? undefined : "email"} value={isLoginMode ? loginId : email}
                  onChange={(e) => isLoginMode ? setLoginId(e.target.value) : setEmail(e.target.value)} />
              </label>
                            <label>Mật khẩu
                <span className="password-wrap">
                  <input type={showPassword ? "text" : "password"} required placeholder={isLoginMode ? "Mật khẩu của bạn" : "8 ký tự, gồm hoa, thường, số và ký tự đặc biệt"} value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    onKeyUp={(e) => setCapsLockOn(!!e.getModifierState?.("CapsLock"))}
                    onKeyDown={(e) => setCapsLockOn(!!e.getModifierState?.("CapsLock"))}
                    autoComplete={isLoginMode ? "current-password" : "new-password"} key={isLoginMode ? "login-pass" : "register-pass"} />
                  <button type="button" className="password-toggle" aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"} onClick={() => setShowPassword((v) => !v)}>
                    {showPassword ? "Ẩn" : "Hiện"}
                  </button>
                </span>
              </label>
              {capsLockOn && password && <div className="caps-warning">⌨️ Phím Caps Lock đang bật — mật khẩu có thể đang nhập sai chữ hoa/thường.</div>}
=======
                <input type="text" value={isLoginMode ? loginId : email}
                  onChange={(e) => isLoginMode ? setLoginId(e.target.value) : setEmail(e.target.value)} />
              </label>
                            <label>Mật khẩu
                <input type="password" placeholder={isLoginMode ? "Mật khẩu của bạn" : "8 ký tự, gồm hoa, thường, số và ký tự đặc biệt"} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={isLoginMode ? "current-password" : "new-password"} key={isLoginMode ? "login-pass" : "register-pass"} />
              </label>
>>>>>>> db61ebddcc0367505d9b208cf01cdd45017a13e1
              {!isLoginMode && password && (() => {
                const checks = getPasswordChecks(password);
                const strength = getPasswordStrength(password);
                return (
                  <div className="password-strength">
                    <div className="strength-bar">
                      <div className="strength-fill" style={{ width: `${(strength.score / 5) * 100}%`, background: strength.color }} />
                    </div>
                    <div className="strength-label" style={{ color: strength.color }}>{strength.label}</div>
                    <ul className="strength-checklist">
                      <li className={checks.length ? "ok" : ""}>{checks.length ? "✅" : "⬜"} Tối thiểu 8 ký tự</li>
                      <li className={checks.upper ? "ok" : ""}>{checks.upper ? "✅" : "⬜"} Có chữ hoa</li>
                      <li className={checks.lower ? "ok" : ""}>{checks.lower ? "✅" : "⬜"} Có chữ thường</li>
                      <li className={checks.digit ? "ok" : ""}>{checks.digit ? "✅" : "⬜"} Có chữ số</li>
                      <li className={checks.special ? "ok" : ""}>{checks.special ? "✅" : "⬜"} Có ký tự đặc biệt</li>
                    </ul>
                  </div>
                );
              })()}
              {!isLoginMode && <label>Nhập lại mật khẩu
<<<<<<< HEAD
                <input type={showPassword ? "text" : "password"} required value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} autoComplete="new-password" />
=======
                <input type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} />
>>>>>>> db61ebddcc0367505d9b208cf01cdd45017a13e1
              </label>}
              <button type="submit" disabled={loading} className="auth-submit">
                {loading ? "⏳ Đang xử lý..." : (isLoginMode ? "🚀 Vào học ngay" : "✅ Tạo tài khoản")}
              </button>
<<<<<<< HEAD
              {isLoginMode && (
                <div className="auth-forgot-row">
                  <button type="button" className="auth-resend" onClick={() => { playSound("click"); setError(""); setNotice(""); setResetId(loginId); setStep("reset"); }}>
                    Quên mật khẩu?
                  </button>
                </div>
              )}
            </form>
          )}

          {step === "reset" && (
            <div className="auth-form">
              <p className="auth-hint">Nhập email hoặc username đã đăng ký. Hệ thống sẽ gửi link đặt lại mật khẩu vào email của bạn.</p>
              <label>Email / Username
                <input type="text" required autoFocus autoComplete="username" value={resetId} onChange={(e) => setResetId(e.target.value)} placeholder="vidu@gmail.com" />
              </label>
              <button type="button" disabled={loading || resetCooldown > 0} className="auth-submit" onClick={handleSendPasswordReset}>
                {loading ? "⏳ Đang gửi..." : resetCooldown > 0 ? `Gửi lại sau ${resetCooldown}s` : "📩 Gửi email đặt lại mật khẩu"}
              </button>
              <button type="button" className="auth-resend" onClick={() => { setStep("form"); setError(""); setNotice(""); }}>
                ← Quay lại đăng nhập
              </button>
            </div>
          )}

          {!isLoginMode && step === "form" && authMethod === "phone" && (
            <div className="auth-form">
              <label>Số điện thoại
                <input type="tel" required autoFocus autoComplete="tel" inputMode="tel" placeholder="0987654321" value={phone} onChange={(e) => setPhone(e.target.value)} />
=======
            </form>
          )}

          {!isLoginMode && step === "form" && authMethod === "phone" && (
            <div className="auth-form">
              <label>Số điện thoại
                <input type="tel" placeholder="0987654321" value={phone} onChange={(e) => setPhone(e.target.value)} />
>>>>>>> db61ebddcc0367505d9b208cf01cdd45017a13e1
              </label>
              <div ref={recaptchaRef} />
              <button type="button" disabled={loading} className="auth-submit" onClick={handleSendOtp}>
                {loading ? "⏳ Đang gửi..." : "📩 Nhận mã OTP"}
              </button>
            </div>
          )}

          {step === "otp" && (
            <div className="auth-form">
              <label>Nhập mã OTP
<<<<<<< HEAD
                <input type="text" required autoFocus autoComplete="one-time-code" inputMode="numeric" maxLength={6} placeholder="6 chữ số trong SMS" value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))} />
=======
                <input type="text" value={otp} onChange={(e) => setOtp(e.target.value)} />
>>>>>>> db61ebddcc0367505d9b208cf01cdd45017a13e1
              </label>
              <button type="button" disabled={loading} className="auth-submit" onClick={handleVerifyOtp}>
                {loading ? "⏳ Đang xác minh..." : "Xác nhận mã"}
              </button>
            </div>
          )}

                    {step === "waiting" && (
            <div className="auth-form">
              <div className="waiting-box">
                <div className="waiting-spinner" />
<<<<<<< HEAD
                <p>Đã gửi link xác thực đến <strong>{pendingUser?.email || email}</strong>.</p>
=======
                <p>Đã gửi link xác thực đến <strong>{email}</strong>.</p>
>>>>>>> db61ebddcc0367505d9b208cf01cdd45017a13e1
                <p>Mở Gmail và bấm vào link để tiếp tục.</p>
              </div>
              <button type="button" disabled={checkingVerify} className="auth-submit" onClick={checkEmailVerified}>
                {checkingVerify ? "⏳ Đang kiểm tra..." : "🔄 Tôi đã xác nhận, kiểm tra lại"}
              </button>
              <button type="button" className="auth-resend" onClick={handleResendVerification}>
                Gửi lại email xác thực
              </button>
            </div>
          )}

          {step === "username" && (
            <div className="auth-form">
              <label>Chọn username (dùng để đăng nhập & hiển thị hồ sơ)
<<<<<<< HEAD
                <input type="text" required autoFocus autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} placeholder="3-20 ký tự: chữ, số, gạch dưới" />
=======
                <input type="text" value={username} onChange={(e) => setUsername(e.target.value)} />
>>>>>>> db61ebddcc0367505d9b208cf01cdd45017a13e1
              </label>
              <button type="button" disabled={loading} className="auth-submit" onClick={handleConfirmUsername}>
                {loading ? "⏳ Đang lưu..." : "Hoàn tất"}
              </button>
            </div>
          )}

          <div className="auth-divider"><span>TOEIC MASTER</span></div>
          <p className="auth-switch">
            {isLoginMode ? "Chưa có tài khoản?" : "Đã có tài khoản?"}
                        <button type="button" onClick={() => {
              setIsLoginMode(!isLoginMode);
              setStep("form");
              setAuthMethod("email");
              setError("");
<<<<<<< HEAD
              setNotice("");
              setShowPassword(false);
              setCapsLockOn(false);
              setResetId("");
              setResetCooldown(0);
=======
>>>>>>> db61ebddcc0367505d9b208cf01cdd45017a13e1
              setEmail("");
              setPassword("");
              setConfirmPassword("");
              setLoginId("");
              setPhone("");
              setOtp("");
              setUsername("");
            }}>
              {isLoginMode ? <span>Đăng ký ngay</span> : <span>Đăng nhập</span>}
            </button>
          </p>
        </section>
      </div>
    </div>
  );
}

// --- COMPONENT: CÀI ĐẶT CHUNG TẤT CẢ CÁC MODE ---
function QuizSettings({ mode, onStart, onBack, customWordsCount = 0, customGrammarNotes = [] }) {
  const modeName = mode === "vocab" ? "Từ Vựng" : mode === "collocation" ? "Collocation" : "Ngữ Pháp (AI)";
  const storageKey = `toeic_${mode}_settings`;
  const primaryColor = mode === "vocab" ? "#4CAF50" : mode === "collocation" ? "#9C27B0" : "#2196F3";

  const [settings, setSettings] = useState(() => {
      const saved = localStorage.getItem(storageKey);
      if (saved) {
          const parsedSettings = JSON.parse(saved);
          
          // ĐÃ FIX: Khóa an toàn, không cho Ngữ pháp dùng Level 0 (Flashcard)
          let diffLevel = parsedSettings.difficultyLevel !== undefined ? parsedSettings.difficultyLevel : 1;
          
          return { ...parsedSettings, difficultyLevel: diffLevel, toeicPart: parsedSettings.toeicPart || "part5", dataSource: parsedSettings.dataSource || "default" }; 
      }
      return { quizLimit: mode === "grammar" ? 5 : 30, timePerQuestion: mode === "grammar" ? 30 : 10, requiredStreak: 3, difficultyLevel: 1, survivalLives: 3, timeAttackSeconds: mode === "grammar" ? 60 : 30, toeicPart: "part5", dataSource: "default", storyMode: false };
    });

  // THÊM: Tính toán min/max tự động cho thanh kéo
  let dynamicMin = mode === "grammar" ? 1 : 5;
  let dynamicMax = mode === "grammar" ? 20 : (settings.difficultyLevel === 0 ? 20 : 100);
  

  // Tự động đẩy giới hạn lên nếu thanh kéo đang nằm ở mức thấp hơn số từ mới
  useEffect(() => {
      if (settings.difficultyLevel <= 2 && settings.quizLimit < dynamicMin) {
          setSettings(prev => ({ ...prev, quizLimit: dynamicMin }));
      }
  }, [dynamicMin, settings.difficultyLevel, settings.quizLimit]);

  const handleStart = () => {
    playSound("click");
    localStorage.setItem(storageKey, JSON.stringify(settings));
    onStart(settings);
  };

  const modeGrad = mode==="vocab" ? "linear-gradient(135deg,#2e7d32,#43a047)" : mode==="collocation" ? "linear-gradient(135deg,#6a1b9a,#8e24aa)" : "linear-gradient(135deg,#1565c0,#1e88e5)";
  const modeIcon = mode==="vocab" ? "🚀" : mode==="collocation" ? "📚" : "🤖";
  const levelColor = settings.difficultyLevel === 0 ? "#9C27B0" : settings.difficultyLevel === 1 ? primaryColor : settings.difficultyLevel === 2 ? "#FF9800" : settings.difficultyLevel === 3 ? "#E91E63" : "#F44336";
  const levelName = settings.difficultyLevel === 0 ? (mode === "grammar" ? "Tự Do ⏳" : "Flashcard 🎴") : settings.difficultyLevel === 1 ? "Cơ Bản" : settings.difficultyLevel === 2 ? "Đa Dạng" : settings.difficultyLevel === 3 ? "Sinh Tồn ❤️" : "Time Attack ⏱️";

  const cardStyle = {
    backgroundColor: "rgba(255,255,255,0.72)",
    backdropFilter: "blur(12px)",
    borderRadius: "14px",
    border: "1px solid rgba(255,255,255,0.9)",
    padding: "14px 16px",
    boxShadow: "0 2px 10px rgba(0,0,0,0.07)",
  };
  const labelStyle = { fontWeight: "700", color: "#374151", fontSize: "13px", display: "block", marginBottom: "10px", letterSpacing: "0.3px" };
  const radioCardBase = { display: "flex", alignItems: "center", gap: "10px", cursor: "pointer", padding: "9px 12px", borderRadius: "10px", border: "2px solid transparent", transition: "all 0.15s", fontSize: "13px", color: "#374151", marginBottom: "6px" };

  return (
    <div style={{ position: "fixed", inset: 0, background: `linear-gradient(135deg, ${mode==="vocab"?"#e8f5e9,#f1f8e9":mode==="collocation"?"#f3e5f5,#ede7f6":"#e3f2fd,#e8eaf6"})`, display: "flex", flexDirection: "column", overflow: "hidden", fontFamily: "inherit" }}>
      
      {/* TOPBAR */}
      <div style={{ background: modeGrad, padding: "0 20px", height: "54px", display: "flex", alignItems: "center", justifyContent: "space-between", flexShrink: 0, boxShadow: "0 2px 16px rgba(0,0,0,0.18)" }}>
        <button onClick={() => { playSound("click"); onBack(); }} style={{ background: "rgba(255,255,255,0.18)", border: "none", color: "white", borderRadius: "10px", padding: "6px 14px", cursor: "pointer", fontWeight: "bold", fontSize: "13px", fontFamily: "inherit" }}>← Trở về</button>
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <span style={{ fontSize: "22px" }}>{modeIcon}</span>
          <span style={{ color: "white", fontWeight: "900", fontSize: "17px" }}>Cài Đặt {modeName}</span>
        </div>
        <button onClick={handleStart} style={{ background: "rgba(255,255,255,0.22)", border: "2px solid rgba(255,255,255,0.5)", color: "white", borderRadius: "10px", padding: "6px 18px", cursor: "pointer", fontWeight: "900", fontSize: "14px", fontFamily: "inherit", letterSpacing: "0.5px" }}>
          🚀 Bắt đầu!
        </button>
      </div>

      {/* BODY — 2 CỘT */}
      <div className="quiz-settings-body" style={{ flex: 1, overflow: "hidden", display: "grid", gridTemplateColumns: "1fr 1fr", gap: "14px", padding: "14px 16px", minHeight: 0 }}>
        
        {/* CỘT TRÁI */}
        <div className="quiz-settings-column" style={{ display: "flex", flexDirection: "column", gap: "12px", overflow: "hidden" }}>

          {/* NGUỒN DỮ LIỆU */}
          {mode === "vocab" && (
            <div style={cardStyle}>
              <span style={labelStyle}>📂 Nguồn dữ liệu</span>
              <label style={{ ...radioCardBase, background: settings.dataSource === "default" ? `${primaryColor}15` : "#f9fafb", border: `2px solid ${settings.dataSource === "default" ? primaryColor : "transparent"}` }}>
                <input type="radio" name="dataSource" value="default" checked={settings.dataSource === "default"} onChange={(e) => setSettings({...settings, dataSource: e.target.value})} style={{ accentColor: primaryColor }} />
                <div><strong style={{ color: primaryColor }}>Default</strong> — Trộn ngẫu nhiên (80% mới, 20% cũ)</div>
              </label>
              <label style={{ ...radioCardBase, background: settings.dataSource === "custom" ? `${primaryColor}15` : "#f9fafb", border: `2px solid ${settings.dataSource === "custom" ? primaryColor : "transparent"}`, marginBottom: 0 }}>
                <input type="radio" name="dataSource" value="custom" checked={settings.dataSource === "custom"} onChange={(e) => setSettings({...settings, dataSource: e.target.value})} style={{ accentColor: primaryColor }} />
                <div><strong style={{ color: primaryColor }}>Sổ Tay</strong> — Ôn lại các từ đã Ghim và Làm sai</div>
              </label>
            </div>
          )}

          {mode === "grammar" && (
            <div style={cardStyle}>
              <span style={labelStyle}>📂 Nguồn ngữ pháp</span>
              <label style={{ ...radioCardBase, background: settings.grammarSource === "default" ? "#e3f2fd" : "#f9fafb", border: `2px solid ${settings.grammarSource === "default" ? "#1565c0" : "transparent"}` }}>
                <input type="radio" name="grammarSource" value="default" checked={settings.grammarSource === "default"} onChange={(e) => setSettings({...settings, grammarSource: e.target.value, selectedNoteId: null})} style={{ accentColor: "#1565c0" }} />
                <div><strong style={{ color: "#1565c0" }}>Default</strong> — AI tạo câu hỏi ngẫu nhiên</div>
              </label>
              <label style={{ ...radioCardBase, background: settings.grammarSource === "custom" ? "#e3f2fd" : "#f9fafb", border: `2px solid ${settings.grammarSource === "custom" ? "#1565c0" : "transparent"}`, marginBottom: settings.grammarSource === "custom" ? "10px" : 0 }}>
                <input type="radio" name="grammarSource" value="custom" checked={settings.grammarSource === "custom"} onChange={(e) => setSettings({...settings, grammarSource: e.target.value})} style={{ accentColor: "#1565c0" }} />
                <div><strong style={{ color: "#1565c0" }}>File Word của tôi</strong> — Ôn có chủ đích</div>
              </label>
              {settings.grammarSource === "custom" && customGrammarNotes.length > 0 && (
                <select value={settings.selectedNoteId || ""} onChange={(e) => setSettings({...settings, selectedNoteId: e.target.value})} style={{ width: "100%", padding: "8px 10px", borderRadius: "8px", border: "1.5px solid #90caf9", fontSize: "13px", fontFamily: "inherit" }}>
                  <option value="">-- Chọn file --</option>
                  {customGrammarNotes.map(note => <option key={note.id} value={note.id}>{note.filename} ({new Date(note.uploadedAt).toLocaleDateString('vi-VN')})</option>)}
                </select>
              )}
              {settings.grammarSource === "custom" && customGrammarNotes.length === 0 && (
                <p style={{ color: "#d32f2f", fontSize: "12px", margin: "4px 0 0 0" }}>Chưa có file. Hãy upload ở Sổ Tay → Ngữ Pháp.</p>
              )}
            </div>
          )}

          {/* LEVEL */}
          <div style={{ ...cardStyle, borderLeft: `4px solid ${levelColor}` }}>

            {/* CHẾ ĐỘ HỌC LEVEL 0 — GIỜ LÀ 1 LUỒNG DUY NHẤT: Quiz -> Song ngữ -> Flashcard -> Bắn từ -> Crossword */}
            {settings.difficultyLevel === 0 && mode === "vocab" && (
              <div style={{ ...cardStyle, marginTop: "12px", borderLeft: `4px solid ${primaryColor}` }}>
                <span style={labelStyle}>🎯 Luồng học Level 0 (tự động chạy đủ 5 bước)</span>
                <div style={{ fontSize: "13px", color: "#555", lineHeight: "1.7" }}>
                  📝 Quiz &nbsp;➡️&nbsp; 📖 Song ngữ &nbsp;➡️&nbsp; 🎴 Flashcard &nbsp;➡️&nbsp; 🔫 Bắn từ &nbsp;➡️&nbsp; 🧩 Crossword
                </div>
                <p style={{ fontSize: "12px", color: "#888", margin: "8px 0 0 0" }}>Cả 5 bước đều dùng chung đúng số từ bạn set bên dưới. Bấm "⭐ Đã thuộc" ở bước Crossword cuối cùng để chuyển từ từ Ô vàng sang Ô xanh.</p>
              </div>
            )}

            <span style={labelStyle}>🔥 Độ khó — <span style={{ color: levelColor, fontWeight: "900" }}>Level {settings.difficultyLevel}: {levelName}</span></span>
            <input type="range" min="0" max="4" step="1" value={settings.difficultyLevel} onChange={(e) => setSettings({...settings, difficultyLevel: parseInt(e.target.value)})} style={{ width: "100%", cursor: "pointer", accentColor: levelColor }} />
            <div style={{ display: "flex", justifyContent: "space-between", marginTop: "6px" }}>
              {["🎴","⭐","🌀","❤️","⏱️"].map((ic, i) => (
                <span key={i} style={{ fontSize: "16px", opacity: settings.difficultyLevel === i ? 1 : 0.3, transition: "opacity 0.2s" }}>{ic}</span>
              ))}
            </div>
          </div>

          {/* LEVEL 4 — TIME ATTACK */}
          {settings.difficultyLevel === 4 && (
            <div style={cardStyle}>
              <span style={labelStyle}>⏱️ Thời gian bắt đầu: <span style={{ color: "#F44336", fontWeight: "900" }}>{settings.timeAttackSeconds}s</span></span>
              <input type="range" min="10" max="120" step="5" value={settings.timeAttackSeconds} onChange={(e) => setSettings({...settings, timeAttackSeconds: parseInt(e.target.value)})} style={{ width: "100%", cursor: "pointer", accentColor: "#F44336" }} />
            </div>
          )}

        </div>

        {/* CỘT PHẢI */}
        <div className="quiz-settings-column" style={{ display: "flex", flexDirection: "column", gap: "12px", overflow: "hidden" }}>

          {/* LEVEL 3 — SINH TỒN */}
          {settings.difficultyLevel === 3 && (
            <>
              {mode !== "grammar" && (
                <div style={cardStyle}>
                  <span style={labelStyle}>🎮 Chế độ chơi</span>
                  <label style={{ ...radioCardBase, background: !settings.blastMode ? "#fce4ec" : "#f9fafb", border: `2px solid ${!settings.blastMode ? "#E91E63" : "transparent"}` }}>
                    <input type="radio" name="blastMode" value="classic" checked={!settings.blastMode} onChange={() => setSettings({...settings, blastMode: false})} style={{ accentColor: "#E91E63" }} />
                    <div><strong style={{ color: "#880e4f" }}>🗡️ Cổ điển</strong> — Trắc nghiệm + gõ từ + Boss</div>
                  </label>
                  <label style={{ ...radioCardBase, background: !!settings.blastMode ? "#fce4ec" : "#f9fafb", border: `2px solid ${!!settings.blastMode ? "#E91E63" : "transparent"}`, marginBottom: 0 }}>
                    <input type="radio" name="blastMode" value="blast" checked={!!settings.blastMode} onChange={() => setSettings({...settings, blastMode: true})} style={{ accentColor: "#E91E63" }} />
                    <div><strong style={{ color: "#880e4f" }}>🔫 Bắn Từ</strong> — Bắn đúng nghĩa từ vựng</div>
                  </label>
                </div>
              )}
              <div style={cardStyle}>
                <span style={labelStyle}>❤️ Số mạng sinh tồn: <span style={{ color: "#E91E63", fontWeight: "900" }}>{settings.survivalLives} mạng</span></span>
                <input type="range" min="1" max="10" step="1" value={settings.survivalLives} onChange={(e) => setSettings({...settings, survivalLives: parseInt(e.target.value)})} style={{ width: "100%", cursor: "pointer", accentColor: "#E91E63" }} />
              </div>
            </>
          )}

          {/* LEVEL 0–2 */}
          {settings.difficultyLevel <= 2 && (
            <>
              {(mode !== "grammar" || (settings.toeicPart !== "part6" && settings.toeicPart !== "part7")) && (
                <div style={cardStyle}>
                  <span style={labelStyle}>📚 Số câu mỗi lượt: <span style={{ color: primaryColor, fontWeight: "900" }}>{settings.quizLimit} câu</span></span>
                  <input type="range" min={dynamicMin} max={dynamicMax} step={mode==="grammar" ? 1 : (mode==="vocab" && settings.dataSource==="custom" ? 1 : 5)} value={settings.quizLimit} onChange={(e) => setSettings({...settings, quizLimit: parseInt(e.target.value)})} style={{ width: "100%", cursor: "pointer", accentColor: primaryColor }} />
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: "11px", color: "#9ca3af", marginTop: "4px" }}><span>{dynamicMin}</span><span>{dynamicMax}</span></div>
                </div>
              )}

              {settings.difficultyLevel !== 0 && (
                <div style={cardStyle}>
                  <span style={labelStyle}>⏱️ Thời gian / câu: <span style={{ color: "#FF9800", fontWeight: "900" }}>{settings.timePerQuestion}s</span></span>
                  <input type="range" min="3" max="60" step="1" value={settings.timePerQuestion} onChange={(e) => setSettings({...settings, timePerQuestion: parseInt(e.target.value)})} style={{ width: "100%", cursor: "pointer", accentColor: "#FF9800" }} />
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: "11px", color: "#9ca3af", marginTop: "4px" }}><span>3s</span><span>60s</span></div>
                </div>
              )}

              {settings.difficultyLevel !== 0 && (
                <div style={cardStyle}>
                  <span style={labelStyle}>🔓 Streak mở khóa nút Quay lại: <span style={{ color: "#2196F3", fontWeight: "900" }}>{settings.requiredStreak} câu</span></span>
                  <input type="range" min="1" max="10" step="1" value={settings.requiredStreak} onChange={(e) => setSettings({...settings, requiredStreak: parseInt(e.target.value)})} style={{ width: "100%", cursor: "pointer", accentColor: "#2196F3" }} />
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

// Thay thế hoàn toàn component BlastGame trong file App.jsx

function BlastGame({ words, onWin, onBack, initialLives = 3 }) {
  const questions = useMemo(() => {
    if (!words || words.length === 0) return [];
    return [...words].sort(() => Math.random() - 0.5);
  }, [words]);
  
  const [qIdx, setQIdx] = useState(0);
  const [targets, setTargets] = useState([]);
  const [shooting, setShooting] = useState(false);
  const [hitIdx, setHitIdx] = useState(null);
  const [missIdx, setMissIdx] = useState(null);
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(initialLives);
  const [gameOver, setGameOver] = useState(false);
  const [blastStreak, setBlastStreak] = useState(0);
  const [showResult, setShowResult] = useState(null);
  const [mousePos, setMousePos] = useState({ x: 50, y: 50 });
  const [questionTimeLeft, setQuestionTimeLeft] = useState(9);
  
  const areaRef = useRef(null);
  const animFrameRef = useRef(null);
  const scoreRef = useRef(0);
  const qIdxRef = useRef(0);
  const targetsRef = useRef([]);
  const currentQRef = useRef(null);
  const isProcessingRef = useRef(false);
  const isGameOverRef = useRef(false);
  const streakRef = useRef(0);
  const spawnIntervalRef = useRef(null);
  const correctWordSpawnedRef = useRef(false);
  const questionTimeoutRef = useRef(null); // ⏱️ Hết giờ cho câu hiện tại
  const questionTimerIntervalRef = useRef(null);

  // Tốc độ cơ bản tăng theo streak (chậm vừa phải)
  const getBaseSpeed = () => {
    const streak = streakRef.current;
    if (streak >= 9) return 0.75;
    if (streak >= 7) return 0.68;
    if (streak >= 5) return 0.6;
    if (streak >= 3) return 0.52;
    return 0.45;
  };

  const cannonDeg = useMemo(() => {
    const dx = mousePos.x - 50;
    const dy = 87 - mousePos.y;
    const angle = Math.atan2(dx, Math.max(dy, 1)) * (180 / Math.PI);
    return Math.min(Math.max(angle, -55), 55);
  }, [mousePos]);

  const handleMouseMove = (e) => {
    if (!areaRef.current) return;
    const rect = areaRef.current.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    setMousePos({ x: Math.min(Math.max(x, 0), 100), y: Math.min(Math.max(y, 0), 100) });
  };

  // Tạo 1 đợt từ - CHỈ 3-5 TỪ (bao gồm 1 từ đúng) - DÀN RA THÀNH HÀNG, BAY QUA BAY LẠI NGANG MÀN HÌNH
  const createWave = (question) => {
    if (!question) return [];
    
    const others = words.filter(w => w.word !== question.word);
    // 2-4 từ sai (tổng 3-5 từ)
    const wrongCount = 2 + Math.floor(Math.random() * 3); // 2, 3, 4
    const wrongs = [...others].sort(() => Math.random() - 0.5).slice(0, wrongCount);
    
    // Tạo từ đúng
    const correctWord = {
      ...question,
      id: Date.now() + Math.random(),
      word: question.word,
      cleanWord: question.cleanWord || question.word,
      isCorrect: true
    };
    
    // Trộn từ đúng vào đám từ sai
    const pool = [...wrongs, correctWord];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    
    const baseSpeed = getBaseSpeed();
    return pool.map((opt, idx) => {
      // Mỗi từ có vận tốc riêng theo cả hai trục và bật lại ở bốn mép.
      const x = 15 + Math.random() * 70;
      const y = 15 + Math.random() * 62;
      const angle = Math.random() * Math.PI * 2;
      const speedVariation = (Math.random() - 0.5) * 0.08;
      let finalSpeed = baseSpeed + speedVariation;
      finalSpeed = Math.min(Math.max(finalSpeed, 0.35), 0.9);
      
      return { 
        ...opt, 
        id: Date.now() + idx + Math.random(),
        x: x, 
        y: y,
        vx: Math.cos(angle) * finalSpeed,
        vy: Math.sin(angle) * finalSpeed,
        word: opt.word,
        cleanWord: opt.cleanWord || opt.word,
        isCorrect: opt.isCorrect || false
      };
    });
  };

  // Spawn đợt từ mới
  const spawnWave = () => {
    if (isGameOverRef.current) return;
    if (!currentQRef.current) return;
    if (correctWordSpawnedRef.current) return; // Đã spawn từ đúng cho câu này rồi
    
    const newWave = createWave(currentQRef.current);
    targetsRef.current = [...targetsRef.current, ...newWave];
    setTargets([...targetsRef.current]);
    correctWordSpawnedRef.current = true;
  };

  // ⏱️ Hết giờ cho câu hiện tại mà chưa bắn trúng từ đúng -> tính là trượt, mất mạng (thay cho "chạm đất là trượt" khi còn rơi dọc)
  const triggerMiss = () => {
    if (isProcessingRef.current || isGameOverRef.current || gameOver) return;
    isProcessingRef.current = true;

    setLives(prev => {
      const newLives = prev - 1;
      if (newLives <= 0) {
        isGameOverRef.current = true;
        setGameOver(true);
        if (spawnIntervalRef.current) clearInterval(spawnIntervalRef.current);
      }
      return newLives;
    });
    setShowResult("miss");
    streakRef.current = 0;
    setBlastStreak(0);
    playSound("wrong");

    if (areaRef.current) {
      areaRef.current.style.transform = "translateX(4px)";
      setTimeout(() => { if (areaRef.current) areaRef.current.style.transform = ""; }, 100);
    }

    setTimeout(() => {
      if (isGameOverRef.current) return;
      const nextIdx = (qIdxRef.current + 1) % questions.length;

      if (nextIdx === 0 && qIdxRef.current === questions.length - 1) {
        if (scoreRef.current >= questions.length - 1) {
          if (spawnIntervalRef.current) clearInterval(spawnIntervalRef.current);
          confetti({ particleCount: 300, spread: 150, origin: { y: 0.5 }, zIndex: 9999 });
          playSound("combo_max");
          onWin();
          return;
        }
      }

      setQIdx(nextIdx);
      setShowResult(null);
      isProcessingRef.current = false;
    }, 800);
  };

  // Reset cho câu hỏi mới
  const resetForNextQuestion = (nextIdx) => {
    if (isGameOverRef.current) return;
    
    const nextQ = questions[nextIdx];
    if (!nextQ) {
      if (scoreRef.current >= questions.length) {
        if (spawnIntervalRef.current) clearInterval(spawnIntervalRef.current);
        confetti({ particleCount: 300, spread: 150, origin: { y: 0.5 }, zIndex: 9999 });
        playSound("combo_max");
        onWin();
      }
      return;
    }
    
    currentQRef.current = nextQ;
    qIdxRef.current = nextIdx;
    correctWordSpawnedRef.current = false;
    
    // Dừng interval cũ
    if (spawnIntervalRef.current) {
      clearInterval(spawnIntervalRef.current);
      spawnIntervalRef.current = null;
    }
    
    // Dừng animation cũ
    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }

    // Hủy bộ đếm giờ của câu trước (nếu có)
    if (questionTimeoutRef.current) {
      clearTimeout(questionTimeoutRef.current);
      questionTimeoutRef.current = null;
    }
    if (questionTimerIntervalRef.current) {
      clearInterval(questionTimerIntervalRef.current);
      questionTimerIntervalRef.current = null;
    }
    
    // Reset targets
    targetsRef.current = [];
    setTargets([]);
    setHitIdx(null);
    setMissIdx(null);
    setShooting(false);
    setShowResult(null);
    isProcessingRef.current = false;
    
    // Spawn đợt từ đầu tiên sau 0.5s
    setTimeout(() => {
      if (!isGameOverRef.current && currentQRef.current && !correctWordSpawnedRef.current) {
        spawnWave();
        // ⏱️ Bắt đầu đếm giờ bay cho câu này - hết giờ mà chưa bắn trúng thì tính trượt
        const baseSpeed = getBaseSpeed();
        const flyDurationMs = Math.round(9000 / (baseSpeed / 0.45)); // streak càng cao, tốc độ càng nhanh -> thời gian càng ngắn
        const countdownSeconds = Math.max(4, Math.ceil(flyDurationMs / 1000));
        setQuestionTimeLeft(countdownSeconds);
        questionTimerIntervalRef.current = setInterval(() => {
          setQuestionTimeLeft(prev => Math.max(0, prev - 1));
        }, 1000);
        questionTimeoutRef.current = setTimeout(() => {
          triggerMiss();
        }, flyDurationMs);
      }
    }, 500);
  };

  useEffect(() => {
    if (questions.length === 0) return;
    if (isGameOverRef.current) return;
    resetForNextQuestion(qIdx);
    
    return () => {
      if (spawnIntervalRef.current) clearInterval(spawnIntervalRef.current);
      if (questionTimeoutRef.current) clearTimeout(questionTimeoutRef.current);
      if (questionTimerIntervalRef.current) clearInterval(questionTimerIntervalRef.current);
    };
  }, [qIdx, questions]);

  // Animation loop — mục tiêu di chuyển tự do theo cả bốn hướng.
  useEffect(() => {
    if (questions.length === 0) return;
    if (gameOver) {
      isGameOverRef.current = true;
      if (spawnIntervalRef.current) clearInterval(spawnIntervalRef.current);
      return;
    }
    
    let frameId = null;
    let lastTime = 0;
    
    const animate = (currentTime) => {
      if (isGameOverRef.current) return;
      
      if (!lastTime) lastTime = currentTime;
      
      if (currentTime - lastTime > 50) {
        lastTime = currentTime;
        
        const updatedTargets = targetsRef.current.map(t => {
          let newX = t.x + t.vx;
          let newY = t.y + t.vy;
          let vx = t.vx;
          let vy = t.vy;
          if (newX <= 8 || newX >= 92) { newX = Math.min(92, Math.max(8, newX)); vx *= -1; }
          if (newY <= 8 || newY >= 78) { newY = Math.min(78, Math.max(8, newY)); vy *= -1; }
          return { ...t, x: newX, y: newY, vx, vy };
        });
        
        targetsRef.current = updatedTargets;
        setTargets([...updatedTargets]);
      }
      
      if (!isGameOverRef.current) {
        frameId = requestAnimationFrame(animate);
      }
    };
    
    frameId = requestAnimationFrame(animate);
    return () => {
      if (frameId) cancelAnimationFrame(frameId);
    };
  }, [gameOver, questions.length, onWin]);

// Trong component BlastGame, tìm hàm handleShoot và sửa phần xử lý khi bắn sai (else case)

const handleShoot = (opt, idx) => {
  if (shooting || showResult || gameOver || isGameOverRef.current) return;
  if (isProcessingRef.current) return;
  if (!currentQRef.current) return;
  if (idx >= targetsRef.current.length) return;
  
  const currentTarget = targetsRef.current[idx];
  if (!currentTarget) return;
  
  isProcessingRef.current = true;
  setShooting(true);
  
  setTimeout(() => {
    if (idx >= targetsRef.current.length) {
      setShooting(false);
      isProcessingRef.current = false;
      return;
    }
    
    const currentTargetStill = targetsRef.current[idx];
    if (!currentTargetStill) {
      setShooting(false);
      isProcessingRef.current = false;
      return;
    }
    
    const isCorrect = currentTargetStill.isCorrect === true;
    
    if (isCorrect) {
      // Bắn trúng rồi -> hủy luôn bộ đếm giờ bay của câu này để tránh báo trượt nhầm
      if (questionTimeoutRef.current) { clearTimeout(questionTimeoutRef.current); questionTimeoutRef.current = null; }
      setHitIdx(idx);
      setShowResult("hit");
      
      const newStreak = streakRef.current + 1;
      if (newStreak === 1) playSound("combo_1");
      else if (newStreak === 2) playSound("combo_2");
      else if (newStreak === 3) playSound("combo_3");
      else if (newStreak === 4) playSound("combo_4");
      else playSound("combo_max");
      
      if (areaRef.current) {
        areaRef.current.style.transform = "translateX(2px)";
        setTimeout(() => { if(areaRef.current) areaRef.current.style.transform = ""; }, 80);
      }
      
      scoreRef.current += 1;
      setScore(scoreRef.current);
      streakRef.current = newStreak;
      setBlastStreak(newStreak);
      
      // Xóa tất cả từ còn lại trên màn hình (kết thúc câu)
      targetsRef.current = [];
      setTargets([]);
      
      // Chuyển câu tiếp theo sau khi bắn trúng
      setTimeout(() => { 
        if (spawnIntervalRef.current) clearInterval(spawnIntervalRef.current);
        
        if (scoreRef.current >= questions.length) {
          confetti({ particleCount: 300, spread: 150, origin: { y: 0.5 }, zIndex: 9999 }); 
          playSound("combo_max"); 
          onWin(); 
          return;
        }
        
        const nextIdx = (qIdxRef.current + 1) % questions.length;
        setQIdx(nextIdx);
        setShooting(false);
        setHitIdx(null);
        setShowResult(null);
        isProcessingRef.current = false;
      }, 400);
    } else {
      // BẮN SAI - TRỪ MẠNG
      setMissIdx(idx);
      setShowResult("miss");
      streakRef.current = 0;
      setBlastStreak(0);
      playSound("wrong");
      
      if (areaRef.current) {
        areaRef.current.style.transform = "translateX(4px)";
        setTimeout(() => { if(areaRef.current) areaRef.current.style.transform = ""; }, 100);
      }
      
      // TRỪ MẠNG KHI BẮN SAI
      setLives(prev => { 
        const newLives = prev - 1;
        if (newLives <= 0) {
          isGameOverRef.current = true;
          setGameOver(true);
          if (spawnIntervalRef.current) clearInterval(spawnIntervalRef.current);
        }
        return newLives;
      });
      
      // Xóa từ bị bắn sai khỏi màn hình
      targetsRef.current = targetsRef.current.filter((_, i) => i !== idx);
      setTargets([...targetsRef.current]);
      
      setTimeout(() => { 
        setShooting(false); 
        setMissIdx(null);
        setShowResult(null);
        isProcessingRef.current = false;
      }, 500);
    }
  }, 100);
};

  const handleRestart = () => {
    if (spawnIntervalRef.current) clearInterval(spawnIntervalRef.current);
    if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    if (questionTimeoutRef.current) clearTimeout(questionTimeoutRef.current);
    if (questionTimerIntervalRef.current) clearInterval(questionTimerIntervalRef.current);
    
    isGameOverRef.current = false;
    isProcessingRef.current = false;
    scoreRef.current = 0;
    qIdxRef.current = 0;
    streakRef.current = 0;
    correctWordSpawnedRef.current = false;
    setQIdx(0);
    setScore(0);
    setLives(initialLives);
    setGameOver(false);
    setShowResult(null);
    setBlastStreak(0);
    setShooting(false);
    setHitIdx(null);
    setMissIdx(null);
    targetsRef.current = [];
    setTargets([]);
    currentQRef.current = null;
  };

  const currentQ = questions[qIdx];
  const vietnameseMeaning = currentQ
    ? (currentQ.meaning ||
        [currentQ.noun_meaning && `(n) ${currentQ.noun_meaning}`,
         currentQ.verb_meaning && `(v) ${currentQ.verb_meaning}`,
         currentQ.adj_meaning && `(adj) ${currentQ.adj_meaning}`]
        .filter(Boolean).join(" / ") || "?")
    : "?";

  const currentSpeed = getBaseSpeed();
  const speedPercent = ((currentSpeed - 0.45) / (0.75 - 0.45)) * 100;

  if (questions.length === 0) {
    return (
      <div style={{ textAlign: "center", padding: "40px" }}>
        <h2>Đang tải câu hỏi...</h2>
      </div>
    );
  }

  return (
    <div 
      style={{ 
        position: "fixed",
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        width: "100vw",
        height: "100vh",
        backgroundColor: "#0a0a2a",
        overflow: "hidden",
        margin: 0,
        padding: "12px",
        boxSizing: "border-box",
        display: "flex",
        flexDirection: "column",
        fontFamily: "inherit",
        zIndex: 1000
      }}
    >
      {/* Header */}
      <div style={{ 
        display: "flex", 
        alignItems: "center", 
        justifyContent: "space-between", 
        marginBottom: "12px",
        padding: "10px 16px",
        background: "linear-gradient(135deg, #1a237e, #283593)",
        borderRadius: "16px",
        boxShadow: "0 4px 15px rgba(0,0,0,0.2)",
        flexShrink: 0
      }}>
        <button 
          onClick={() => {
            if (spawnIntervalRef.current) clearInterval(spawnIntervalRef.current);
            onBack();
          }} 
          style={{ 
            padding: "6px 14px", 
            borderRadius: "10px", 
            border: "none", 
            backgroundColor: "rgba(255,255,255,0.2)", 
            color: "white", 
            cursor: "pointer", 
            fontSize: "13px", 
            fontWeight: "bold",
            fontFamily: "inherit"
          }}
        >
          ← Đổi game
        </button>
        
        <div style={{ display: "flex", gap: "15px", alignItems: "center" }}>
          <div style={{ 
            background: "rgba(255,255,255,0.15)", 
            padding: "4px 14px", 
            borderRadius: "30px"
          }}>
            <span style={{ fontWeight: "bold", color: "#FFD700", fontSize: "16px" }}>🎯 {score}</span>
            <span style={{ color: "white", fontSize: "13px" }}>/{questions.length}</span>
          </div>
          
          <div style={{ 
  display: "flex", 
  alignItems: "center", 
  gap: "4px",
  background: "rgba(0,0,0,0.25)",
  padding: "3px 12px",
  borderRadius: "30px"
}}>
  <span style={{ fontSize: "16px", color: "#FF5252" }}>❤️</span>
  <span style={{ fontSize: "14px", fontWeight: "bold", color: "white" }}>
    {lives}/{initialLives}
  </span>
</div>
          
          {blastStreak >= 2 && (
            <div style={{ 
              background: "linear-gradient(135deg, #FF9800, #FF5722)", 
              padding: "3px 10px", 
              borderRadius: "20px",
              animation: "pulseBlast 0.5s infinite"
            }}>
              <span style={{ fontWeight: "bold", color: "white", fontSize: "12px" }}>🔥 x{blastStreak}</span>
            </div>
          )}
        </div>
      </div>

      {/* Thanh tốc độ */}
      <div style={{ 
        marginBottom: "10px",
        padding: "4px 10px",
        background: "rgba(0,0,0,0.5)",
        borderRadius: "20px",
        display: "flex",
        alignItems: "center",
        gap: "8px",
        flexShrink: 0
      }}>
        <span style={{ fontSize: "11px", color: "#FFD700" }}>⚡ Tốc độ bay:</span>
        <div style={{ flex: 1, height: "5px", backgroundColor: "rgba(255,255,255,0.2)", borderRadius: "3px", overflow: "hidden" }}>
          <div style={{ 
            width: `${speedPercent}%`, 
            height: "100%", 
            background: "linear-gradient(90deg, #FF9800, #F44336)",
            borderRadius: "3px",
            transition: "width 0.3s"
          }} />
        </div>
        <span style={{ fontSize: "10px", color: "#FF9800", fontFamily: "monospace" }}>
          x{(currentSpeed / 0.45).toFixed(1)}
        </span>
        <span style={{
          minWidth: "54px", textAlign: "center", fontSize: "12px", fontWeight: "900",
          color: questionTimeLeft <= 3 ? "#ff5252" : "#80d8ff",
          background: "rgba(0,0,0,0.3)", padding: "3px 7px", borderRadius: "10px"
        }}>
          ⏱ {questionTimeLeft}s
        </span>
      </div>

      {/* Câu hỏi */}
      <div style={{ 
        textAlign: "center", 
        marginBottom: "12px", 
        padding: "12px 16px", 
        background: "linear-gradient(135deg, #0d1b3e 0%, #1a237e 100%)", 
        borderRadius: "16px",
        boxShadow: "0 4px 20px rgba(0,0,0,0.3)",
        border: "1px solid rgba(255,255,255,0.1)",
        flexShrink: 0
      }}>
        <div style={{ 
          fontSize: "10px", 
          letterSpacing: "2px", 
          opacity: 0.7, 
          textTransform: "uppercase", 
          marginBottom: "6px",
          color: "#90caf9"
        }}>🎯 BẮN TỪ CÓ NGHĨA LÀ</div>
        <div style={{ 
          fontSize: "24px", 
          fontWeight: "900", 
          color: "#FFD700",
          textShadow: "0 2px 4px rgba(0,0,0,0.3)"
        }}>
          {vietnameseMeaning}
        </div>
      </div>

      {/* Khu vực game */}
      <div 
        ref={areaRef} 
        onMouseMove={handleMouseMove}
        style={{ 
          position: "relative", 
          flex: 1,
          minHeight: 0,
          background: "linear-gradient(180deg, #0a0a2a 0%, #1a1a4a 40%, #0d2b4e 75%, #0a3d5e 100%)", 
          borderRadius: "20px", 
          overflow: "hidden", 
          border: "2px solid #4a6fa5",
          cursor: "crosshair",
          boxShadow: "0 8px 30px rgba(0,0,0,0.4)",
          transition: "transform 0.05s"
        }}
      >
        {/* Grid lines */}
        <svg style={{ position: "absolute", inset: 0, width: "100%", height: "100%", opacity: 0.06, pointerEvents: "none" }}>
          {Array.from({ length: 11 }, (_, i) => <line key={`v${i}`} x1={`${i*10}%`} y1="0" x2={`${i*10}%`} y2="100%" stroke="#00e5ff" strokeWidth="1"/>)}
          {Array.from({ length: 9 }, (_, i) => <line key={`h${i}`} x1="0" y1={`${i*12.5}%`} x2="100%" y2={`${i*12.5}%`} stroke="#00e5ff" strokeWidth="1"/>)}
        </svg>

        {/* Targets - KHÔNG HIGHLIGHT, TẤT CẢ ĐỀU MÀU XANH */}
        {targets.map((opt, idx) => {
          const isHit = hitIdx === idx;
          const isMiss = missIdx === idx;
          
          return (
            <button 
              key={opt.id} 
              onClick={() => handleShoot(opt, idx)}
              disabled={shooting || !!showResult || gameOver}
              style={{
                position: "absolute",
                left: `${opt.x}%`,
                top: `${Math.min(Math.max(opt.y, -10), 95)}%`,
                transform: "translateX(-50%)",
                padding: "8px 14px",
                borderRadius: "25px",
                fontSize: "14px",
                cursor: "crosshair",
                fontFamily: "inherit",
                whiteSpace: "nowrap",
                maxWidth: "140px",
                overflow: "hidden",
                textOverflow: "ellipsis",
                zIndex: 10,
                border: isHit ? "2px solid #4CAF50" : isMiss ? "2px solid #F44336" : "2px solid rgba(0,188,212,0.5)",
                background: isHit ? "#4CAF50" : isMiss ? "#F44336" : "rgba(13,27,62,0.9)",
                color: isHit || isMiss ? "white" : "#00e5ff",
                boxShadow: isHit ? "0 0 20px #4CAF50" : "0 4px 10px rgba(0,0,0,0.3)",
                opacity: 1,
                transition: "opacity 0.15s",
                pointerEvents: shooting || !!showResult || gameOver ? "none" : "auto",
                textShadow: "0 1px 2px rgba(0,0,0,0.2)",
                fontWeight: "600"
              }}
            >
              {opt.cleanWord || opt.word}
            </button>
          );
        })}

        {/* Ground */}
        <div style={{ 
          position: "absolute", 
          bottom: 0, 
          left: 0, 
          right: 0, 
          height: "40px", 
          background: "linear-gradient(180deg, rgba(1,87,155,0.6) 0%, rgba(1,87,155,0.95) 100%)", 
          borderTop: "2px solid rgba(0,188,212,0.5)",
          zIndex: 12 
        }}/>

        {/* Cannon */}
        <div style={{ 
          position: "absolute", 
          bottom: "6px", 
          left: "50%", 
          transform: "translateX(-50%)", 
          display: "flex", 
          flexDirection: "column", 
          alignItems: "center", 
          zIndex: 15 
        }}>
          <div style={{ 
            width: "14px", 
            height: "30px", 
            background: "linear-gradient(135deg, #00bcd4, #0288d1)", 
            borderRadius: "8px 8px 4px 4px", 
            transform: `rotate(${cannonDeg}deg)`, 
            transformOrigin: "bottom center", 
            boxShadow: "0 0 12px rgba(0,188,212,0.6)",
            transition: "transform 0.03s linear"
          }}/>
          <div style={{ 
            width: "35px", 
            height: "18px", 
            background: "linear-gradient(135deg, #0288d1, #01579b)", 
            borderRadius: "8px", 
            marginTop: "-4px", 
            boxShadow: "0 2px 8px rgba(0,0,0,0.3)",
            border: "1px solid #4fc3f7"
          }}/>
        </div>

        {/* Crosshair */}
        <div style={{
          position: "absolute",
          left: `${mousePos.x}%`,
          top: `${mousePos.y}%`,
          width: "18px",
          height: "18px",
          transform: "translate(-50%, -50%)",
          pointerEvents: "none",
          zIndex: 20
        }}>
          <div style={{
            position: "absolute",
            top: "50%",
            left: "50%",
            width: "10px",
            height: "10px",
            transform: "translate(-50%, -50%)",
            borderRadius: "50%",
            border: "2px solid #00e5ff",
            boxShadow: "0 0 8px #00e5ff"
          }}/>
          <div style={{
            position: "absolute",
            top: "50%",
            left: 0,
            right: 0,
            height: "1.5px",
            background: "#00e5ff",
            transform: "translateY(-50%)",
            opacity: 0.5
          }}/>
          <div style={{
            position: "absolute",
            top: 0,
            bottom: 0,
            left: "50%",
            width: "1.5px",
            background: "#00e5ff",
            transform: "translateX(-50%)",
            opacity: 0.5
          }}/>
        </div>

        {/* Result overlay */}
        {showResult && (
          <div style={{ 
            position: "absolute", 
            inset: 0, 
            display: "flex", 
            alignItems: "center", 
            justifyContent: "center", 
            backgroundColor: showResult === "hit" ? "rgba(76,175,80,0.15)" : "rgba(244,67,54,0.15)", 
            zIndex: 30, 
            pointerEvents: "none"
          }}>
            <span style={{ 
              fontSize: "50px", 
              animation: "popResult 0.25s ease-out",
              filter: "drop-shadow(0 4px 8px rgba(0,0,0,0.3))"
            }}>
              {showResult === "hit" ? "💥" : "❌"}
            </span>
          </div>
        )}

        {/* Game Over */}
        {gameOver && (
          <div style={{ 
            position: "absolute", 
            inset: 0, 
            backgroundColor: "rgba(0,0,0,0.88)", 
            display: "flex", 
            flexDirection: "column", 
            alignItems: "center", 
            justifyContent: "center", 
            zIndex: 40, 
            borderRadius: "18px"
          }}>
            <div style={{ fontSize: "50px", marginBottom: "6px" }}>💀</div>
            <h3 style={{ color: "white", margin: "6px 0 3px", fontSize: "24px", fontWeight: "bold" }}>GAME OVER</h3>
            <p style={{ color: "#aaa", marginBottom: "20px", fontSize: "13px" }}>
              Bạn đã bắn đúng <strong style={{ color: "#FFD700", fontSize: "18px" }}>{score}</strong>/{questions.length} từ
            </p>
            <div style={{ display: "flex", gap: "12px" }}>
              <button onClick={() => {
                if (spawnIntervalRef.current) clearInterval(spawnIntervalRef.current);
                onBack();
              }} style={{ padding: "10px 20px", background: "#555", color: "white", border: "none", borderRadius: "12px", cursor: "pointer", fontWeight: "bold", fontSize: "13px" }}>← Đổi game</button>
              <button onClick={handleRestart} style={{ padding: "10px 20px", background: "linear-gradient(135deg, #E91E63, #c2185b)", color: "white", border: "none", borderRadius: "12px", cursor: "pointer", fontWeight: "bold", fontSize: "13px" }}>🔄 Chơi lại</button>
            </div>
          </div>
        )}
      </div>
      
      <p style={{ 
        textAlign: "center", 
        color: "#888", 
        fontSize: "11px", 
        marginTop: "10px",
        marginBottom: 0,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        gap: "15px",
        flexShrink: 0
      }}>
        <span>🖱️ Di chuột để ngắm</span>
        <span>💥 Click vào từ để bắn</span>
        <span style={{ color: "#FF9800" }}>⚡ Streak càng cao, từ rơi càng nhanh!</span>
      </p>

      <style>{`
        @keyframes pulseBlast {
          0%, 100% { transform: scale(1); }
          50% { transform: scale(1.08); }
        }
        @keyframes popResult {
          0% { transform: scale(0); opacity: 0; }
          70% { transform: scale(1.2); }
          100% { transform: scale(1); opacity: 1; }
        }
        body {
          overflow: hidden !important;
        }
      `}</style>
    </div>
  );
}

// --- COMPONENT: WRAPPER LOAD DATA CHO BẮN TỪ Ở LEVEL 3 ---
function BlastGameScreen({ mode, onBack, settings, stats }) {
  const [words, setWords] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const SHEET_ID = "1nAdOxZBZ3-Bawh3Ks54KaIYLPgGZfTuchebwbCYW8dU";
        const SHEET_NAME = mode === "vocab" ? "Vocab" : "Collocation";
        const url = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:json&headers=1&sheet=${SHEET_NAME}`;
        const response = await fetch(url);
        const text = await response.text();
        const jsonString = text.substring(text.indexOf("{"), text.lastIndexOf("}") + 1);
        const result = JSON.parse(jsonString);
        const headers = result.table.cols.map(col => col.label ? col.label.toLowerCase().trim() : "");
        let fullData = result.table.rows.map(row => {
          let obj = {};
          headers.forEach((header, index) => {
            obj[header] = (row.c[index] && row.c[index].v) ? row.c[index].v.toString() : "";
          });
          return obj;
        });
        const personalDictionary = stats?.addedWordsObj || [];
        if (personalDictionary.length > 0) {
          const existingWords = new Set(fullData.map(item => item.word.toLowerCase()));
          const uniqueAiWords = personalDictionary.filter(item => !existingWords.has(item.word.toLowerCase()));
          fullData = [...fullData, ...uniqueAiWords];
        }
        let sourceData = fullData;
        if (settings.dataSource === "custom") {
          const customWordSet = new Set([...(stats?.savedWords||[]), ...(stats?.wrongWords||[]), ...(stats?.masteredWords||[])].map(w => w.toLowerCase().trim()));
          sourceData = fullData.filter(item => item.word && customWordSet.has(item.word.toLowerCase().trim()));
        }
        const shuffled = shuffleArray(sourceData).slice(0, 30);
        setWords(shuffled.filter(item => item.word));
      } catch (e) { console.error("Lỗi load BlastGame:", e); }
      setLoading(false);
    };
    load();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (loading) return (
    <div className="container" style={{ textAlign: "center", paddingTop: "80px" }}>
      <div style={{ fontSize: "48px", marginBottom: "16px" }}>🔫</div>
      <h2 style={{ color: "#880e4f" }}>Đang tải đạn dược...</h2>
      <p style={{ color: "#aaa" }}>Chuẩn bị chiến trường bắn từ!</p>
    </div>
  );

  if (words.length < 4) return (
    <div className="container" style={{ textAlign: "center", paddingTop: "80px" }}>
      <div style={{ fontSize: "48px", marginBottom: "16px" }}>😅</div>
      <h2 style={{ color: "#e53935" }}>Không đủ từ để chơi!</h2>
      <p style={{ color: "#555" }}>Cần ít nhất 4 từ. Hãy thử nguồn "Default" hoặc thêm từ vào Sổ tay.</p>
      <button onClick={onBack} style={{ marginTop: "20px", padding: "12px 24px", backgroundColor: "#E91E63", color: "white", border: "none", borderRadius: "8px", fontWeight: "bold", cursor: "pointer", fontSize: "16px" }}>← Quay lại</button>
    </div>
  );

  return (
    <div className="container">
      <BlastGame words={words} onWin={() => { confetti({ particleCount: 200, spread: 100, origin: { y: 0.5 }, zIndex: 9999 }); onBack(); }} onBack={onBack} initialLives={settings.survivalLives || 3} />
    </div>
  );
}

// Thay thế hoàn toàn component StoryMode trong file App.jsx

function StoryMode({ words, onComplete, onBack, updateGlobal, onSaveWord, settings, embedded = false }) {
  const [stories, setStories] = useState([]);
  const [currentStoryIndex, setCurrentStoryIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [generatingProgress, setGeneratingProgress] = useState(0);
  const [learnedWordsMap, setLearnedWordsMap] = useState({});
  const [score, setScore] = useState(0);
  const [completed, setCompleted] = useState(false);
  const [hoveredWord, setHoveredWord] = useState(null);
  
  const hasGeneratedRef = useRef(false);
  const isGeneratingRef = useRef(false);
  const wordsHashRef = useRef("");
  const [activeWord, setActiveWord] = useState(null); // từ đang được bấm vào
  const [inputMeaning, setInputMeaning] = useState(""); // nghĩa user đang gõ
  const [inputResult, setInputResult] = useState(null); // "correct" | "wrong" | null
  const [showVietnamese, setShowVietnamese] = useState(false); // hiện bản dịch so sánh 

  // Lấy số lượng từ cần học từ settings
  const uniqueWords = useMemo(() => uniqueVocabularyWords(words || []), [words]);
  const targetWordCount = Math.min(settings?.quizLimit || uniqueWords.length, uniqueWords.length);
  const STORIES_PER_BATCH = 1; // Số lượng truyện cần tạo (mỗi truyện chứa TẤT CẢ từ)

  const getMeaning = (item) => {
    if (!item) return "???";
    if (item.meaning && item.meaning.trim()) return item.meaning.trim();
    const parts = [
      item.noun_meaning && `(n) ${item.noun_meaning}`,
      item.verb_meaning && `(v) ${item.verb_meaning}`,
      item.adj_meaning && `(adj) ${item.adj_meaning}`,
    ].filter(Boolean);
    return parts.length > 0 ? parts.join(" / ") : "???";
  };

  // Làm sạch nghĩa để hiển thị trong đáp án — bỏ prefix (n), (v), (plan, approach) - ...
  const getDisplayMeaning = (item) => {
    const raw = getMeaning(item);
    // Bỏ phần "(xxx, yyy) - " ở đầu nếu có
    return raw.replace(/^\s*\([^)]*\)\s*[-–]\s*/, '').trim();
  };

<<<<<<< HEAD
    // Sinh TRUYEN CO COT TRUYEN bang Gemini: moi truyen co nhan vat, van de,
  // diem ngoat va ket thuc ro rang, chen tat ca tu muc tieu vao loi thoai va
  // tinh huong tu nhien. Neu chua cau hinh API key (VITE_GEMINI_API_KEY) hoac
  // API loi, dung doan van mau offline ghep tu cac cau vi du that cua tung tu.
  const generateStoryWithAllWords = async (wordList, storyIndex, totalStories) => {
    const wordDetails = wordList.map((w) => ({
      word: w.word,
      meaning: getMeaning(w),
    }));
    const cleanTarget = (w) =>
      String(w || "").replace(/\s*\([^)]*\)\s*/g, " ").replace(/\s+/g, " ").trim();

    const plotPresets = [
      "A new employee named Mai loses an important document right before her first big meeting at a small company. She and a kind colleague, Tom, must find it before the client arrives. End with them finding it in an unexpected place and learning a small lesson about staying calm.",
      "A young traveler named Tom misses his train in Da Lat during a rainy afternoon. At the station he meets an old vendor who helps him, and together they solve a small mix-up with two identical suitcases. End warmly at a roadside cafe.",
      "A small cafe faces its busiest weekend ever when its coffee machine breaks on Saturday morning. The owner, Linh, and her new trainee must improvise, impress a crowd of customers, and save the day. End with a surprise regular customer returning.",
      "Lan arrives early for a job interview but is unexpectedly asked to join a short group presentation with two strangers. They must plan together in fifteen minutes. End with the interviewer praising their teamwork.",
      "At an airport lost-property office, Ben finds a backpack containing a passport, a notebook and a strange old key. He and a passenger named Ha trace its owner across the terminal. End with a grateful reunion and a funny misunderstanding resolved.",
      "University students organize a cleanup day at a neighborhood park, but far fewer people show up than expected. Their leader, Khoa, must quickly come up with a new plan to finish the work before a storm arrives. End at sunset with the park transformed.",
      "On demo day at a small startup, the projector stops working one minute before the investors arrive. Two founders, An and Peter, must present without slides and think on their feet. End with one investor smiling and asking a difficult question.",
      "At a public library, a retired teacher named Ba Tam discovers an unmarked donated box containing an old diary. The young librarian helps her find the diary's owner, an elderly man who visited the library sixty years ago. End with an emotional meeting.",
    ];
    const plot = plotPresets[Math.floor(Math.random() * plotPresets.length)];
    const targetLen = Math.min(420, Math.max(180, wordDetails.length * 38));

    const callGeminiJson = async (promptText) =>
      retryWithNewKey(async (apiKey) => {
=======
  // Sinh truyện cho 1 bộ từ (CHỨA TẤT CẢ các từ)
 const generateStoryWithAllWords = async (wordList, storyIndex, totalStories) => {
    const wordDetails = wordList.map(w => ({
      word: w.word,
      meaning: getMeaning(w)
    }));

    // ✅ THÊM: Danh sách thể loại đa dạng
    const genres = [
      { type: "đoạn văn", instruction: "Viết 1 đoạn văn ngắn bằng TIẾNG VIỆT, mạch lạc, tự nhiên (khoảng 100-150 từ)." },
      { type: "quảng cáo", instruction: "Viết 1 mẩu quảng cáo ngắn bằng TIẾNG VIỆT cho một sản phẩm/dịch vụ hư cấu (khoảng 80-120 từ), có tiêu đề hấp dẫn, ngôn ngữ thuyết phục." },
      { type: "thông báo", instruction: "Viết 1 thông báo chính thức bằng TIẾNG VIỆT (khoảng 80-120 từ), ví dụ thông báo công ty, trường học, sự kiện." },
      { type: "đối thoại", instruction: "Viết 1 đoạn hội thoại ngắn bằng TIẾNG VIỆT giữa 2 người (khoảng 100-140 từ), ghi rõ tên người nói, tình huống thực tế đời thường hoặc công sở." },
      { type: "phỏng vấn", instruction: "Viết 1 đoạn phỏng vấn xin việc hoặc phỏng vấn nhân vật bằng TIẾNG VIỆT (khoảng 100-140 từ), ghi rõ câu hỏi và câu trả lời." },
      { type: "bài giới thiệu về công nghệ điện tử", instruction: "Viết 1 bài giới thiệu về công nghệ điện tử bằng TIẾNG VIỆT (khoảng 100-150 từ), giới thiệu chủ đề, giải thích nội dung." },
      { type: "bài giới thiệu về linh kiện điện tử", instruction: "Viết 1 bài giới thiệu về linh kiện điện tử bằng TIẾNG VIỆT (khoảng 100-150 từ), giới thiệu chủ đề, giải thích nội dung." },
    ];

    const genre = genres[Math.floor(Math.random() * genres.length)]; // ✅ Chọn ngẫu nhiên
    const wordTarget = wordDetails.length;
    const minWords = wordTarget * 8;
    const maxWords = wordTarget * 15;

    const prompt = `Bạn là một nhà văn chuyên viết nội dung để dạy từ vựng TOEIC.

DANH SÁCH TỪ CẦN DẠY (${wordDetails.length} từ):
${wordDetails.map((w, i) => `${i+1}. ${w.word} (${w.meaning})`).join('\n')}

THỂ LOẠI: ${genre.type.toUpperCase()}
${genre.instruction}

YÊU CẦU BẮT BUỘC:
1. **BẮT BUỘC sử dụng TẤT CẢ ${wordDetails.length} từ tiếng Anh trên**, mỗi từ xuất hiện ÍT NHẤT 1 lần
2. Mỗi từ tiếng Anh khi xuất hiện phải được đặt trong dấu [ ] và viết IN HOA
   Ví dụ: "Cô ấy đến [PHARMACY] để mua thuốc."
3. **TUYỆT ĐỐI KHÔNG ĐƯỢC viết nghĩa tiếng Việt bên cạnh từ tiếng Anh**
4. Viết thêm 1 bản dịch tiếng Việt HOÀN TOÀN (thay tất cả từ tiếng Anh bằng nghĩa tiếng Việt tương ứng)
5. Độ dài nội dung: khoảng ${minWords}–${maxWords} từ, KHÔNG được dài hơn ${maxWords} từ
6. Nếu là đối thoại hoặc phỏng vấn, MỖI LƯỢT LỜI PHẢI BẮT ĐẦU Ở DÒNG MỚI theo dạng "Tên người nói: nội dung"


Trả về DUY NHẤT 1 OBJECT JSON:
{
  "title": "Tên ${genre.type} (tiếng Việt, dưới 10 từ)",
  "story": "Nội dung ${genre.type} có từ tiếng Anh trong [  ]",
  "vietnamese": "Bản dịch hoàn toàn tiếng Việt, KHÔNG có từ tiếng Anh nào"
}

KHÔNG giải thích gì thêm, CHỈ trả về JSON.`;

    try {
      const result = await retryWithNewKey(async (apiKey) => {
>>>>>>> db61ebddcc0367505d9b208cf01cdd45017a13e1
        if (!window.globalCachedModel) {
          const listRes = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey}`);
          const listData = await listRes.json();
          window.globalCachedModel = chooseGeminiFlashModel(listData.models);
        }
<<<<<<< HEAD
        const requestBody = {
          contents: [{ parts: [{ text: promptText }] }],
          generationConfig: { temperature: 0.95 },
        };
        if (window.globalCachedModel?.includes("1.5")) {
          requestBody.generationConfig.response_mime_type = "application/json";
        }
        const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/${window.globalCachedModel}:generateContent?key=${apiKey}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(requestBody),
        });
        const data = await res.json();
        if (data.error) throw new Error(data.error.message);
        const rawText = (data.candidates?.[0]?.content?.parts?.[0]?.text || "")
          .replace(/```json/g, "")
          .replace(/```/g, "")
          .trim();
        return JSON.parse(rawText);
      });

    const missingTargets = (storyText) => {
      const present = new Set(
        [...String(storyText || "").matchAll(/\[([^\]]+)\]/g)].map((m) => cleanTarget(m[1]).toUpperCase())
      );
      return wordDetails.filter((w) => !present.has(cleanTarget(w.word).toUpperCase())).map((w) => w.word);
    };

    const buildPrompt = (missing, previousStory) => `You are a creative writer creating a short English story to teach TOEIC vocabulary to Vietnamese learners.

TARGET WORDS (every word below MUST appear at least once in the story):
${wordDetails.map((w, i) => `${i + 1}. ${w.word} — ${w.meaning}`).join("\n")}

PLOT BRIEF: ${plot}

REQUIREMENTS:
1. Write a REAL short story in English with named characters, a clear beginning, a problem or conflict, a turning point, and an ending. Include a few natural dialogue lines (start each dialogue line on a new line like: Mai: "...").
2. Use natural intermediate English (around B1-B2), natural workplace/daily-life situations suitable for TOEIC contexts.
3. Every target word must appear at least once inside square brackets in CAPITAL letters, using the exact base word, e.g. [ABANDON]. Use each word with the meaning given above and in a natural sentence. Never write the Vietnamese meaning next to an English word.
4. Length: about ${targetLen} words, never more than 450 words.
5. Also write a complete Vietnamese translation of the whole story (translate the target words into Vietnamese too; no target English words should remain in the translation).
${previousStory ? `\nA previous draft is below, but it is MISSING these words: ${missing.join(", ")}. Rewrite the SAME story with the same plot and characters, weaving in the missing words naturally (keep the words that are already present too):\n"""${previousStory}"""` : ""}

Return ONLY one JSON object, no explanation:
{
  "title": "An English title, at most 8 words",
  "story": "The full English story with [BRACKETED] target words",
  "vietnamese": "The complete Vietnamese translation"
}`;

    try {
      if (GLOBAL_API_KEYS.length === 0) throw new Error("Chua cau hinh VITE_GEMINI_API_KEY trong .env");
      let parsed = await callGeminiJson(buildPrompt([], null));
      if (!parsed?.story) throw new Error("AI tra ve noi dung rong");
      let missing = missingTargets(parsed.story);
      if (missing.length > 0) {
        try {
          const repaired = await callGeminiJson(buildPrompt(missing, parsed.story));
          if (repaired?.story) parsed = repaired;
          missing = missingTargets(parsed.story);
        } catch {
          /* giu ban dau neu lan sua loi */
        }
      }
      return {
        id: storyIndex,
        title: parsed.title || `Story ${storyIndex + 1}`,
        story: parsed.story,
        vietnamese: parsed.vietnamese || "",
        words: wordList,
        learnedWords: [],
        source: "ai",
        missingWords: missing,
      };
    } catch (error) {
      console.error("Khong goi duoc Gemini, dung van mau offline:", error);
      const sentences = wordList.map((w) => {
        const cw = cleanTarget(w.word);
        const usage = (w.usage || "").trim();
        if (usage) {
          const escaped = cw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
          const replaced = cw ? usage.replace(new RegExp(escaped, "i"), `[${cw.toUpperCase()}]`) : usage;
          return /\[.+\]/.test(replaced)
            ? replaced
            : `${usage} The word [${cw.toUpperCase()}] was written in her notebook that morning.`;
        }
        return `Later that day, [${cw.toUpperCase()}] came up in conversation, and everyone paused to think carefully about what it really meant.`;
      });
      const story =
        `Mai had just started her first week at a small company in the city. On Monday morning, she opened her notebook, which was full of new English words she wanted to use at work. ` +
        sentences.join(" ") +
        ` By Friday, Mai had used every word in a real conversation at the office, helped her team solve a small problem, and felt much more confident than on Monday.`;
      return {
        id: storyIndex,
        title: `Story ${storyIndex + 1}: Mai's First Week`,
        story,
        vietnamese: "",
        words: wordList,
        learnedWords: [],
        source: "fallback",
=======

        const requestBody = { contents: [{ parts: [{ text: prompt }] }] };
        if (window.globalCachedModel?.includes("1.5")) {
          requestBody.generationConfig = { response_mime_type: "application/json" };
        }

        const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/${window.globalCachedModel}:generateContent?key=${apiKey}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(requestBody)
        });
        const data = await res.json();
        if (data.error) throw new Error(data.error.message);
        return data;
      });

      let rawText = result.candidates[0].content.parts[0].text;
      rawText = rawText.replace(/```json/g, '').replace(/```/g, '').trim();
      const parsed = JSON.parse(rawText);
      
      return {
        id: storyIndex,
        title: parsed.title,
        story: parsed.story,
        vietnamese: parsed.vietnamese || "", // ← THÊM
        words: wordList, // Lưu toàn bộ danh sách từ
        learnedWords: []
      };
    } catch (error) {
      console.error("Lỗi sinh truyện bằng AI, dùng nội dung dự phòng:", error);
      // Fallback: tạo truyện đơn giản với tất cả từ
      const fallbackStory = wordDetails.map(w => `Hãy học từ [${w.word.replace(/\s*\([^)]*\)/g, '').trim().toUpperCase()}] có nghĩa là ${w.meaning}. `).join(' ') + 
  "Đây là câu chuyện luyện tập từ vựng. Hãy cố gắng ghi nhớ và chạm vào từ để học nghĩa nhé!";
      return {
        id: storyIndex,
        title: `Câu chuyện từ vựng ${storyIndex + 1}`,
        story: fallbackStory,
        words: wordList,
        learnedWords: []
>>>>>>> db61ebddcc0367505d9b208cf01cdd45017a13e1
      };
    }
  };

<<<<<<< HEAD
// Lấy đúng số lượng từ cần học (theo settings)
  useEffect(() => {
    if (uniqueWords.length === 0) return;

    const currentHash = uniqueWords.map(w => getVocabularyWordKey(w)).sort().join(',');
    if (hasGeneratedRef.current && wordsHashRef.current === currentHash) return;
    if (isGeneratingRef.current) return;

=======
  // Lấy đúng số lượng từ theo setting và tạo NHIỀU TRUYỆN, mỗi truyện chứa TẤT CẢ từ
  useEffect(() => {
    if (uniqueWords.length === 0) return;
    
    const currentHash = uniqueWords.map(w => getVocabularyWordKey(w)).sort().join(',');
    if (hasGeneratedRef.current && wordsHashRef.current === currentHash) return;
    if (isGeneratingRef.current) return;
    
    // Lấy đúng số lượng từ cần học (theo settings)
>>>>>>> db61ebddcc0367505d9b208cf01cdd45017a13e1
    let selectedWords = [...uniqueWords];
    if (targetWordCount > 0 && targetWordCount < uniqueWords.length) {
      selectedWords = shuffleArray(uniqueWords).slice(0, targetWordCount);
    }
    
    wordsHashRef.current = selectedWords.map(w => w.word).sort().join(',');
    isGeneratingRef.current = true;
    hasGeneratedRef.current = true;

    const generateAllStories = async () => {
      setLoading(true);
      const generatedStories = [];
      
      // Tạo STORIES_PER_BATCH truyện, MỖI TRUYỆN CHỨA TẤT CẢ selectedWords
      for (let i = 0; i < STORIES_PER_BATCH; i++) {
        setGeneratingProgress(((i + 1) / STORIES_PER_BATCH) * 100);
        const story = await generateStoryWithAllWords(selectedWords, i, STORIES_PER_BATCH);
        generatedStories.push(story);
        await new Promise(r => setTimeout(r, 300));
      }
      
      setStories(generatedStories);
      setLoading(false);
      isGeneratingRef.current = false;
    };

    generateAllStories();
  }, [uniqueWords, targetWordCount, STORIES_PER_BATCH]);

  // Render truyện với các từ có thể chạm
  const renderStoryWithTouchWords = (storyText, learnedSet) => {
    const formattedStoryText = storyText.replace(/\s+(?=[A-ZÀ-Ỹ][\p{L}]{1,24}:)/gu, "\n");
    const regex = /\[([A-Za-z][A-Za-z0-9_ -]*)(?:\s*\([^)]*\))?\]/g;
    const parts = [];
    let lastIndex = 0;
    let match;

    while ((match = regex.exec(formattedStoryText)) !== null) {
      if (match.index > lastIndex) {
        parts.push({ type: 'text', content: formattedStoryText.slice(lastIndex, match.index) });
      }
      
      const word = match[1].trim().toUpperCase();
      const isLearned = learnedSet.has(word);
      //console.log(`🔍 Render từ: "${word}" | learnedSet:`, [...learnedSet], "| isLearned:", isLearned);

      const wordObj = stories[currentStoryIndex]?.words?.find(w => {
        if (!w.word) return false;
        // Tách phần (n), (v), (adj)... ra khỏi w.word trước khi so sánh
        const cleanWord = w.word.replace(/\s*\([^)]*\)\s*/g, '').trim().toUpperCase();
        return cleanWord === word;
      });
      const meaning = wordObj ? (getMeaning(wordObj) || "???") : "???";
      
      parts.push({
        type: 'word',
        word: word,
        meaning: meaning,
        fullMatch: match[0],
        isLearned: isLearned
      });
      
      lastIndex = match.index + match[0].length;
    }
    
    if (lastIndex < formattedStoryText.length) {
      parts.push({ type: 'text', content: formattedStoryText.slice(lastIndex) });
    }
    
    return parts;
  };

// Xóa hàm toggleWordLearned cũ, thay bằng:
const openWordInput = (word, meaning) => {
  const currentLearnedSet = new Set((stories[currentStoryIndex]?.learnedWords || []).map(normalizeStoryWord));
  if (currentLearnedSet.has(normalizeStoryWord(word))) return;
  setActiveWord({ word, meaning });
  setInputMeaning("");
  setInputResult(null);
};

const submitMeaning = () => {
  if (!activeWord || !inputMeaning.trim()) return;
  
  // So sánh nghĩa - normalize bỏ dấu câu, lowercase
  const normalize = (s) => s.toLowerCase()
    .replace(/[().,\/#!$%\^&\*;:{}=\-_`~]/g, "")
    .replace(/\s+/g, " ").trim();
  
  const userInput = normalize(inputMeaning);
  const correctMeaning = normalize(activeWord.meaning);
  
  // Kiểm tra đúng: user gõ có chứa ít nhất 1 từ key trong nghĩa đúng
  const correctWords = correctMeaning.split(" ").filter(w => w.length > 2);
  const isCorrect = correctWords.some(w => userInput.includes(w)) || userInput === correctMeaning;
  
  setInputResult(isCorrect ? "correct" : "wrong");
  
  if (isCorrect) {
    console.log("✅ Đúng! Từ cần lưu:", activeWord.word);
  console.log("learnedWords hiện tại:", stories[currentStoryIndex]?.learnedWords);
  console.log("learnedSet khi render sẽ check bằng UPPER:", activeWord.word.toUpperCase());
    playSound("combo_1");
    setTimeout(() => {
      // Đánh dấu đã học
      setScore(prev => prev + 1);
      if (updateGlobal) updateGlobal("vocab", true, activeWord.word);
      if (onSaveWord) onSaveWord("vocab", { word: activeWord.word.toLowerCase(), meaning: activeWord.meaning });
      
    setStories(prev => {
      const updated = prev.map((s, i) => {
        if (i !== currentStoryIndex) return s;
        const wordUpper = normalizeStoryWord(activeWord.word);
        if (s.learnedWords.includes(wordUpper)) return s;
        return { ...s, learnedWords: [...s.learnedWords, wordUpper] };
      });
      console.log("💾 setStories sau update:", updated[currentStoryIndex]?.learnedWords);
      return updated;
    });
      setActiveWord(null);
      setInputResult(null);
    }, 800);
  } else {
    playSound("wrong");
  }
};

  const completeCurrentStory = () => {
    const currentStory = stories[currentStoryIndex];
    const storyWords = uniqueVocabularyWords(currentStory.words);
    const learnedSet = new Set(currentStory.learnedWords.map(normalizeStoryWord));
    const totalWords = storyWords.length;
    const learnedCount = storyWords.filter((word) => learnedSet.has(normalizeStoryWord(word.word))).length;
    
    if (learnedCount < totalWords) {
      const notif = document.createElement('div');
      notif.textContent = `🔔 Cần học ${totalWords - learnedCount} từ nữa! Chạm vào từ [${storyWords.filter(w => !learnedSet.has(normalizeStoryWord(w.word))).map(w => w.word).join(', ')}]`;
      notif.style.cssText = `position:fixed; bottom:90px; left:50%; transform:translateX(-50%); background:#f59e0b; color:white; padding:8px 20px; border-radius:30px; font-weight:bold; z-index:10000; animation:fadeUp 0.3s;`;
      document.body.appendChild(notif);
      setTimeout(() => notif.remove(), 3000);
      return;
    }
    
    playSound("finish");
    confetti({ particleCount: 100, spread: 80, origin: { y: 0.6 }, zIndex: 9999 });
    
    if (currentStoryIndex + 1 >= stories.length) {
      if (embedded) {
        // 🆕 Đang chạy như 1 giai đoạn trong luồng 5 bước -> bỏ qua màn "Chúc mừng" riêng, sang thẳng bước tiếp theo (Flashcard)
        playSound("combo_max");
        onComplete && onComplete(score);
      } else {
        setCompleted(true);
        playSound("combo_max");
        confetti({ particleCount: 300, spread: 150, origin: { y: 0.5 }, zIndex: 9999 });
        setTimeout(() => {
          onComplete && onComplete(score);
        }, 1500);
      }
    } else {
      setCurrentStoryIndex(prev => prev + 1);
    }
  };

  if (loading) {
    return (
      <div style={{ position: "fixed", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", background: "linear-gradient(135deg, #e8f5e9, #c8e6c9)" }}>
        <div style={{ textAlign: "center", maxWidth: "400px", padding: "30px", background: "white", borderRadius: "24px" }}>
          <div style={{ fontSize: "48px", marginBottom: "16px" }}>📖</div>
          <h2 style={{ color: "#2e7d32" }}>Đang tạo truyện cho bạn...</h2>
          <p style={{ color: "#666" }}>AI đang viết {STORIES_PER_BATCH} câu chuyện, mỗi truyện chứa <strong>{targetWordCount}</strong> từ vựng</p>
          <div style={{ width: "100%", height: "8px", background: "#e0e0e0", borderRadius: "4px", marginTop: "20px", overflow: "hidden" }}>
            <div style={{ width: `${generatingProgress}%`, height: "100%", background: "#4CAF50", borderRadius: "4px", transition: "width 0.3s" }} />
          </div>
          <p style={{ fontSize: "12px", color: "#999", marginTop: "12px" }}>{Math.round(generatingProgress)}%</p>
        </div>
      </div>
    );
  }

  if (completed || (stories.length > 0 && currentStoryIndex >= stories.length)) {
    const totalWords = stories.reduce((acc, s) => acc + s.words.length, 0);
    const accuracy = totalWords > 0 ? Math.round((score / totalWords) * 100) : 0;
    return (
      <div style={{ position: "fixed", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", background: "linear-gradient(135deg, #e8f5e9, #c8e6c9)" }}>
        <div style={{ textAlign: "center", maxWidth: "400px", padding: "30px", background: "white", borderRadius: "24px" }}>
          <div style={{ fontSize: "64px", marginBottom: "16px" }}>🎉</div>
          <h2 style={{ color: "#2e7d32" }}>Chúc mừng!</h2>
          <p style={{ color: "#666", marginBottom: "20px" }}>Bạn đã hoàn thành {stories.length} câu chuyện</p>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", marginBottom: "24px" }}>
            <div style={{ background: "#e8f5e9", padding: "12px", borderRadius: "12px" }}>
              <div style={{ fontSize: "24px", fontWeight: "bold", color: "#4CAF50" }}>{score}</div>
              <div style={{ fontSize: "12px" }}>Từ đã học</div>
            </div>
            <div style={{ background: "#e3f2fd", padding: "12px", borderRadius: "12px" }}>
              <div style={{ fontSize: "24px", fontWeight: "bold", color: "#2196F3" }}>{accuracy}%</div>
              <div style={{ fontSize: "12px" }}>Tỷ lệ ghi nhớ</div>
            </div>
          </div>
          <button onClick={onBack} style={{ width: "100%", padding: "14px", background: "linear-gradient(135deg, #2e7d32, #43a047)", color: "white", border: "none", borderRadius: "12px", fontWeight: "bold", cursor: "pointer" }}>
            🏠 Về trang chủ
          </button>
        </div>
      </div>
    );
  }

  if (stories.length === 0) {
    return (
      <div style={{ position: "fixed", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", background: "linear-gradient(135deg, #e8f5e9, #c8e6c9)" }}>
        <div style={{ textAlign: "center" }}>
          <div style={{ fontSize: "48px", marginBottom: "16px" }}>😅</div>
          <h2>Không có từ vựng để tạo truyện!</h2>
          <button onClick={onBack} style={{ marginTop: "20px", padding: "12px 24px", background: "#4CAF50", color: "white", border: "none", borderRadius: "8px", cursor: "pointer" }}>Quay lại</button>
        </div>
      </div>
    );
  }

  const currentStory = stories[currentStoryIndex];
  if (!currentStory) return null;

  const learnedSet = new Set(currentStory.learnedWords.map(normalizeStoryWord));
  const storyParts = renderStoryWithTouchWords(currentStory.story, learnedSet);
  // XÓA 2 dòng này:
console.log("🔄 Re-render | learnedSet:", [...learnedSet]);
console.log("🔄 storyParts isLearned:", storyParts.filter(p => p.type === 'word').map(p => `${p.word}:${p.isLearned}`));
  const uniqueStoryWords = uniqueVocabularyWords(currentStory.words);
  const totalWordsInStory = uniqueStoryWords.length;
  const learnedCount = uniqueStoryWords.filter(word => learnedSet.has(normalizeStoryWord(word.word))).length;
  const progressPercent = (learnedCount / totalWordsInStory) * 100;

  // Danh sách từ chưa học để hiển thị nhắc nhở
  const unlearnedWords = uniqueStoryWords.filter(w => !learnedSet.has(normalizeStoryWord(w.word)));

  return (
    <div style={{ position: "fixed", inset: 0, display: "flex", flexDirection: "column", background: "linear-gradient(135deg, #f5f0e8, #e8e0d0)", overflow: "hidden" }}>
      {/* Header */}
      <div style={{ background: "linear-gradient(135deg, #2e7d32, #43a047)", padding: "12px 20px", display: "flex", alignItems: "center", justifyContent: "space-between", flexShrink: 0 }}>
        <button onClick={onBack} style={{ background: "rgba(255,255,255,0.2)", border: "none", color: "white", borderRadius: "10px", padding: "6px 14px", cursor: "pointer", fontWeight: "bold" }}>← Thoát</button>
        <div style={{ textAlign: "center" }}>
          <div style={{ color: "white", fontWeight: "bold", fontSize: "14px" }}>📖 {currentStoryIndex + 1}/{stories.length}</div>
          <div style={{ color: "rgba(255,255,255,0.8)", fontSize: "12px" }}>{currentStory.title}</div>
        </div>
        <div style={{ textAlign: "right" }}>
          <div style={{ color: "#FFD700", fontWeight: "bold", fontSize: "16px" }}>📚 {score}</div>
          <div style={{ color: "rgba(255,255,255,0.7)", fontSize: "10px" }}>từ đã học</div>
        </div>
      </div>

      {/* Progress bar */}
      <div style={{ padding: "8px 20px", background: "rgba(255,255,255,0.5)", flexShrink: 0 }}>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: "11px", marginBottom: "4px" }}>
          <span>📖 Tiến độ truyện</span>
          <span>{learnedCount}/{totalWordsInStory} từ</span>
        </div>
        <div style={{ height: "6px", background: "rgba(0,0,0,0.1)", borderRadius: "3px", overflow: "hidden" }}>
          <div style={{ width: `${progressPercent}%`, height: "100%", background: "#FF9800", borderRadius: "3px", transition: "width 0.3s" }} />
        </div>
        {/* Hiển thị danh sách từ chưa học */}
        {unlearnedWords.length > 0 && (
          <div style={{ fontSize: "10px", color: "#e65100", marginTop: "6px", textAlign: "center" }}>
            💡 Còn {unlearnedWords.length} từ: {unlearnedWords.map(w => w.word).join(", ")}
          </div>
        )}
<<<<<<< HEAD
        {currentStory.source === "fallback" && (
          <div style={{ fontSize: "10px", color: "#b45309", marginTop: "4px", textAlign: "center" }}>
            ⚠️ Đang hiển thị mẫu offline vì chưa gọi được Gemini. Thêm <strong>VITE_GEMINI_API_KEY</strong> vào file <strong>.env</strong> rồi khởi động lại web để sinh truyện AI có cốt truyện.
          </div>
        )}
        {currentStory.source === "ai" && currentStory.missingWords?.length > 0 && (
          <div style={{ fontSize: "10px", color: "#b45309", marginTop: "4px", textAlign: "center" }}>
            ⚠️ Truyện AI còn thiếu {currentStory.missingWords.length} từ (chưa xuất hiện): {currentStory.missingWords.join(", ")}
          </div>
        )}
=======
>>>>>>> db61ebddcc0367505d9b208cf01cdd45017a13e1
      </div>

      {/* Story content */}
      <div style={{ flex: 1, overflowY: "auto", padding: "20px", maxWidth: "780px", margin: "0 auto", width: "100%" }}>
        <div style={{ background: "rgba(255,255,255,0.95)", borderRadius: "20px", padding: "28px clamp(22px, 4vw, 42px)", boxShadow: "0 8px 30px rgba(0,0,0,0.1)" }}>
          <div style={{ fontSize: "13px", color: "#888", textTransform: "uppercase", letterSpacing: "2px", marginBottom: "16px", textAlign: "center" }}>
            🎯 CHẠM VÀO TỪ TIẾNG ANH ĐỂ HỌC NGHĨA
          </div>
          <div style={{ fontSize: "16px", lineHeight: "1.85", color: "#333", textAlign: "left", whiteSpace: "pre-line", overflowWrap: "break-word" }}>
            {storyParts.map((part, idx) => {
              if (part.type === 'text') {
                return <span key={idx}>{part.content}</span>;
              }
              return (
                <span 
                  key={idx} 
                  onClick={() => openWordInput(part.word, part.meaning)}
                  style={{ 
                    display: "inline-block", 
                    cursor: "pointer",
                    position: "relative",
                    fontSize: "18px",
                    fontWeight: "600",
                    padding: "2px 4px",
                    margin: "0 1px",
                    borderRadius: "6px",
                    background: part.isLearned ? "#e8f5e9" : (hoveredWord === part.word ? "#fff3e0" : "transparent"),
                    color: part.isLearned ? "#2e7d32" : (hoveredWord === part.word ? "#e65100" : "#1a237e"),
                    borderBottom: part.isLearned ? "2px solid #4CAF50" : (hoveredWord === part.word ? "2px solid #FF9800" : "1px dotted #90caf9"),
                    transition: "all 0.2s ease"
                  }}
                >
                  {part.word}
                  {!part.isLearned && hoveredWord === part.word && (
                    <span style={{
                      position: "absolute",
                      bottom: "100%",
                      left: "50%",
                      transform: "translateX(-50%)",
                      background: "#2c3e50",
                      color: "#FFD700",
                      fontSize: "12px",
                      fontWeight: "normal",
                      padding: "4px 12px",
                      borderRadius: "20px",
                      whiteSpace: "nowrap",
                      zIndex: 100,
                      marginBottom: "6px",
                      boxShadow: "0 2px 8px rgba(0,0,0,0.2)",
                      pointerEvents: "none"
                    }}>
                      {part.meaning}
                    </span>
                  )}
                </span>
              );
            })}
          </div>
        </div>
      </div>

      {/* Footer */}
      <div style={{ padding: "16px 20px", background: "white", borderTop: "1px solid #e0e0e0", display: "flex", gap: "12px", flexShrink: 0 }}>
        <button 
          onClick={completeCurrentStory} 
          style={{ 
            flex: 1, 
            padding: "12px", 
            background: learnedCount >= totalWordsInStory ? "linear-gradient(135deg, #2e7d32, #43a047)" : "#ccc", 
            color: "white", 
            border: "none", 
            borderRadius: "12px", 
            fontWeight: "bold", 
            cursor: learnedCount >= totalWordsInStory ? "pointer" : "not-allowed", 
            fontSize: "16px" 
          }}
        >
          {learnedCount >= totalWordsInStory ? "🎉 Hoàn thành truyện" : `🔒 Cần học ${totalWordsInStory - learnedCount} từ nữa`}
        </button>
        {currentStoryIndex > 0 && (
          <button 
            onClick={() => setCurrentStoryIndex(prev => prev - 1)} 
            style={{ padding: "12px 20px", background: "#2196F3", color: "white", border: "none", borderRadius: "12px", fontWeight: "bold", cursor: "pointer" }}
          >
            ← Truyện trước
          </button>
        )}
      </div>

      <style>{`
        @keyframes fadeUp {
          from { opacity: 0; transform: translateX(-50%) translateY(20px); }
          to { opacity: 1; transform: translateX(-50%) translateY(0); }
        }
      `}</style>

      {/* MODAL NHẬP NGHĨA */}
      {activeWord && (
        <div style={{ position:"fixed", inset:0, background:"rgba(0,0,0,0.5)", zIndex:2000,
                      display:"flex", alignItems:"center", justifyContent:"center", padding:"20px", boxSizing:"border-box" }}>
          <div style={{ background:"white", borderRadius:"20px", padding:"28px", width:"100%", maxWidth:"380px",
                        boxShadow:"0 10px 40px rgba(0,0,0,0.3)", textAlign:"center" }}>
            <div style={{ fontSize:"28px", marginBottom:"8px" }}>🤔</div>
            <div style={{ fontSize:"22px", fontWeight:"bold", color:"#1a237e", marginBottom:"6px" }}>
              {activeWord.word}
            </div>
            <div style={{ fontSize:"13px", color:"#999", marginBottom:"20px" }}>Nghĩa tiếng Việt là gì?</div>
            
            <input
              autoFocus
              value={inputMeaning}
              onChange={e => { setInputMeaning(e.target.value); setInputResult(null); }}
              onKeyDown={e => e.key === "Enter" && submitMeaning()}
              placeholder="Gõ nghĩa tiếng Việt..."
              style={{ width:"100%", padding:"12px 16px", fontSize:"16px", borderRadius:"12px", boxSizing:"border-box",
                      color: "#1a237e", caretColor: "#1a237e",
                      border: inputResult === "correct" ? "2px solid #4CAF50" 
                            : inputResult === "wrong" ? "2px solid #f44336" 
                            : "2px solid #e0e0e0",
                      outline:"none", textAlign:"center", marginBottom:"12px",
                      background: inputResult === "correct" ? "#e8f5e9" : inputResult === "wrong" ? "#ffebee" : "white" }}
            />
            
            {inputResult === "correct" && (
              <div style={{ color:"#4CAF50", fontWeight:"bold", marginBottom:"12px" }}>✅ Đúng rồi! Giỏi lắm!</div>
            )}
            {inputResult === "wrong" && (
              <div style={{ color:"#f44336", marginBottom:"8px" }}>
                ❌ Chưa đúng! Thử lại hoặc xem gợi ý:
                <div style={{ marginTop:"6px", padding:"8px", background:"#fff3e0", borderRadius:"8px",
                              color:"#e65100", fontWeight:"bold", fontSize:"14px" }}>
                  💡 {activeWord.meaning}
                </div>
              </div>
            )}
            
            <div style={{ display:"flex", gap:"10px", marginTop:"8px" }}>
              <button onClick={submitMeaning}
                style={{ flex:1, padding:"12px", background:"#2e7d32", color:"white", border:"none",
                        borderRadius:"12px", fontWeight:"bold", cursor:"pointer", fontSize:"16px" }}>
                Kiểm tra ✓
              </button>
              <button onClick={() => setActiveWord(null)}
                style={{ padding:"12px 16px", background:"#eee", color:"#666", border:"none",
                        borderRadius:"12px", cursor:"pointer" }}>
                Bỏ qua
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SO SÁNH BẢN DỊCH - hiện khi học xong tất cả từ */}
      {learnedCount >= totalWordsInStory && currentStory.vietnamese && (
        <div style={{ width:"calc(100% - 40px)", maxWidth:"780px", margin:"0 auto 16px", background:"#e8f5e9", borderRadius:"16px", padding:"16px",
                      border:"2px solid #4CAF50" }}>
          <div style={{ fontWeight:"bold", color:"#2e7d32", marginBottom:"10px", textAlign:"center" }}>
            🌟 Bản dịch tiếng Việt hoàn chỉnh
          </div>
          <div style={{ fontSize:"14px", lineHeight:"1.8", color:"#333" }}>
            {currentStory.vietnamese}
          </div>
        </div>
      )}

    </div>
  );
}

// --- COMPONENT: ÔN TẬP TỪ VỰNG / COLLOCATION CHÍNH ---
<<<<<<< HEAD
function WordQuiz({ mode, onBack, updateGlobal, onSaveWord, onMoveWord, settings, stats, isMusicPlaying, kpi, reviewItems = null }) {
=======
function WordQuiz({ mode, onBack, updateGlobal, onSaveWord, onMoveWord, settings, stats, isMusicPlaying, kpi }) {
>>>>>>> db61ebddcc0367505d9b208cf01cdd45017a13e1
  const DIFFICULTY_LEVEL = settings.difficultyLevel;
  const QUIZ_LIMIT = DIFFICULTY_LEVEL >= 3 ? 999 : settings.quizLimit; 
  const TIME_PER_QUESTION = settings.timePerQuestion;
  const REQUIRED_STREAK = settings.requiredStreak; 

  const [questionsData, setQuestionsData] = useState([]);
  const [loadingData, setLoadingData] = useState(true);
  const [fullVocabData, setFullVocabData] = useState([]);

  const [current, setCurrent] = useState(0); 
  const [score, setScore] = useState(0);
  const [isGameOver, setIsGameOver] = useState(false);

  const [lives, setLives] = useState(DIFFICULTY_LEVEL === 3 ? settings.survivalLives : null);
  const [globalTime, setGlobalTime] = useState(DIFFICULTY_LEVEL === 4 ? settings.timeAttackSeconds : null);

  const typingInputRef = useRef(null); 
  const bossInputRefs = useRef([]);
  const [typingValue, setTypingValue] = useState("");
  const [flashcardPhase, setFlashcardPhase] = useState("learn"); // "learn" = Xem thẻ | "test" = Gõ lại
  const [isFlipped, setIsFlipped] = useState(false); // Trạng thái lật thẻ
  const [scrambleAvailable, setScrambleAvailable] = useState([]);
  const [scrambleSelected, setScrambleSelected] = useState([]);
  const [isStoryModeActive, setIsStoryModeActive] = useState(false);
  // 🆕 LEVEL 0 — 5 giai đoạn: Quiz -> Song ngữ -> Flashcard -> Bắn từ -> Crossword
  const [songNguDone, setSongNguDone] = useState(false);
  const [banTuDone, setBanTuDone] = useState(false);

  // 🆕 Ghim (memo hóa) bộ từ dùng chung cho Song ngữ + Bắn từ, tránh bị tính lại (tạo mảng mới) mỗi giây
  // do đồng hồ đếm giờ ngầm vẫn tick dù đang ở 2 màn này -> khiến BlastGame/StoryMode tưởng đổi bộ từ nên xáo lại liên tục.
  const level0PhaseWords = useMemo(() => {
    if (DIFFICULTY_LEVEL !== 0 || questionsData.length === 0) return [];
    const hasCrossword = questionsData[questionsData.length - 1]?.type === "crossword_boss";
    const totalCore = hasCrossword ? questionsData.length - 1 : questionsData.length;
    const N = Math.floor(totalCore / 2);
    return questionsData.slice(N, N * 2);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [questionsData, DIFFICULTY_LEVEL]);

  const typingValueRef = useRef("");
  useEffect(() => { typingValueRef.current = typingValue; }, [typingValue]);
  const scrambleSelectedRef = useRef([]);
  useEffect(() => { scrambleSelectedRef.current = scrambleSelected; }, [scrambleSelected]);

  // THÊM: State lưu trữ đáp án cho câu hỏi Crossword Boss
  const [crosswordInputs, setCrosswordInputs] = useState({});
  const [bossMastered, setBossMastered] = useState({});
  const [bossHinted, setBossHinted] = useState({});
  const [bossGameChoice, setBossGameChoice] = useState("cross"); // 🆕 Mặc định thẳng vào Ô Chữ, bỏ qua màn chọn (Bắn Từ giờ đã là 1 giai đoạn riêng)

  const handleBossHint = (idx, targetCleanWord) => {
      playSound("click");
      let currentVal = (crosswordInputs[idx] || "").split("");
      let targetArr = targetCleanWord.split("");
      
      let wrongIndices = [];
      for(let i = 0; i < targetArr.length; i++) {
          if ((currentVal[i] || "").toLowerCase() !== targetArr[i].toLowerCase()) {
              wrongIndices.push(i);
          }
      }

      
      if (wrongIndices.length > 0) {
          // Điền đúng 1 chữ cái đang bị sai/thiếu đầu tiên
          let indexToFix = wrongIndices[0];
          currentVal[indexToFix] = targetArr[indexToFix].toUpperCase();
          
          // NẾU TỪ DÀI HƠN 5 CHỮ CÁI -> Khuyến mãi thêm 1 chữ nữa cho nhanh!
          if (wrongIndices.length > 2 && targetArr.length >= 5) {
             let secondIndex = wrongIndices[1];
             currentVal[secondIndex] = targetArr[secondIndex].toUpperCase();
          }
          
          setCrosswordInputs({...crosswordInputs, [idx]: currentVal.join("")});
      }
      if (wrongIndices.length > 0) {
          // ... (Phần logic gợi ý giữ nguyên)
          setCrosswordInputs({...crosswordInputs, [idx]: currentVal.join("")});
          
          // BƯỚC 2: Thêm dòng này vào cuối hàm để ghi chú là "đã dùng hint" cho ô này
          setBossHinted({...bossHinted, [idx]: true}); 
      }
  };

  // THÊM: State quản lý nhập từ khóa bí mật và AI giải thích
  const [keywordInput, setKeywordInput] = useState("");
  const [isKeywordSolved, setIsKeywordSolved] = useState(false);
  const [keywordExplanation, setKeywordExplanation] = useState("");
  const [isFetchingExplanation, setIsFetchingExplanation] = useState(false);
  const fetchedKeywordRef = useRef(null);

  // THÊM: Hàm gọi AI để tra cứu từ khóa
  const fetchKeywordExplanation = async (keyword) => {
      // NẾU TỪ NÀY ĐÃ ĐƯỢC GỌI RỒI THÌ CẤM GỌI LẠI TRÁNH TREO MÁY!
      if (fetchedKeywordRef.current === keyword) return; 
      fetchedKeywordRef.current = keyword;
      
      setIsFetchingExplanation(true);
      try {
          const API_KEY = getActiveKey();
          if (!API_KEY || API_KEY.includes("DÁN_MÃ")) {
              setKeywordExplanation("Không tìm thấy API Key để tra cứu AI.");
              setIsFetchingExplanation(false); return;
          }
          if (!window.globalCachedModel) {
              const listRes = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${API_KEY}`);
              const listData = await listRes.json();
              const textModels = (listData.models || []).filter(m => m.supportedGenerationMethods && m.supportedGenerationMethods.includes("generateContent"));
              const flashModel = textModels.find(m => m.name.includes("1.5-flash")) || textModels.find(m => m.name.includes("flash"));
<<<<<<< HEAD
              window.globalCachedModel = flashModel ? flashModel.name : (textModels.length > 0 ? textModels[0].name : "models/gemini-3.8-flash");
=======
              window.globalCachedModel = flashModel ? flashModel.name : (textModels.length > 0 ? textModels[0].name : "models/gemini-1.5-flash");
>>>>>>> db61ebddcc0367505d9b208cf01cdd45017a13e1
          }

          const prompt = `Giải thích ngắn gọn ý nghĩa của từ tiếng Anh "${keyword}" bằng tiếng Việt. Cung cấp phiên âm, từ loại, nghĩa chính và 1 ví dụ thực tế. Giữ nội dung xúc tích dưới 4 dòng.`;
          
          const apiUrl = `https://generativelanguage.googleapis.com/v1beta/${window.globalCachedModel}:generateContent?key=${API_KEY}`;
          const res = await fetch(apiUrl, {
              method: "POST", headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] })
          });
          const data = await res.json();
          
          // BẮT LỖI TRIỆT ĐỂ: In thẳng lỗi ra màn hình thay vì kẹt loading
          if (data.error) {
              setKeywordExplanation(`Lỗi từ AI: ${data.error.message}`);
          } else if (data.candidates && data.candidates.length > 0) {
              setKeywordExplanation(data.candidates[0].content.parts[0].text);
          } else {
              setKeywordExplanation("AI không thể phân tích từ khóa này.");
          }
      } catch (e) {
          setKeywordExplanation("Lỗi kết nối mạng, không thể lấy giải thích.");
      }
      setIsFetchingExplanation(false);
  };

  const isFetchingDataRef = useRef(false); 

  useEffect(() => {

    if (isFetchingDataRef.current) return;
    isFetchingDataRef.current = true;

    const fetchVocabFromSheets = async () => {
      try {
        const SHEET_ID = "1nAdOxZBZ3-Bawh3Ks54KaIYLPgGZfTuchebwbCYW8dU";
        
        // KIỂM TRA NGUỒN DATA ĐỂ CHỌN SHEET
        let SHEET_NAME = mode === "vocab" ? "Vocab" : "Collocation"; 

        const url = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:json&headers=1&sheet=${SHEET_NAME}`;
        const response = await fetch(url);
        const text = await response.text();
        const jsonString = text.substring(text.indexOf('{'), text.lastIndexOf('}') + 1);
        const result = JSON.parse(jsonString);
        // Ép toàn bộ tiêu đề cột Google Sheet về chữ thường để không đánh nhau với AI
        const headers = result.table.cols.map(col => col.label ? col.label.toLowerCase().trim() : "");

        let fullData = result.table.rows.map(row => {
          let obj = {};
          headers.forEach((header, index) => {
            obj[header] = (row.c[index] && row.c[index].v) ? row.c[index].v.toString() : "";
          });
          return obj;
        });

        // --- TÍNH NĂNG MỚI: TRỘN TỪ ĐIỂN AI CÁ NHÂN VÀO KHO TỪ CHÍNH ---
        const personalDictionary = stats?.addedWordsObj || [];
        if (personalDictionary.length > 0) {
            // Lọc bỏ trùng lặp nếu AI và Google Sheet cùng có 1 từ
            const existingWords = new Set(fullData.map(item => item.word.toLowerCase()));
            const uniqueAiWords = personalDictionary.filter(item => !existingWords.has(item.word.toLowerCase()));
            
            // Gộp data từ AI vào chung với data của Google Sheet
            fullData = [...fullData, ...uniqueAiWords];
        }
        
        setFullVocabData(fullData); // Lưu lại bản Data đã được buff thêm sức mạnh AI
<<<<<<< HEAD
        if (Array.isArray(reviewItems)) {
          const normalizeReviewWord = (value) => String(value || "")
            .replace(/\s*\([^)]*\)\s*/g, " ")
            .trim()
            .toLowerCase();
          const reviewWords = reviewItems
            .map((entry) => {
              const item = entry?.item || entry;
              const word = typeof item === "string" ? item : item?.word;
              const matchingWord = fullData.find((candidate) =>
                normalizeReviewWord(candidate.word) === normalizeReviewWord(word)
              );
              return matchingWord || (item && typeof item === "object" && item.word ? item : null);
            })
            .filter(Boolean);
          const reviewQuestions = generateVocabQuestions(
            uniqueVocabularyWords(reviewWords),
            fullData,
            DIFFICULTY_LEVEL
          ).slice(0, QUIZ_LIMIT);
          setQuestionsData(reviewQuestions);
          setLoadingData(false);
          return;
        }
=======
>>>>>>> db61ebddcc0367505d9b208cf01cdd45017a13e1


        // --- THUẬT TOÁN MỚI: TẠO DATA TỪ SỔ TAY ---
        const savedWords = stats?.savedWords || [];
        const wrongWords = stats?.wrongWords || [];
        const masteredWords = stats?.masteredWords || [];
        
        // ĐÃ FIX: Level 0 (Flashcard) CHỈ lấy từ ô vàng (Ghim thủ công). Các level cao hơn mới trộn thêm ô đỏ (Làm sai nhiều)
        let wordsToLearn = [];
        if (DIFFICULTY_LEVEL === 0) {
            wordsToLearn = [...savedWords];
        } else {
            wordsToLearn = [...savedWords, ...wrongWords];
        }
        
        const customWordSet = new Set(wordsToLearn.filter(w => typeof w === "string").map(w => w.toLowerCase().trim()));

        let sourceData = fullData;

        // 1. Lọc nguồn Sổ Tay
        if (settings.dataSource === "custom") {
            sourceData = fullData.filter(item => item.word && customWordSet.has(item.word.toLowerCase().trim()));
            
            if (DIFFICULTY_LEVEL > 0 && sourceData.length < 4) {
                alert(`Sổ tay của bạn hiện có ${sourceData.length} từ (Tính cả Ghim & Sai). Bạn cần ít nhất 4 từ để tạo đáp án A B C D cho Level này. Hãy học Default để tích thêm từ hoặc chuyển về Flashcard nhé!`);
                onBack(); 
                return;
            }
            if (DIFFICULTY_LEVEL === 0 && sourceData.length === 0) {
                 alert("Kho 'Ghim thủ công' của bạn đang trống! Hãy ghim thêm từ để học Flashcard nhé.");
                 onBack();
                 return;
            }
        }

            sourceData = uniqueVocabularyWords(sourceData);

        const learnedSet = new Set(stats?.learnedWords || []);
        const newWords = [];
        const oldWords = [];

        sourceData.forEach(item => {
           if (learnedSet.has(item.word)) oldWords.push(item);
           else newWords.push(item);
        });

        const shuffledNew = shuffleArray(newWords);
        const shuffledOld = shuffleArray(oldWords);
        let finalPool = [];

        // 2. Phân phối câu hỏi theo Level (ĐÃ XÓA SẠCH LỖI CODE TRÙNG LẶP)
        // 2. Phân phối câu hỏi theo Level (ĐÃ XÓA SẠCH LỖI CODE TRÙNG LẶP)
        if (DIFFICULTY_LEVEL === 0) {
            if (settings.dataSource === "custom") {
                // FIX LỖI: Ở Sổ Tay, Flashcard cho phép lôi TẤT CẢ từ (cũ + mới) ra để ôn lại
                finalPool = shuffleArray([...shuffledNew, ...shuffledOld]).slice(0, QUIZ_LIMIT);
                
                if (finalPool.length === 0) {
                    alert("Sổ tay của bạn đang trống! Hãy ra ngoài thêm từ vào nhé.");
                    onBack(); return;
                }
            } else {
                // Ở chế độ Default, Flashcard vẫn ưu tiên chỉ học từ mới tinh
                finalPool = shuffledNew.slice(0, QUIZ_LIMIT);
                if (finalPool.length === 0) {
                    alert("🎉 Tuyệt vời! Bạn đã thuộc hết từ mới trong kho. Hãy nâng lên Level 1 hoặc qua Sổ tay ôn tập nhé!");
                    onBack(); return;
                }
            }
        }
        else if (DIFFICULTY_LEVEL >= 3) {
            // Level 3, 4: Trộn hết không cần biết cũ mới
            finalPool = [...shuffledNew, ...shuffledOld, ...shuffledNew, ...shuffledOld, ...sourceData].slice(0, QUIZ_LIMIT);
        } 
        else {
            // Level 1, 2
            if (settings.dataSource === "custom") {
                // Sổ tay: Ưu tiên học từ mới, thiếu thì đắp từ cũ vào ôn lại
                const targetNewCount = Math.min(shuffledNew.length, QUIZ_LIMIT);
                const targetOldCount = QUIZ_LIMIT - targetNewCount;
                const pickNew = shuffledNew.slice(0, targetNewCount);
                const pickOld = shuffledOld.slice(0, targetOldCount);
                finalPool = [...pickNew, ...pickOld]; 
            } else {
                // Default: Luôn giữ tỉ lệ 80% mới / 20% cũ
                const NEW_PERCENT = 0.8;
                let targetNewCount = Math.floor(QUIZ_LIMIT * NEW_PERCENT);
                let targetOldCount = QUIZ_LIMIT - targetNewCount;

                if (shuffledNew.length < targetNewCount) {
                    targetNewCount = shuffledNew.length;
                    targetOldCount = QUIZ_LIMIT - targetNewCount;
                } else if (shuffledOld.length < targetOldCount) {
                    targetOldCount = shuffledOld.length;
                    targetNewCount = QUIZ_LIMIT - targetOldCount;
                }

                const pickNew = shuffledNew.slice(0, targetNewCount);
                const pickOld = shuffledOld.slice(0, targetOldCount);
                finalPool = shuffleArray([...pickNew, ...pickOld]);
            }
        }
        let generatedQs = generateVocabQuestions(finalPool, fullData, DIFFICULTY_LEVEL);
        
        // ... (phần generate generatedQs từ selectedData giữ nguyên
      // === PHẦN TẠO BOSS MỚI TÍCH HỢP AI & XOAY MAP ===
      if (mode === "vocab" && generatedQs.length >= 3) {
          const availableWords = generatedQs.map(q => q); 
          const wordListStr = availableWords.map(w => w.word).join(", ");
          let aiKeywords = []; // Chuyển thành mảng để hứng nhiều từ AI đẻ ra

          // Độ dài từ khóa = đúng bằng số từ đang học (QUIZ_LIMIT), giới hạn 5-15
          const maxPossibleLen = Math.min(availableWords.length, 20);
          const targetRandomLen = Math.max(5, Math.min(QUIZ_LIMIT, maxPossibleLen));

          // 1. GỌI AI ĐỂ SINH DANH SÁCH TỪ KHÓA DỰA TRÊN TỪ VỰNG VỪA HỌC
          try {
              const API_KEY = getActiveKey();
              if (API_KEY && !API_KEY.includes("DÁN_MÃ")) {
                  
                  // --- THÊM: BỘ ĐẾM NGƯỢC 5 GIÂY CHỐNG TREO GAME ---
                  // Nếu sau 5 giây AI không trả lời -> Ép hủy kết nối để game load ngay!
                  const controller = new AbortController();
                  const timeoutId = setTimeout(() => controller.abort(), 10000);

                  // BƯỚC 1: Lấy danh sách Model chuẩn xác nhất từ Google
                  if (!window.globalCachedModel) {
                      const listRes = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${API_KEY}`, { signal: controller.signal });
                      const listData = await listRes.json();
                      const textModels = (listData.models || []).filter(m => m.supportedGenerationMethods && m.supportedGenerationMethods.includes("generateContent"));
                      const flashModel = textModels.find(m => m.name.includes("1.5-flash")) || textModels.find(m => m.name.includes("flash"));
<<<<<<< HEAD
                      window.globalCachedModel = flashModel ? flashModel.name : (textModels.length > 0 ? textModels[0].name : "models/gemini-3.8-flash");
=======
                      window.globalCachedModel = flashModel ? flashModel.name : (textModels.length > 0 ? textModels[0].name : "models/gemini-1.5-flash");
>>>>>>> db61ebddcc0367505d9b208cf01cdd45017a13e1
                  }

                  // BƯỚC 2: Gọi AI bằng Model tự động
                  const prompt = `Tôi vừa học các từ vựng tiếng Anh sau: ${wordListStr}. Hãy nghĩ ra 10 từ khóa tiếng Anh bí mật khác nhau.
                  YÊU CẦU BẮT BUỘC:
                  - Độ dài mỗi từ khóa phải đúng ${targetRandomLen} chữ cái.
                  - Từ khóa phải liên quan đến chủ đề chung của các từ vựng trên, hoặc mang ý nghĩa cổ vũ (như WIN, FOCUS, MASTER, SUCCESS).
                  - CHỈ TRẢ VỀ DANH SÁCH 10 TỪ, phân tách nhau bằng dấu phẩy (,). Không giải thích gì thêm, viết hoa toàn bộ.`;
                  
                  const apiUrl = `https://generativelanguage.googleapis.com/v1beta/${window.globalCachedModel}:generateContent?key=${API_KEY}`;
                  const res = await fetch(apiUrl, {
                      method: "POST", headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
                      signal: controller.signal // Ép bộ đếm ngược vào lệnh gọi AI
                  });
                  
                  clearTimeout(timeoutId); // Giải trừ bom hẹn giờ nếu AI trả lời sớm hơn 5s

                  const data = await res.json();
                  if (data.candidates && data.candidates.length > 0) {
                      const rawText = data.candidates[0].content.parts[0].text;
                      
                      // Tách chuỗi của AI thành mảng, lọc rác
                      aiKeywords = rawText.split(',')
                          .map(w => w.trim().toUpperCase().replace(/[^A-Z]/g, ''))
                          .filter(w => w.length >= 3 && w.length <= maxPossibleLen);
                          
                  }
              }
          } catch (e) { 
          }

          // 2. TẠO MẠNG LƯỚI CROSSWORD TỪ TỪ KHÓA
          // PHỤC HỒI LẠI DANH SÁCH TỪ KHÓA DỰ PHÒNG XỊN SÒ (Của bác đang bị mất, chỉ còn chữ "WIN")
          const fallbacks = ["WIN", "TOP", "PRO", "YES", "BEST", "GOOD", "FAST", "LEAD", "SMART", "GREAT", "FOCUS", "SUPER", "EXPERT", "MASTER", "WINNER", "GENIUS", "SUCCESS", "CHAMPION", "BRILLIANT","Dream", "Light", "Smile", "Brave", "Peace", "Future", "Beauty", "Spirit", "Strong", "Wisdom", "Success", "Freedom", "Passion", "Believe", "Journey", "Happiness", "Adventure", "Brilliant", "Confidence", "Motivation", "Creativity", "Inspiration", "Determination", "Perseverance", "Understanding", "Communication", "Imagination", "Responsibility", "Extraordinary", "Internationalization","Counterintelligence", "Hypercommunication", "Electroencephalogram", "Internationalization", "Counterrevolutionary","Characterization", "Misunderstanding", "Overachievement", "Interconnection", "Hyperactivation","Motivation", "Creativity", "Confidence", "Leadership", "Innovation","Dream", "Light", "Smile", "Brave", "Peace"];
          
          let validFallbacks = fallbacks.filter(w => w.length <= maxPossibleLen);
          validFallbacks = shuffleArray(validFallbacks); 
          validFallbacks.sort((a, b) => Math.abs(a.length - targetRandomLen) - Math.abs(b.length - targetRandomLen));
          
          // Ép hệ thống ưu tiên thử TOÀN BỘ danh sách từ khóa AI vừa nghĩ ra trước. Nếu xịt hết mới tới fallbacks!
          let keywordsToTry = [...aiKeywords, ...validFallbacks];

          let bossWords = [];
          let valid = false;
          let finalKeyword = "";

          // --- BỘ LỌC X-QUANG: Lột sạch (n), (v), (adj) trước khi xếp chữ ---
          const getCleanStr = (raw) => raw.replace(/\s*\(.*?\)\s*/g, '').trim();

          for (let targetKeyword of keywordsToTry) {
              for (let attempt = 0; attempt < 20; attempt++) {
                  bossWords = [];
                  valid = true;
                  for (let i = 0; i < targetKeyword.length; i++) {
                      const char = targetKeyword[i].toLowerCase();
                      
                      // CHỈ SO SÁNH VỚI CHỮ ĐÃ LỘT SẠCH TAG
                      let candidates = availableWords.filter(item => item.word && getCleanStr(item.word).toLowerCase().includes(char));
                      if (candidates.length === 0) { valid = false; break; }
                      
                      let picked = shuffleArray(candidates).find(c => !bossWords.some(bw => bw.word === c.word));
                      if (!picked) { valid = false; break; }
                      
                      let cleanWordText = getCleanStr(picked.word);
                      let charIndex = cleanWordText.toLowerCase().indexOf(char);
                      
                      // Lưu thêm trường cleanWord để dùng cho bản đồ
                      bossWords.push({ ...picked, cleanWord: cleanWordText, alignIdx: charIndex });
                  }
                  if (valid && bossWords.length === targetKeyword.length) break;
              }
              if (valid) { finalKeyword = targetKeyword; break; }
          }

          if (valid) {
              // 3. CHỌN NGẪU NHIÊN BẢN ĐỒ DỌC HOẶC NGANG
              const isVerticalMap = Math.random() > 0.5;

              // ĐÃ FIX: Push (thêm nối tiếp) câu Boss vào cuối thay vì ghi đè làm mất 1 từ vựng của người dùng
              generatedQs.push({
                  type: "crossword_boss",
                  words: bossWords,
                  keyword: finalKeyword,
                  isVerticalKeyword: isVerticalMap, // Lưu trạng thái xoay Map
                  question: "Thử thách cuối cùng - Ghép từ bạn vừa học!",
                  answer: "WIN"
              });
          }
      }

      setQuestionsData(generatedQs);
      } catch (error) {
        console.error(`Lỗi đồng bộ ${mode}:`, error);
      } finally {
        setLoadingData(false);
      }
    };
    fetchVocabFromSheets();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [selected, setSelected] = useState(null);
  const [timeLeft, setTimeLeft] = useState(TIME_PER_QUESTION);
  const [answerStatus, setAnswerStatus] = useState(null); 
  const [streak, setStreak] = useState(0);


  useEffect(() => {
    if (!loadingData && current < questionsData.length && selected === null && !isGameOver) {
        const currentQ = questionsData[current];
        
        // Câu nói chung cho các câu hỏi bằng tiếng Việt (Hỏi từ tiếng Anh tương ứng là gì)
        const defaultEnglishPrompt = "How do you say this in English?";
        
        if (currentQ.type === "typing") {
            typingInputRef.current?.focus();
            speakWord(defaultEnglishPrompt, 'en-US');
            
        } else if (currentQ.type === "scramble") {
            const letters = currentQ.answer.split('').map((char, index) => ({ id: index, char }));
            setScrambleAvailable(shuffleArray(letters));
            setScrambleSelected([]);
            speakWord(defaultEnglishPrompt, 'en-US');
            
        } else if (currentQ.type === "listening") {
            speakWord(currentQ.word, 'en-US'); 
            
        } else if (currentQ.type === "en_to_vn") {
            speakWord(`What does ${currentQ.word} mean?`, 'en-US'); 
            
        } else if (currentQ.type === "vn_to_en") {
            speakWord(defaultEnglishPrompt, 'en-US');
        }
    }
  }, [current, loadingData, questionsData, selected, isGameOver]);


  useEffect(() => {
    if (selected !== null || loadingData || isGameOver || DIFFICULTY_LEVEL === 4) return;
    
    // ĐÓNG BĂNG THỜI GIAN KHI GẶP TRÙM CUỐI
    if (questionsData[current]?.type === "crossword_boss") return;
    if (DIFFICULTY_LEVEL === 0) return;

    // --- TÍNH NĂNG MỚI: TỰ ĐỘNG NỘP BÀI KHI HẾT GIỜ ---
    if (timeLeft <= 0) { 
        const currentQ = questionsData[current];
        
        // 1. Nếu là câu gõ chữ và đang có nội dung -> Lấy đi chấm điểm!
        if (currentQ?.type === "typing" && typingValueRef.current.trim() !== "") {
            handleAnswer(typingValueRef.current);
            return;
        }
        // 2. Nếu là câu xếp chữ và đã kéo ít nhất 1 chữ -> Gộp lại lấy đi chấm điểm!
        if (currentQ?.type === "scramble" && scrambleSelectedRef.current.length > 0) {
            const word = scrambleSelectedRef.current.map(item => item.char).join('');
            handleAnswer(word);
            return;
        }
        
        // 3. Trường hợp chưa gõ gì hoặc câu trắc nghiệm -> Thu bài trắng (Hết giờ)
        handleAnswer(null); 
        return; 
    }
    
    const timer = setInterval(() => setTimeLeft((prev) => prev - 1), 1000);
    return () => clearInterval(timer);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timeLeft, selected, loadingData, isGameOver, DIFFICULTY_LEVEL, current, questionsData]);

  useEffect(() => {
    if (DIFFICULTY_LEVEL !== 4 || isGameOver || loadingData) return;
    const timer = setInterval(() => {
        setGlobalTime(prev => {
            if (prev <= 1) {
                setIsGameOver(true);
                playSound("timeout");
                return 0;
            }
            return prev - 1;
        });
    }, 1000);
    return () => clearInterval(timer);
  }, [isGameOver, loadingData, DIFFICULTY_LEVEL]);

  useEffect(() => {
      if (DIFFICULTY_LEVEL === 3 && lives !== null && lives <= 0) setIsGameOver(true);
  }, [lives, DIFFICULTY_LEVEL]);

  // HIỆU ỨNG PHÁO HOA X3 LẦN KHI KẾT THÚC BÀI
  useEffect(() => {
    const isFinished = isGameOver || (DIFFICULTY_LEVEL < 3 && questionsData.length > 0 && current >= questionsData.length);
    if (isFinished && DIFFICULTY_LEVEL < 3) {
      let count = 0;
      confetti({ particleCount: 120, spread: 90, origin: { y: 0.4 }, zIndex: 9999 });
      count++;
      const interval = setInterval(() => {
        confetti({ particleCount: 120, spread: 90, origin: { y: 0.4 }, zIndex: 9999 });
        count++;
        if (count >= 3) clearInterval(interval);
      }, 600);
      return () => clearInterval(interval);
    }
  }, [isGameOver, current, questionsData.length, DIFFICULTY_LEVEL]);

  // --- ĐẠO DIỄN ÂM NHẠC: CHỈ BẬT NHẠC Ở MÀN TRÙM CUỐI ---
  useEffect(() => {
    if (loadingData || questionsData.length === 0) return;

    const currentQ = questionsData[current];
    
    // Nếu đang ở câu Boss, game chưa kết thúc và người dùng đang bật nhạc -> Nổi nhạc lên!
    if (currentQ?.type === "crossword_boss" && !isGameOver && isMusicPlaying) {
        tryPlayGlobalBgm("Lỗi phát nhạc Boss:");
    } else {
        // Tắt nhạc khi ở các câu thường, hoặc khi đã qua màn
        globalBgm.pause();
    }

    // Đảm bảo tắt nhạc nếu người dùng bấm nút "Thoát" giữa chừng
    return () => globalBgm.pause();
  }, [current, questionsData, isGameOver, loadingData, isMusicPlaying]);

  const encourages = ["Không sao, thử lại nhé! 💪", "Cẩn thận xíu nào! 🌱", "Gần đúng rồi! 😅"];

  const handleComboRewards = (newStreak) => {
    if (newStreak === 1) {
      playSound("combo_1");
      return "Tuyệt vời! 👍";
    } else if (newStreak === 2) {
      playSound("combo_2");
      return "COMBO x2! Khá lắm! ⭐";
    } else if (newStreak === 3) {
      playSound("combo_3");
      confetti({ particleCount: 80, spread: 60, origin: { y: 0.6 } }); 
      return "🔥 COMBO x3! Đang đà xông lên! 🔥";
    } else if (newStreak === 4) {
      playSound("combo_4");
      confetti({ particleCount: 150, spread: 80, origin: { y: 0.5 } }); 
      return "⚡ COMBO x4! Quá nhạy bén! ⚡";
    } else {
      playSound("combo_max");
      confetti({ particleCount: 300, spread: 120, origin: { y: 0.4 } }); 
      return `👑 UNSTOPPABLE x${newStreak}! Thần đồng! 👑`;
    }
  };

  const handleAnswer = (userAnswer) => {
    if (isGameOver) return;
    const isTimeout = userAnswer === null;
    const actualOption = isTimeout ? "TIMEOUT" : userAnswer;
    setSelected(actualOption);

    const currentQ = questionsData[current];
    let isCorrect = false;

    if (!isTimeout) {
       // ĐÃ FIX: Bổ sung Flashcard vào danh sách miễn trừ phân biệt viết hoa/viết thường
       if (currentQ.type === "typing" || currentQ.type === "scramble" || currentQ.type === "flashcard") {
           isCorrect = actualOption.trim().toLowerCase() === currentQ.answer.trim().toLowerCase();
       } else {
           isCorrect = actualOption === currentQ.answer;
       }
    }
    
<<<<<<< HEAD
    updateGlobal(mode, isCorrect, currentQ.word, currentQ);
=======
    updateGlobal(mode, isCorrect, currentQ.word);
>>>>>>> db61ebddcc0367505d9b208cf01cdd45017a13e1

    if (isCorrect) {
      const newStreak = streak + 1;
      setScore(score + 1);
      setStreak(newStreak); 

      if (currentQ.type === "crossword_boss") {
          playSound("finish");
          setIsGameOver(true);
          return; // Dừng hàm lại đây, không hiện thêm bảng Feedback bên dưới nữa!
      }
      
      const msg = handleComboRewards(newStreak);
      setAnswerStatus({ type: "correct", streak: newStreak, text: msg });
      
      if (DIFFICULTY_LEVEL === 4) setGlobalTime(t => t + 3); 
    } else {
      playSound(isTimeout ? "timeout" : "wrong");
      setStreak(0); 
      
      if (DIFFICULTY_LEVEL === 3) {
          setLives(l => l - 1); 
          setAnswerStatus({ type: "wrong", streak: 0, text: isTimeout ? "⏰ Hết giờ! -1 ❤️" : "❌ Sai rồi! -1 ❤️" });
      } else if (DIFFICULTY_LEVEL === 4) {
          setGlobalTime(t => t - 5); 
          setAnswerStatus({ type: "wrong", streak: 0, text: "❌ Sai rồi! Bị trừ 5 giây!" });
      } else {
          setAnswerStatus({ type: "wrong", streak: 0, text: isTimeout ? "⏰ Hết giờ mất rồi!" : encourages[Math.floor(Math.random() * encourages.length)] });
          setQuestionsData((prev) => {
            const newData = [...prev];
            
            // 1. TẠM CẤT TRÙM CUỐI (BOSS) ĐI ĐỂ BẢO VỆ VỊ TRÍ CUỐI CÙNG
            let bossItem = null;
            if (newData.length > 0 && newData[newData.length - 1].type === "crossword_boss") {
                bossItem = newData.pop();
            }

            // Tính toán vị trí chèn sau khi đã cất Boss
            const remaining = newData.length - current - 1;
            let insertIndex = newData.length; 
            if (remaining > 3) insertIndex = current + 2 + Math.floor(Math.random() * (remaining - 1));
            
            // ✅ SỬA LẠI
            const originalItem = newData[current];
            const penaltyItem = { ...originalItem };
            if (originalItem.options) {
                const shuffledOptions = shuffleArray([...originalItem.options]);
                penaltyItem.options = shuffledOptions;
                // Giữ answer khớp với options sau shuffle
                penaltyItem.answer = originalItem.answer;
            }
            newData.splice(insertIndex, 0, penaltyItem);

            // 4. TRẢ BOSS VỀ LẠI VỊ TRÍ CHỐT HẠ ĐỂ KẾT GAME
            if (bossItem) {
                newData.push(bossItem);
            }

            return newData;
          });
      }
    }
  };

 // --- THÊM TÍNH NĂNG: ẤN ENTER ĐỂ QUA CÂU HOẶC HOÀN THÀNH BOSS ---
  useEffect(() => {
    const handleEnterKey = (e) => {
        const currentQ = questionsData[current];
        if (!currentQ) return;

        // --- PHÍM SPACE: Lật thẻ flashcard (TÁCH RIÊNG khỏi Enter) ---
        if (e.code === "Space" && currentQ.type === "flashcard" && flashcardPhase === "learn") {
            const tag = document.activeElement?.tagName;
            if (tag !== "INPUT" && tag !== "TEXTAREA") {
                e.preventDefault();
                document.activeElement?.blur(); // Trả focus khỏi button nếu có
                playSound("click");
                setIsFlipped(prev => !prev);
                return;
            }
        }

        // --- PHÍM V: Đọc từ tiếng Anh (TÁCH RIÊNG khỏi Enter) ---
        if ((e.key === "v" || e.key === "V") && currentQ.type === "flashcard" && flashcardPhase === "learn") {
            const tag = document.activeElement?.tagName;
            if (tag !== "INPUT" && tag !== "TEXTAREA") {
                e.preventDefault();
                speakWord(currentQ.word, 'en-US');
                return;
            }
        }

        if (e.key === "Enter") {
            // 1. Chuyển câu tiếp theo nếu đang hiện giải thích (đã trả lời xong)
            if (selected !== null && answerStatus !== null && currentQ.type !== "crossword_boss") {
                e.preventDefault();
                nextQuestion();
                return;
            }

            // 2. Nhấn Hoàn Thành khi làm xong Boss (Chỉ khi đã giải mã xong từ khóa)
            if (currentQ.type === "crossword_boss" && !isGameOver) {
                const isAllCorrect = currentQ.words.every((item, idx) => 
                    (crosswordInputs[idx] || "").toLowerCase().trim() === item.word.toLowerCase().trim()
                );
                // Đã điền xong map VÀ đã gõ đúng từ khóa
                if (isAllCorrect && isKeywordSolved) {
                    e.preventDefault();
                    handleAnswer("WIN");
                }
            }

            // 3. Nhấn Enter để chuyển sang chế độ gõ từ (Flashcard)
            if (currentQ.type === "flashcard" && flashcardPhase === "learn") {
                e.preventDefault();
                playSound("click");
                setFlashcardPhase("test");
                setTypingValue("");
                setTimeout(() => typingInputRef.current?.focus(), 100);
            }
        }
    };

    window.addEventListener("keydown", handleEnterKey);
    return () => window.removeEventListener("keydown", handleEnterKey);
  }, [current, questionsData, selected, answerStatus, isGameOver, crosswordInputs, flashcardPhase]); // <- Đã cập nhật mảng phụ thuộc

  // --- THÊM TÍNH NĂNG: GỌI AI CHUẨN BỊ TRƯỚC BÀI GIẢI THÍCH KHI VỪA GẶP BOSS ---
  useEffect(() => {
    const currentQ = questionsData[current];
    if (currentQ && currentQ.type === "crossword_boss") {
        fetchKeywordExplanation(currentQ.keyword);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current, questionsData]); // Đã xóa bỏ các điều kiện dễ gây lặp vô tận

  // --- THÊM TÍNH NĂNG: GÕ BÀN PHÍM CHO CÂU HỎI XẾP CHỮ (SCRAMBLE) ---
  useEffect(() => {
    const currentQ = questionsData[current];
    // Chỉ kích hoạt khi đang ở câu xếp chữ, game đang chạy và chưa nộp bài
    if (!currentQ || currentQ.type !== "scramble" || selected !== null || isGameOver) return;

    const handleKeyDown = (e) => {
        // Bỏ qua nếu người dùng đang xài phím tắt (Ctrl+R, Alt+Tab...)
        if (e.ctrlKey || e.altKey || e.metaKey) return;

        const key = e.key.toLowerCase();

        // 1. Nếu ấn Enter -> Nộp bài (chỉ nộp được khi đã kéo hết chữ)
        if (key === "enter") {
            e.preventDefault();
            if (scrambleAvailable.length === 0) {
                submitScramble();
            }
            return;
        }

        // 2. Nếu ấn Backspace (Nút Xóa) -> Trả lại ký tự cuối cùng vừa chọn
        if (key === "backspace") {
            e.preventDefault();
            if (scrambleSelected.length > 0) {
                const lastItem = scrambleSelected[scrambleSelected.length - 1];
                handleScrambleClick(lastItem, false);
            }
            return;
        }

        // 3. Nếu ấn các phím chữ cái (A-Z)
        if (/^[a-z]$/.test(key)) {
            // Tìm chữ cái đó trong rổ (nếu chữ đó có tồn tại thì mới cho nhặt)
            const foundItem = scrambleAvailable.find(item => item.char.toLowerCase() === key);
            if (foundItem) {
                handleScrambleClick(foundItem, true);
            }
        }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [current, questionsData, selected, isGameOver, scrambleAvailable, scrambleSelected]);

  const handleScrambleClick = (letterObj, fromAvailable) => {
      if (selected !== null) return;
      playSound("click");
      if (fromAvailable) {
          setScrambleAvailable(prev => prev.filter(item => item.id !== letterObj.id));
          setScrambleSelected(prev => [...prev, letterObj]);
      } else {
          setScrambleSelected(prev => prev.filter(item => item.id !== letterObj.id));
          setScrambleAvailable(prev => [...prev, letterObj]);
      }
  };

  const submitScramble = () => {
      const word = scrambleSelected.map(item => item.char).join('');
      handleAnswer(word);
  };

  const handleTypingSubmit = (e) => {
      e.preventDefault();
      if(typingValue.trim() !== "") {
          handleAnswer(typingValue);
      }
  }

  const nextQuestion = () => {
    playSound("click");
    setSelected(null);
    setAnswerStatus(null); 
    setTypingValue(""); 
    setCrosswordInputs({});

    // --- THÊM 2 DÒNG NÀY ---
    setFlashcardPhase("learn");
    setIsFlipped(false);

    setKeywordInput("");
    setIsKeywordSolved(false);
    setKeywordExplanation("");
    setBossGameChoice("cross");

    const nextIdx = current + 1;
    setCurrent(nextIdx);
    setTimeLeft(TIME_PER_QUESTION); 
    if (nextIdx >= questionsData.length && DIFFICULTY_LEVEL < 3) playSound("finish");
  };

  const handleBackToHome = () => {
    playSound("click");
    onBack(); 
  };

  // 🆕 LUỒNG HỌC 5 GIAI ĐOẠN CHO LEVEL 0: Quiz -> Song ngữ -> Flashcard -> Bắn từ -> Crossword
  // questionsData ở Level 0 có cấu trúc: [N câu Quiz] + [N câu Flashcard] + [1 câu Crossword (nếu có)]
  if (DIFFICULTY_LEVEL === 0 && !loadingData && questionsData.length > 0) {
    const hasCrossword = questionsData[questionsData.length - 1]?.type === "crossword_boss";
    const totalCore = hasCrossword ? questionsData.length - 1 : questionsData.length;
    const N = Math.floor(totalCore / 2);

    // GIAI ĐOẠN 2 — SONG NGỮ: chèn ngay sau khi làm xong hết Quiz (current === N), trước khi vào Flashcard
    if (N > 0 && current === N && !songNguDone) {
      const storyWords = level0PhaseWords;
      if (storyWords.length > 0) {
        return (
          <StoryMode
            key="story-mode-stable"
            words={storyWords}
            settings={settings}
            embedded={true}
            onComplete={() => { setSongNguDone(true); }}
            onBack={onBack}
            updateGlobal={updateGlobal}
            onSaveWord={onSaveWord}
          />
        );
      }
      setSongNguDone(true);
    }

    // GIAI ĐOẠN 4 — BẮN TỪ: chèn ngay sau khi làm xong hết Flashcard (current === N*2), trước Crossword
    if (N > 0 && current === N * 2 && !banTuDone) {
      const blastWords = level0PhaseWords;
      if (blastWords.length >= 4) {
        return (
          <div className="container">
            <BlastGame
              key="blast-mode-stable"
              words={blastWords}
              onWin={() => {
                setBanTuDone(true);
                if (hasCrossword) { setCurrent(questionsData.length - 1); }
                else { setIsGameOver(true); }
              }}
              onBack={onBack}
              initialLives={settings.survivalLives || 3}
            />
          </div>
        );
      }
      // Không đủ từ để chơi Bắn từ -> bỏ qua giai đoạn này
      setBanTuDone(true);
      if (hasCrossword) { setCurrent(questionsData.length - 1); }
      else { setIsGameOver(true); }
    }
  }

  // ĐÃ FIX: Thông báo Loading xịn xò đổi theo từng Level
  if (loadingData) {
  return (
    <div style={{ 
      position: "fixed", 
      inset: 0, 
      display: "flex", 
      alignItems: "center", 
      justifyContent: "center", 
      background: "linear-gradient(135deg, #f5f7fa 0%, #e8edf5 100%)", 
      fontFamily: "inherit" 
    }}>
      <style>{`
        @keyframes pulse-ring {
          0% { transform: scale(0.8); box-shadow: 0 0 0 0 rgba(67, 160, 71, 0.5); }
          70% { transform: scale(1); box-shadow: 0 0 0 25px rgba(67, 160, 71, 0); }
          100% { transform: scale(0.8); box-shadow: 0 0 0 0 rgba(67, 160, 71, 0); }
        }
        @keyframes shimmer-loading {
          0% { transform: translateX(-150%); }
          100% { transform: translateX(250%); }
        }
        @keyframes fadeInUp {
          from { opacity: 0; transform: translateY(20px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>

      {/* Khung Card chính */}
      <div style={{ 
        backgroundColor: "#fff", 
        padding: "40px 32px", 
        borderRadius: "28px", 
        boxShadow: "0 20px 40px rgba(0,0,0,0.12)", 
        textAlign: "center", 
        maxWidth: "380px", 
        width: "100%", 
        border: "1px solid rgba(0,0,0,0.05)", 
        animation: "fadeInUp 0.4s ease-out" 
      }}>
        
        {/* Icon động */}
        <div style={{ position: "relative", width: "80px", height: "80px", margin: "0 auto 24px auto" }}>
          <div style={{ 
            position: "absolute", 
            top: 0, 
            left: 0, 
            right: 0, 
            bottom: 0, 
            borderRadius: "50%", 
            animation: "pulse-ring 1.8s infinite" 
          }}></div>
          <div style={{ 
            position: "absolute", 
            top: 0, 
            left: 0, 
            right: 0, 
            bottom: 0, 
            backgroundColor: "#fff", 
            borderRadius: "50%", 
            display: "flex", 
            justifyContent: "center", 
            alignItems: "center", 
            fontSize: "44px", 
            zIndex: 2, 
            boxShadow: "0 4px 15px rgba(0,0,0,0.1)", 
            border: "2px solid #e8f5e9" 
          }}>
            {DIFFICULTY_LEVEL === 0 ? "🎴" : "📚"}
          </div>
        </div>

        {/* Tiêu đề */}
        <h2 style={{ 
          fontSize: "20px", 
          color: "#2e7d32", 
          marginBottom: "12px", 
          fontWeight: "700",
          letterSpacing: "-0.3px"
        }}>
          {DIFFICULTY_LEVEL === 0 ? "Đang chuẩn bị thẻ bài..." : "Đang tải dữ liệu từ vựng..."}
        </h2>
        
        {/* Mô tả */}
        <p style={{ 
          color: "#6b7280", 
          fontSize: "14px", 
          margin: "0 0 28px 0",
          lineHeight: "1.5"
        }}>
          {DIFFICULTY_LEVEL === 0 
            ? "Hệ thống đang tổng hợp flashcard cho bạn..." 
            : "Đang đồng bộ từ điển và chuẩn bị câu hỏi..."}
        </p>

        {/* Thanh Loading Shimmer */}
        <div style={{ 
          width: "100%", 
          height: "6px", 
          backgroundColor: "#e8f5e9", 
          borderRadius: "10px", 
          overflow: "hidden", 
          position: "relative" 
        }}>
          <div style={{ 
            position: "absolute", 
            top: 0, 
            left: 0, 
            bottom: 0, 
            width: "40%", 
            borderRadius: "10px",
            background: "linear-gradient(90deg, transparent, #4CAF50, #66bb6a, #4CAF50, transparent)", 
            animation: "shimmer-loading 1.5s infinite linear" 
          }}></div>
        </div>

        {/* Dòng chữ nhỏ phía dưới */}
        <p style={{ 
          marginTop: "20px", 
          fontSize: "11px", 
          color: "#9ca3af",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: "6px"
        }}>
          <span style={{ display: "inline-block", width: "6px", height: "6px", borderRadius: "50%", backgroundColor: "#4CAF50", animation: "pulse-ring 1.2s infinite" }}></span>
          Đang kết nối kho từ vựng...
        </p>
      </div>
    </div>
  );
}

if (questionsData.length === 0) {
  return (
    <div style={{ minHeight:"100vh", display:"flex", alignItems:"center", justifyContent:"center", background:"linear-gradient(135deg,#f5f7fa,#e8edf5)", flexDirection:"column", gap:"16px", padding:"20px", textAlign:"center" }}>
      <div style={{ fontSize:"52px" }}>⚠️</div>
<<<<<<< HEAD
      <h2 style={{ color:"#d32f2f", margin:0 }}>{Array.isArray(reviewItems) ? "Không tìm thấy câu ôn tập" : "Không tải được dữ liệu"}</h2>
      <p style={{ color:"#666", fontSize:"15px", maxWidth:"300px" }}>{Array.isArray(reviewItems) ? "Nguồn câu hỏi không còn khả dụng. Hãy quay lại và chọn nội dung ôn khác." : "Kiểm tra kết nối mạng rồi thử lại nhé."}</p>
=======
      <h2 style={{ color:"#d32f2f", margin:0 }}>Không tải được dữ liệu</h2>
      <p style={{ color:"#666", fontSize:"15px", maxWidth:"300px" }}>Kiểm tra kết nối mạng rồi thử lại nhé.</p>
>>>>>>> db61ebddcc0367505d9b208cf01cdd45017a13e1
      <button onClick={onBack} style={{ padding:"13px 28px", background:"linear-gradient(135deg,#1565c0,#1976d2)", color:"white", borderRadius:"12px", border:"none", cursor:"pointer", fontWeight:"bold", fontSize:"16px", fontFamily:"inherit" }}>← Quay lại</button>
    </div>
  );
}

  if (isGameOver || (DIFFICULTY_LEVEL < 3 && current >= questionsData.length)) {
    const isWin = DIFFICULTY_LEVEL < 3;
    const acc = current > 0 ? Math.round((score/current)*100) : 0;
    return (
      <div style={{ minHeight:"100vh", display:"flex", alignItems:"center", justifyContent:"center", background:isWin?"linear-gradient(135deg,#e8f5e9,#f1f8e9)":"linear-gradient(135deg,#ffebee,#fce4ec)", padding:"20px" }}>
        <div style={{ textAlign:"center", width:"100%", maxWidth:"380px" }}>
          <div style={{ fontSize:"64px", marginBottom:"12px" }}>{isWin ? "🎉" : "☠️"}</div>
          <h1 style={{ color:isWin?"#2e7d32":"#c62828", fontWeight:"900", fontSize:"28px", margin:"0 0 6px 0" }}>{isWin ? "Hoàn thành!" : "Game Over"}</h1>
          <p style={{ color:"#666", marginBottom:"24px" }}>{DIFFICULTY_LEVEL===3 ? `Sống sót qua ${score} câu!` : DIFFICULTY_LEVEL===4 ? `Tốc độ đúng ${score} câu!` : "Bạn đã ôn tập xong phiên này!"}</p>
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:"12px", marginBottom:"24px" }}>
            <div style={{ background:"white", borderRadius:"16px", padding:"16px", boxShadow:"0 2px 12px rgba(0,0,0,0.08)" }}>
              <div style={{ fontSize:"28px", fontWeight:"900", color:"#4CAF50" }}>{score}</div>
              <div style={{ fontSize:"12px", color:"#888", marginTop:"2px" }}>✅ Câu đúng</div>
            </div>
            {isWin && <div style={{ background:"white", borderRadius:"16px", padding:"16px", boxShadow:"0 2px 12px rgba(0,0,0,0.08)" }}>
              <div style={{ fontSize:"28px", fontWeight:"900", color:"#F44336" }}>{current-score}</div>
              <div style={{ fontSize:"12px", color:"#888", marginTop:"2px" }}>❌ Câu sai</div>
            </div>}
            <div style={{ background:"white", borderRadius:"16px", padding:"16px", boxShadow:"0 2px 12px rgba(0,0,0,0.08)" }}>
              <div style={{ fontSize:"28px", fontWeight:"900", color:"#FF9800" }}>{acc}%</div>
              <div style={{ fontSize:"12px", color:"#888", marginTop:"2px" }}>🎯 Chính xác</div>
            </div>
            <div style={{ background:"white", borderRadius:"16px", padding:"16px", boxShadow:"0 2px 12px rgba(0,0,0,0.08)" }}>
              <div style={{ fontSize:"28px", fontWeight:"900", color:"#2196F3" }}>{current}</div>
              <div style={{ fontSize:"12px", color:"#888", marginTop:"2px" }}>📊 Tổng câu</div>
            </div>
          </div>
          <button onClick={handleBackToHome} style={{ width:"100%", padding:"15px", background:isWin?"linear-gradient(135deg,#2e7d32,#43a047)":"linear-gradient(135deg,#c62828,#e53935)", color:"white", borderRadius:"14px", border:"none", cursor:"pointer", fontWeight:"bold", fontSize:"17px", fontFamily:"inherit", boxShadow:"0 6px 18px rgba(0,0,0,0.2)" }}>
            🏠 Về trang chủ
          </button>
        </div>
      </div>
    );
  }

  const currentQ = questionsData[current];
  const timePercentage = (timeLeft / TIME_PER_QUESTION) * 100;

  // 🆕 LEVEL 0: nhãn + số đếm hiển thị đúng theo TỪNG giai đoạn (không phải tổng toàn bộ 2N+1 câu)
  let level0PhaseLabel = "🎴 Flashcard";
  let level0Counter = `${current + 1}/${questionsData.length}`;
  if (DIFFICULTY_LEVEL === 0) {
    const hasCrosswordNow = questionsData[questionsData.length - 1]?.type === "crossword_boss";
    const totalCoreNow = hasCrosswordNow ? questionsData.length - 1 : questionsData.length;
    const N0 = Math.floor(totalCoreNow / 2);
    if (currentQ?.type === "en_to_vn") {
      level0PhaseLabel = "📝 Quiz";
      level0Counter = `${current + 1}/${N0}`;
    } else if (currentQ?.type === "flashcard") {
      level0PhaseLabel = "🎴 Flashcard";
      level0Counter = `${current - N0 + 1}/${N0}`;
    } else if (currentQ?.type === "crossword_boss") {
      level0PhaseLabel = "🧩 Crossword";
      level0Counter = "Thử thách cuối";
    }
  }

  let comboClass = "";
  if (answerStatus) {
      if (answerStatus.type === "wrong" || answerStatus.type === "timeout") comboClass = "feedback-wrong";
      else if (answerStatus.streak >= 5) comboClass = "combo-max";
      else if (answerStatus.streak === 4) comboClass = "combo-4";
      else if (answerStatus.streak === 3) comboClass = "combo-3";
      else if (answerStatus.streak === 2) comboClass = "combo-2";
      else comboClass = "combo-1";
  }

  // ========== PHẦN THAY THẾ HOÀN TOÀN CHO GIAO DIỆN WordQuiz ==========
// Tìm dòng: return ( trong component WordQuiz và thay thế từ đó đến hết component

// ========== PHẦN THAY THẾ CHO GIAO DIỆN WordQuiz - KHÔNG CÓ TRA TỪ ĐIỂN ==========

return (
  <div style={{ 
    position: "fixed", 
    inset: 0, 
    display: "flex", 
    justifyContent: "center", 
    alignItems: "center",
    background: "transparent",  // Thay vì linear-gradient
    overflow: "hidden", 
    fontFamily: "inherit",
    padding: "12px"
  }}>
    
    <div id="vocab-quiz-content" style={{ 
      width: "100%", 
      maxWidth: "550px",
      backgroundColor: "white", 
      borderRadius: "20px", 
      boxShadow: "0 20px 40px rgba(0,0,0,0.12)", 
      padding: "20px", 
      overflowY: "auto",
      maxHeight: "calc(100vh - 24px)",
      border: "1px solid rgba(0,0,0,0.05)",
      display: "flex",
      flexDirection: "column"
    }}>

      {/* THANH TRẠNG THÁI */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", background: "linear-gradient(135deg,#43a047,#66bb6a)", borderRadius: "14px", padding: "8px 14px", marginBottom: "16px", gap: "8px", flexShrink: 0 }}>
        <div style={{ flex: 1, display: "flex", justifyContent: "flex-start" }}>
          <button 
            onClick={() => { 
              if(streak >= REQUIRED_STREAK || DIFFICULTY_LEVEL === 0) { playSound("click"); onBack(); }
            }} 
            style={{ padding: "6px 14px", fontSize: "13px", cursor: (streak >= REQUIRED_STREAK || DIFFICULTY_LEVEL === 0) ? "pointer" : "not-allowed", backgroundColor: (streak >= REQUIRED_STREAK || DIFFICULTY_LEVEL === 0) ? "rgba(255,255,255,0.25)" : "rgba(255,255,255,0.1)", color: "white", border: "none", borderRadius: "10px", fontWeight: "bold", margin: 0, flexShrink: 0 }}
          >
            ⬅ {streak >= REQUIRED_STREAK || DIFFICULTY_LEVEL === 0 ? "🔓" : `🔒 ${streak}/${REQUIRED_STREAK}`}
          </button>
        </div>

        <div style={{ flex: "0 0 auto", display: "flex", alignItems: "center", justifyContent: "center", backgroundColor: "rgba(255,255,255,0.2)", padding: "6px 16px", borderRadius: "30px", backdropFilter: "blur(4px)", flexShrink: 0 }}>
          <span style={{ fontWeight: "bold", color: "white", fontSize: "15px", textAlign: "center", whiteSpace: "nowrap" }}>
            {DIFFICULTY_LEVEL === 0 ? level0PhaseLabel : (DIFFICULTY_LEVEL === 4 ? `⏱️ ${globalTime}s` : `⏱️ ${timeLeft}s`)}
          </span>
        </div>

        <div style={{ flex: 1, display: "flex", justifyContent: "flex-end", alignItems: "center", gap: "8px" }}>
          {DIFFICULTY_LEVEL === 3 ? (
            <div style={{ 
                display: "flex", alignItems: "center", gap: "5px", fontSize: "14px", whiteSpace: "nowrap", flexShrink: 0,
                padding: lives === 1 ? "4px 12px" : "0",
                backgroundColor: lives === 1 ? "rgba(244,67,54,0.3)" : "transparent",
                borderRadius: "20px",
                color: "white",
                fontWeight: "bold",
                animation: lives === 1 ? "heartbeat 0.8s infinite" : "none"
            }}>
               {lives === 1 ? "🔥 MẠNG CUỐI" : `${lives} ❤️`}
            </div>
          ) : (
            <span style={{ color: "white", fontSize: "14px", whiteSpace: "nowrap", fontWeight: "bold", flexShrink: 0, backgroundColor: "rgba(0,0,0,0.2)", padding: "4px 12px", borderRadius: "20px" }}>
              {DIFFICULTY_LEVEL === 4 ? `Đúng: ${score}` : (DIFFICULTY_LEVEL === 0 ? level0Counter : `${current + 1}/${questionsData.length}`)}
            </span>
          )}
        </div>
      </div>

      {/* THANH TIẾN TRÌNH THỜI GIAN */}
      {DIFFICULTY_LEVEL > 0 && DIFFICULTY_LEVEL < 4 && currentQ?.type !== "crossword_boss" && currentQ?.type !== "flashcard" && (
        <div style={{ width: "100%", height: "6px", backgroundColor: "rgba(0,0,0,0.08)", borderRadius: "3px", overflow: "hidden", marginBottom: "24px" }}>
          <div style={{ height: "100%", width: `${timePercentage}%`, backgroundColor: timeLeft <= 3 ? "#ef5350" : "#66bb6a", transition: "width 1s linear", borderRadius: "3px" }} />
        </div>
      )}

      {/* --- CÁC KIỂU CÂU HỎI --- */}
      
      {/* GIAO DIỆN FLASHCARD (LEVEL 0) */}
      {currentQ.type === "flashcard" && (
        <div style={{ animation: "popIn 0.3s ease-out", display: "flex", flexDirection: "column", alignItems: "center" }}>
            {flashcardPhase === "learn" ? (
                <>
                    <h2 style={{ fontSize: "18px", color: "#2c3e50", marginBottom: "8px", fontWeight: "600" }}>Lật thẻ để học từ 🎴</h2>
                    {currentQ.topic && (
                      <span style={{ display: "inline-block", fontSize: "12px", fontWeight: "bold", color: "#8e24aa", backgroundColor: "#f3e5f5", padding: "3px 12px", borderRadius: "20px", border: "1px solid #ce93d8", marginBottom: "12px" }}>
                        🏷️ {currentQ.topic}
                      </span>
                    )}

                    <div
                        onClick={() => { playSound("click"); setIsFlipped(!isFlipped); }}
                        style={{ width: "100%", maxWidth: "340px", height: "260px", perspective: "1000px", cursor: "pointer", marginBottom: "30px" }}
                    >
                        <div style={{
                            width: "100%", height: "100%", transition: "transform 0.6s", transformStyle: "preserve-3d", position: "relative",
                            transform: isFlipped ? "rotateY(180deg)" : "rotateY(0deg)"
                        }}>
                            <div style={{
                                position: "absolute", width: "100%", height: "100%", backfaceVisibility: "hidden",
                                backgroundColor: "#2196F3", color: "white", borderRadius: "20px", display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center",
                                boxShadow: "0 12px 24px rgba(0,0,0,0.15)", border: "4px solid #90caf9",
                                padding: "20px", boxSizing: "border-box", overflow: "hidden"
                            }}>
                                <span style={{ fontSize: "clamp(20px, 5vw, 34px)", fontWeight: "bold", textAlign: "center", padding: "0 10px", lineHeight: "1.3", wordBreak: "break-word", width: "100%" }}>{currentQ.word}</span>
                                <span style={{ fontSize: "clamp(14px, 3.5vw, 18px)", fontStyle: "italic", opacity: 0.8, marginTop: "8px", textAlign: "center", width: "100%" }}>{currentQ.phonetic}</span>
                                <button
                                    onClick={(e) => { e.stopPropagation(); speakWord(currentQ.word, 'en-US'); }}
                                    onMouseDown={(e) => { e.preventDefault(); }}
                                    title="Nghe phát âm (phím V)"
                                    style={{
                                        marginTop: "16px",
                                        backgroundColor: "rgba(255,255,255,0.25)",
                                        border: "2px solid rgba(255,255,255,0.6)",
                                        borderRadius: "50%",
                                        width: "48px", height: "48px",
                                        fontSize: "22px",
                                        cursor: "pointer",
                                        display: "flex", alignItems: "center", justifyContent: "center",
                                        transition: "background 0.2s",
                                        color: "white"
                                    }}
                                    onMouseEnter={e => e.currentTarget.style.backgroundColor = "rgba(255,255,255,0.4)"}
                                    onMouseLeave={e => e.currentTarget.style.backgroundColor = "rgba(255,255,255,0.25)"}
                                >
                                    🔊
                                </button>
                            </div>
                            
                            <div style={{
                                position: "absolute", width: "100%", height: "100%", backfaceVisibility: "hidden",
                                backgroundColor: "#4CAF50", color: "white", borderRadius: "20px", display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center",
                                transform: "rotateY(180deg)", boxShadow: "0 12px 24px rgba(0,0,0,0.15)", border: "4px solid #a5d6a7",
                                padding: "20px", boxSizing: "border-box", overflowY: "auto"
                            }}>
                                {currentQ.meaning ? (
                                    <span style={{ fontSize: "22px", fontWeight: "bold", textAlign: "center", width: "100%", lineHeight: "1.4" }}>{currentQ.meaning}</span>
                                ) : (
                                    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "8px", width: "100%" }}>
                                        {currentQ.noun_meaning && <span style={{ fontSize: "18px", fontWeight: "bold", textAlign: "center", lineHeight: "1.4" }}><span style={{ opacity: 0.8, fontSize: "14px" }}>(n)</span> {currentQ.noun_meaning}</span>}
                                        {currentQ.verb_meaning && <span style={{ fontSize: "18px", fontWeight: "bold", textAlign: "center", lineHeight: "1.4" }}><span style={{ opacity: 0.8, fontSize: "14px" }}>(v)</span> {currentQ.verb_meaning}</span>}
                                        {currentQ.adj_meaning && <span style={{ fontSize: "18px", fontWeight: "bold", textAlign: "center", lineHeight: "1.4" }}><span style={{ opacity: 0.8, fontSize: "14px" }}>(adj)</span> {currentQ.adj_meaning}</span>}
                                    </div>
                                )}
                                {currentQ.usage && (
                                    <span style={{ fontSize: "14px", fontStyle: "italic", opacity: 0.9, marginTop: "15px", textAlign: "center", borderTop: "1px solid rgba(255,255,255,0.3)", paddingTop: "12px", width: "100%", lineHeight: "1.3" }}>
                                        "{currentQ.usage}"
                                    </span>
                                )}
                            </div>
                        </div>
                    </div>

                    <button
                        onClick={() => { playSound("click"); setFlashcardPhase("test"); setTypingValue(""); setTimeout(() => typingInputRef.current?.focus(), 100); }}
                        style={{ width: "100%", maxWidth: "340px", padding: "14px", fontSize: "16px", backgroundColor: "#FF9800", color: "white", borderRadius: "12px", border: "none", fontWeight: "bold", cursor: "pointer", boxShadow: "0 4px 12px rgba(0,0,0,0.1)" }}
                    >
                        Đã thuộc ➡️ Gõ lại từ này ✍️
                    </button>
                </>
            ) : (
                <>
                    <h2 style={{ fontSize: "20px", color: "#2c3e50", marginBottom: "12px", fontWeight: "600" }}>Gõ lại từ tiếng Anh có nghĩa là:</h2>
                    <h3 style={{ fontSize: "26px", color: "#4CAF50", marginBottom: "25px", textAlign: "center" }}>
                        "{currentQ.meaning || [
                            currentQ.noun_meaning && `(n) ${currentQ.noun_meaning}`,
                            currentQ.verb_meaning && `(v) ${currentQ.verb_meaning}`,
                            currentQ.adj_meaning && `(adj) ${currentQ.adj_meaning}`,
                        ].filter(Boolean).join(' / ')}"
                    </h3>
                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            if(typingValue.trim() === "") return;
                            
                            if(typingValue.trim().toLowerCase() === currentQ.answer.toLowerCase()) {
                                handleAnswer(typingValue);
                            } else {
                                playSound("wrong");
                                updateGlobal(mode, false, currentQ.word);
                                setFlashcardPhase("learn");
                                setIsFlipped(false);
                                setTypingValue("");
                            }
                        }}
                        style={{ width: "100%", maxWidth: "340px" }}
                        noValidate
                    >
                        <input
                            ref={typingInputRef} type="text" value={typingValue} onChange={(e) => setTypingValue(e.target.value)}
                            placeholder="Nhập tiếng Anh..."
                            style={{ width: "100%", padding: "15px", fontSize: "20px", textAlign: "center", borderRadius: "12px", border: "2px solid #e0e0e0", outline: "none", textTransform: "lowercase", marginBottom: "16px", fontWeight: "500" }}
                            autoComplete="off" autoCorrect="off" spellCheck="false"
                        />
                        <button type="submit" style={{ width: "100%", padding: "14px", fontSize: "16px", backgroundColor: typingValue.trim() ? "#2196F3" : "#b0bec5", color: "white", borderRadius: "12px", border: "none", cursor: typingValue.trim() ? "pointer" : "not-allowed", fontWeight: "bold" }}>Kiểm tra</button>
                        <button type="button" onClick={() => { playSound("click"); setFlashcardPhase("learn"); setIsFlipped(true); }} style={{ width: "100%", padding: "12px", marginTop: "12px", fontSize: "14px", backgroundColor: "transparent", color: "#666", borderRadius: "8px", border: "1px solid #ddd", cursor: "pointer" }}>👀 Quên rồi, xem lại thẻ</button>
                    </form>
                </>
            )}
        </div>
      )}

      {/* CÂU HỎI EN_TO_VN */}
      {currentQ.type === "en_to_vn" && (
        <div style={{ textAlign: "center" }}>
          <div style={{ marginBottom: "24px" }}>
            <span style={{ fontSize: "14px", color: "#888", textTransform: "uppercase", letterSpacing: "2px", fontWeight: "600" }}>What does this word mean?</span>
            <h1 style={{ fontSize: "clamp(28px, 6vw, 42px)", color: mode==="collocation" ? "#9C27B0" : "#2196F3", margin: "12px 0 8px 0", fontWeight: "800", wordBreak: "break-word" }}>"{currentQ.word}"</h1>
            {currentQ.topic && (
              <span style={{ display: "inline-block", fontSize: "12px", fontWeight: "bold", color: "#8e24aa", backgroundColor: "#f3e5f5", padding: "3px 12px", borderRadius: "20px", border: "1px solid #ce93d8", marginBottom: "6px" }}>
                🏷️ {currentQ.topic}
              </span>
            )}
            <p style={{ fontSize: "16px", color: "#666" }}><i>{currentQ.phonetic}</i></p>
          </div>
          <div className="options" style={{ display: "flex", flexDirection: "column", gap: "8px", marginBottom: "8px" }}>
            {currentQ.options.map((opt, idx) => (
              <button key={idx} onClick={() => handleAnswer(opt)} className={selected ? (opt === currentQ.answer ? "correct" : opt === selected ? "wrong" : "") : ""} disabled={selected !== null} style={{ width: "100%", padding: "14px 20px", borderRadius: "12px", border: "2px solid #e0e0e0", backgroundColor: "white", fontSize: "16px", cursor: "pointer", transition: "all 0.2s", fontWeight: "500", fontFamily: "inherit" }}>{opt}</button>
            ))}
          </div>
        </div>
      )}

      {/* CÂU HỎI LISTENING */}
      {currentQ.type === "listening" && (
        <div style={{ textAlign: "center" }}>
          <div style={{ marginBottom: "24px" }}>
            <span style={{ fontSize: "14px", color: "#888", textTransform: "uppercase", letterSpacing: "2px", fontWeight: "600" }}>🎧 Nghe và chọn nghĩa</span>
              {currentQ.topic && (
                <div>
                  <span style={{ display: "inline-block", fontSize: "12px", fontWeight: "bold", color: "#8e24aa", backgroundColor: "#f3e5f5", padding: "3px 12px", borderRadius: "20px", border: "1px solid #ce93d8", marginTop: "6px" }}>
                    🏷️ {currentQ.topic}
                  </span>
                </div>
              )}
              <div
              onClick={() => speakWord(currentQ.word, 'en-US')}
              style={{ fontSize: "56px", margin: "20px 0", cursor: "pointer", display: "inline-block", padding: "15px 25px", backgroundColor: "#e3f2fd", borderRadius: "20px", transition: "transform 0.2s" }}
              onMouseEnter={e => e.currentTarget.style.transform = "scale(1.05)"}
              onMouseLeave={e => e.currentTarget.style.transform = "scale(1)"}
            >
              🔊
            </div>
          </div>
          <div className="options" style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            {currentQ.options.map((opt, idx) => (
              <button key={idx} onClick={() => handleAnswer(opt)} className={selected ? (opt === currentQ.answer ? "correct" : opt === selected ? "wrong" : "") : ""} disabled={selected !== null} style={{ width: "100%", padding: "14px 20px", borderRadius: "12px", border: "2px solid #e0e0e0", backgroundColor: "white", fontSize: "16px", cursor: "pointer", transition: "all 0.2s", fontWeight: "500", fontFamily: "inherit" }}>{opt}</button>
            ))}
          </div>
        </div>
      )}

      {/* CÂU HỎI VN_TO_EN */}
      {(currentQ.type === "vn_to_en" || currentQ.type === "part5_vocab") && (
        <div style={{ textAlign: "center" }}>
          <div style={{ marginBottom: "24px" }}>
            <span style={{ fontSize: "14px", color: "#888", textTransform: "uppercase", letterSpacing: "2px", fontWeight: "600" }}>Chọn từ có nghĩa là</span>
            <h2 style={{ fontSize: "clamp(20px, 5vw, 28px)", color: mode==="collocation" ? "#9C27B0" : "#2196F3", margin: "16px 0 8px 0", fontWeight: "700" }}>"{currentQ.meaning}"</h2>
            {currentQ.topic && (
              <span style={{ display: "inline-block", fontSize: "12px", fontWeight: "bold", color: "#8e24aa", backgroundColor: "#f3e5f5", padding: "3px 12px", borderRadius: "20px", border: "1px solid #ce93d8", marginBottom: "6px" }}>
                🏷️ {currentQ.topic}
              </span>
            )}          
          </div>
          <div className="options" style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            {currentQ.options.map((opt, idx) => (
              <button key={idx} onClick={() => handleAnswer(opt)} className={selected ? (opt === currentQ.answer ? "correct" : opt === selected ? "wrong" : "") : ""} disabled={selected !== null} style={{ width: "100%", padding: "14px 20px", borderRadius: "12px", border: "2px solid #e0e0e0", backgroundColor: "white", fontSize: "16px", cursor: "pointer", transition: "all 0.2s", fontWeight: "500", fontFamily: "inherit" }}>{opt}</button>
            ))}
          </div>
        </div>
      )}

      {/* CÂU HỎI TYPING */}
      {currentQ.type === "typing" && (
        <div style={{ textAlign: "center" }}>
          <div style={{ marginBottom: "24px" }}>
            <span style={{ fontSize: "14px", color: "#888", textTransform: "uppercase", letterSpacing: "2px", fontWeight: "600" }}>Gõ từ có nghĩa là</span>
            <h2 style={{ fontSize: "clamp(20px, 5vw, 28px)", color: "#9C27B0", margin: "16px 0 8px 0", fontWeight: "700" }}>"{currentQ.meaning}"</h2>
            {currentQ.topic && (
              <span style={{ display: "inline-block", fontSize: "12px", fontWeight: "bold", color: "#8e24aa", backgroundColor: "#f3e5f5", padding: "3px 12px", borderRadius: "20px", border: "1px solid #ce93d8", marginBottom: "6px" }}>
                🏷️ {currentQ.topic}
              </span>
            )}
          </div>
          <form onSubmit={handleTypingSubmit} noValidate>
            <input 
              ref={typingInputRef} 
              type="text" 
              value={typingValue} 
              onChange={(e) => setTypingValue(e.target.value)} 
              disabled={selected !== null} 
              placeholder="Nhập câu trả lời..." 
              style={{ width: "100%", padding: "16px", fontSize: "18px", textAlign: "center", borderRadius: "12px", border: "2px solid #e0e0e0", outline: "none", marginBottom: "16px", fontWeight: "500", fontFamily: "inherit" }} 
              autoComplete="off" autoCorrect="off" spellCheck="false" 
            />
            {selected === null && (
              <button type="submit" style={{ width: "100%", padding: "14px", fontSize: "16px", backgroundColor: typingValue.trim() ? "#2196F3" : "#b0bec5", color: "white", borderRadius: "12px", border: "none", cursor: typingValue.trim() ? "pointer" : "not-allowed", fontWeight: "bold" }}>Kiểm tra</button>
            )}
          </form>
        </div>
      )}

      {/* CÂU HỎI SCRAMBLE */}
      {currentQ.type === "scramble" && (
        <div style={{ textAlign: "center" }}>
          <div style={{ marginBottom: "24px" }}>
            <span style={{ fontSize: "14px", color: "#888", textTransform: "uppercase", letterSpacing: "2px", fontWeight: "600" }}>Xếp chữ có nghĩa là</span>
            <h2 style={{ fontSize: "clamp(20px, 5vw, 28px)", color: "#E91E63", margin: "16px 0 8px 0", fontWeight: "700" }}>"{currentQ.meaning}"</h2>
            {currentQ.topic && (
              <span style={{ display: "inline-block", fontSize: "12px", fontWeight: "bold", color: "#8e24aa", backgroundColor: "#f3e5f5", padding: "3px 12px", borderRadius: "20px", border: "1px solid #ce93d8", marginBottom: "6px" }}>
                🏷️ {currentQ.topic}
              </span>
            )}
          </div>
          
          <div style={{ minHeight: "60px", display: "flex", flexWrap: "wrap", gap: "10px", justifyContent: "center", padding: "16px 0", borderBottom: "2px solid #f0f0f0", marginBottom: "20px", backgroundColor: "#f8f9fa", borderRadius: "12px" }}>
              {scrambleSelected.map(item => (
                  <button key={item.id} onClick={() => handleScrambleClick(item, false)} style={{ width: "50px", height: "50px", fontSize: "24px", fontWeight: "bold", padding: 0, margin: 0, backgroundColor: "#2196F3", color: "white", borderRadius: "12px", border: "none", cursor: "pointer", transition: "transform 0.1s" }}>{item.char.toUpperCase()}</button>
              ))}
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", gap: "10px", justifyContent: "center", marginBottom: "24px" }}>
              {scrambleAvailable.map(item => (
                  <button key={item.id} onClick={() => handleScrambleClick(item, true)} style={{ width: "50px", height: "50px", fontSize: "24px", fontWeight: "bold", padding: 0, margin: 0, backgroundColor: "#f0f0f0", color: "#333", borderRadius: "12px", border: "2px solid #e0e0e0", cursor: "pointer", transition: "transform 0.1s" }}>{item.char.toUpperCase()}</button>
              ))}
          </div>

          {selected === null && scrambleAvailable.length === 0 && (
              <button onClick={submitScramble} style={{ width: "100%", padding: "14px", fontSize: "16px", backgroundColor: "#4CAF50", color: "white", borderRadius: "12px", border: "none", fontWeight: "bold", cursor: "pointer" }}>Kiểm tra</button>
          )}
        </div>
      )}

      {/* CROSSWORD BOSS - GIỮ NGUYÊN */}
      {currentQ.type === "crossword_boss" && (
        <div style={{ textAlign: "left", animation: "popIn 0.5s ease-out" }}>
          {!bossGameChoice && (
            <div style={{ textAlign: "center", padding: "10px 0 24px 0" }}>
              <div style={{ fontSize: "40px", marginBottom: "8px" }}>⚔️</div>
              <h2 style={{ fontSize: "22px", color: "#b71c1c", fontWeight: "900", margin: "0 0 6px 0", textTransform: "uppercase" }}>Câu Boss Xuất Hiện!</h2>
              <p style={{ color: "#555", fontSize: "14px", marginBottom: "24px" }}>Chọn mini-game để vượt ải:</p>
              <div style={{ display: "flex", gap: "16px", justifyContent: "center", flexWrap: "wrap" }}>
                <button onClick={() => { playSound("click"); setBossGameChoice("cross"); }}
                  style={{ width: "145px", padding: "20px 10px", borderRadius: "16px", border: "3px solid #1565c0", backgroundColor: "#e3f2fd", cursor: "pointer", display: "flex", flexDirection: "column", alignItems: "center", gap: "8px", boxShadow: "0 4px 14px rgba(21,101,192,0.2)", fontFamily: "inherit", transition: "transform 0.15s" }}
                  onMouseEnter={e => e.currentTarget.style.transform = "scale(1.05)"}
                  onMouseLeave={e => e.currentTarget.style.transform = "scale(1)"}>
                  <span style={{ fontSize: "42px" }}>🧩</span>
                  <span style={{ fontWeight: "bold", color: "#1565c0", fontSize: "15px" }}>Ô Chữ</span>
                  <span style={{ fontSize: "11px", color: "#666", lineHeight: "1.4" }}>Điền từ tìm từ khóa bí ẩn</span>
                </button>
                <button onClick={() => { playSound("click"); setBossGameChoice("blast"); }}
                  style={{ width: "145px", padding: "20px 10px", borderRadius: "16px", border: "3px solid #880e4f", backgroundColor: "#fce4ec", cursor: "pointer", display: "flex", flexDirection: "column", alignItems: "center", gap: "8px", boxShadow: "0 4px 14px rgba(136,14,79,0.2)", fontFamily: "inherit", transition: "transform 0.15s" }}
                  onMouseEnter={e => e.currentTarget.style.transform = "scale(1.05)"}
                  onMouseLeave={e => e.currentTarget.style.transform = "scale(1)"}>
                  <span style={{ fontSize: "42px" }}>🔫</span>
                  <span style={{ fontWeight: "bold", color: "#880e4f", fontSize: "15px" }}>Bắn Từ</span>
                  <span style={{ fontSize: "11px", color: "#666", lineHeight: "1.4" }}>Bắn đúng nghĩa từ vựng</span>
                </button>
              </div>
            </div>
          )}

          {bossGameChoice === "cross" && (
            <>
              <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "16px" }}>
                <button onClick={() => setBossGameChoice(null)} style={{ padding: "6px 12px", borderRadius: "8px", border: "1px solid #ccc", backgroundColor: "#f5f5f5", cursor: "pointer", fontSize: "13px", fontFamily: "inherit" }}>← Đổi game</button>
                <h2 style={{ fontSize: "18px", color: "#2c3e50", margin: 0, textTransform: "uppercase" }}>🧩 Vượt Ải Ô Chữ</h2>
              </div>
              <p style={{ color: "#F44336", textAlign: "center", marginBottom: "20px", fontWeight: "bold", fontSize: "14px" }}>Điền từ để tìm TỪ KHÓA BÍ ẨN dọc màu cam!</p>

              <div style={{ width: "100%", overflowX: "auto", marginBottom: "30px", borderRadius: "12px" }}>
              <div style={{ display: "flex", flexDirection: currentQ.isVerticalKeyword ? "column" : "row", gap: "6px", justifyContent: currentQ.isVerticalKeyword ? "center" : "flex-start", alignItems: currentQ.isVerticalKeyword ? "center" : "flex-start", padding: "20px", backgroundColor: "#f0f8ff", borderRadius: "12px", width: currentQ.isVerticalKeyword ? "100%" : "max-content", minWidth: "100%", boxSizing: "border-box" }}>
                {currentQ.words.map((item, idx) => {
                  const userInput = (crosswordInputs[idx] || "").toLowerCase();
                  const maxShift = Math.max(...currentQ.words.map(w => w.alignIdx));
                  const marginBoxes = maxShift - item.alignIdx;
                  const isCorrectWord = userInput.trim() === item.cleanWord.toLowerCase().trim();
                  return (
                    <div key={`grid-${idx}`} style={{ display: 'flex', flexDirection: currentQ.isVerticalKeyword ? "row" : "column", marginLeft: currentQ.isVerticalKeyword ? `${marginBoxes * 32}px` : "0", marginTop: !currentQ.isVerticalKeyword ? `${marginBoxes * 32}px` : "0", alignSelf: "flex-start" }}>
                      {item.cleanWord.split('').map((char, charIdx) => {
                        const isKeywordChar = charIdx === item.alignIdx;
                        const userChar = userInput[charIdx] || "";
                        return (
                          <div key={`cell-${idx}-${charIdx}`} style={{ width: '30px', height: '30px', margin: currentQ.isVerticalKeyword ? "0 2px" : "2px 0", border: isCorrectWord ? '2px solid #4CAF50' : (isKeywordChar ? '2px solid #FF9800' : '1px solid #ccc'), backgroundColor: isKeywordChar ? '#ffe0b2' : (isCorrectWord ? '#e8f5e9' : '#fff'), display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 'bold', textTransform: 'uppercase', fontSize: '16px', color: isKeywordChar ? "#e65100" : "#333", boxShadow: isKeywordChar ? "0 0 8px rgba(255, 152, 0, 0.6)" : "none", zIndex: isKeywordChar ? 2 : 1 }}>
                            {userChar}
                          </div>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                {currentQ.words.map((item, idx) => {
                  const isCorrect = (crosswordInputs[idx] || "").toLowerCase().trim() === item.cleanWord.toLowerCase().trim();
                  return (
                    <div key={`input-${idx}`} style={{ display: "flex", alignItems: "flex-start", gap: "12px", padding: "12px", backgroundColor: isCorrect ? "#e8f5e9" : "#fff", borderRadius: "12px", border: isCorrect ? "2px solid #4CAF50" : "1px solid #ddd" }}>
                      <div style={{ width: "30px", height: "30px", borderRadius: "50%", backgroundColor: isCorrect ? "#4CAF50" : "#2196F3", color: "white", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: "bold", flexShrink: 0 }}>{idx + 1}</div>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontSize: "14px", fontWeight: "bold", color: "#444", marginBottom: "8px", lineHeight: "1.4" }}>
                          {item.meaning || [item.noun_meaning && `(n) ${item.noun_meaning}`, item.verb_meaning && `(v) ${item.verb_meaning}`, item.adj_meaning && `(adj) ${item.adj_meaning}`].filter(Boolean).join(" · ") || "❓ Không có gợi ý"}
                        </div>
                        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                          <input
                            ref={(el) => bossInputRefs.current[idx] = el}
                            type="text" value={crosswordInputs[idx] || ""}
                            onChange={(e) => {
                              const val = e.target.value.replace(/[^a-zA-Z\s-]/g, '');
                              setCrosswordInputs({...crosswordInputs, [idx]: val});
                              if (val.toLowerCase().trim() === item.cleanWord.toLowerCase().trim()) {
                                let nextIdx = -1;
                                for (let i = idx + 1; i < currentQ.words.length; i++) {
                                  if ((crosswordInputs[i] || "").toLowerCase().trim() !== currentQ.words[i].cleanWord.toLowerCase().trim()) { nextIdx = i; break; }
                                }
                                if (nextIdx === -1) {
                                  for (let i = 0; i < idx; i++) {
                                    if ((crosswordInputs[i] || "").toLowerCase().trim() !== currentQ.words[i].cleanWord.toLowerCase().trim()) { nextIdx = i; break; }
                                  }
                                }
                                if (nextIdx !== -1 && bossInputRefs.current[nextIdx]) setTimeout(() => bossInputRefs.current[nextIdx].focus(), 50);
                              }
                            }}
                            disabled={isCorrect} maxLength={item.cleanWord.length}
                            placeholder={`${item.cleanWord.length} CHỮ CÁI...`}
                            style={{ flex: 1, padding: "10px", borderRadius: "8px", border: isCorrect ? "2px solid #4CAF50" : "1px solid #90caf9", textTransform: "uppercase", outline: "none", backgroundColor: isCorrect ? "#c8e6c9" : "#e8f1ff", color: isCorrect ? "#1b5e20" : "#102a43", caretColor: "#1565c0", fontWeight: "bold", fontSize: "15px", letterSpacing: "1px", minWidth: "0", boxShadow: "inset 0 1px 3px rgba(21,101,192,0.12)" }}
                          />
                          {!isCorrect ? (
                            <button onClick={() => handleBossHint(idx, item.cleanWord)} style={{ padding: "10px", backgroundColor: "#FF9800", color: "white", border: "none", borderRadius: "8px", cursor: "pointer", flexShrink: 0 }} title="Nhận gợi ý">💡</button>
                          ) : bossMastered[idx] ? (
                            <span style={{ padding: "10px 0", color: "#2e7d32", fontWeight: "bold", fontSize: "14px", whiteSpace: "nowrap", flexShrink: 0 }}>✅ Đã lưu</span>
                          ) : (
                            <button onClick={() => { playSound("click"); onMoveWord(mode, "savedWords", "masteredWords", item.word); setBossMastered({...bossMastered, [idx]: true}); }}
                              disabled={bossHinted[idx]}
                              style={{ padding: "10px 12px", backgroundColor: bossHinted[idx] ? "#9e9e9e" : "#4CAF50", color: "white", border: "none", borderRadius: "8px", cursor: bossHinted[idx] ? "not-allowed" : "pointer", fontWeight: "bold", whiteSpace: "nowrap", fontSize: "13px", flexShrink: 0 }}>
                              ⭐ Đã thuộc
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {currentQ.words.every((item, idx) => (crosswordInputs[idx] || "").toLowerCase().trim() === item.cleanWord.toLowerCase().trim()) ? (
                <div style={{ marginTop: "25px", textAlign: "center", animation: "popIn 0.5s" }}>
                  <h3 style={{ color: "#FF9800", marginBottom: "15px", fontSize: "18px" }}>Nhập Từ Khóa Bí Mật:</h3>
                  <input autoFocus type="text" value={keywordInput}
                    onChange={(e) => {
                      const val = e.target.value.replace(/[^a-zA-Z]/g, '').toUpperCase();
                      setKeywordInput(val);
                      if (val === currentQ.keyword.toUpperCase() && !isKeywordSolved) {
                        setIsKeywordSolved(true);
                        playSound("combo_max");
                        confetti({ particleCount: 200, spread: 100, origin: { y: 0.5 }, zIndex: 9999 });
                      }
                    }}
                    disabled={isKeywordSolved} placeholder={`${currentQ.keyword.length} CHỮ CÁI...`}
                    style={{ width: "100%", maxWidth: "300px", padding: "12px", fontSize: "24px", textAlign: "center", textTransform: "uppercase", letterSpacing: "5px", borderRadius: "8px", border: isKeywordSolved ? "2px solid #4CAF50" : "2px solid #FF9800", outline: "none", backgroundColor: isKeywordSolved ? "#e8f5e9" : "#fff8e1", color: isKeywordSolved ? "#2e7d32" : "#7a3e00", caretColor: "#e65100", fontWeight: "bold", transition: "0.3s" }}
                  />
                  {isKeywordSolved && (
                    <div style={{ marginTop: "20px", animation: "popIn 0.5s" }}>
                      {isFetchingExplanation ? (
                        <p style={{ color: "#2196F3", fontStyle: "italic", fontWeight: "bold" }}>🤖 AI đang phân tích nghĩa của từ "{currentQ.keyword}"...</p>
                      ) : (
                        <div style={{ backgroundColor: "#e3f2fd", padding: "15px", borderRadius: "8px", border: "1px dashed #2196F3", textAlign: "left", marginBottom: "20px" }}>
                          <h4 style={{ color: "#1565c0", margin: "0 0 8px 0" }}>🤖 AI Giải Thích:</h4>
                          <p style={{ margin: 0, color: "#333", fontSize: "15px", whiteSpace: "pre-line", lineHeight: "1.6" }}>{keywordExplanation}</p>
                        </div>
                      )}
                      <button onClick={() => handleAnswer("WIN")} style={{ width: "100%", padding: "15px", fontSize: "18px", backgroundColor: "#4CAF50", color: "white", borderRadius: "8px", border: "none", fontWeight: "bold", cursor: "pointer" }}>🎉 Tuyệt vời! Hoàn thành 🎉</button>
                    </div>
                  )}
                </div>
              ) : (
                <button disabled style={{ width: "100%", padding: "15px", marginTop: "25px", fontSize: "18px", backgroundColor: "#ccc", color: "#666", borderRadius: "8px", border: "none", fontWeight: "bold", cursor: "not-allowed" }}>🔒 Giải mã các ô bên trên để tìm Từ Khóa</button>
              )}
            </>
          )}

          {bossGameChoice === "blast" && (
            <BlastGame words={currentQ.words} onWin={() => handleAnswer("WIN")} onBack={() => setBossGameChoice(null)} />
          )}
        </div>
      )}

      {/* FEEDBACK & NEXT BUTTON */}
      {selected && answerStatus && (
        <>
<div className={`feedback-box ${comboClass}`} style={{ marginTop: "12px", padding: "12px", borderRadius: "10px", textAlign: "center", fontSize: "14px", fontWeight: "bold", animation: "popIn 0.2s", flexShrink: 0 }}>            {answerStatus.text}
          </div>

          {/* NÚT THÊM TỪ VÀO SỔ TAY */}
          <div style={{ textAlign: "right", marginTop: "12px" }}>
            <button onClick={() => onSaveWord(mode, currentQ.word)} style={{ padding: "8px 16px", fontSize: "13px", backgroundColor: "#fff", color: "#FF9800", borderRadius: "8px", border: "1px solid #FF9800", cursor: "pointer", fontWeight: "bold", display: "inline-flex", alignItems: "center", gap: "6px" }}>
              🔖 Lưu từ này
            </button>
          </div>
          
          {/* HIỂN THỊ ĐÁP ÁN ĐÚNG CHO CÁC DẠNG CÂU */}
          {(currentQ.type === "vn_to_en" || currentQ.type === "typing" || currentQ.type === "scramble") && (
            <div style={{ marginTop: "20px", display: "flex", flexDirection: "column", alignItems: "center", gap: "8px", padding: "16px", backgroundColor: "#f0f8ff", borderRadius: "12px", border: "1px solid #bbdefb" }}>
               <span style={{ fontSize: "13px", color: "#555", fontWeight: "bold", textTransform: "uppercase" }}>Chính xác là</span>
               <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                   <span style={{ fontSize: "28px", fontWeight: "bold", color: "#1976D2" }}>{currentQ.word}</span>
                   <button 
                       onClick={() => speakWord(currentQ.word)}
                       title="Nghe phát âm"
                       style={{ width: "40px", height: "40px", borderRadius: "50%", border: "none", backgroundColor: "#4facfe", color: "white", cursor: "pointer", display: "flex", justifyContent: "center", alignItems: "center", fontSize: "18px", padding: 0, margin: 0, boxShadow: "0 2px 5px rgba(0,0,0,0.2)", transition: "0.2s" }}
                       onMouseOver={(e) => e.currentTarget.style.transform = "scale(1.1)"}
                       onMouseOut={(e) => e.currentTarget.style.transform = "scale(1)"}
                   >
                       🔊
                   </button>
               </div>
               <span style={{ fontSize: "15px", color: "#666" }}><i>{currentQ.phonetic}</i></span>
            </div>
          )}

          {(currentQ.type === "en_to_vn" || currentQ.type === "listening") && selected !== "TIMEOUT" && selected !== currentQ.answer && (
             <div style={{ marginTop: "16px", padding: "12px", backgroundColor: "#ffebee", borderRadius: "10px", fontSize: "16px", color: "#c62828", fontWeight: "bold", textAlign: "center" }}>
               Nghĩa đúng: <span style={{ textDecoration: "underline", color: "#2e7d32" }}>{currentQ.answer}</span>
             </div>
          )}

          {/* NGỮ CẢNH CÂU */}
          <div style={{ marginTop: "20px", padding: "16px", backgroundColor: "#f8f9fa", borderRadius: "12px", borderLeft: "4px solid #90caf9", textAlign: "left" }}>
            <p style={{ margin: 0, fontSize: "15px", color: "#333", lineHeight: "1.6" }}>
              <strong>📌 Ngữ cảnh:</strong><br/>
              {currentQ.usage}
            </p>
          </div>

          {/* KHOẢNG TRỐNG ĐỂ NÚT KHÔNG CHE MẤT NỘI DUNG */}
          <div style={{ height: "90px", width: "100%" }}></div>

          {/* NÚT TIẾP THEO */}
          <button 
            className="next" 
            onClick={nextQuestion} 
            style={{ 
              position: "fixed", 
              bottom: "30px", 
              left: "50%", 
              transform: "translateX(-50%)", 
              width: "calc(100% - 40px)", 
              maxWidth: "500px", 
              padding: "16px", 
              fontSize: "18px", 
              fontWeight: "bold", 
              borderRadius: "16px", 
              background: "linear-gradient(135deg,#43a047,#66bb6a)",
              color: "white",
              border: "none",
              cursor: "pointer",
              boxShadow: "0 10px 25px rgba(67,160,71,0.3)", 
              zIndex: 9999
            }}
          >
            Câu tiếp theo ➡️
          </button>
        </>
      )}
    </div>
  </div>
);
} 

// =======================================================================
// COMPONENT MỚI: NGỮ PHÁP TÍCH HỢP AI CHUẨN ETS + TRA TỪ ĐIỂN BÔI ĐEN
// =======================================================================
<<<<<<< HEAD
function GrammarQuiz({ onBack, updateGlobal, onSaveWord, onMoveWord, settings, learnedQuestions, globalStats, customGrammarNotes = [], selectedNoteId = null, reviewItems = null }) {
=======
function GrammarQuiz({ onBack, updateGlobal, onSaveWord, onMoveWord, settings, learnedQuestions, globalStats, customGrammarNotes = [], selectedNoteId = null }) {
>>>>>>> db61ebddcc0367505d9b208cf01cdd45017a13e1

  const DIFFICULTY_LEVEL = settings.difficultyLevel;
  const QUIZ_LIMIT = settings.quizLimit; 
  const TIME_PER_QUESTION = settings.timePerQuestion;
  const REQUIRED_STREAK = settings.requiredStreak; 
  const TOEIC_PART = settings.toeicPart || "part5";
  

  const [questionsData, setQuestionsData] = useState([]);
  const [loadingData, setLoadingData] = useState(true);
  const [loadingMsg, setLoadingMsg] = useState("🤖 Chờ một lát, Thầy giáo AI đang soạn đề ETS riêng cho bạn...");

  const [current, setCurrent] = useState(0);
  const [score, setScore] = useState(0);
  const [isGameOver, setIsGameOver] = useState(false);

  const [lives, setLives] = useState(DIFFICULTY_LEVEL === 3 ? settings.survivalLives : null);
  const [globalTime, setGlobalTime] = useState(DIFFICULTY_LEVEL === 4 ? settings.timeAttackSeconds : null);

  const [selected, setSelected] = useState(null);
  const IS_FREE_MODE = DIFFICULTY_LEVEL === 0;
  const [timeLeft, setTimeLeft] = useState(IS_FREE_MODE ? null : TIME_PER_QUESTION);
  const [elapsedTime, setElapsedTime] = useState(0); // Đếm thời gian đã làm
  const [answerStatus, setAnswerStatus] = useState(null); 
  const [streak, setStreak] = useState(0);
  
  const [hasError, setHasError] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  // --- TÍNH NĂNG MỚI: STATE CHO TỪ ĐIỂN ---
  const [vocabDict, setVocabDict] = useState([]); // Chứa data từ Google Sheet
  const [selectedWord, setSelectedWord] = useState("");
  const [tooltipPos, setTooltipPos] = useState(null);
  const [dictModal, setDictModal] = useState(null);
  const [isSaved, setIsSaved] = useState(false);
  const [sidePanelResult, setSidePanelResult] = useState(null);
  const [sidePanelLoading, setSidePanelLoading] = useState(false);
  const sidePanelLockRef = useRef(false);
  const sidePanelDebounceRef = useRef(null); // Chống gọi liên tục khi bôi đen
  // Thêm vào trong component GrammarQuiz, sau các useState khác
  const [savedQuestions, setSavedQuestions] = useState(() => {
    return globalStats?.grammar?.savedWords || [];
  });
  const [wrongQuestions, setWrongQuestions] = useState(() => {
    return globalStats?.grammar?.wrongWords || [];
  });
  const [masteredQuestions, setMasteredQuestions] = useState(() => {
    return globalStats?.grammar?.masteredWords || [];
  });
  

  // Hàm loại bỏ ký tự A), B., (C), D. khỏi đầu chuỗi
  const stripOptionPrefix = (str) => {
    if (!str) return "";
    return str.replace(/^\s*[A-Da-d][).:：\-]\s*/g, '').trim();
  };

  useEffect(() => {
    const lockLandscape = async () => {
        try {
            if (screen.orientation?.lock) {
                await screen.orientation.lock('landscape');
            }
        } catch(e) {}
    };
    if (window.innerWidth < 900) lockLandscape();
    return () => {
        try { screen.orientation?.unlock?.(); } catch(e) {}
    };
}, []);

  // Cập nhật local states khi globalStats thay đổi
  useEffect(() => {
    if (globalStats?.grammar) {
      setSavedQuestions(globalStats.grammar.savedWords || []);
      setWrongQuestions(globalStats.grammar.wrongWords || []);
      setMasteredQuestions(globalStats.grammar.masteredWords || []);
    }
  }, [globalStats?.grammar]);

  // 1. TẢI TỪ ĐIỂN GOOGLE SHEET NGAY KHI VÀO GAME ĐỂ DÙNG DẦN
  useEffect(() => {
    const fetchVocabForDict = async () => {
        try {
            const SHEET_ID = "1nAdOxZBZ3-Bawh3Ks54KaIYLPgGZfTuchebwbCYW8dU";
            const url = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:json&headers=1&sheet=Vocab`;
            const response = await fetch(url);
            const text = await response.text();
            const jsonString = text.substring(text.indexOf('{'), text.lastIndexOf('}') + 1);
            const result = JSON.parse(jsonString);
            const headers = result.table.cols.map(col => col.label ? col.label.toLowerCase().trim() : "");
            let fullData = result.table.rows.map(row => {
                let obj = {};
                headers.forEach((header, index) => {
                    obj[header] = (row.c[index] && row.c[index].v) ? row.c[index].v.toString() : "";
                });
                return obj;
            });
            setVocabDict(fullData);
        } catch(e) { console.error("Lỗi tải từ điển Google Sheet:", e); }
    };
    fetchVocabForDict();
  }, []);

  // 2. HÀM QUÉT CHỮ BÔI ĐEN BẰNG CHUỘT/CẢM ỨNG
const mouseDownPosRef = useRef({ x: 0, y: 0 });

const handleSelection = (e) => {
    // Nếu là mouseup mà chuột không di chuyển đủ xa so với lúc nhấn → là click đơn, bỏ qua
    if (e.type === 'mouseup') {
        const dx = Math.abs(e.clientX - mouseDownPosRef.current.x);
        const dy = Math.abs(e.clientY - mouseDownPosRef.current.y);
        if (dx < 5 && dy < 5) return; // click đơn, không bôi đen
    }

    setTimeout(async () => { 
        // Bỏ qua nếu click vào side panel
        const sidePanel = document.getElementById('side-panel-dict');
        if (sidePanel && e.target && sidePanel.contains(e.target)) return;

        const selection = window.getSelection();
        if (selection && !selection.isCollapsed) {
            const text = selection.toString().trim();
            if (text && text.length >= 2 && text.split(/\s+/).length <= 40 && text.length < 300) {
                  const anchorNode = selection.anchorNode;
                  const container = document.getElementById('grammar-quiz-content');
                  if (container && !container.contains(anchorNode)) return;
                  setSelectedWord(text);

                    // Nếu màn hình rộng thì tra vào side panel, KHÔNG hiện bottom bar
                    if (window.innerWidth >= 900 || window.innerWidth > window.innerHeight) {
                      const cleanWord = text.trim().toLowerCase().replace(/[^a-z-\s]/g, '');
                      if (!cleanWord) return;
                      setSidePanelLoading(true);
                      setSidePanelResult(null);

                      // Gộp cả Google Sheet + Sổ tay cá nhân (Firestore) để tìm
                      const personalWords = [
                          ...(globalStats?.vocab?.addedWordsObj || []),
                          ...(globalStats?.collocation?.addedWordsObj || []),
                          ...(globalStats?.grammar?.addedWordsObj || []),
                      ];
                      const allSources = [...vocabDict, ...personalWords];

                     const foundInSheet = cleanWord.trim().split(/\s+/).length >= 4 ? null : allSources.find(item => {
                          if (!item.word) return false;
                          const dictWord = item.word.toLowerCase().trim().replace(/\s*\(.*?\)\s*/g, '').trim();
                          const searched = cleanWord.toLowerCase().trim();
                          // Chỉ match nếu từ trong sheet đủ dài (>= 3 ký tự) tránh match "the", "a", "to"...
                          if (dictWord.length < 3) return false;
                          return dictWord === searched || dictWord === searched.split(/\s+/).find(w => w === dictWord);
                      });
                      // Nếu tìm thấy trong sheet → hiện ngay, KHÔNG gọi AI
                      if (foundInSheet) {
                          setSidePanelResult({ word: cleanWord, status: 'found_sheet', data: foundInSheet });
                          setSidePanelLoading(false);
                          sidePanelLockRef.current = false;
                          return;
                      }

                      // Không có trong sheet → mới debounce gọi AI
                      clearTimeout(sidePanelDebounceRef.current);
                      sidePanelDebounceRef.current = setTimeout(async () => {
                      if (sidePanelLockRef.current) return;

                      sidePanelLockRef.current = true;
                      try {
                          const doLookup = async () => {
                              const GEMINI_API_KEY = getActiveKey();
                              if (!window.globalCachedModel) {
                                  const listRes = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${GEMINI_API_KEY}`);
                                  const listData = await listRes.json();
                                  const textModels = (listData.models || []).filter(m => m.supportedGenerationMethods?.includes("generateContent"));
                                  const flashModel = textModels.find(m => m.name.includes("1.5-flash")) || textModels.find(m => m.name.includes("flash"));
<<<<<<< HEAD
                                  window.globalCachedModel = flashModel ? flashModel.name : (textModels.length > 0 ? textModels[0].name : "models/gemini-3.8-flash");
=======
                                  window.globalCachedModel = flashModel ? flashModel.name : (textModels.length > 0 ? textModels[0].name : "models/gemini-1.5-flash");
>>>>>>> db61ebddcc0367505d9b208cf01cdd45017a13e1
                              }
                              const wordCount = cleanWord.trim().split(/\s+/).length;
                              const isSentence = wordCount >= 6;
                              const isStructure = !isSentence && (
                                  /\b(if|when|although|because|unless|until|after|before|so that|in order to|not only|either|neither|both|whether|as long as|provided that|as soon as)\b/i.test(cleanWord) ||
                                  /\b(have been|has been|had been|will have|would have|could have|should have|must have|be able to|used to|going to)\b/i.test(cleanWord)
                              );

                              const prompt = isSentence
                                  ? `Dịch câu tiếng Anh sau sang tiếng Việt tự nhiên, sau đó giải thích ngắn gọn cấu trúc ngữ pháp chính trong câu. Câu: "${cleanWord}". Trả về CHỈ 1 OBJECT JSON: {"word": "Bản dịch tiếng Việt", "phonetic": "", "meaning": "Bản dịch đầy đủ, tự nhiên", "noun_meaning": "", "verb_meaning": "", "adj_meaning": "", "synonym": "", "usage": "Giải thích cấu trúc ngữ pháp chính của câu này"}`
                                  : isStructure
                                  ? `Giải thích cấu trúc ngữ pháp tiếng Anh: "${cleanWord}". Trả về CHỈ 1 OBJECT JSON: {"word": "${cleanWord}", "phonetic": "Cách dùng tóm tắt", "meaning": "Ý nghĩa/chức năng của cấu trúc này", "noun_meaning": "", "verb_meaning": "", "adj_meaning": "", "synonym": "Các cấu trúc tương đương hoặc thay thế", "usage": "1 câu ví dụ minh họa cấu trúc"}`
                                  : `Phân tích từ/cụm từ tiếng Anh: "${cleanWord}". Trả về CHỈ 1 OBJECT JSON: {"word": "Từ chuẩn (kèm loại từ)", "phonetic": "Phiên âm IPA", "noun_meaning": "Nghĩa (n) TỐI ĐA 5 TỪ TIẾNG VIỆT, để trống nếu không có", "verb_meaning": "Nghĩa (v) TỐI ĐA 5 TỪ TIẾNG VIỆT, để trống nếu không có", "adj_meaning": "Nghĩa (adj/adv) TỐI ĐA 5 TỪ TIẾNG VIỆT, để trống nếu không có", "meaning": "Nghĩa chung TỐI ĐA 5 TỪ nếu không chia được", "synonym": "tối thiểu 3 từ đồng nghĩa và tối đa là 7 từ đồng nghĩa", "usage": "1 câu ví dụ ngắn"}`;
                              const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/${window.globalCachedModel}:generateContent?key=${getActiveKey()}`, {
                                  method: "POST", headers: { "Content-Type": "application/json" },
                                  body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] })
                              });
                              const data = await res.json();
                              if (data.error) {
                                  const msg = data.error.message?.toLowerCase() || "";
                                  if (msg.includes("quota") || msg.includes("expired") || data.error.code === 429) {
                                      window.globalCachedModel = null;
                                      const hasNextKey = markKeyExhausted();
              if (hasNextKey) {
                                          await new Promise(r => setTimeout(r, 1000));
                                          return doLookup();
                                      }
                                  }
                                  throw new Error(data.error.message);
                              }
                              let rawText = data.candidates[0].content.parts[0].text;
                              rawText = rawText.replace(/```json/g, '').replace(/```/g, '').trim();
                              setSidePanelResult({ word: cleanWord, status: 'found_ai', data: JSON.parse(rawText) });
                          };
                          await doLookup();
                      } catch(e) {
                          setSidePanelResult({ word: cleanWord, status: 'error', data: null });
                      } finally {
                          setSidePanelLoading(false);
                          sidePanelLockRef.current = false;
                      }
                      }, 800);
                  }
                  return;
                } 
          }
          setSelectedWord("");
          setTooltipPos(null);
      }, 50);
  };

  // Lắng nghe sự kiện bôi đen — track mousedown để phân biệt click đơn vs kéo chọn
  useEffect(() => {
    const onMouseDown = (e) => {
        mouseDownPosRef.current = { x: e.clientX, y: e.clientY };
    };
    document.addEventListener("mousedown", onMouseDown);
    document.addEventListener("mouseup", handleSelection);
    document.addEventListener("touchend", handleSelection);
    document.addEventListener("dblclick", handleSelection);
    
    return () => {
        document.removeEventListener("mousedown", onMouseDown);
        document.removeEventListener("mouseup", handleSelection);
        document.removeEventListener("touchend", handleSelection);
        document.removeEventListener("dblclick", handleSelection);
    };
}, []);

  // 3. HÀM XỬ LÝ TRA TỪ ĐIỂN (ĐÃ TỐI ƯU SIÊU TỐC + BẬT TÍNH NĂNG NHỚ TÊN AI)
  const handleLookup = async (wordToLookup) => {
      const GEMINI_API_KEY = getActiveKey();
      const cleanWord = wordToLookup.trim().toLowerCase().replace(/[^a-z-\s]/g, '');
      if(!cleanWord) return;
      
      playSound("click");
      setDictModal({ word: cleanWord, status: 'loading', data: null });
      setSelectedWord(""); 
      setIsSaved(false); 
      
      const foundInSheet = vocabDict.find(item => item.word && item.word.toLowerCase().trim() === cleanWord);
      if (foundInSheet) {
          setDictModal({ word: cleanWord, status: 'found_sheet', data: foundInSheet });
          return;
      }

        if (!GEMINI_API_KEY || GEMINI_API_KEY.includes("DÁN_MÃ")) {
          setDictModal({ word: cleanWord, status: 'error', data: null, message: 'Chưa cấu hình VITE_GEMINI_API_KEY.' });
          return;
        }
      
      try {
          // HỎI TÊN AI 1 LẦN DUY NHẤT RỒI LƯU VÀO TRÍ NHỚ (BẢO VỆ KHỎI LỖI 404)
          if (!window.globalCachedModel) {
              const listRes = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${GEMINI_API_KEY}`);
              const listData = await listRes.json();
              const textModels = (listData.models || []).filter(m => m.supportedGenerationMethods && m.supportedGenerationMethods.includes("generateContent"));
              const flashModel = textModels.find(m => m.name.includes("1.5-flash")) || textModels.find(m => m.name.includes("flash"));
<<<<<<< HEAD
              window.globalCachedModel = flashModel ? flashModel.name : (textModels.length > 0 ? textModels[0].name : "models/gemini-3.8-flash");
=======
              window.globalCachedModel = flashModel ? flashModel.name : (textModels.length > 0 ? textModels[0].name : "models/gemini-1.5-flash");
>>>>>>> db61ebddcc0367505d9b208cf01cdd45017a13e1
          }

          const prompt = `Phân tích từ/cụm từ tiếng Anh: "${cleanWord}". (Lưu ý: Nếu từ bị dính chữ, hãy tự động sửa thành đúng chính tả).
          Trả về CHỈ 1 OBJECT JSON ĐƠN GIẢN:
          {"word": "Từ chuẩn kèm loại từ", "phonetic": "Phiên âm", "meaning": "Nghĩa tiếng Việt ngắn gọn (1 dòng)", "synonyms": "từ đồng nghĩa 1, từ đồng nghĩa 2", "usage": "1 ví dụ"}`;

          const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/${window.globalCachedModel}:generateContent?key=${GEMINI_API_KEY}`, {
              method: "POST", headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] })
          });
          let rawText;
          try {
            rawText = await parseGeminiResponse(res);
          } catch (error) {
            if (error.isQuotaError) {
              window.globalCachedModel = null;
              const hasNextKey = markKeyExhausted();
              if (hasNextKey) {
                await new Promise(r => setTimeout(r, 1500));
                return handleLookup(wordToLookup);
              }
            }
            throw error;
          }

          if (!rawText) {
              window.globalCachedModel = null; 
              throw new Error("Gemini không trả về nội dung.");
          }

          rawText = rawText.replace(/```json/g, '').replace(/```/g, '').trim();
          setDictModal({ word: cleanWord, status: 'found_ai', data: JSON.parse(rawText) });
      } catch (error) {
          console.error("Lỗi Tra Từ AI:", error);
          setDictModal({ word: cleanWord, status: 'error', data: null });
      }
  };

  // --- TÍNH NĂNG MỚI: LƯU NHANH TRỰC TIẾP (ĐÃ FIX KỶ LUẬT THÉP ÉP AI TRẢ JSON) ---
  const handleQuickSave = async (type, wordToSave) => {
      const cleanWord = wordToSave.trim().toLowerCase().replace(/[^a-z-\s]/g, '');
      if (!cleanWord) return;

      playSound("click");
      setSelectedWord(""); 
      setTooltipPos(null);
      window.getSelection().removeAllRanges();

      try {
          const GEMINI_API_KEY = getActiveKey();
          if (!GEMINI_API_KEY || GEMINI_API_KEY.includes("DÁN_MÃ")) {
            throw new Error("Chưa cấu hình VITE_GEMINI_API_KEY.");
          }
          
          if (!window.globalCachedModel) {
              const listRes = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${GEMINI_API_KEY}`);
              const listData = await listRes.json();
              const textModels = (listData.models || []).filter(m => m.supportedGenerationMethods && m.supportedGenerationMethods.includes("generateContent"));
              const flashModel = textModels.find(m => m.name.includes("1.5-flash")) || textModels.find(m => m.name.includes("flash"));
<<<<<<< HEAD
              window.globalCachedModel = flashModel ? flashModel.name : (textModels.length > 0 ? textModels[0].name : "models/gemini-3.8-flash");
=======
              window.globalCachedModel = flashModel ? flashModel.name : (textModels.length > 0 ? textModels[0].name : "models/gemini-1.5-flash");
>>>>>>> db61ebddcc0367505d9b208cf01cdd45017a13e1
          }

          let prompt = type === "grammar"
            ? `Giải thích cấu trúc ngữ pháp: "${cleanWord}".\nCHỈ TRẢ VỀ DUY NHẤT 1 OBJECT JSON:\n{"word": "${cleanWord}", "phonetic": "Công thức", "meaning": "Cách sử dụng cốt lõi", "usage": "1 ví dụ"}`
            : `Phân tích cụm từ tiếng Anh: "${cleanWord}".\nCHỈ TRẢ VỀ DUY NHẤT 1 OBJECT JSON:\n{"word": "Từ vựng (kèm từ loại)", "phonetic": "Phiên âm", "meaning": "Nghĩa tiếng Việt ngắn gọn (1 dòng)", "synonyms": "từ đồng nghĩa 1, từ đồng nghĩa 2", "usage": "1 ví dụ"}`;

          // ĐÃ THÊM LỚP BẢO VỆ MIME_TYPE
          const requestBody = { contents: [{ parts: [{ text: prompt }] }] };
          if (window.globalCachedModel.includes("1.5")) {
              requestBody.generationConfig = { response_mime_type: "application/json" };
          }

          const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/${window.globalCachedModel}:generateContent?key=${GEMINI_API_KEY}`, {
              method: "POST", headers: { "Content-Type": "application/json" },
              body: JSON.stringify(requestBody)
          });
          let rawText;
          try {
            rawText = await parseGeminiResponse(res);
          } catch (error) {
            if (error.isQuotaError) {
              window.globalCachedModel = null;
              const hasNextKey = markKeyExhausted();
              if (hasNextKey) {
                await new Promise(r => setTimeout(r, 1500));
                return handleQuickSave(type, wordToSave);
              }
            }
            throw error;
          }

          const jsonMatch = rawText.match(/\{[\s\S]*\}|\[[\s\S]*\]/);
          if (jsonMatch) rawText = jsonMatch[0];

          onSaveWord(type, JSON.parse(rawText)); 
      } catch (error) {
          console.error("Lỗi Dịch Bôi Đen:", error);
          onSaveWord(type, cleanWord); // Lỗi nặng quá thì đành lưu chữ thô
      }
  };

  // ====================== SINH ĐỀ AI (ĐÃ CHẮN LẶP) ======================
  const isFetchingRef = useRef(false);
  const fetchGrammarFromAI = useRef(null);

  useEffect(() => {
    if (isFetchingRef.current) return;
    isFetchingRef.current = true;

    fetchGrammarFromAI.current = async () => {
<<<<<<< HEAD
      if (Array.isArray(reviewItems)) {
        const notebookQuestions = [
          ...wrongQuestions,
          ...savedQuestions,
          ...masteredQuestions
        ];
        const requestedQuestions = reviewItems
          .map((entry) => entry?.item || entry)
          .map((item) => {
            if (item && typeof item === "object") return item;
            return notebookQuestions.find((question) => question.question === item) || null;
          })
          .filter((question) =>
            question?.question && Array.isArray(question.options) && question.options.length > 0 && question.answer
          )
          .slice(0, QUIZ_LIMIT)
          .map((question) => {
            const originalOptions = [...question.options];
            const shuffledOptions = shuffleArray(originalOptions);
            const rawAnswer = stripOptionPrefix(String(question.answer));
            const answerIndex = /^[a-d]$/i.test(rawAnswer)
              ? rawAnswer.toUpperCase().charCodeAt(0) - 65
              : -1;
            const originalAnswer = answerIndex >= 0 ? originalOptions[answerIndex] : rawAnswer;
            const answer = shuffledOptions.find((option) =>
              stripOptionPrefix(option).toLowerCase() === stripOptionPrefix(originalAnswer).toLowerCase()
            ) || question.answer;
            return { ...question, options: shuffledOptions, answer };
          });
        setQuestionsData(requestedQuestions);
        if (requestedQuestions.length === 0) {
          setHasError(true);
          setErrorMessage("Không tìm thấy câu hỏi ôn tập còn hiệu lực. Hãy quay lại trang chủ và chọn nội dung khác.");
        }
        setLoadingData(false);
        return;
      }
=======
>>>>>>> db61ebddcc0367505d9b208cf01cdd45017a13e1
      const GEMINI_API_KEY = getActiveKey();
      if (!GEMINI_API_KEY || String(GEMINI_API_KEY).includes("DÁN_MÃ")) {
        alert("LỖI: Không tìm thấy API Key!");
        onBack();
        return;
      }

      setLoadingData(true);

      // === PHẦN MỚI: DANH SÁCH CÂU ĐÃ LÀM (tránh lặp) ===
      let avoidedList = "";
      if (learnedQuestions && learnedQuestions.length > 0) {
        avoidedList = learnedQuestions
          .slice(0, 40) // giới hạn 40 câu để tránh vượt token
          .map((q, i) => `• ${i+1}. ${q.question || q}`)
          .join("\n");
      } else {
        avoidedList = "Chưa có câu nào.";
      }

      // Part 5: cấu trúc cũ - mảng câu hỏi thẳng
      // Part 6/7/scan_skim: cấu trúc mới - mảng đoạn văn, mỗi đoạn có nhiều câu
      const isPassageMode = ["part6", "part7", "scan_skim"].includes(TOEIC_PART);
      const PASSAGE_TYPES = ["text", "thông báo nội bộ", "quảng cáo sản phẩm/dịch vụ", "bài báo kinh doanh", "thư mời", "hướng dẫn sử dụng", "thông cáo báo chí", "lịch trình công tác"];
      // Part6: cố định 4 lỗ/đoạn, 1 đoạn
      // Part7: random 4 hoặc 5 câu/đoạn, 1 đoạn
      const questionsPerPassage = TOEIC_PART === "part6" ? 4
                                : TOEIC_PART === "part7" ? (Math.random() > 0.5 ? 4 : 5)
                                : 3; // scan_skim
      const numPassages = (TOEIC_PART === "part6" || TOEIC_PART === "part7")
          ? 1
          : Math.max(1, Math.round(QUIZ_LIMIT / questionsPerPassage));
      const adjustedQuizLimit = numPassages * questionsPerPassage;

      // === LẤY NỘI DUNG FILE WORD NẾU CHỌN CUSTOM SOURCE ===
      let customNoteContent = "";
      if (settings.grammarSource === "custom" && selectedNoteId && customGrammarNotes.length > 0) {
        const selectedNote = customGrammarNotes.find(n => n.id === selectedNoteId);
        if (selectedNote) {
          // Giới hạn 3000 ký tự để tránh vượt token
          customNoteContent = selectedNote.content.slice(0, 3000);
        }
      }

      let prompt = "";

      if (!isPassageMode) {
        // PART 5: giữ nguyên cấu trúc cũ
        const customNoteInstruction = customNoteContent
          ? `\nDƯỚI ĐÂY LÀ GHI CHÚ NGỮ PHÁP CỦA HỌC VIÊN. BẮT BUỘC chỉ tạo câu hỏi dựa trên các điểm ngữ pháp trong ghi chú này:\n---\n${customNoteContent}\n---\n`
          : "";

        prompt = `Bạn là chuyên gia luyện thi TOEIC chuẩn ETS.
            ${customNoteInstruction}
            Hãy tạo ${QUIZ_LIMIT} câu hỏi PART 5 (hoàn thành câu, điền từ).
            - Trả về DUY NHẤT 1 mảng JSON, không có chữ thừa.
            - Mỗi câu có đúng 1 chỗ trống (___), 4 đáp án, 1 đáp án đúng.
            Cấu trúc:
            [{
              "passage": "",
              "question": "Câu có ___ chỗ trống",
              "options": ["A","B","C","D"],
              "answer": "đáp án đúng",
              "explanation": {
                "translation": "Dịch câu hoàn chỉnh sang tiếng Việt",
                "grammar_points": "Giải thích điểm ngữ pháp",
                "wrong_options": "- đáp án: lý do sai (mỗi dòng 1 đáp án)",
                "key_vocab": "- từ: nghĩa (mỗi dòng 1 từ)"
              }
            }]
            Mức độ: ${DIFFICULTY_LEVEL <= 2 ? "Dễ - Trung bình" : "Khó"}`;

                  } else {
                    // PART 6/7/SCAN_SKIM: cấu trúc mới - đoạn văn + nhiều câu hỏi
                    const passageTypeList = Array.from({length: numPassages}, (_, i) => PASSAGE_TYPES[i % PASSAGE_TYPES.length]).join(', ');

                    const part6Instruction = `- Đoạn văn có đúng 4 chỗ trống được đánh số (___1___, ___2___, ___3___, ___4___).
            - Tạo đúng 4 câu hỏi, mỗi câu ứng với 1 chỗ trống theo thứ tự.
            - "question": ghi rõ "Câu 1: Chọn từ điền vào ô ___1___" (tương tự cho 2, 3, 4).`;

                    const part7Instruction = `- Đoạn văn hoàn chỉnh KHÔNG có chỗ trống.
            - Tạo đúng ${questionsPerPassage} câu hỏi đọc hiểu đa dạng: hỏi ý chính, chi tiết, suy luận, từ vựng trong ngữ cảnh.
            - "question": câu hỏi đọc hiểu thực sự (What is the purpose of...? / According to the passage...? / What can be inferred...?)`;

                    const scanSkimInstruction = `- Đoạn văn dài, nhiều thông tin số liệu.
            - Tạo ${questionsPerPassage} câu hỏi yêu cầu skimming (nắm ý chính) và scanning (tìm thông tin cụ thể).`;

                    const partSpecific = TOEIC_PART === "part6" ? part6Instruction : TOEIC_PART === "part7" ? part7Instruction : scanSkimInstruction;

                    prompt = `Bạn là chuyên gia luyện thi TOEIC chuẩn ETS.
            ${customNoteInstruction}
            Hãy tạo ${numPassages} đoạn văn cho phần ${TOEIC_PART.toUpperCase()}, mỗi đoạn có ${questionsPerPassage} câu hỏi.
            Các loại văn bản (lần lượt): ${passageTypeList}.

            YÊU CẦU:
            ${partSpecific}
            - Văn bản phải tự nhiên, chuyên nghiệp, đúng phong cách TOEIC ETS.
            - Trả về DUY NHẤT 1 mảng JSON (mảng các đoạn văn), không có chữ thừa.

            Cấu trúc mỗi đoạn:
            {
              "doc_type": "text",
              "passage": "Toàn bộ đoạn văn ở đây (với ___1___ nếu là Part 6)",
              "questions": [
                {
                  "question": "Câu hỏi 1",
                  "options": ["","","",""],
                  "answer": "đáp án đúng",
                  "explanation": {
                    "translation": "Dịch/giải thích ngữ cảnh câu hỏi này",
                    "grammar_points": "Điểm ngữ pháp hoặc kỹ năng đọc hiểu liên quan",
                    "wrong_options": "- đáp án: lý do sai (mỗi dòng 1 đáp án)",
                    "key_vocab": "- từ: nghĩa (mỗi dòng 1 từ)"
                  }
                }
              ]
            }
            Mức độ: ${DIFFICULTY_LEVEL <= 2 ? "Dễ - Trung bình" : "Khó"}`;
                  }

      try {
        const currentKey = getActiveKey(); // Luôn lấy key hiện tại (không dùng biến cũ)

        if (!window.globalCachedModel) {
          const listRes = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${currentKey}`);
          const listData = await listRes.json();
          const textModels = (listData.models || []).filter(m => m.supportedGenerationMethods?.includes("generateContent"));
          const flashModel = textModels.find(m => m.name.includes("1.5-flash")) || textModels.find(m => m.name.includes("flash"));
          if (!flashModel && textModels.length === 0) throw new Error("Không tìm được model từ API");
<<<<<<< HEAD
          window.globalCachedModel = flashModel ? flashModel.name : (textModels.length > 0 ? textModels[0].name : "models/gemini-3.8-flash");
=======
          window.globalCachedModel = flashModel ? flashModel.name : (textModels.length > 0 ? textModels[0].name : "models/gemini-1.5-flash");
>>>>>>> db61ebddcc0367505d9b208cf01cdd45017a13e1
         
        }

        const apiUrl = `https://generativelanguage.googleapis.com/v1beta/${window.globalCachedModel}:generateContent?key=${currentKey}`;

        let requestBody = { contents: [{ parts: [{ text: prompt }] }] };
        if (window.globalCachedModel.includes("1.5")) {
          requestBody.generationConfig = { response_mime_type: "application/json" };
        }

        const { data } = await retryWithNewKey(async (apiKey) => {
        const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/${window.globalCachedModel}:generateContent?key=${apiKey}`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(requestBody)
        });
        const responseData = await response.json();
        if (responseData.error) {
            throw new Error(responseData.error.message);
        }
        return { data: responseData };
    });

        // Kiểm tra quota TRƯỚC, rotate key rồi thử lại thay vì crash
        if (data.error) {
          const msg = data.error.message?.toLowerCase() || "";
          const code = data.error.code;

          // Lỗi 503: Server quá tải tạm thời → đợi rồi thử lại, KHÔNG rotate key
          const retryCountRef = useRef(0);
          // Lỗi 503: Server quá tải tạm thời
          if (code === 503 || msg.includes("high demand") || msg.includes("service unavailable") || msg.includes("overloaded")) {
              retryCountRef.current += 1;
              
              // THỬ LẠI TỐI ĐA 2 LẦN, SAU ĐÓ FALLBACK VÀO NOTEBOOK
              if (retryCountRef.current <= 5) {
                  setLoadingMsg(`🔄 Server AI đang bận, thử lại lần ${retryCountRef.current}/2...`);
                  await new Promise(r => setTimeout(r, 2000));
                  isFetchingRef.current = false;
                  return fetchGrammarFromAI.current();
              }
              
              // SAU 2 LẦN THẤT BẠI → FALLBACK VÀO SỔ TAY
              console.log("⚠️ AI quá tải, fallback vào Sổ tay");
              const allNotebookQuestions = [
                  ...wrongQuestions,
                  ...savedQuestions,
                  ...masteredQuestions
              ];
              
              if (allNotebookQuestions.length > 0) {
                  const fallbackPool = shuffleArray(allNotebookQuestions).slice(0, QUIZ_LIMIT);
                  setQuestionsData(fallbackPool);
                  setLoadingData(false);
                  return;
              }
              
              // Không có gì trong sổ tay thì mới báo lỗi
              setHasError(true);
              setErrorMessage("Server AI đang quá tải và Sổ tay chưa có câu hỏi nào. Vui lòng thử lại sau!");
              setLoadingData(false);
              return;
          }

          // Lỗi quota / hết key → rotate sang key khác
          if (msg.includes("quota") || msg.includes("expired") || code === 429) {
            window.globalCachedModel = null;
            const hasNextKey = markKeyExhausted();
              if (hasNextKey) {
              await new Promise(r => setTimeout(r, 1500));
              isFetchingRef.current = false;
              setLoadingData(true);
              return fetchGrammarFromAI.current();
            }
          }
          throw new Error(data.error.message);
        }

        let rawText = data.candidates[0].content.parts[0].text;
        rawText = rawText.replace(/```json/g, '').replace(/```/g, '').trim();

        const parsed = JSON.parse(rawText);

        // Hàm strip prefix "A) " / "A." / "(A)" khỏi đầu chuỗi
        const stripPrefix = (str) => (str || "").replace(/^\s*[A-Da-d][.)]\s*/i, "").trim();

        // Hàm loại bỏ ký tự A), B., (C), D. khỏi đầu chuỗi
        const stripOptionPrefix = (str) => {
          if (!str) return "";
          // Loại bỏ các dạng: "A)", "A.", "(A)", "A) ", "A. ", "A - ", "A: "
          return str.replace(/^\s*[A-Da-d][).:：\-]\s*/g, '').trim();
        };

        // FIX: normalizeAnswer phải nhận options GỐC (chưa shuffle) để map A/B/C/D đúng index
        const normalizeAnswer = (originalOptions, shuffledOptions, answer) => {
          // Loại bỏ prefix khỏi answer trước khi xử lý
          let cleanAnswer = stripOptionPrefix(answer);
          
          // Ưu tiên 1: match trực tiếp theo text (sau khi strip prefix)
          const answerClean = cleanAnswer.toLowerCase();
          const matchedInShuffled = shuffledOptions.find(opt => stripOptionPrefix(opt).toLowerCase() === answerClean);
          if (matchedInShuffled) return matchedInShuffled;

          // Ưu tiên 2: nếu answer là chữ cái A/B/C/D (sau khi đã strip)
          if (/^[a-d]$/i.test(cleanAnswer)) {
            const idx = cleanAnswer.toUpperCase().charCodeAt(0) - 65;
            const originalText = originalOptions[idx];
            if (originalText) {
              const matchInShuffled = shuffledOptions.find(opt => stripOptionPrefix(opt).toLowerCase() === stripOptionPrefix(originalText).toLowerCase());
              if (matchInShuffled) return matchInShuffled;
            }
          }

          // Fallback: tìm trong shuffledOptions bằng cách so sánh text đã strip
          const fallbackMatch = shuffledOptions.find(opt => stripOptionPrefix(opt).toLowerCase() === answerClean);
          if (fallbackMatch) return fallbackMatch;
          
          console.warn(`[normalizeAnswer] Không tìm được đáp án khớp! answer="${answer}", options=`, shuffledOptions);
          return answer;
        };

        let finalPool = [];

        // ƯU TIÊN LẤY CÂU TỪ Ô ĐỎ (wrongQuestions) TRƯỚC
        // Lọc theo part hiện tại trước khi dùng
        const filterByPart = (arr) => arr.filter(q => !q.toeicPart || q.toeicPart === TOEIC_PART);

        let quizPool = [];
        if (wrongQuestions.length > 0) {
            quizPool = filterByPart(wrongQuestions); // ← lọc
        }
        if (quizPool.length < QUIZ_LIMIT && savedQuestions.length > 0) {
            quizPool = [...quizPool, ...filterByPart(savedQuestions)]; // ← lọc
        }
        if (quizPool.length < QUIZ_LIMIT && masteredQuestions.length > 0) {
          quizPool = [...quizPool, ...filterByPart(masteredQuestions)];
        }

        if (quizPool.length >= QUIZ_LIMIT) {
          // Đã có đủ câu trong Sổ tay, không cần gọi AI
          finalPool = shuffleArray(quizPool).slice(0, QUIZ_LIMIT);
          setQuestionsData(finalPool);
          setLoadingData(false);
          return;
        }

        // Nếu không đủ câu trong Sổ tay, mới gọi AI
        if (isPassageMode) {
          parsed.forEach(doc => {
            doc.questions.forEach(q => {
              const originalOptions = [...q.options];
              const shuffledOptions = shuffleArray(q.options);
              finalPool.push({
                passage: doc.passage,
                doc_type: doc.doc_type || "",
                question: q.question,
                options: shuffledOptions,
                answer: normalizeAnswer(originalOptions, shuffledOptions, q.answer),
                explanation: q.explanation,
              });
            });
          });
          finalPool = finalPool.slice(0, adjustedQuizLimit);
        } else {
          finalPool = parsed.map(q => {
            const originalOptions = [...q.options];
            const shuffledOptions = shuffleArray(q.options);
            return { ...q, options: shuffledOptions, answer: normalizeAnswer(originalOptions, shuffledOptions, q.answer) };
          });
        }

        // Gộp với câu từ Sổ tay nếu AI trả về ít hơn limit
        if (finalPool.length < QUIZ_LIMIT && quizPool.length > 0) {
          const aiQuestionSet = new Set(finalPool.map(q => q.question));
          const extras = quizPool.filter(q => !aiQuestionSet.has(q.question));
          finalPool = [...finalPool, ...shuffleArray(extras)].slice(0, QUIZ_LIMIT);
        }

        setQuestionsData(finalPool);

        // Lưu câu hỏi mới vào Sổ tay (ô vàng) nếu chưa có
        const existingQuestions = new Set([
          ...(savedQuestions.map(q => q.question)),
          ...(wrongQuestions.map(q => q.question)),
          ...(masteredQuestions.map(q => q.question))
        ]);
        const newQuestions = finalPool.filter(q => !existingQuestions.has(q.question)).map(q => ({ ...q, toeicPart: TOEIC_PART }));
        if (newQuestions.length > 0) {
          await onSaveWord("grammar", newQuestions);
        }

      } catch (error) {
        console.error("Lỗi tạo đề:", error);

        // === KHI HẾT QUOTA: FALLBACK DÙNG SỔ TAY ===
        const allNotebookQuestions = [
          ...wrongQuestions,
          ...savedQuestions,
          ...masteredQuestions
        ];
        if (allNotebookQuestions.length > 0) {
          const fallbackPool = shuffleArray(allNotebookQuestions).slice(0, QUIZ_LIMIT);
          setQuestionsData(fallbackPool);
          setLoadingData(false);
          return;
        }

        alert("Đã thử tất cả API Key nhưng đều hết quota và Sổ tay chưa có câu nào. Vui lòng thử lại sau!");
        onBack();
      } finally {
        setLoadingData(false);
      }
    };

    fetchGrammarFromAI.current();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // Chạy 1 lần khi mở GrammarQuiz

    // Timer đếm lên (Free Mode)
  useEffect(() => {
    if (!IS_FREE_MODE || loadingData || isGameOver) return;
    const timer = setInterval(() => setElapsedTime(prev => prev + 1), 1000);
    return () => clearInterval(timer);
  }, [IS_FREE_MODE, loadingData, isGameOver]);

  // ✅ SỬA LẠI — thêm guard kiểm tra current vẫn hợp lệ trước khi handleAnswer
  useEffect(() => {
      if (selected !== null || loadingData || isGameOver || DIFFICULTY_LEVEL === 4 || IS_FREE_MODE) return;
      if (questionsData[current]?.type === "crossword_boss") return;
      if (timeLeft === null || timeLeft <= 0) {
          if (timeLeft !== null && questionsData[current]) handleAnswer(null); // ← thêm guard
          return;
      }
      const timer = setInterval(() => setTimeLeft((prev) => prev - 1), 1000);
      return () => clearInterval(timer);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timeLeft, selected, loadingData, isGameOver, DIFFICULTY_LEVEL, current, questionsData]);

  useEffect(() => {
    if (DIFFICULTY_LEVEL !== 4 || isGameOver || loadingData) return;
    const timer = setInterval(() => {
        setGlobalTime(prev => {
            if (prev <= 1) { setIsGameOver(true); playSound("timeout"); return 0; }
            return prev - 1;
        });
    }, 1000);
    return () => clearInterval(timer);
  }, [isGameOver, loadingData, DIFFICULTY_LEVEL]);

  useEffect(() => {
      if (DIFFICULTY_LEVEL === 3 && lives !== null && lives <= 0) setIsGameOver(true);
  }, [lives, DIFFICULTY_LEVEL]);

  // PHÁO HOA X3 LẦN
  useEffect(() => {
    const isFinished = isGameOver || (DIFFICULTY_LEVEL < 3 && questionsData.length > 0 && current >= questionsData.length);
    if (isFinished && DIFFICULTY_LEVEL < 3) {
      let count = 0;
      confetti({ particleCount: 120, spread: 90, origin: { y: 0.4 }, zIndex: 9999 });
      count++;
      const interval = setInterval(() => {
        confetti({ particleCount: 120, spread: 90, origin: { y: 0.4 }, zIndex: 9999 });
        count++;
        if (count >= 3) clearInterval(interval);
      }, 600);
      return () => clearInterval(interval);
    }
  }, [isGameOver, current, questionsData.length, DIFFICULTY_LEVEL]);

  useEffect(() => {
    const handleEnterKey = (e) => {
        if (e.key === "Enter") {
            if (selected !== null && answerStatus !== null) {
                e.preventDefault();
                nextQuestion();
            }
        }
    };
    window.addEventListener("keydown", handleEnterKey);
    return () => window.removeEventListener("keydown", handleEnterKey);
  }, [selected, answerStatus]);

  const encourages = ["Chú ý bẫy nhé! 💪", "Đọc kỹ đoạn văn xíu nào! 🌱", "Suýt nữa là đúng rồi! 😅"];

  const handleComboRewards = (newStreak) => {
    if (newStreak === 1) { playSound("combo_1"); return "Khởi đầu thuận lợi! 👍"; }
    else if (newStreak === 2) { playSound("combo_2"); return "COMBO x2! Đọc hiểu sắc bén! ⭐"; }
    else if (newStreak === 3) { playSound("combo_3"); confetti({ particleCount: 80, spread: 60, origin: { y: 0.6 } }); return "🔥 COMBO x3! Master TOEIC! 🔥"; }
    else if (newStreak === 4) { playSound("combo_4"); confetti({ particleCount: 150, spread: 80, origin: { y: 0.5 } }); return "⚡ COMBO x4! Quét thông tin quá đỉnh! ⚡"; }
    else { playSound("combo_max"); confetti({ particleCount: 300, spread: 120, origin: { y: 0.4 } }); return `👑 UNSTOPPABLE x${newStreak}! Out trình! 👑`; }
  };

  const handleAnswer = async (userAnswer) => {
  if (isGameOver) return;
  const isTimeout = userAnswer === null;
  
  const stripPrefix = (str) => {
    if (!str) return "";
    return str.replace(/^\s*[A-Da-d][).:：\-]\s*/g, '').trim();
  };
  
  const cleanUserAnswer = isTimeout ? "TIMEOUT" : stripPrefix(userAnswer);
  const cleanCorrectAnswer = stripPrefix(questionsData[current]?.answer || "");
  
  setSelected(cleanUserAnswer);

  const currentQ = questionsData[current];
  const isCorrect = !isTimeout && (cleanUserAnswer === cleanCorrectAnswer);
  
<<<<<<< HEAD
  updateGlobal("grammar", isCorrect, currentQ.question, currentQ);
=======
  updateGlobal("grammar", isCorrect, currentQ.question);
>>>>>>> db61ebddcc0367505d9b208cf01cdd45017a13e1

  if (isCorrect) {
    // Đúng → chuyển từ saved/wrong sang mastered
    const isInSaved = savedQuestions.some(q => q.question === currentQ.question);
    const isInWrong = wrongQuestions.some(q => q.question === currentQ.question);
    
    if (isInSaved || isInWrong) {
      await onMoveWord("grammar", isInSaved ? "savedWords" : "wrongWords", "masteredWords", currentQ);
      // Cập nhật state local
      if (isInSaved) setSavedQuestions(prev => prev.filter(q => q.question !== currentQ.question));
      if (isInWrong) setWrongQuestions(prev => prev.filter(q => q.question !== currentQ.question));
      setMasteredQuestions(prev => [...prev, currentQ]);
    }
    
    const newStreak = streak + 1;
    setScore(score + 1);
    setStreak(newStreak); 
    const msg = handleComboRewards(newStreak);
    setAnswerStatus({ type: "correct", streak: newStreak, text: msg });
    if (DIFFICULTY_LEVEL === 4) setGlobalTime(t => t + 5); 
  } else {
    // ===== HIỂN THỊ KẾT QUẢ NGAY LẬP TỨC =====
    playSound(isTimeout ? "timeout" : "wrong");
    setStreak(0); 
    
    if (DIFFICULTY_LEVEL === 3) {
        setLives(l => l - 1); 
        setAnswerStatus({ type: "wrong", streak: 0, text: isTimeout ? "⏰ Hết giờ! -1 ❤️" : "❌ Chọn sai! -1 ❤️" });
    } else if (DIFFICULTY_LEVEL === 4) {
        setGlobalTime(t => t - 10); 
        setAnswerStatus({ type: "wrong", streak: 0, text: "❌ Sai cấu trúc! Bị trừ 10 giây!" });
    } else {
        setAnswerStatus({ type: "wrong", streak: 0, text: isTimeout ? "⏰ Hết giờ mất rồi!" : encourages[Math.floor(Math.random() * encourages.length)] });
        
    }
    
    // ===== LƯU VÀO FIREBASE SAU (KHÔNG AWAIT, CHẠY NGẦM) =====
    const isInSaved = savedQuestions.some(q => q.question === currentQ.question);
    const isInWrong = wrongQuestions.some(q => q.question === currentQ.question);

    if (isInSaved) {
      // Chạy ngầm, không await
      onMoveWord("grammar", "savedWords", "wrongWords", currentQ).catch(console.error);
      setSavedQuestions(prev => prev.filter(q => q.question !== currentQ.question));
      setWrongQuestions(prev => [...prev, currentQ]);
    } else if (!isInWrong) {
      const qToSave = { ...currentQ, toeicPart: TOEIC_PART };
      // Chạy ngầm, không await
      onSaveWord("grammar", [qToSave]).catch(console.error);
      onMoveWord("grammar", "savedWords", "wrongWords", qToSave).catch(console.error);
      setWrongQuestions(prev => [...prev, qToSave]);
    }
}
};

  const nextQuestion = () => {
    playSound("click");
    setSelected(null);
    setAnswerStatus(null); 
    const nextIdx = current + 1;
    setCurrent(nextIdx);
    setTimeLeft(IS_FREE_MODE ? null : TIME_PER_QUESTION);
    if (nextIdx >= questionsData.length && DIFFICULTY_LEVEL < 3) playSound("finish");
  };

  // Thêm vào trước if (loadingData)
  if (hasError) {
    return (
      <div style={{ minHeight:"100vh", display:"flex", alignItems:"center", justifyContent:"center", background:"linear-gradient(135deg,#ffebee,#fce4ec)", padding:"20px", textAlign:"center" }}>
        <div style={{ maxWidth: "400px" }}>
          <div style={{ fontSize: "64px", marginBottom: "16px" }}>⚠️</div>
<<<<<<< HEAD
          <h2 style={{ color: "#c62828", marginBottom: "12px" }}>{Array.isArray(reviewItems) ? "Không tìm thấy câu ôn tập" : "Lỗi kết nối AI"}</h2>
=======
          <h2 style={{ color: "#c62828", marginBottom: "12px" }}>Lỗi kết nối AI</h2>
>>>>>>> db61ebddcc0367505d9b208cf01cdd45017a13e1
          <p style={{ color: "#666", marginBottom: "24px" }}>{errorMessage}</p>
          <div style={{ display: "flex", gap: "12px", justifyContent: "center" }}>
            <button onClick={() => window.location.reload()} style={{ padding: "12px 24px", background: "#4CAF50", color: "white", border: "none", borderRadius: "8px", cursor: "pointer", fontWeight: "bold" }}>🔄 Thử lại</button>
            <button onClick={onBack} style={{ padding: "12px 24px", background: "#1565c0", color: "white", border: "none", borderRadius: "8px", cursor: "pointer", fontWeight: "bold" }}>🏠 Về trang chủ</button>
          </div>
        </div>
      </div>
    );
  }

  // GIAO DIỆN CHỜ AI SOẠN ĐỀ (ĐÃ NÂNG CẤP CHUẨN APP CHUYÊN NGHIỆP)
  if (loadingData) {
    return (
      <div className="container" style={{ display: "flex", justifyContent: "center", alignItems: "center", minHeight: "50vh", background: "transparent", boxShadow: "none" }}>
        
        {/* Nhúng trực tiếp hiệu ứng CSS Animation cho Radar và Thanh Loading */}
        <style>{`
          @keyframes pulse-ring {
            0% { transform: scale(0.8); box-shadow: 0 0 0 0 rgba(33, 150, 243, 0.5); }
            70% { transform: scale(1); box-shadow: 0 0 0 25px rgba(33, 150, 243, 0); }
            100% { transform: scale(0.8); box-shadow: 0 0 0 0 rgba(33, 150, 243, 0); }
          }
          @keyframes shimmer-loading {
            0% { transform: translateX(-150%); }
            100% { transform: translateX(250%); }
          }
        `}</style>

        {/* Khung Card chính */}
        <div style={{ backgroundColor: "#fff", padding: "40px 30px", borderRadius: "24px", boxShadow: "0 20px 40px rgba(0,0,0,0.08)", textAlign: "center", maxWidth: "380px", width: "100%", border: "1px solid #f0f0f0", animation: "popIn 0.4s ease-out" }}>
          
          {/* Vòng sáng Radar AI */}
          <div style={{ position: "relative", width: "80px", height: "80px", margin: "0 auto 30px auto" }}>
            <div style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, borderRadius: "50%", animation: "pulse-ring 2s infinite" }}></div>
            <div style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "#fff", borderRadius: "50%", display: "flex", justifyContent: "center", alignItems: "center", fontSize: "40px", zIndex: 2, boxShadow: "0 4px 15px rgba(0,0,0,0.08)", border: "2px solid #e3f2fd" }}>
              🤖
            </div>
          </div>

          {/* Dòng trạng thái (Sẽ tự đổi màu theo Key) */}
          <h2 style={{ fontSize: "18px", color: globalKeyIndex > 0 ? "#FF9800" : "#1e293b", marginBottom: "12px", lineHeight: "1.5" }}>
             {loadingMsg}
          </h2>
          
          <p style={{ color: "#64748b", fontSize: "14px", margin: "0 0 25px 0" }}>
            Hệ thống đang tổng hợp dữ liệu, vui lòng đợi trong giây lát...
          </p>

          {/* Thanh Loading Shimmer */}
          <div style={{ width: "100%", height: "6px", backgroundColor: "#f1f5f9", borderRadius: "10px", overflow: "hidden", position: "relative" }}>
            <div style={{ 
              position: "absolute", top: 0, left: 0, bottom: 0, width: "50%", borderRadius: "10px",
              background: globalKeyIndex > 0 ? "linear-gradient(90deg, transparent, #FF9800, transparent)" : "linear-gradient(90deg, transparent, #3b82f6, transparent)", 
              animation: "shimmer-loading 1.5s infinite linear" 
            }}></div>
          </div>
        </div>
        
      </div>
    );
  }

    if (questionsData.length === 0 && !loadingData && !hasError) {
    return (
      <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", flexDirection: "column", gap: "16px", padding: "20px", textAlign: "center", background: "linear-gradient(135deg,#e3f2fd,#f0f7ff)" }}>
        <div style={{ fontSize: "48px" }}>🤖</div>
        <h2 style={{ color: "#1565c0" }}>Server AI đang quá tải</h2>
        <p style={{ color: "#666", maxWidth: "400px" }}>
          Google Gemini đang bận. Bạn có thể:
        </p>
        <ul style={{ textAlign: "left", color: "#555" }}>
          <li>Thử lại sau 1-2 phút</li>
          <li>Vào Sổ tay → Tab Ngữ Pháp → Thêm vài câu hỏi thủ công</li>
        </ul>
        <button onClick={onBack} style={{ padding: "12px 24px", background: "#1565c0", color: "white", border: "none", borderRadius: "8px", fontWeight: "bold", cursor: "pointer" }}>← Quay lại</button>
      </div>
    );
  }

  if (isGameOver || (DIFFICULTY_LEVEL < 3 && current >= questionsData.length)) {
    const acc = current > 0 ? Math.round((score/current)*100) : 0;
    const isWin = DIFFICULTY_LEVEL < 3;
    return (
      <div style={{ minHeight:"100vh", display:"flex", alignItems:"center", justifyContent:"center", background:isWin?"linear-gradient(135deg,#e3f2fd,#f0f7ff)":"linear-gradient(135deg,#ffebee,#fce4ec)", padding:"20px" }}>
        <div style={{ textAlign:"center", width:"100%", maxWidth:"380px" }}>
          <div style={{ fontSize:"64px", marginBottom:"12px" }}>{isWin?"🎉":"☠️"}</div>
          <h1 style={{ color:isWin?"#1565c0":"#c62828", fontWeight:"900", fontSize:"28px", margin:"0 0 6px 0" }}>{isWin?"Hoàn thành!":"Game Over"}</h1>
          <p style={{ color:"#666", marginBottom:"24px" }}>{DIFFICULTY_LEVEL===3?`Sống sót ${score} câu TOEIC!`:DIFFICULTY_LEVEL===4?`Tốc độ đúng ${score} câu!`:"Bạn đã hoàn thành phiên luyện thi!"}</p>
          <div style={{ flex:1, display:"grid", gridTemplateColumns:"1fr 1fr 1fr", overflow:"hidden", minHeight:0 }}>
            <div style={{ background:"white", borderRadius:"16px", padding:"16px", boxShadow:"0 2px 12px rgba(0,0,0,0.08)" }}>
              <div style={{ fontSize:"28px", fontWeight:"900", color:"#4CAF50" }}>{score}</div>
              <div style={{ fontSize:"12px", color:"#888" }}>✅ Đúng</div>
            </div>
            {isWin && <div style={{ background:"white", borderRadius:"16px", padding:"16px", boxShadow:"0 2px 12px rgba(0,0,0,0.08)" }}>
              <div style={{ fontSize:"28px", fontWeight:"900", color:"#F44336" }}>{current-score}</div>
              <div style={{ fontSize:"12px", color:"#888" }}>❌ Sai</div>
            </div>}
            <div style={{ background:"white", borderRadius:"16px", padding:"16px", boxShadow:"0 2px 12px rgba(0,0,0,0.08)" }}>
              <div style={{ fontSize:"28px", fontWeight:"900", color:"#FF9800" }}>{acc}%</div>
              <div style={{ fontSize:"12px", color:"#888" }}>🎯 Chính xác</div>
            </div>
            <div style={{ background:"white", borderRadius:"16px", padding:"16px", boxShadow:"0 2px 12px rgba(0,0,0,0.08)" }}>
              <div style={{ fontSize:"28px", fontWeight:"900", color:"#2196F3" }}>{current}</div>
              <div style={{ fontSize:"12px", color:"#888" }}>📊 Tổng câu</div>
            </div>
          </div>
          <button onClick={() => { playSound("click"); onBack(); }} style={{ width:"100%", padding:"15px", background:isWin?"linear-gradient(135deg,#1565c0,#1976d2)":"linear-gradient(135deg,#c62828,#e53935)", color:"white", borderRadius:"14px", border:"none", cursor:"pointer", fontWeight:"bold", fontSize:"17px", fontFamily:"inherit", boxShadow:"0 6px 18px rgba(0,0,0,0.2)" }}>
            🏠 Về trang chủ
          </button>
        </div>
      </div>
    );
  }

  const currentQuestion = questionsData[current];
  const timePercentage = (timeLeft / TIME_PER_QUESTION) * 100;

  let comboClass = "";
  if (answerStatus) {
      if (answerStatus.type === "wrong" || answerStatus.type === "timeout") comboClass = "feedback-wrong";
      else if (answerStatus.streak >= 5) comboClass = "combo-max";
      else if (answerStatus.streak === 4) comboClass = "combo-4";
      else if (answerStatus.streak === 3) comboClass = "combo-3";
      else if (answerStatus.streak === 2) comboClass = "combo-2";
      else comboClass = "combo-1";
  }

const renderInlineText = (text) => {
  if (!text) return null;
  return text.split(/('.*?'|".*?"|\*\*.*?\*\*|\*.*?\*)/g).map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**')) return <strong key={i} style={{ color: "#d32f2f" }}>{part.slice(2, -2)}</strong>;
    if (part.startsWith('*') && part.endsWith('*')) return <strong key={i} style={{ color: "#d32f2f" }}>{part.slice(1, -1)}</strong>;
    if (part.startsWith("'") && part.endsWith("'") && part.length > 2) return <strong key={i} style={{ color: "#1976D2", backgroundColor: "#e3f2fd", padding: "2px 5px", borderRadius: "5px", border: "1px solid #bbdefb", wordBreak: "break-word" }}>{part.slice(1, -1)}</strong>;
    if (part.startsWith('"') && part.endsWith('"') && part.length > 2) return <strong key={i} style={{ color: "#1976D2", backgroundColor: "#e3f2fd", padding: "2px 5px", borderRadius: "5px", border: "1px solid #bbdefb", wordBreak: "break-word" }}>{part.slice(1, -1)}</strong>;
    return <span key={i}>{part}</span>;
  });
};

const renderBulletList = (text, bulletColor = "#64b5f6") => {
  if (!text) return null;

  // Tách thông minh: hỗ trợ cả xuống dòng lẫn " - " nằm giữa câu
  const rawLines = text.split('\n').map(l => l.trim()).filter(Boolean);
  const lines = rawLines.flatMap(line => {
    // Nếu dòng có dạng "- A ... - B ..." thì tách thành nhiều dòng
    const parts = line.split(/\s+-\s+(?=[A-Z'"])/);
    return parts.map((p, i) => (i === 0 ? p : `- ${p}`));
  });

  return lines.map((line, idx) => {
    const trimmed = line.trim();
    if (!trimmed) return null;
    const isItem = /^[-•*]\s/.test(trimmed);
    const clean = isItem ? trimmed.substring(2).trim() : trimmed;
    return (
      <div key={idx} style={{ display: "flex", alignItems: "flex-start", gap: "8px", marginBottom: "8px" }}>
        {isItem && <span style={{ color: bulletColor, fontWeight: "bold", marginTop: "2px", flexShrink: 0 }}>•</span>}
        <span style={{ fontSize: "14px", lineHeight: "1.7", color: "#2c3e50" }}>{renderInlineText(clean)}</span>
      </div>
    );
  });
};

const formatExplanation = (explanation, correctAnswer = null, allOptions = null) => {
  if (!explanation) return null;

  if (typeof explanation === 'object' && explanation !== null) {
    const sections = [
      { key: 'translation',    icon: '🇻🇳', label: 'Dịch câu',           borderColor: '#66bb6a', labelColor: '#2e7d32', isPlain: true  },
      { key: 'grammar_points', icon: '📐', label: 'Điểm ngữ pháp',       borderColor: '#42a5f5', labelColor: '#1565c0', isPlain: false },
      { key: 'wrong_options',  icon: '❌', label: 'Các đáp án sai',       borderColor: '#ffa726', labelColor: '#e65100', isPlain: false },
      { key: 'key_vocab',      icon: '📚', label: 'Từ vựng quan trọng',   borderColor: '#ec407a', labelColor: '#880e4f', isPlain: false },
    ];

    // Rebuild wrong_options từ options thực tế sau shuffle
    let patchedExplanation = { ...explanation };
    if (correctAnswer && allOptions && allOptions.length > 0) {
      const stripPfx = (s) => (s || "").replace(/^\s*[A-Da-d][.)]\s*/i, "").trim();
      const correctClean = stripPfx(correctAnswer).toLowerCase();
      const realWrongOptions = allOptions.filter(opt => stripPfx(opt).toLowerCase() !== correctClean);

      // Parse lý do từ AI thành map: "đáp án" -> "lý do"
      const aiLines = (explanation.wrong_options || "").split('\n').map(l => l.trim()).filter(Boolean);
      const aiReasonMap = {};
      aiLines.forEach(line => {
        const match = line.match(/^[-•*]?\s*(?:[A-Da-d][.)]\s*)?([^:：]+)[：:]\s*(.+)/);
        if (match) aiReasonMap[stripPfx(match[1].trim()).toLowerCase()] = match[2].trim();
      });

      patchedExplanation.wrong_options = realWrongOptions
        .map(opt => {
          const clean = stripPfx(opt);
          const reason = aiReasonMap[clean.toLowerCase()] || "Không phù hợp với ngữ cảnh câu hỏi";
          return `- ${clean}: ${reason}`;
        })
        .join('\n');
    }

    return (
      <div style={{ display: "flex", flexDirection: "column", gap: "12px", width: "100%" }}>
        {sections.map(({ key, icon, label, borderColor, labelColor, isPlain }) => {
          const content = patchedExplanation[key];  // ← dùng patchedExplanation
          if (!content) return null;
          return (
            <div key={key} style={{ borderLeft: `4px solid ${borderColor}`, paddingLeft: "12px" }}>
              <div style={{ fontWeight: "bold", color: labelColor, fontSize: "13px", marginBottom: "6px", display: "flex", alignItems: "center", gap: "5px" }}>
                <span>{icon}</span> {label}
              </div>
              {isPlain
                ? <p style={{ margin: 0, fontSize: "15px", lineHeight: "1.7", color: "#2c3e50" }}>{renderInlineText(content)}</p>
                : renderBulletList(content, borderColor)
              }
            </div>
          );
        })}
      </div>
    );
  }

  // Fallback: explanation là string cũ
  return explanation.split('\n').map((line, idx) => {
    const trimmed = line.trim();
    if (!trimmed) return <div key={idx} style={{ height: "10px" }}></div>;
    const isListItem = /^[-\*•]\s/.test(trimmed);
    const cleanText = isListItem ? trimmed.substring(1).trim() : trimmed;
    return (
      <div key={idx} style={{ display: "flex", alignItems: "flex-start", gap: "10px", marginBottom: "12px", padding: isListItem ? "12px 15px" : "0", backgroundColor: isListItem ? "#ffffff" : "transparent", borderLeft: isListItem ? "4px solid #64b5f6" : "none", borderRadius: isListItem ? "0 8px 8px 0" : "0", boxShadow: isListItem ? "0 2px 8px rgba(0,0,0,0.04)" : "none" }}>
        {isListItem && <span style={{ fontSize: "16px", marginTop: "2px", userSelect: "none" }}>💡</span>}
        <span style={{ flex: 1, fontSize: "15px", lineHeight: "1.7", color: "#2c3e50" }}>{renderInlineText(cleanText)}</span>
      </div>
    );
  });
};

  
return (
  <div style={{ position: "fixed", inset: 0, display: "grid", gridTemplateColumns: "1fr 2fr 1fr", gap: "12px", padding: "12px", background: "linear-gradient(135deg,#e3f2fd,#e8eaf6)", overflow: "hidden", fontFamily: "inherit" }}>
  {/* PANEL DỊCH TỪ BÊN PHẢI (CHỈ HIỆN TRÊN MÀN HÌNH RỘNG >= 900px) */}
  <div id="side-panel-dict" style={{
    display: "flex",
    flexDirection: "column",
    backgroundColor: "white",
    borderRadius: "16px",
    boxShadow: "0 4px 20px rgba(0,0,0,0.08)",
    border: "1px solid #e0e0e0",
    padding: "16px",
    overflowY: "auto",
    gridColumn: "3",      // cột phải
    gridRow: "1",
    alignSelf: "start",
    maxHeight: "calc(100vh - 24px)",
}}>
      <div style={{ fontWeight: "bold", color: "#1565c0", fontSize: "15px", marginBottom: "15px", display: "flex", alignItems: "center", gap: "6px", borderBottom: "2px solid #e3f2fd", paddingBottom: "10px" }}>
          🔍 Tra từ nhanh
          <span style={{ fontSize: "11px", color: "#999", fontWeight: "normal", marginLeft: "auto" }}>Bôi đen từ để tra</span>
      </div>

      {!sidePanelLoading && !sidePanelResult && (
          <div style={{ textAlign: "center", color: "#bbb", fontSize: "14px", padding: "30px 0" }}>
              <div style={{ fontSize: "36px", marginBottom: "10px" }}>✍️</div>
              Bôi đen bất kỳ từ nào trong câu hỏi để tra nghĩa ngay tại đây
          </div>
      )}

      {sidePanelLoading && (
          <div style={{ textAlign: "center", color: "#2196F3", fontSize: "14px", padding: "30px 0" }}>
              <div style={{ fontSize: "30px", marginBottom: "10px" }}>⏳</div>
              Đang tra từ...
          </div>
      )}

      {sidePanelResult && !sidePanelLoading && (
          <>
              <div style={{ fontSize: "22px", fontWeight: "bold", color: "#2196F3", marginBottom: "4px" }}>
                  {sidePanelResult.data?.word || sidePanelResult.word}
              </div>
              <div style={{ marginBottom: "12px" }}>
                  <span style={{ fontSize: "11px", backgroundColor: sidePanelResult.status === "found_sheet" ? "#4CAF50" : "#9C27B0", color: "white", padding: "2px 8px", borderRadius: "10px", fontWeight: "bold" }}>
                      {sidePanelResult.status === "found_sheet" ? "✅ Sổ tay" : "🤖 AI"}
                  </span>
              </div>
              <div style={{ backgroundColor: "#f0f8ff", padding: "12px", borderRadius: "10px", border: "1px dashed #90caf9", marginBottom: "12px" }}>
                  <p style={{ margin: "0 0 6px 0", fontSize: "13px", fontStyle: "italic", color: "#888" }}>{sidePanelResult.data?.phonetic}</p>
                    {(sidePanelResult.data?.noun_meaning || sidePanelResult.data?.verb_meaning || sidePanelResult.data?.adj_meaning) ? (
                      <div style={{ marginBottom: "8px" }}>
                          {sidePanelResult.data.noun_meaning && <p style={{ margin: "0 0 5px 0", fontSize: "16px", color: "#2e7d32" }}>• <strong>(n)</strong> {sidePanelResult.data.noun_meaning}</p>}
                          {sidePanelResult.data.verb_meaning && <p style={{ margin: "0 0 5px 0", fontSize: "16px", color: "#1565c0" }}>• <strong>(v)</strong> {sidePanelResult.data.verb_meaning}</p>}
                          {sidePanelResult.data.adj_meaning && <p style={{ margin: "0 0 5px 0", fontSize: "16px", color: "#6a1b9a" }}>• <strong>(adj/adv)</strong> {sidePanelResult.data.adj_meaning}</p>}
                          {sidePanelResult.data.synonym && <p style={{ margin: "6px 0 0 0", fontSize: "13px", color: "#e65100" }}>🔀 <strong>Đồng nghĩa:</strong> {sidePanelResult.data.synonym}</p>}
                      </div>
                  ) : (
                      <p style={{ margin: "0 0 8px 0", fontSize: "16px", fontWeight: "bold", color: "#2e7d32" }}>{sidePanelResult.data?.meaning}</p>
                  )}
                  {sidePanelResult.data?.usage && (
                      <p style={{ margin: 0, fontSize: "13px", color: "#555", borderTop: "1px solid #ddd", paddingTop: "8px", fontStyle: "italic" }}>"{sidePanelResult.data.usage}"</p>
                  )}
              </div>
              {sidePanelResult.saved ? (
                  <div style={{ textAlign: "center", color: "#4CAF50", fontWeight: "bold", padding: "10px", backgroundColor: "#e8f5e9", borderRadius: "8px" }}>✅ Đã lưu!</div>
              ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                      <p style={{ margin: "0 0 4px 0", fontSize: "12px", color: "#999", textAlign: "center" }}>Lưu vào mục:</p>
                      <button onClick={() => { const d = sidePanelResult.status === "found_ai" ? {...sidePanelResult.data, word: sidePanelResult.word} : sidePanelResult.word; onSaveWord("vocab", d); setSidePanelResult(r => ({...r, saved: true})); playSound("click"); }}
                          style={{ width: "100%", padding: "9px", backgroundColor: "#4CAF50", color: "white", border: "none", borderRadius: "8px", fontWeight: "bold", cursor: "pointer", fontSize: "13px" }}>
                          📖 Từ Vựng
                      </button>
                      <button onClick={() => { const d = sidePanelResult.status === "found_ai" ? {...sidePanelResult.data, word: sidePanelResult.word} : sidePanelResult.word; onSaveWord("collocation", d); setSidePanelResult(r => ({...r, saved: true})); playSound("click"); }}
                          style={{ width: "100%", padding: "9px", backgroundColor: "#9C27B0", color: "white", border: "none", borderRadius: "8px", fontWeight: "bold", cursor: "pointer", fontSize: "13px" }}>
                          🔗 Collocation
                      </button>
                      <button onClick={() => { const d = sidePanelResult.status === "found_ai" ? {...sidePanelResult.data, word: sidePanelResult.word} : sidePanelResult.word; onSaveWord("grammar", d); setSidePanelResult(r => ({...r, saved: true})); playSound("click"); }}
                          style={{ width: "100%", padding: "9px", backgroundColor: "#2196F3", color: "white", border: "none", borderRadius: "8px", fontWeight: "bold", cursor: "pointer", fontSize: "13px" }}>
                          📐 Ngữ Pháp
                      </button>
                  </div>
              )}
          </>
      )}

    </div>

  {/* ========== CỘT 1: THẦY AI GIẢI THÍCH ========== */}
  <div style={{
    gridColumn: "1",
    backgroundColor: "white",
    borderRadius: "16px",
    padding: "16px",
    boxShadow: "0 4px 20px rgba(0,0,0,0.08)",
    overflowY: "auto",
    maxHeight: "calc(100vh - 24px)",
    alignSelf: "start",
    border: "1px solid #e0e0e0",
  }}>
    {selected && answerStatus ? (
      <>
        <div style={{ fontWeight: "bold", color: "#1565c0", fontSize: "15px", marginBottom: "15px", display: "flex", alignItems: "center", gap: "6px", borderBottom: "2px solid #e3f2fd", paddingBottom: "10px" }}>
          🤖 Thầy AI Giải Thích
        </div>
        {selected !== "TIMEOUT" && selected !== currentQuestion.answer && (
          <div style={{ marginBottom: "15px", fontSize: "15px", color: "#d32f2f", fontWeight: "bold" }}>
            Đáp án đúng: <span style={{ textDecoration: "underline", color: "#2e7d32", padding: "2px 6px", backgroundColor: "#e8f5e9", borderRadius: "4px", userSelect: "text", WebkitUserSelect: "text" }}>{currentQuestion.answer}</span>
          </div>
        )}
        <div style={{ cursor: "text", userSelect: "text", WebkitUserSelect: "text" }}>
          {formatExplanation(currentQuestion.explanation, currentQuestion.answer, currentQuestion.options)}
        </div>
      </>
    ) : (
      <div style={{ textAlign: "center", color: "#bbb", fontSize: "14px", padding: "30px 0" }}>
        <div style={{ fontSize: "36px", marginBottom: "10px" }}>🤖</div>
        Chọn đáp án để Thầy AI giải thích
      </div>
    )}
  </div>  
  <div id="grammar-quiz-content" style={{ gridColumn: "2", display: "flex", flexDirection: "column", background: "white", borderRadius: "16px", boxShadow: "0 4px 20px rgba(0,0,0,0.08)", padding: "20px", overflowY: "auto", maxHeight: "calc(100vh - 24px)", position: "relative" }}>

      {/* --- THANH CÔNG CỤ XỬ LÝ CHỮ CỐ ĐỊNH Ở ĐÁY MÀN HÌNH (FIXED BOTTOM BAR) --- */}
      {selectedWord && tooltipPos && !dictModal && (
          <div style={{
              position: "fixed",
              // ĐÃ FIX: Cố định ở đáy, ngay phía trên vùng nút bấm câu tiếp theo
              bottom: "80px", 
              left: "50%",
              transform: "translateX(-50%)",
              // Giao diện dạng thanh ngang rộng rãi (medium size)
              width: "92%",
              maxWidth: "450px",
              backgroundColor: "#2c3e50", // Màu xanh đen đậm sang trọng
              color: "white",
              // Tăng padding để ngón tay dễ chạm trên điện thoại
              padding: "12px 18px",
              borderRadius: "15px", // Bo góc mềm mại
              display: "flex",
              justifyContent: "space-around", // Chia đều các nút
              alignItems: "center",
              zIndex: 1000, // Luôn nằm trên cùng
              boxShadow: "0 -4px 20px rgba(0,0,0,0.2)", // Đổ bóng ngược lên trên
              animation: "slideUp 0.3s ease-out", // Hiệu ứng trượt từ dưới lên
              whiteSpace: "nowrap",
              border: "1px solid rgba(255,255,255,0.1)"
          }}>
              {/* NÚT 1: TRA ĐIỂN */}
              <span onClick={() => handleLookup(selectedWord)} style={{ cursor: "pointer", fontWeight: "bold", fontSize: "16px", display: "flex", alignItems: "center", gap: "8px" }}>
                  🔍 Tra từ
              </span>
              
              {/* Vạch phân cách */}
              <div style={{ width: "1px", height: "20px", backgroundColor: "rgba(255,255,255,0.2)" }}></div>
              
              {/* NÚT 2: LƯU TỪ VỰNG */}
              <span onClick={() => handleQuickSave("vocab", selectedWord)} style={{ cursor: "pointer", fontWeight: "bold", fontSize: "16px", display: "flex", alignItems: "center", gap: "8px", color: "#81c784" }}>
                  🔖 + Từ mới
              </span>
              
              <div style={{ width: "1px", height: "20px", backgroundColor: "rgba(255,255,255,0.2)" }}></div>
              
              {/* NÚT 3: LƯU CẤU TRÚC */}
              <span onClick={() => handleQuickSave("grammar", selectedWord)} style={{ cursor: "pointer", fontWeight: "bold", fontSize: "16px", display: "flex", alignItems: "center", gap: "8px", color: "#ffb74d" }}>
                  📐 + Cấu trúc
              </span>

              {/* ĐÃ XÓA: Phần mũi tên tam giác trỏ vào chữ (không cần thiết nữa) */}
          </div>
      )}

      {/* MODAL KẾT QUẢ TRA TỪ ĐIỂN TÍCH HỢP SỔ TAY */}
      {dictModal && (
        <div onClick={() => setDictModal(null)} style={{ position: "fixed", top: 0, left: 0, width: "100%", height: "100%", backgroundColor: "rgba(0,0,0,0.7)", zIndex: 1100, display: "flex", justifyContent: "center", alignItems: "center", padding: "20px", boxSizing: "border-box", cursor: "pointer" }}>
            <div onClick={(e) => e.stopPropagation()} style={{ backgroundColor: "white", width: "100%", maxWidth: "350px", borderRadius: "16px", padding: "25px", textAlign: "center", animation: "popIn 0.3s", boxShadow: "0 10px 30px rgba(0,0,0,0.3)", cursor: "default" }}>   
                
                {dictModal.status === 'loading' ? (
                    <div style={{ padding: "20px" }}>
                        <h2 style={{ fontSize: "24px", color: "#2196F3", marginBottom: "10px" }}>{dictModal.word}</h2>
                        <p style={{ color: "#666", fontStyle: "italic" }}>🔍 Đang quét. </p>
                    </div>
                ) : dictModal.status === 'error' ? (
                    <div style={{ padding: "20px" }}>
                        <h2 style={{ fontSize: "24px", color: "#F44336", marginBottom: "10px" }}>Lỗi tra cứu</h2>
                        <p style={{ color: "#666" }}>{dictModal.message || `Không thể phân tích từ "${dictModal.word}" lúc này.`}</p>
                        <button onClick={() => setDictModal(null)} style={{ marginTop: "15px", padding: "10px 20px", backgroundColor: "#e0e0e0", borderRadius: "8px", border: "none", cursor: "pointer", fontWeight: "bold" }}>Đóng</button>
                    </div>
                ) : (
                    <>
                        <h2 style={{ fontSize: "28px", color: "#2196F3", margin: "0 0 5px 0" }}>{dictModal.data?.word || dictModal.word}</h2>
                        <span style={{ fontSize: "12px", backgroundColor: dictModal.status === "found_sheet" ? "#4CAF50" : "#9C27B0", color: "white", padding: "2px 8px", borderRadius: "10px", fontWeight: "bold", display: "inline-block", marginBottom: "15px" }}>
                            {dictModal.status === "found_sheet" ? "✅ Nguồn: Trong Sổ Tay Của Bạn" : "🤖 Nguồn: Thầy AI Dịch Nhanh"}
                        </span>
                        
                        <div style={{ textAlign: "left", backgroundColor: "#f0f8ff", padding: "15px", borderRadius: "8px", border: "1px dashed #90caf9" }}>
                            <p style={{ margin: "0 0 10px 0", fontSize: "15px", fontStyle: "italic", color: "#666" }}>{dictModal.data?.phonetic}</p>
                            <p style={{ margin: "0 0 10px 0", fontSize: "18px", fontWeight: "bold", color: "#4CAF50" }}>{dictModal.data?.meaning}</p>
                            {dictModal.data?.usage && <p style={{ margin: "0", fontSize: "14px", color: "#333", borderTop: "1px solid rgba(0,0,0,0.1)", paddingTop: "10px" }}>"{dictModal.data?.usage}"</p>}
                        </div>

                        <div style={{ display: "flex", gap: "8px", marginTop: "20px" }}>
                            <button disabled={isSaved} onClick={() => { playSound("click"); onSaveWord("vocab", dictModal.status === "found_ai" ? dictModal.data : dictModal.word); setIsSaved(true); }} style={{ flex: 1, padding: "12px", fontSize: "14px", backgroundColor: isSaved ? "#4CAF50" : "#FF9800", color: "white", borderRadius: "8px", border: "none", cursor: isSaved ? "default" : "pointer", fontWeight: "bold", transition: "0.2s" }}>
                                {isSaved ? "✅ Đã lưu Từ Vựng" : "🔖 Lưu vào Từ Vựng"}
                            </button>
                            <button onClick={() => { playSound("click"); setDictModal(null); }} style={{ flex: 1, padding: "12px", fontSize: "14px", backgroundColor: "#e0e0e0", color: "#333", borderRadius: "8px", border: "none", cursor: "pointer", fontWeight: "bold" }}>
                                Đóng
                            </button>
                        </div>
                    </>
                )}
            </div>
        </div>
      )}

      {/* THANH TRẠNG THÁI */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", background: "linear-gradient(135deg,#1565c0,#1e88e5)", borderRadius: "12px", padding: "8px 14px", marginBottom: "14px", gap: "10px" }}>
        <div style={{ flex: 1, display: "flex", justifyContent: "flex-start" }}>
          <button 
            onClick={() => { 
              if(streak >= REQUIRED_STREAK) { playSound("click"); onBack(); }
            }} 
            style={{ width: "max-content", padding: "6px 10px", fontSize: "13px", cursor: streak >= REQUIRED_STREAK ? "pointer" : "not-allowed", backgroundColor: streak >= REQUIRED_STREAK ? "#e3f2fd" : "#f0f0f0", color: streak >= REQUIRED_STREAK ? "#1565c0" : "#999", border: "1px solid #ccc", borderRadius: "6px", whiteSpace: "nowrap", fontWeight: "bold", margin: 0, flexShrink: 0 }}
          >
            ⬅ {streak >= REQUIRED_STREAK ? "🔓" : `🔒 ${streak}/${REQUIRED_STREAK}`}
          </button>
        </div>

        <div style={{ flex: "0 0 auto", display: "flex", alignItems: "center", justifyContent: "center", backgroundColor: "#fff", padding: "6px 15px", borderRadius: "20px", boxShadow: "0 2px 5px rgba(0,0,0,0.05)", border: "1px solid #eee", flexShrink: 0 }}>
          <span style={{ fontWeight: "bold", color: IS_FREE_MODE ? "#4CAF50" : (DIFFICULTY_LEVEL===4 ? globalTime : timeLeft) <= 5 ? "#f44336" : "#2196F3", fontSize: "15px", textAlign: "center", whiteSpace: "nowrap" }}>
            {IS_FREE_MODE
              ? `⏳ ${Math.floor(elapsedTime/60).toString().padStart(2,'0')}:${(elapsedTime%60).toString().padStart(2,'0')}`
              : `⏱️ ${DIFFICULTY_LEVEL === 4 ? globalTime : timeLeft}s`
            }
          </span>
        </div>

        <div style={{ flex: 1, display: "flex", justifyContent: "flex-end", alignItems: "center", gap: "8px" }}>
          <span style={{ fontSize: "12px", backgroundColor: "#2196F3", color: "white", padding: "3px 8px", borderRadius: "4px", fontWeight: "bold", textTransform: "uppercase", letterSpacing: "0.5px" }}>
            {TOEIC_PART === "scan_skim" ? "SKIM & SCAN ⚡" : TOEIC_PART}
          </span>
          {DIFFICULTY_LEVEL === 3 ? (
            <div style={{ 
                display: "flex", alignItems: "center", gap: "4px", fontSize: "14px", whiteSpace: "nowrap", flexShrink: 0,
                padding: lives === 1 ? "4px 10px" : "0",
                backgroundColor: lives === 1 ? "#ffebee" : "transparent",
                border: lives === 1 ? "1px solid #f44336" : "none",
                borderRadius: "12px",
                color: lives === 1 ? "#d32f2f" : "#E91E63",
                fontWeight: "bold",
                animation: lives === 1 ? "heartbeat 0.8s infinite" : "none",
                boxShadow: lives === 1 ? "0 0 8px rgba(244, 67, 54, 0.6)" : "none"
            }}>
               {lives === 1 ? "🔥 MẠNG CUỐI" : `${lives} ❤️`}
            </div>
          ) : (
            <span style={{ color: "#666", fontSize: "13px", whiteSpace: "nowrap", fontWeight: "bold", flexShrink: 0 }}>
              {DIFFICULTY_LEVEL === 4 ? `Đúng: ${score}` : `${current + 1}/${questionsData.length}`}
            </span>
          )}
        </div>
      </div>

      {DIFFICULTY_LEVEL < 4 && !IS_FREE_MODE && 
      <div style={{ width: "100%", height: "4px", backgroundColor: "rgba(0,0,0,0.08)", borderRadius: "2px", overflow: "hidden", marginBottom: "16px" }}>
      <div style={{ height: "100%", width: `${timePercentage}%`, background: timeLeft <= 3 ? "#ef5350" : "#42a5f5", transition: "width 1s linear" }} />        <div style={{ height: "100%", width: `${timePercentage}%`, backgroundColor: timeLeft <= 3 ? "#f44336" : "#2196F3", transition: "width 1s linear" }} />
      </div>}

      {currentQuestion.passage && currentQuestion.passage.trim() !== "" && currentQuestion.passage.trim() !== currentQuestion.question?.trim() && (
        <div style={{ backgroundColor: "#fafafa", border: "1px solid #e0e0e0", borderRadius: "12px", marginBottom: "16px", overflow: "hidden", boxShadow: "0 1px 4px rgba(0,0,0,0.06)" }}>
          {currentQuestion.doc_type && (
            <div style={{ backgroundColor: "#e3f2fd", padding: "6px 15px", borderBottom: "1px solid #d0d7de", fontSize: "12px", fontWeight: "bold", color: "#1565c0", textTransform: "uppercase", letterSpacing: "0.5px" }}>
              📄 {currentQuestion.doc_type}
            </div>
          )}
          <div style={{ padding: "15px", textAlign: "left", boxShadow: "inset 0 0 10px rgba(0,0,0,0.02)", cursor: "text", userSelect: "text", WebkitUserSelect: "text" }}>
            <p style={{ fontSize: "15px", lineHeight: "1.8", color: "#333", margin: 0, whiteSpace: "pre-line", userSelect: "text", WebkitUserSelect: "text" }}>
              {currentQuestion.passage}
            </p>
          </div>
        </div>
      )}

      {/* CÂU HỎI */}
      <h2 style={{ lineHeight: "1.6", color: "#2c3e50", fontSize: TOEIC_PART !== "part5" ? "18px" : "20px", borderBottom: "2px dashed #bbdefb", paddingBottom: "15px", marginBottom: "20px", cursor: "text", userSelect: "text", WebkitUserSelect: "text" }}>
        {currentQuestion.question}
      </h2>

      <div className="options">
        {(currentQuestion.options || []).map((option, idx) => {
          // Loại bỏ prefix khỏi option để hiển thị sạch
          const cleanOption = option.replace(/^\s*[A-Da-d][).:：\-]\s*/g, '').trim();
          return (
            <button 
              key={idx} 
              onClick={() => { window.getSelection()?.removeAllRanges(); handleAnswer(option); }} 
              className={selected ? (stripOptionPrefix(option) === stripOptionPrefix(currentQuestion.answer) ? "correct" : option === selected ? "wrong" : "") : ""} 
              disabled={selected !== null}
            >
              {cleanOption}
            </button>
          );
        })}
      </div>

      {/* FEEDBACK BÀI GIẢNG */}
      {selected && answerStatus && (
        <>
          <div className={`feedback-box ${comboClass}`}>
            {answerStatus.text}
          </div>
          <button className="next" onClick={nextQuestion} style={{ width: "100%", padding: "14px", fontSize: "16px", fontWeight: "bold", borderRadius: "12px", marginTop: "16px", border: "none", cursor: "pointer" }}>
            Câu tiếp theo ➡️
          </button>
        </>
      )}
    </div>
  </div> 
  );
}
// --- ĐƯA BỘ MÁY NHẠC RA NGOÀI ---
const BGM_PLAYLIST = [
  "/music/1.mp3",       
  "/music/2.mp3",    
  "/music/3.mp3",    
  "/music/4.mp3",        
  "/music/5.mp3",     
  "/music/6.mp3",     
  "/music/7.mp3",     
  "/music/8.mp3", 
  "/music/9.mp3"
];

// Tên hiển thị cho từng bài nhạc trong dropdown chọn nhạc (sửa lại tên cho đúng ý bạn nếu muốn)
const BGM_NAMES = [
  "🎵 Nhạc nền 1",
  "🎵 Nhạc nền 2",
  "🎵 Nhạc nền 3",
  "🎵 Nhạc nền 4",
  "🎵 Nhạc nền 5",
  "🎵 Nhạc nền 6",
  "🎵 Nhạc nền 7",
  "🎵 Nhạc nền 8",
  "🎵 Nhạc nền 9",
];

const globalBgm = new Audio();
globalBgm.loop = false;

const tryPlayGlobalBgm = (message) => {
  globalBgm.play().catch(error => {
    if (error.name !== "NotAllowedError") {
      console.warn(message, error);
    }
  });
};

// --- KHO LƯU NHẠC NGƯỜI DÙNG TỰ TẢI LÊN (IndexedDB, vì file nhạc thường nặng nên không hợp để nhét vào localStorage) ---
const MUSIC_DB_NAME = "toeic_music_db";
const MUSIC_STORE = "custom_tracks";

function openMusicDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(MUSIC_DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(MUSIC_STORE)) {
        db.createObjectStore(MUSIC_STORE, { keyPath: "id" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbPutTrack(track) {
  const db = await openMusicDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(MUSIC_STORE, "readwrite");
    tx.objectStore(MUSIC_STORE).put(track);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function idbGetAllTracks() {
  const db = await openMusicDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(MUSIC_STORE, "readonly");
    const req = tx.objectStore(MUSIC_STORE).getAll();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  });
}

async function idbDeleteTrack(id) {
  const db = await openMusicDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(MUSIC_STORE, "readwrite");
    tx.objectStore(MUSIC_STORE).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

// --- COMPONENT MỚI: MÀN HÌNH CHỌN CHẾ ĐỘ HỌC DẠNG Ô (ĐÃ TỐI GIẢN) ---
function ModeSelectionScreen({ onModeSelect, onNotebookClick, globalStats = {} }) {
    const modes = [
        {
            title: "Ôn Từ Vựng", icon: "📚", bg: "linear-gradient(135deg,#43a047,#66bb6a)",
            screen: "vocab_settings",
            count: (globalStats.vocab?.learnedWords?.length || 0),
            label: "từ đã học"
        },
        {
            title: "Ôn Colloc.", icon: "🔗", bg: "linear-gradient(135deg,#8e24aa,#ba68c8)",
            screen: "collocation_settings",
            count: (globalStats.collocation?.learnedWords?.length || 0),
            label: "cụm đã học"
        },
        {
            title: "Ôn Ngữ Pháp", icon: "📐", bg: "linear-gradient(135deg,#1e88e5,#64b5f6)",
            screen: "grammar_settings",
            count: (globalStats.grammar?.learnedWords?.length || 0),
            label: "câu đã làm"
        },
        // ===== THÊM NÔNG TRẠI VÀO MENU CHÍNH =====
        {
            title: "Nông Trại", icon: "🏡", bg: "linear-gradient(135deg,#16a34a,#22c55e)",
            screen: "farm",
            count: 0,
            label: "trồng từ vựng"
        },
    ];
    
    // ĐỔI grid từ 3 cột thành 4 cột
    return (
        <div style={{ width: "100%", height: "100%" }}>
                       <div className="mode-grid-4col" style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "10px", height: "100%", minHeight: 0 }}>
                                {modes.map((m, idx) => (
                    <div key={m.screen}
                        onClick={() => onModeSelect(m.screen)}
                        className={`mode-btn mode-btn-${idx}`}
                         style={{ background: "transparent", border: "none", borderRadius: "16px", color: "white", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", cursor: "pointer", padding: "16px 8px", height: "100%", boxShadow: "none", userSelect: "none", position: "relative", overflow: "hidden" }}
                    >
                        <div className="mode-btn-deco" />
                        {m.illustration}
                        <span className="mode-icon-3d" style={{ position: "relative", zIndex: 1 }}>{m.icon}</span>
                        <span className="mode-title" style={{ fontSize: "14px", fontWeight: "bold", textAlign: "center", color: "white", mixBlendMode: "difference", position: "relative", zIndex: 1 }}>{m.title}</span>
                    </div>
                ))}
            </div>
        </div>
    );
}

// =======================================================================
// COMPONENT: SỔ TAY TÍCH HỢP AI + SỬA BẰNG TAY (MANUAL EDIT) XỊN SÒ
// =======================================================================

// --- COMPONENT: TÓM TẮT FILE NGỮ PHÁP BẰNG AI (CÓ LƯU CACHE + NHẬP TÓM TẮT TỪ NGOÀI) ---
function GrammarNotesPanel({ notes, currentUser, onRefreshNotes }) {
  const [summaries, setSummaries] = useState({}); // { noteId: { status, text, userEdited } }
  const [expandedId, setExpandedId] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [importTargetNote, setImportTargetNote] = useState(null);
  const [importText, setImportText] = useState("");

  // Tải summaries đã lưu từ Firebase khi component mount
  useEffect(() => {
    if (!currentUser || !notes.length) return;
    
    const loadSavedSummaries = async () => {
      const userDocRef = doc(db, "users", currentUser.uid);
      const docSnap = await getDoc(userDocRef);
      if (docSnap.exists()) {
        const savedSummaries = docSnap.data()?.grammar?.notesSummaries || {};
        setSummaries(savedSummaries);
      }
    };
    loadSavedSummaries();
  }, [currentUser, notes]);

  const summarizeNote = async (note) => {
    // Kiểm tra cache trước
    if (summaries[note.id]?.status === "done") {
      setExpandedId(note.id);
      return;
    }

    setSummaries(prev => ({ ...prev, [note.id]: { status: "loading", text: "", userEdited: false } }));
    
    try {
      if (!window.globalCachedModel) {
        const listRes = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${getActiveKey()}`);
        const listData = await listRes.json();
        const textModels = (listData.models || []).filter(m => m.supportedGenerationMethods?.includes("generateContent"));
        const flash = textModels.find(m => m.name.includes("1.5-flash")) || textModels.find(m => m.name.includes("flash")) || textModels[0];
<<<<<<< HEAD
        window.globalCachedModel = flash ? flash.name : "models/gemini-3.8-flash";
=======
        window.globalCachedModel = flash ? flash.name : "models/gemini-1.5-flash";
>>>>>>> db61ebddcc0367505d9b208cf01cdd45017a13e1
      }

      const truncated = note.content.length > 8000 ? note.content.slice(0, 8000) + "\n[...nội dung đã cắt bớt]" : note.content;

      const prompt = `Bạn là giáo viên TOEIC. Dựa vào nội dung tài liệu ngữ pháp dưới đây, hãy tóm tắt những điểm quan trọng nhất theo format phù hợp nhất với nội dung (có thể dùng bảng, bullet points, hay mindmap dạng text). Ưu tiên: công thức cấu trúc, ý nghĩa cốt lõi, ví dụ minh họa ngắn, điểm cần nhớ khi làm bài thi. Viết bằng tiếng Việt, ngắn gọn, dễ ôn tập.

NỘI DUNG TÀI LIỆU:
${truncated}

Hãy tóm tắt:`;

      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/${window.globalCachedModel}:generateContent?key=${getActiveKey()}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] })
      });
      const data = await res.json();

      if (data.error) {
        const hasNext = markKeyExhausted();
        if (hasNext) {
          await new Promise(r => setTimeout(r, 1000));
          return summarizeNote(note);
        }
        throw new Error(data.error.message);
      }

      const text = data.candidates?.[0]?.content?.parts?.[0]?.text || "Không có kết quả.";
      
      // Lưu vào state
      setSummaries(prev => ({ ...prev, [note.id]: { status: "done", text, userEdited: false } }));
      
      // LƯU VÀO FIREBASE NGAY LẬP TỨC
      if (currentUser) {
        const userDocRef = doc(db, "users", currentUser.uid);
        const docSnap = await getDoc(userDocRef);
        if (docSnap.exists()) {
          const currentData = docSnap.data();
          const currentSummaries = currentData?.grammar?.notesSummaries || {};
          await updateDoc(userDocRef, {
            "grammar.notesSummaries": { ...currentSummaries, [note.id]: { status: "done", text, userEdited: false, savedAt: Date.now() } }
          });
        }
      }
      
      setExpandedId(note.id);
    } catch (err) {
      setSummaries(prev => ({ ...prev, [note.id]: { status: "error", text: "Lỗi: " + err.message, userEdited: false } }));
    }
  };

// Hàm trích xuất danh sách title từ markdown cũ
const extractTopicsFromMarkdown = (markdownText) => {
  if (!markdownText) return [];
  const matches = markdownText.match(/^## (.+)$/gm);
  if (!matches) return [];
  return matches.map(m => m.replace(/^## /, '').trim());
};

// Hàm nhập tóm tắt từ ngoài vào (hỗ trợ ghép phần mới)
const handleImportSummary = async (note, formattedText, newJsonData = null) => {
  if (!formattedText.trim()) {
    alert("Vui lòng nhập nội dung tóm tắt!");
    return;
  }

  const oldSummary = summaries[note.id];
  let finalText = formattedText;
  let isMerged = false;

  // Nếu đã có tóm tắt cũ và có dữ liệu JSON mới
  if (oldSummary?.text && newJsonData?.topics) {
    const oldTopics = extractTopicsFromMarkdown(oldSummary.text);
    const newTopics = newJsonData.topics.map(t => t.title);
    
    // Tìm các chủ đề mới chưa có trong tóm tắt cũ
    const newTopicsOnly = newTopics.filter(t => !oldTopics.includes(t));
    
    if (newTopicsOnly.length > 0 && newTopicsOnly.length < newTopics.length) {
      // Chỉ thêm phần mới, giữ nguyên phần cũ
      let newSectionsText = "";
      for (const topic of newJsonData.topics) {
        if (newTopicsOnly.includes(topic.title)) {
          newSectionsText += `## ${topic.title}\n\n`;
          if (topic.formulas?.length) newSectionsText += `### 🔹 Công thức / Cấu trúc\n${topic.formulas.map(f => `- ${f}`).join('\n')}\n\n`;
          if (topic.usages?.length) newSectionsText += `### 🔹 Cách dùng\n${topic.usages.map(u => `- ${u}`).join('\n')}\n\n`;
          if (topic.examples?.length) newSectionsText += `### 🔹 Ví dụ\n${topic.examples.map(e => `- ${e}`).join('\n')}\n\n`;
          if (topic.toeic_tips?.length) newSectionsText += `### 🔹 Lưu ý khi làm bài thi TOEIC\n${topic.toeic_tips.map(t => `- ${t}`).join('\n')}\n\n`;
        }
      }
      
      finalText = oldSummary.text + `\n\n--- PHẦN MỚI (${new Date().toLocaleDateString('vi-VN')}) ---\n\n` + newSectionsText;
      isMerged = true;
    }
  }

  setSummaries(prev => ({ ...prev, [note.id]: { status: "done", text: finalText, userEdited: true, merged: isMerged } }));
  
  // Lưu vào Firebase
  if (currentUser) {
    const userDocRef = doc(db, "users", currentUser.uid);
    const docSnap = await getDoc(userDocRef);
    if (docSnap.exists()) {
      const currentData = docSnap.data();
      const currentSummaries = currentData?.grammar?.notesSummaries || {};
      await updateDoc(userDocRef, {
        "grammar.notesSummaries": { ...currentSummaries, [note.id]: { status: "done", text: finalText, userEdited: true, merged: isMerged, savedAt: Date.now() } }
      });
    }
  }
  
  setShowImportModal(false);
  setImportTargetNote(null);
  setImportText("");
  setExpandedId(note.id);
  playSound(isMerged ? "combo_3" : "finish");
  if (isMerged) {
    alert(`✅ Đã thêm ${newJsonData?.topics.filter(t => !extractTopicsFromMarkdown(oldSummary?.text || "").includes(t.title)).length} chủ đề mới vào tóm tắt!`);
  }
};

  // Hàm xóa tóm tắt
  const handleDeleteSummary = async (noteId) => {
    if (!confirm("Bạn có chắc muốn xóa tóm tắt này? (Có thể tóm tắt lại bằng AI sau)")) return;
    
    setSummaries(prev => {
      const newSummaries = { ...prev };
      delete newSummaries[noteId];
      return newSummaries;
    });
    
    if (currentUser) {
      const userDocRef = doc(db, "users", currentUser.uid);
      const docSnap = await getDoc(userDocRef);
      if (docSnap.exists()) {
        const currentSummaries = docSnap.data()?.grammar?.notesSummaries || {};
        delete currentSummaries[noteId];
        await updateDoc(userDocRef, {
          "grammar.notesSummaries": currentSummaries
        });
      }
    }
    
    playSound("click");
  };

  const formatSummary = (text, isUserEdited) => {
    if (!text) return <p>Chưa có tóm tắt</p>;
    
    const parts = text.split(/\n?--- PHẦN MỚI \(.*?\) ---\n?/);
    
    return (
      <div>
        {parts.map((part, idx) => {
          if (!part.trim()) return null;
          return (
            <div key={idx} style={{ 
              marginBottom: idx > 0 ? "16px" : "0",
              paddingTop: idx > 0 ? "12px" : "0",
              borderTop: idx > 0 ? "2px dashed #ff9800" : "none"
            }}>
              {idx > 0 && (
                <div style={{ fontSize: "11px", color: "#ff9800", fontWeight: "bold", marginBottom: "8px" }}>
                  📅 Cập nhật lần {idx}
                </div>
              )}
              {formatSummaryTextContent(part)}
            </div>
          );
        })}
        {isUserEdited && (
          <div style={{ marginTop: "8px", fontSize: "10px", color: "#4CAF50", fontStyle: "italic", borderTop: "1px solid #c8e6c9", paddingTop: "6px" }}>
            ✏️ Đã chỉnh sửa thủ công
          </div>
        )}
      </div>
    );
  };

  const formatSummaryTextContent = (text) => {
    return text.split("\n").map((line, i) => {
      const trimmed = line.trim();
      if (!trimmed) return <div key={i} style={{ height: "6px" }} />;
      if (trimmed.startsWith("## ") || trimmed.startsWith("### "))
        return <div key={i} style={{ fontWeight: "900", color: "#1565c0", fontSize: "13px", marginTop: "10px", marginBottom: "2px", borderBottom: "1px solid #bbdefb", paddingBottom: "3px" }}>{trimmed.replace(/^#+\s*/, "")}</div>;
      if (/^[-•*]\s/.test(trimmed))
        return <div key={i} style={{ display: "flex", gap: "6px", fontSize: "12.5px", lineHeight: "1.6", color: "#333" }}><span style={{ color: "#1976d2", fontWeight: "bold", flexShrink: 0 }}>▸</span><span dangerouslySetInnerHTML={{ __html: trimmed.slice(2).replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>").replace(/\*(.*?)\*/g, "<em>$1</em>") }} /></div>;
      return <div key={i} style={{ fontSize: "12.5px", lineHeight: "1.6", color: "#444" }} dangerouslySetInnerHTML={{ __html: trimmed.replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>").replace(/\*(.*?)\*/g, "<em>$1</em>") }} />;
    });
  };

  return (
    <div style={{ background: "#f0f7ff", borderBottom: "2px solid #bbdefb", padding: "10px 14px", flexShrink: 0, maxHeight: "320px", overflowY: "auto", scrollbarWidth: "none" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
        <div style={{ fontSize: "12px", fontWeight: "900", color: "#1565c0", letterSpacing: "0.5px" }}>📄 FILE NGỮ PHÁP ĐÃ UPLOAD ({notes.length})</div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
        {notes.map(note => {
          const s = summaries[note.id];
          const isExpanded = expandedId === note.id;
          const hasSummary = s?.status === "done";
          
          return (
            <div key={note.id} style={{ 
                background: note.isManual ? "#fff8e1" : "white", 
                borderRadius: "10px", 
                border: `1px solid ${note.isManual ? "#ffcc80" : "#bbdefb"}`, 
                overflow: "hidden" 
            }}>
              <div style={{ display: "flex", alignItems: "center", gap: "8px", padding: "8px 12px", flexWrap: "wrap" }}>
                <span style={{ fontSize: "16px" }}>{note.isManual ? "✏️" : "📄"}</span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: "bold", fontSize: "13px", color: "#1565c0", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{note.filename}</div>
                  <div style={{ fontSize: "11px", color: "#999" }}>{note.createdAt ? new Date(note.createdAt).toLocaleDateString("vi-VN") : (note.uploadedAt ? new Date(note.uploadedAt).toLocaleDateString("vi-VN") : "Invalid Date")}</div>
                </div>
                
                {/* ===== NÚT XÓA FILE ===== */}
                <button 
                  onClick={async () => {
                    if (confirm(`Bạn có chắc muốn xóa file "${note.filename}"? Hành động này không thể hoàn tác!`)) {
                      try {
                        const userDocRef = doc(db, "users", currentUser.uid);
                        const docSnap = await getDoc(userDocRef);
                        if (docSnap.exists()) {
                          const currentNotes = docSnap.data()?.grammar?.customNotes || [];
                          const updatedNotes = currentNotes.filter(n => n.id !== note.id);
                          
                          const currentSummaries = docSnap.data()?.grammar?.notesSummaries || {};
                          const updatedSummaries = { ...currentSummaries };
                          delete updatedSummaries[note.id];
                          
                          await updateDoc(userDocRef, {
                            "grammar.customNotes": updatedNotes,
                            "grammar.notesSummaries": updatedSummaries
                          });
                          
                          if (onRefreshNotes) {
                            await onRefreshNotes();
                          }
                          
                          playSound("click");
                          alert(`✅ Đã xóa file "${note.filename}"!`);
                        }
                      } catch (error) {
                        console.error("Lỗi xóa file:", error);
                        alert("Có lỗi xảy ra khi xóa file!");
                      }
                    }
                  }}
                  style={{ 
                    padding: "5px 10px", 
                    background: "#f44336", 
                    color: "white", 
                    border: "none", 
                    borderRadius: "8px", 
                    fontSize: "12px", 
                    fontWeight: "bold", 
                    cursor: "pointer", 
                    whiteSpace: "nowrap", 
                    fontFamily: "inherit"
                  }}
                  title="Xóa file vĩnh viễn"
                >
                  🗑️ Xóa
                </button>
                
                  {!hasSummary && !note.isManual && (
                    <button onClick={() => summarizeNote(note)}
                      style={{ padding: "5px 12px", background: "linear-gradient(135deg,#1565c0,#1976d2)", color: "white", border: "none", borderRadius: "8px", fontSize: "12px", fontWeight: "bold", cursor: "pointer", whiteSpace: "nowrap", fontFamily: "inherit" }}>
                      🤖 Tóm tắt AI
                    </button>
                  )}

                  {!hasSummary && !note.isManual && (
                    <button onClick={() => { setImportTargetNote(note); setImportText(""); setShowImportModal(true); }}
                      style={{ padding: "5px 12px", background: "#FF9800", color: "white", border: "none", borderRadius: "8px", fontSize: "12px", fontWeight: "bold", cursor: "pointer", whiteSpace: "nowrap", fontFamily: "inherit" }}>
                      📝 Nhập tóm tắt
                    </button>
                  )}
                
                {s?.status === "loading" && !note.isManual && (
                  <span style={{ fontSize: "12px", color: "#1976d2", fontWeight: "bold", whiteSpace: "nowrap" }}>⏳ Đang tóm tắt...</span>
                )}
                
                {/* Nếu là file tự tạo (.txt) - chỉ hiển thị nút xem nội dung, không có AI */}
                  {note.isManual ? (
                    <>
                      <button 
                        onClick={() => setExpandedId(isExpanded ? null : note.id)}
                        style={{ padding: "5px 12px", background: isExpanded ? "#e3f2fd" : "#4CAF50", color: isExpanded ? "#1565c0" : "white", border: "1px solid #90caf9", borderRadius: "8px", fontSize: "12px", fontWeight: "bold", cursor: "pointer", whiteSpace: "nowrap", fontFamily: "inherit" }}
                      >
                        {isExpanded ? "▲ Ẩn nội dung" : "▼ Xem nội dung"}
                      </button>

                      {/* NÚT TẢI VỀ */}
                      <button
                        onClick={() => {
                          const blob = new Blob([note.content], { type: "text/plain;charset=utf-8" });
                          const url = URL.createObjectURL(blob);
                          const a = document.createElement("a");
                          a.href = url;
                          a.download = note.filename.endsWith(".txt") ? note.filename : `${note.filename}.txt`;
                          a.click();
                          URL.revokeObjectURL(url);
                        }}
                        style={{ padding: "5px 10px", background: "#1976d2", color: "white", border: "none", borderRadius: "8px", fontSize: "12px", fontWeight: "bold", cursor: "pointer", whiteSpace: "nowrap", fontFamily: "inherit" }}
                        title="Tải file .txt về máy"
                      >
                        ⬇️ Tải về
                      </button>
                    </>
                    ) : (
                    /* File upload (.docx) - hiển thị đầy đủ các nút AI */
                    hasSummary && (
                      <>
                        <button onClick={() => setExpandedId(isExpanded ? null : note.id)}
                          style={{ padding: "5px 12px", background: isExpanded ? "#e3f2fd" : "#1565c0", color: isExpanded ? "#1565c0" : "white", border: "1px solid #90caf9", borderRadius: "8px", fontSize: "12px", fontWeight: "bold", cursor: "pointer", whiteSpace: "nowrap", fontFamily: "inherit" }}>
                          {isExpanded ? "▲ Ẩn" : "▼ Xem tóm tắt"}
                        </button>
                        
                        <button onClick={async () => {
                          if (confirm("Tóm tắt lại toàn bộ file sẽ tốn quota AI. Tiếp tục?")) {
                            setSummaries(prev => {
                              const newSummaries = { ...prev };
                              delete newSummaries[note.id];
                              return newSummaries;
                            });
                            if (currentUser) {
                              const userDocRef = doc(db, "users", currentUser.uid);
                              const docSnap = await getDoc(userDocRef);
                              if (docSnap.exists()) {
                                const currentSummaries = docSnap.data()?.grammar?.notesSummaries || {};
                                delete currentSummaries[note.id];
                                await updateDoc(userDocRef, {
                                  "grammar.notesSummaries": currentSummaries
                                });
                              }
                            }
                            await summarizeNote(note);
                          }
                        }}
                        style={{ padding: "5px 8px", background: "#ff9800", color: "white", border: "none", borderRadius: "8px", fontSize: "11px", cursor: "pointer" }} 
                        title="Tóm tắt lại toàn bộ (tốn quota)">
                        🔄
                      </button>
                      
                      <button onClick={() => { setImportTargetNote(note); setImportText(s?.text || ""); setShowImportModal(true); }}
                        style={{ padding: "5px 8px", background: "#4CAF50", color: "white", border: "none", borderRadius: "8px", fontSize: "11px", cursor: "pointer" }} 
                        title="Chỉnh sửa tóm tắt thủ công">
                        ✏️
                      </button>
                      
                      <button onClick={() => handleDeleteSummary(note.id)}
                        style={{ padding: "5px 8px", background: "#f44336", color: "white", border: "none", borderRadius: "8px", fontSize: "11px", cursor: "pointer" }} 
                        title="Xóa tóm tắt">
                        🗑️
                      </button>
                    </>
                  ))}
              </div>
              
              {isExpanded && (
                <div style={{ padding: "10px 14px", borderTop: "1px solid #e3f2fd", background: "#fafcff" }}>
                  {note.isManual ? (
                    // Hiển thị nội dung thô của file .txt
                    <pre style={{ whiteSpace: "pre-wrap", wordBreak: "break-word", fontSize: "13px", margin: 0, fontFamily: "inherit", lineHeight: "1.6" }}>
                      {note.content}
                    </pre>
                  ) : (
                    // File upload .docx - hiển thị tóm tắt AI
                    hasSummary && formatSummary(s.text, s.userEdited)
                  )}
                </div>
              )}
              
              {isExpanded && s?.status === "error" && (
                <div style={{ padding: "10px 14px", borderTop: "1px solid #ffcdd2", background: "#fff5f5", color: "#c62828", fontSize: "12px" }}>
                  {s.text}
                </div>
              )}
            </div>
          );
        })}
      </div>

{/* Modal nhập tóm tắt từ ngoài */}
{showImportModal && importTargetNote && (
  <div onClick={() => setShowImportModal(false)} style={{ position: "fixed", top: 0, left: 0, width: "100%", height: "100%", backgroundColor: "rgba(0,0,0,0.6)", zIndex: 1300, display: "flex", justifyContent: "center", alignItems: "center", padding: "20px", boxSizing: "border-box" }}>
    <div onClick={(e) => e.stopPropagation()} style={{ backgroundColor: "white", width: "100%", maxWidth: "650px", borderRadius: "16px", padding: "20px", animation: "popIn 0.3s", boxShadow: "0 10px 30px rgba(0,0,0,0.3)", cursor: "default", maxHeight: "90vh", overflowY: "auto" }}>
      <h3 style={{ margin: "0 0 8px 0", color: "#1565c0" }}>📝 Nhập tóm tắt cho "{importTargetNote.filename}"</h3>
      
      {/* Thông báo version */}
      <div style={{ marginBottom: "15px", padding: "8px 12px", backgroundColor: "#fff8e1", borderRadius: "8px", borderLeft: "4px solid #FF9800", fontSize: "12px" }}>
        📄 File hiện tại: v{importTargetNote.version || 1} | 
        📅 Upload: {new Date(importTargetNote.uploadedAt).toLocaleDateString('vi-VN')}
        {importTargetNote.lastSummaryUpdate && (
          <span> | 🕐 Tóm tắt lần cuối: {new Date(importTargetNote.lastSummaryUpdate).toLocaleDateString('vi-VN')}</span>
        )}
      </div>
      
      {/* BƯỚC 1: COPY PROMPT JSON */}
      <div style={{ marginBottom: "20px", padding: "12px", backgroundColor: "#e3f2fd", borderRadius: "10px", border: "1px solid #90caf9" }}>
        <div style={{ fontWeight: "bold", color: "#1565c0", marginBottom: "8px", fontSize: "13px" }}>
          📋 Bước 1: Copy prompt bên dưới → Gửi vào ChatGPT/Gemini/Claude cùng với FILE WORD MỚI NHẤT của bạn
        </div>
        <textarea
  readOnly
  value={`Hãy đọc toàn bộ nội dung file word tôi vừa gửi kèm và tóm tắt lại nội dung một cách trực quan nhất có thể, đầy đủ nhất.

YÊU CẦU TÓM TẮT:
- Trình bày dễ nhìn, dễ đọc, có thể dùng bullet points (•), bảng, headings, hoặc bất kỳ format nào bạn thấy phù hợp
- Với mỗi chủ đề/công thức ngữ pháp, cần có: công thức/cấu trúc, cách dùng, ví dụ minh họa
- Tập trung vào các ý chính quan trọng
- Viết bằng tiếng Việt, ngắn gọn, súc tích

TRẢ VỀ DUY NHẤT MỘT OBJECT JSON, KHÔNG CÓ CHỮ THỪA, theo đúng cấu trúc sau:

{
  "topics": [
    {
      "title": "Tên chủ đề / công thức ngữ pháp",
      "formulas": ["công thức 1", "công thức 2"],
      "usages": ["cách dùng 1", "cách dùng 2"],
      "examples": ["ví dụ 1", "ví dụ 2"],
      "toeic_tips": ["mẹo làm bài 1", "mẹo làm bài 2"]
    }
  ]
}

LƯU Ý: Phần "formulas", "usages", "examples", "toeic_tips" là các mảng, mỗi phần tử là một chuỗi text có thể chứa bullet points hoặc định dạng markdown đơn giản để khi hiển thị được đẹp mắt.`}
  rows={28}
  style={{ width: "100%", padding: "10px", borderRadius: "8px", border: "1px solid #90caf9", fontSize: "12px", fontFamily: "monospace", backgroundColor: "#fff", resize: "vertical", boxSizing: "border-box" }}
/>
        <button 
  onClick={() => {
    const promptText =`Hãy đọc toàn bộ nội dung file word tôi vừa gửi kèm và tóm tắt lại nội dung một cách trực quan nhất có thể, đầy đủ nhất.

YÊU CẦU TÓM TẮT:
- Trình bày dễ nhìn, dễ đọc, có thể dùng bullet points (•), bảng, headings, hoặc bất kỳ format nào bạn thấy phù hợp
- Với mỗi chủ đề/công thức ngữ pháp, cần có: công thức/cấu trúc, cách dùng, ví dụ minh họa
- Tập trung vào các ý chính quan trọng
- Viết bằng tiếng Việt, ngắn gọn, súc tích

TRẢ VỀ DUY NHẤT MỘT OBJECT JSON, KHÔNG CÓ CHỮ THỪA, theo đúng cấu trúc sau:

{
  "topics": [
    {
      "title": "Tên chủ đề / công thức ngữ pháp",
      "formulas": ["công thức 1", "công thức 2"],
      "usages": ["cách dùng 1", "cách dùng 2"],
      "examples": ["ví dụ 1", "ví dụ 2"],
      "toeic_tips": ["mẹo làm bài 1", "mẹo làm bài 2"]
    }
  ]
}

LƯU Ý: Phần "formulas", "usages", "examples", "toeic_tips" là các mảng, mỗi phần tử là một chuỗi text có thể chứa bullet points hoặc định dạng markdown đơn giản để khi hiển thị được đẹp mắt.`
    navigator.clipboard.writeText(promptText);
    playSound("click");
    alert("✅ Đã copy! Hãy paste vào ChatGPT/Gemini/Claude cùng với FILE WORD MỚI NHẤT của bạn.");
  }}
  style={{ marginTop: "8px", padding: "6px 12px", backgroundColor: "#2196F3", color: "white", border: "none", borderRadius: "6px", fontSize: "12px", cursor: "pointer", fontWeight: "bold" }}
>
  📋 Copy Prompt (JSON)
</button>
      </div>

      {/* BƯỚC 2: PASTE JSON KẾT QUẢ */}
      <div style={{ marginBottom: "15px" }}>
        <div style={{ fontWeight: "bold", color: "#FF9800", marginBottom: "8px", fontSize: "13px" }}>
          📌 Bước 2: Paste JSON từ AI vào đây (tóm tắt TOÀN BỘ file mới nhất)
        </div>
        <textarea
          value={importText}
          onChange={(e) => setImportText(e.target.value)}
          placeholder={`{
  "topics": [
    {
      "title": "Câu Điều Kiện Loại 2",
      "formulas": ["If + S + V(quá khứ), S + would/could + V(nguyên thể)", "Were + S + to V, S + would + V"],
      "usages": ["Diễn tả giả định không có thật ở hiện tại", "Dùng để đưa ra lời khuyên"],
      "examples": ["If I had a million dollars, I would buy a car.", "Were she to study harder, she would pass."],
      "toeic_tips": ["Động từ 'to be' luôn chia 'were'", "Đáp án thường chứa 'would'"]
    },
    {
      "title": "Câu Giả Định",
      "formulas": ["S + suggest/ recommend/ insist + that + S + (should) + V(nguyên thể)"],
      "usages": ["Diễn tả yêu cầu, đề nghị, sự cần thiết"],
      "examples": ["I suggest that he (should) study harder."],
      "toeic_tips": ["Động từ ở mệnh đề that luôn là V(nguyên thể)", "Should có thể được lược bỏ"]
    }
  ]
}`}
          rows={14}
          style={{ width: "100%", padding: "12px", borderRadius: "10px", border: "1px solid #ccc", fontSize: "12px", lineHeight: "1.5", fontFamily: "monospace", resize: "vertical", boxSizing: "border-box" }}
        />
      </div>

      {/* Hiển thị so sánh nếu đã có summary cũ */}
      {(() => {
        const oldSummary = summaries[importTargetNote.id];
        if (oldSummary?.text && importText.trim()) {
          try {
            const newData = JSON.parse(importText.trim());
            if (newData.topics) {
              const oldTopics = extractTopicsFromMarkdown(oldSummary.text);
              const newTopics = newData.topics.map(t => t.title);
              const existingTopics = oldTopics.filter(t => newTopics.includes(t));
              const newTopicsOnly = newTopics.filter(t => !oldTopics.includes(t));
              
              if (existingTopics.length > 0 && newTopicsOnly.length === 0) {
                return (
                  <div style={{ marginBottom: "15px", padding: "10px", backgroundColor: "#fff3e0", borderRadius: "8px", borderLeft: "4px solid #FF9800" }}>
                    <span style={{ fontWeight: "bold", color: "#e65100" }}>⚠️ Cảnh báo:</span> Có {existingTopics.length} chủ đề đã tồn tại trong tóm tắt cũ. 
                    Bạn có muốn <strong>GHI ĐÈ</strong> toàn bộ không?
                  </div>
                );
              }
              if (newTopicsOnly.length > 0) {
                return (
                  <div style={{ marginBottom: "15px", padding: "10px", backgroundColor: "#e8f5e9", borderRadius: "8px", borderLeft: "4px solid #4CAF50" }}>
                    <span style={{ fontWeight: "bold", color: "#2e7d32" }}>✅ Phát hiện {newTopicsOnly.length} chủ đề MỚI:</span>
                    <ul style={{ margin: "5px 0 0 20px", fontSize: "12px" }}>
                      {newTopicsOnly.map(t => <li key={t}>{t}</li>)}
                    </ul>
                    <span style={{ fontSize: "11px", color: "#666" }}>Hệ thống sẽ CHỈ THÊM phần mới, giữ nguyên phần cũ.</span>
                  </div>
                );
              }
            }
          } catch(e) {}
        }
        return null;
      })()}

      {/* Nút kiểm tra JSON */}
      {importText.trim() && (
        <div style={{ marginBottom: "15px" }}>
          <button 
            onClick={() => {
              try {
                const parsed = JSON.parse(importText.trim());
                if (!parsed.topics || !Array.isArray(parsed.topics) || parsed.topics.length === 0) {
                  alert("⚠️ JSON phải có trường 'topics' là mảng không rỗng!");
                  return;
                }
                for (let i = 0; i < parsed.topics.length; i++) {
                  const t = parsed.topics[i];
                  if (!t.title || !Array.isArray(t.formulas) || !Array.isArray(t.usages) || 
                      !Array.isArray(t.examples) || !Array.isArray(t.toeic_tips)) {
                    alert(`⚠️ Chủ đề ${i+1} thiếu trường bắt buộc!`);
                    return;
                  }
                }
                alert(`✅ JSON hợp lệ! ${parsed.topics.length} chủ đề ngữ pháp.`);
              } catch (e) {
                alert("❌ JSON không hợp lệ: " + e.message);
              }
            }}
            style={{ padding: "6px 12px", backgroundColor: "#9C27B0", color: "white", border: "none", borderRadius: "6px", fontSize: "12px", cursor: "pointer", fontWeight: "bold" }}
          >
            🔍 Kiểm tra JSON ({importText.trim().split('"title"').length - 1} chủ đề)
          </button>
        </div>
      )}

      <div style={{ display: "flex", gap: "10px", marginTop: "10px" }}>
        <button 
          onClick={() => {
            try {
              const parsed = JSON.parse(importText.trim());
              if (!parsed.topics || !Array.isArray(parsed.topics) || parsed.topics.length === 0) {
                alert("⚠️ JSON phải có trường 'topics' là mảng không rỗng!");
                return;
              }
              
              // Chuyển JSON thành markdown đẹp
              let formattedText = "";
              for (const topic of parsed.topics) {
                formattedText += `## ${topic.title}\n\n`;
                if (topic.formulas?.length) formattedText += `### 🔹 Công thức / Cấu trúc\n${topic.formulas.map(f => `- ${f}`).join('\n')}\n\n`;
                if (topic.usages?.length) formattedText += `### 🔹 Cách dùng\n${topic.usages.map(u => `- ${u}`).join('\n')}\n\n`;
                if (topic.examples?.length) formattedText += `### 🔹 Ví dụ\n${topic.examples.map(e => `- ${e}`).join('\n')}\n\n`;
                if (topic.toeic_tips?.length) formattedText += `### 🔹 Lưu ý khi làm bài thi TOEIC\n${topic.toeic_tips.map(t => `- ${t}`).join('\n')}\n\n`;
              }
              
              handleImportSummary(importTargetNote, formattedText, parsed);
            } catch (e) {
              alert("❌ JSON không hợp lệ: " + e.message);
            }
          }} 
          disabled={!importText.trim()}
          style={{ flex: 1, padding: "12px", backgroundColor: importText.trim() ? "#4CAF50" : "#ccc", color: "white", border: "none", borderRadius: "8px", fontWeight: "bold", cursor: importText.trim() ? "pointer" : "not-allowed" }}
        >
          💾 Lưu tóm tắt (tự động ghép phần mới)
        </button>
        <button onClick={() => { setShowImportModal(false); setImportText(""); }} style={{ flex: 1, padding: "12px", backgroundColor: "#e0e0e0", color: "#333", border: "none", borderRadius: "8px", fontWeight: "bold", cursor: "pointer" }}>
          Hủy
        </button>
      </div>
    </div>
  </div>
)}
    </div>
  );
}

function NotebookScreen({ globalStats, onBack, onSaveWord, onRemoveWord, onMoveWord, onMoveManyWords, onRemoveManyWords, onUploadGrammarFile, customGrammarNotes = [], defaultTab = "vocab", currentUser, onRefreshNotes, onUpdateWordObjs }) {  const [activeTab, setActiveTab] = useState(defaultTab);
  const [newWord, setNewWord] = useState("");
  const [isAdding, setIsAdding] = useState(false);
  const [selectedToDelete, setSelectedToDelete] = useState(new Set());
  const [selectedListType, setSelectedListType] = useState(null); 
  const [isReloading, setIsReloading] = useState(false);
  const [reloadProgress, setReloadProgress] = useState({ done: 0, total: 0 }); 
  const [isTagging, setIsTagging] = useState(false);
  const [tagProgress, setTagProgress] = useState({ done: 0, total: 0 });

  const [viewAllModal, setViewAllModal] = useState(null); 
  const [wordDetailModal, setWordDetailModal] = useState(null); 
  const [greenSearchTerm, setGreenSearchTerm] = useState("");

  const greenViewStorageKey = `notebook_green_view_${currentUser?.uid || "guest"}`;

  const [greenViewMode, setGreenViewMode] = useState(() => {
    try {
      const saved = localStorage.getItem(greenViewStorageKey);
      return saved ? (JSON.parse(saved).viewMode || "list") : "list";
    } catch (e) { return "list"; }
  });
  const [activeGreenTopic, setActiveGreenTopic] = useState(() => {
    try {
      const saved = localStorage.getItem(greenViewStorageKey);
      return saved ? (JSON.parse(saved).topic || null) : null;
    } catch (e) { return null; }
  });

  // Mỗi khi đổi chế độ xem hoặc chủ đề đang mở, lưu lại để lần sau vào web hiện đúng chỗ cũ
  useEffect(() => {
    try {
      localStorage.setItem(greenViewStorageKey, JSON.stringify({ viewMode: greenViewMode, topic: activeGreenTopic }));
    } catch (e) { /* bỏ qua nếu trình duyệt chặn localStorage */ }
  }, [greenViewMode, activeGreenTopic, greenViewStorageKey]);

<<<<<<< HEAD
  // [#] LOC THEO CHU DE CHO O VANG (giong o xanh): tim kiem + nut chuyen che do xem theo chu de
  const [yellowSearchTerm, setYellowSearchTerm] = useState("");
  const yellowViewStorageKey = `notebook_yellow_view_${currentUser?.uid || "guest"}`;
  const [yellowViewMode, setYellowViewMode] = useState(() => {
    try {
      const saved = localStorage.getItem(yellowViewStorageKey);
      return saved ? (JSON.parse(saved).viewMode || "list") : "list";
    } catch (e) { return "list"; }
  });
  const [activeYellowTopic, setActiveYellowTopic] = useState(() => {
    try {
      const saved = localStorage.getItem(yellowViewStorageKey);
      return saved ? (JSON.parse(saved).topic || null) : null;
    } catch (e) { return null; }
  });
  useEffect(() => {
    try {
      localStorage.setItem(yellowViewStorageKey, JSON.stringify({ viewMode: yellowViewMode, topic: activeYellowTopic }));
    } catch (e) { /* bo qua neu trinh duyet chan localStorage */ }
  }, [yellowViewMode, activeYellowTopic, yellowViewStorageKey]);

=======
>>>>>>> db61ebddcc0367505d9b208cf01cdd45017a13e1
  useEffect(() => {
    if (!wordDetailModal) return;
    const handleKey = (e) => {
      const list = ([...(globalStats[activeTab]?.[wordDetailModal.listType] || [])]).sort((a, b) => {
        const wa = (typeof a === 'string' ? a : a.word).toLowerCase();
        const wb = (typeof b === 'string' ? b : b.word).toLowerCase();
        return wa.localeCompare(wb);
      });
      const idx = list.findIndex(w => (typeof w === 'string' ? w : w.word).toLowerCase() === wordDetailModal.wordStr.toLowerCase());
      const total = list.length;
      if (e.key === "ArrowRight") {
        const next = list[(idx + 1) % total];
        openDetail(typeof next === 'string' ? next : next.word, wordDetailModal.listType);
      }
      if (e.key === "ArrowLeft") {
        const prev = list[(idx - 1 + total) % total];
        openDetail(typeof prev === 'string' ? prev : prev.word, wordDetailModal.listType);
      }
      if (e.key === "v" || e.key === "V") speakWord(wordDetailModal.wordStr, 'en-US');
      if (e.key === "Escape") closeDetailModal();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [wordDetailModal]);

  // Tự động phát âm khi mở modal hoặc chuyển từ
  useEffect(() => {
    if (!wordDetailModal || activeTab === "grammar") return;
    speakWord(wordDetailModal.wordStr, 'en-US');
  }, [wordDetailModal?.wordStr]);

  const [isEditingManual, setIsEditingManual] = useState(false);
  const [manualInputs, setManualInputs] = useState({ phonetic: "", meaning: "", noun_meaning: "", verb_meaning: "", adj_meaning: "", usage: "", synonym: "", structure: "" });


  // --- TÍNH NĂNG MỚI: NHẬP JSON THỦ CÔNG TỪ AI NGOÀI ---
  const [showJsonModal, setShowJsonModal] = useState(false);
  const [jsonWordsInput, setJsonWordsInput] = useState("");
  const [jsonPasteInput, setJsonPasteInput] = useState("");
  const [jsonModalStep, setJsonModalStep] = useState(1);
  const [jsonSaveStatus, setJsonSaveStatus] = useState("");
  const [showExternalReloadModal, setShowExternalReloadModal] = useState(false);
  const [externalReloadPrompt, setExternalReloadPrompt] = useState("");
  const [externalReloadInput, setExternalReloadInput] = useState("");
  const [externalReloadStatus, setExternalReloadStatus] = useState("");
    // --- TÍNH NĂNG MỚI: NHẬP CÂU HỎI TOEIC TỪ AI NGOÀI ---
  const [showToeicJsonModal, setShowToeicJsonModal] = useState(false);
  const [toeicJsonInput, setToeicJsonInput] = useState("");
  const [toeicPartForJson, setToeicPartForJson] = useState("part5");
  const [toeicJsonSaveStatus, setToeicJsonSaveStatus] = useState("");
  const [selectedGrammarNoteForPrompt, setSelectedGrammarNoteForPrompt] = useState(""); // ← THÊM DÒNG NÀY
  // ===== THÊM CÁC STATE NÀY VÀO ĐÂY =====
  const [showSaveToFileModal, setShowSaveToFileModal] = useState(false);
  const [newFileName, setNewFileName] = useState("");
  const [saveMode, setSaveMode] = useState("new"); // "new" hoặc "append"
  const [selectedAppendFileId, setSelectedAppendFileId] = useState(null);
  const [pendingGrammarText, setPendingGrammarText] = useState("");


  const getPromptForWords = (wordsStr, tab) => {
    if (tab === "grammar") {
      return `Giải thích các cấu trúc ngữ pháp TOEIC sau: "${wordsStr}".\nCHỈ TRẢ VỀ DUY NHẤT 1 MẢNG JSON, KHÔNG giải thích thêm:\n[{"word": "Tên cấu trúc", "phonetic": "Công thức đầy đủ (VD: S + V + O)", "meaning": "Ý nghĩa / cách dùng cốt lõi trong 1-2 câu", "usage": "1 câu ví dụ tiếng Anh hoàn chỉnh (có dịch nghĩa tiếng Việt trong ngoặc)"}]`;
    }
    if (tab === "collocation") {
      return `Phân tích các collocation (cụm từ cố định) tiếng Anh sau dùng trong TOEIC: "${wordsStr}".\nCHỈ TRẢ VỀ DUY NHẤT 1 MẢNG JSON, KHÔNG giải thích thêm:\n[{"word": "Collocation đầy đủ (VD: make a decision)", "phonetic": "Phiên âm IPA của từ khóa chính", "meaning": "Nghĩa tiếng Việt TỐI ĐA 6 TỪ", "usage": "1 câu ví dụ ngắn trong ngữ cảnh TOEIC", "synonym": "2-4 collocation tương đương hoặc từ đồng nghĩa", "topic": "Chủ đề/lĩnh vực 1-3 từ tiếng Việt (VD: Công việc, Tài chính, Du lịch)"}]`;
    }
    return `Phân tích các từ/cụm từ tiếng Anh sau: "${wordsStr}".\nCHỈ TRẢ VỀ DUY NHẤT 1 MẢNG JSON:\n[{"word": "Từ chuẩn (kèm loại từ)", "phonetic": "Phiên âm IPA", "noun_meaning": "Nghĩa (n) TỐI ĐA 5 TỪ TIẾNG VIỆT, để trống nếu không có", "verb_meaning": "Nghĩa (v) TỐI ĐA 5 TỪ TIẾNG VIỆT, để trống nếu không có", "adj_meaning": "Nghĩa (adj/adv) TỐI ĐA 5 TỪ TIẾNG VIỆT, để trống nếu không có", "meaning": "Nghĩa chung TỐI ĐA 5 TỪ nếu không chia được", "synonym": "tối thiểu 3 từ đồng nghĩa và tối đa là 7 từ đồng nghĩa", "usage": "1 câu ví dụ ngắn", "topic": "Chủ đề/lĩnh vực 1-3 từ tiếng Việt (VD: Công việc, Du lịch, Y tế, Tài chính)"}]`;
  };

 const handleSaveJson = async () => {
    setJsonSaveStatus("đang xử lý...");
    try {
        let raw = jsonPasteInput.trim().replace(/```json/gi, '').replace(/```/g, '').trim();
        const match = raw.match(/\[[\s\S]*\]/);
        if (!match) throw new Error("Không tìm thấy mảng JSON hợp lệ!");
        const parsed = JSON.parse(match[0]);
        if (!Array.isArray(parsed) || parsed.length === 0) throw new Error("JSON rỗng hoặc sai định dạng!");
        
        // NẾU ĐANG Ở TAB GRAMMAR -> LƯU VÀO FILE (hiện popup)
        if (activeTab === "grammar") {
            // ===== SỬA: Lấy đầy đủ thông tin từ JSON, không chỉ lấy mỗi tên =====
            let formattedText = "";
            
            for (const item of parsed) {
                // Lấy tên cấu trúc (có thể từ word hoặc question)
                const structureName = item.word || item.question || "";
                const meaning = item.meaning || "";
                const formula = item.phonetic || item.formula || "";
                const example = item.usage || item.example || "";
                const synonym = item.synonym || "";
                
                formattedText += `📌 ${structureName}\n`;
                if (formula) formattedText += `   📐 Công thức: ${formula}\n`;
                if (meaning) formattedText += `   📖 Nghĩa: ${meaning}\n`;
                if (synonym) formattedText += `   🔀 Đồng nghĩa: ${synonym}\n`;
                if (example) formattedText += `   💡 Ví dụ: "${example}"\n`;
                formattedText += `\n`;
            }
            
            // Thêm timestamp
            const timestamp = new Date().toLocaleString('vi-VN');
            const fullContent = `--- Nhập từ AI ngoài lúc ${timestamp} ---\n\n${formattedText}`;
            
            // Mở modal lưu file với nội dung đã format sẵn
            setPendingGrammarText(fullContent);
            setNewFileName("");
            setSaveMode("new");
            setSelectedAppendFileId(null);
            setShowSaveToFileModal(true);
            setShowJsonModal(false);
            setJsonSaveStatus("");
        } else {
            // Các tab khác (vocab, collocation) giữ nguyên logic cũ
            await onSaveWord(activeTab, parsed);
            setJsonSaveStatus("✅ Lưu thành công " + parsed.length + " từ!");
            setTimeout(() => {
                setShowJsonModal(false);
                setJsonWordsInput(""); setJsonPasteInput("");
                setJsonModalStep(1); setJsonSaveStatus("");
            }, 1500);
        }
    } catch (e) {
        setJsonSaveStatus("❌ Lỗi: " + e.message);
    }
};
  /// HÀM LÕI 1: GỌI AI DỊCH LẺ 1 TỪ (ĐÃ ÉP BẮT BUỘC TRẢ VỀ LOẠI TỪ)
  const fetchAI = async (wordInput, currentTab, retriedAfterModelRefresh = false, temporaryRetryCount = 0) => {
    return retryWithNewKey(async (apiKey) => {
      const API_KEY = getActiveKey();
      if (!API_KEY) throw new Error("No_API");
      
      if (!window.globalCachedModel) {
          const listRes = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${API_KEY}`);
          const listData = await listRes.json();
          if (listData.error) {
              const msg = listData.error.message?.toLowerCase() || "";
              if (msg.includes("quota") || msg.includes("expired") || listData.error.code === 429 || listData.error.code === 400) {
                  const hasNextKey = markKeyExhausted();
              if (hasNextKey) {
                      await new Promise(r => setTimeout(r, 1500));
                      return fetchAI(wordInput, currentTab);
                  }
              }
              throw new Error(listData.error.message);
          }
          window.globalCachedModel = chooseGeminiFlashModel(listData.models);
      }

      let prompt = currentTab === "grammar"
        ? `Giải thích cấu trúc ngữ pháp TOEIC: "${wordInput}".\nCHỈ TRẢ VỀ DUY NHẤT 1 OBJECT JSON, KHÔNG giải thích thêm:\n{"word": "${wordInput}", "phonetic": "Công thức đầy đủ (VD: S + V + O)", "meaning": "Ý nghĩa / cách dùng cốt lõi trong 1-2 câu", "usage": "1 câu ví dụ tiếng Anh hoàn chỉnh (có dịch nghĩa tiếng Việt trong ngoặc)"}`
        : currentTab === "collocation"
        ? `Phân tích collocation (cụm từ cố định) tiếng Anh dùng trong TOEIC: "${wordInput}".\nCHỈ TRẢ VỀ DUY NHẤT 1 OBJECT JSON, KHÔNG giải thích thêm:\n{"word": "Collocation đầy đủ (VD: make a decision)", "phonetic": "Phiên âm IPA của từ khóa chính", "meaning": "Nghĩa tiếng Việt TỐI ĐA 6 TỪ", "usage": "1 câu ví dụ ngắn trong ngữ cảnh TOEIC", "synonym": "2-4 collocation tương đương hoặc từ đồng nghĩa", "topic": "Chủ đề/lĩnh vực 1-3 từ tiếng Việt (VD: Công việc, Tài chính...)"}`
        : `Phân tích từ/cụm từ tiếng Anh: "${wordInput}".\nCHỈ TRẢ VỀ DUY NHẤT 1 OBJECT JSON, KHÔNG giải thích thêm:\n{"word": "Từ chuẩn (kèm loại từ)", "phonetic": "Phiên âm IPA", "noun_meaning": "Nghĩa (n) TỐI ĐA 5 TỪ TIẾNG VIỆT, để trống nếu không có", "verb_meaning": "Nghĩa (v) TỐI ĐA 5 TỪ TIẾNG VIỆT, để trống nếu không có", "adj_meaning": "Nghĩa (adj/adv) TỐI ĐA 5 TỪ TIẾNG VIỆT, để trống nếu không có", "meaning": "Nghĩa chung TỐI ĐA 5 TỪ nếu không chia loại từ được", "synonym": "tối thiểu 3 từ đồng nghĩa và tối đa là 7 từ đồng nghĩa", "usage": "1 câu ví dụ ngắn", "topic": "Chủ đề/lĩnh vực 1-3 từ tiếng Việt (VD: Công việc, Du lịch, Y tế...)"}`;
      
        const requestBody = { contents: [{ parts: [{ text: prompt }] }] };
      if (window.globalCachedModel.includes("1.5")) {
          requestBody.generationConfig = { response_mime_type: "application/json" };
      }

      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/${window.globalCachedModel}:generateContent?key=${API_KEY}`, {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify(requestBody)
      });
      let rawText;
      try {
        rawText = await parseGeminiResponse(res);
      } catch (error) {
        window.globalCachedModel = null;
        if (error.isModelUnavailable && !retriedAfterModelRefresh) {
          return fetchAI(wordInput, currentTab, true);
        }
        if (error.isTemporaryUnavailable && temporaryRetryCount < 3) {
          const delayMs = 1500 * (temporaryRetryCount + 1);
          await new Promise(resolve => setTimeout(resolve, delayMs));
          return fetchAI(wordInput, currentTab, retriedAfterModelRefresh, temporaryRetryCount + 1);
        }
        if (error.isQuotaError) {
          const hasNextKey = markKeyExhausted();
          if (hasNextKey) {
            await new Promise(r => setTimeout(r, 1500));
            return fetchAI(wordInput, currentTab);
          }
          throw new Error("Hết toàn bộ Key dự phòng!");
        }
        throw error;
      }

      const jsonMatch = rawText.match(/\{[\s\S]*\}|\[[\s\S]*\]/);
      if (jsonMatch) rawText = jsonMatch[0];
      return JSON.parse(rawText);
      });
  };

  // --- TÍNH NĂNG MỚI: HÀM LÕI 2 "DỊCH SỈ" (ĐÃ ÉP BẮT BUỘC TRẢ VỀ LOẠI TỪ) ---
  const fetchAIBatch = async (wordsString, currentTab) => {
      const API_KEY = getActiveKey();
      if (!API_KEY) throw new Error("No_API");

      if (!window.globalCachedModel) {
          const listRes = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${API_KEY}`);
          const listData = await listRes.json();
          if (listData.error) {
              const msg = listData.error.message?.toLowerCase() || "";
              if (msg.includes("quota") || msg.includes("expired") || listData.error.code === 429 || listData.error.code === 400) {
                  const hasNextKey = markKeyExhausted();
              if (hasNextKey) {
                      await new Promise(r => setTimeout(r, 1500));
                      return fetchAIBatch(wordsString, currentTab);
                  }
              }
              throw new Error(listData.error.message);
          }
          const textModels = (listData.models || []).filter(m => m.supportedGenerationMethods && m.supportedGenerationMethods.includes("generateContent"));
          const fastModel = textModels.find(m => m.name.includes("1.5-flash")) || textModels.find(m => m.name.includes("flash"));
<<<<<<< HEAD
          window.globalCachedModel = fastModel ? fastModel.name : (textModels.length > 0 ? textModels[0].name : "models/gemini-3.8-flash");
=======
          window.globalCachedModel = fastModel ? fastModel.name : (textModels.length > 0 ? textModels[0].name : "models/gemini-1.5-flash");
>>>>>>> db61ebddcc0367505d9b208cf01cdd45017a13e1
      }

      let prompt = currentTab === "grammar"
        ? `Giải thích các cấu trúc ngữ pháp sau: "${wordsString}".\nCHỈ TRẢ VỀ DUY NHẤT 1 MẢNG JSON:\n[{"word": "cấu trúc", "phonetic": "Công thức", "meaning": "Nghĩa", "usage": "Ví dụ"}]`
        : `Phân tích các từ/cụm từ tiếng Anh sau: "${wordsString}".\nCHỈ TRẢ VỀ DUY NHẤT 1 MẢNG JSON:\n[{"word": "Từ chuẩn (kèm loại từ)", "phonetic": "Phiên âm IPA", "noun_meaning": "Nghĩa (n) TỐI ĐA 5 TỪ TIẾNG VIỆT, để trống nếu không có", "verb_meaning": "Nghĩa (v) TỐI ĐA 5 TỪ TIẾNG VIỆT, để trống nếu không có", "adj_meaning": "Nghĩa (adj/adv) TỐI ĐA 5 TỪ TIẾNG VIỆT, để trống nếu không có", "meaning": "Nghĩa chung TỐI ĐA 5 TỪ", "synonym": "tối thiểu 3 từ đồng nghĩa và tối đa là 7 từ đồng nghĩa", "usage": "1 câu ví dụ ngắn", "topic": "Chủ đề/lĩnh vực 1-3 từ tiếng Việt (VD: Công việc, Du lịch, Y tế...)"}]`;

      const requestBody = { contents: [{ parts: [{ text: prompt }] }] };
      if (window.globalCachedModel.includes("1.5")) {
          requestBody.generationConfig = { response_mime_type: "application/json" };
      }

      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/${window.globalCachedModel}:generateContent?key=${API_KEY}`, {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify(requestBody)
      });
      const data = await res.json();

      if (data.error) {
          const msg = data.error.message?.toLowerCase() || "";
          window.globalCachedModel = null;
          if (msg.includes("quota") || msg.includes("expired") || data.error.code === 429) {
              const hasNextKey = markKeyExhausted();
              if (hasNextKey) {
                  await new Promise(r => setTimeout(r, 1500));
                  return fetchAIBatch(wordsString, currentTab);
              }
              throw new Error("Hết toàn bộ Key dự phòng!");
          }
          throw new Error(data.error.message);
      }
      if (!data.candidates?.[0]?.content?.parts?.[0]?.text) throw new Error("AI không trả về nội dung.");

      let rawText = data.candidates[0].content.parts[0].text;
      
      // ĐÃ FIX: Chỉ săn lùng mảng [...] để chống rác tuyệt đối
      const jsonMatch = rawText.match(/\[[\s\S]*\]/); 
      if (jsonMatch) rawText = jsonMatch[0];
      
      const parsedArray = JSON.parse(rawText); 
      if (!Array.isArray(parsedArray)) throw new Error("AI không trả về mảng dữ liệu.");
      return parsedArray; 
  };

  // 🏷️ AI TỰ ĐỘNG PHÂN LOẠI CHỦ ĐỀ (chỉ hỏi topic, không hỏi lại nghĩa -> nhanh & tiết kiệm quota hơn)
  const fetchTopicsBatch = async (wordsArray, existingTopics = []) => {
    return retryWithNewKey(async (apiKey) => {
      const API_KEY = getActiveKey();
      if (!API_KEY) throw new Error("No_API");

      if (!window.globalCachedModel) {
        const listRes = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${API_KEY}`);
        const listData = await listRes.json();
        if (listData.error) {
          const msg = listData.error.message?.toLowerCase() || "";
          if (msg.includes("quota") || msg.includes("expired") || listData.error.code === 429 || listData.error.code === 400) {
            const hasNextKey = markKeyExhausted();
            if (hasNextKey) { await new Promise(r => setTimeout(r, 1500)); return fetchTopicsBatch(wordsArray, existingTopics); }
          }
          throw new Error(listData.error.message);
        }
        const textModels = (listData.models || []).filter(m => m.supportedGenerationMethods && m.supportedGenerationMethods.includes("generateContent"));
        const fastModel = textModels.find(m => m.name.includes("1.5-flash")) || textModels.find(m => m.name.includes("flash"));
<<<<<<< HEAD
        window.globalCachedModel = fastModel ? fastModel.name : (textModels.length > 0 ? textModels[0].name : "models/gemini-3.8-flash");
=======
        window.globalCachedModel = fastModel ? fastModel.name : (textModels.length > 0 ? textModels[0].name : "models/gemini-1.5-flash");
>>>>>>> db61ebddcc0367505d9b208cf01cdd45017a13e1
      }

      const suggestHint = existingTopics.length > 0
        ? `Ưu tiên dùng lại các chủ đề đã có nếu phù hợp: ${existingTopics.join(", ")}. Chỉ tạo chủ đề mới nếu không từ nào trong danh sách trên phù hợp.`
        : "";
      const prompt = `Phân loại CHỦ ĐỀ/LĨNH VỰC cho từng từ vựng tiếng Anh TOEIC sau đây, mỗi chủ đề chỉ 1-3 từ tiếng Việt ngắn gọn (VD: Công việc, Du lịch, Y tế, Tài chính, Công nghệ, Gia đình, Ẩm thực, Giáo dục, Mua sắm, Thời tiết...). ${suggestHint}\nDanh sách từ: ${wordsArray.join(", ")}\nCHỈ TRẢ VỀ DUY NHẤT 1 MẢNG JSON, đúng thứ tự, đủ số lượng từ đã cho, KHÔNG giải thích thêm:\n[{"word": "từ gốc y hệt trong danh sách", "topic": "Chủ đề"}]`;

      const requestBody = { contents: [{ parts: [{ text: prompt }] }] };
      if (window.globalCachedModel.includes("1.5")) {
        requestBody.generationConfig = { response_mime_type: "application/json" };
      }

      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/${window.globalCachedModel}:generateContent?key=${API_KEY}`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(requestBody)
      });
      const data = await res.json();

      if (data.error) {
        const msg = data.error.message?.toLowerCase() || "";
        window.globalCachedModel = null;
        if (msg.includes("quota") || msg.includes("expired") || data.error.code === 429) {
          const hasNextKey = markKeyExhausted();
          if (hasNextKey) { await new Promise(r => setTimeout(r, 1500)); return fetchTopicsBatch(wordsArray, existingTopics); }
          throw new Error("Hết toàn bộ Key dự phòng!");
        }
        throw new Error(data.error.message);
      }
      if (!data.candidates?.[0]?.content?.parts?.[0]?.text) throw new Error("AI không trả về nội dung.");

      let rawText = data.candidates[0].content.parts[0].text;
      const jsonMatch = rawText.match(/\[[\s\S]*\]/);
      if (jsonMatch) rawText = jsonMatch[0];
      const parsedArray = JSON.parse(rawText);
      if (!Array.isArray(parsedArray)) throw new Error("AI không trả về mảng dữ liệu.");
      return parsedArray;
    });
  };

  const handleAddNew = async (e) => {
    e.preventDefault();
    const wordInput = newWord.trim();
    if (!wordInput) return;

    // Lưu text tạm thời và mở modal (chỉ dành cho tab grammar)
    if (activeTab === "grammar") {
        setPendingGrammarText(wordInput);
        setNewFileName("");
        setSaveMode("new");
        setSelectedAppendFileId(null);
        setShowSaveToFileModal(true);
    } else {
        // Các tab khác (vocab, collocation) giữ nguyên logic cũ
        setIsAdding(true);
        try {
            if (wordInput.includes(',')) {
                const aiWordsArray = await fetchAIBatch(wordInput, activeTab);
                await onSaveWord(activeTab, aiWordsArray);
            } else {
                const aiWordObj = await fetchAI(wordInput, activeTab);
                await onSaveWord(activeTab, aiWordObj);
            }
        } catch (error) {
            if(error.message === "No_API") alert("Bạn chưa cấu hình API Key để gọi AI!");
            else { 
                console.error("Lỗi AI:", error); 
                const rawWords = wordInput.split(',').map(w => w.trim()).filter(w => w);
                await onSaveWord(activeTab, rawWords.map(w => w.toLowerCase())); 
            }
        }
        setIsAdding(false);
        setNewWord(""); 
    }
};

const handleSaveToFile = async () => {
    if (!pendingGrammarText) return;
    
    const finalFileName = newFileName.trim();
    if (saveMode === "new" && !finalFileName) {
        alert("Vui lòng nhập tên file!");
        return;
    }
    if (saveMode === "append" && !selectedAppendFileId) {
        alert("Vui lòng chọn file để thêm vào!");
        return;
    }

    // ===== SỬA: Kiểm tra xem pendingGrammarText đã được format sẵn chưa =====
    let formattedContent = pendingGrammarText;
    
    // Nếu pendingGrammarText không bắt đầu bằng "---" (chưa được format) thì mới xử lý
    if (!pendingGrammarText.startsWith("---") && !pendingGrammarText.includes("📌")) {
        // Format nội dung: mỗi cấu trúc trên 1 dòng với dấu •
        const items = pendingGrammarText.split(',').map(item => item.trim()).filter(item => item);
        formattedContent = items.map(item => `• ${item}`).join('\n');
        const timestamp = new Date().toLocaleString('vi-VN');
        formattedContent = `--- Tạo lúc ${timestamp} ---\n${formattedContent}`;
    }

    let updatedNotes = [...customGrammarNotes];
    let targetNote = null;

    if (saveMode === "append" && selectedAppendFileId) {
        targetNote = updatedNotes.find(n => n.id === selectedAppendFileId);
        if (targetNote) {
            const timestamp = new Date().toLocaleString('vi-VN');
            const newContent = targetNote.content + `\n\n--- Thêm ngày ${timestamp} ---\n${formattedContent}`;
            targetNote.content = newContent;
            targetNote.version = (targetNote.version || 1) + 1;
            targetNote.updatedAt = new Date().toISOString();
        }
    } else {
        const newId = Date.now().toString();
        const newNote = {
            id: newId,
            filename: finalFileName.endsWith('.txt') ? finalFileName : `${finalFileName}.txt`,
            content: formattedContent,
            createdAt: new Date().toISOString(),
            version: 1,
            isManual: true
        };
        updatedNotes.push(newNote);
        targetNote = newNote;
    }

    if (currentUser) {
        try {
            await updateDoc(doc(db, "users", currentUser.uid), {
                "grammar.customNotes": updatedNotes
            });
            
            if (onRefreshNotes) {
                await onRefreshNotes();
            }
            
            alert(`✅ Đã lưu vào file "${targetNote.filename}"!`);
            setNewWord("");
            setShowSaveToFileModal(false);
            setPendingGrammarText("");
        } catch (error) {
            console.error("Lỗi lưu file:", error);
            alert("Có lỗi xảy ra khi lưu file: " + error.message);
        }
    } else {
        alert("Vui lòng đăng nhập để lưu!");
    }
};

  const handleRetranslate = async (wordStr) => {
      setIsAdding(true);
      playSound("click");
      try {
          const aiWordObj = await fetchAI(wordStr, activeTab);
          
          // ĐÃ FIX: Ép AI giữ nguyên tên gốc của thẻ (tag) để lúc mở lên Sổ tay tìm thấy 100%
          aiWordObj.word = wordStr; 
          
          onSaveWord(activeTab, aiWordObj);
          setWordDetailModal({ wordStr, listType: wordDetailModal.listType, detail: aiWordObj });
        } catch (error) {
          console.error("Lỗi cập nhật AI:", error);
          alert(`Lỗi khi cập nhật AI: ${error.message || "Không rõ nguyên nhân"}`);
        }
      setIsAdding(false);
  }

  const startManualEdit = () => {
    playSound("click");
    setManualInputs({
        phonetic: wordDetailModal.detail?.phonetic || "",
        meaning: wordDetailModal.detail?.meaning || "",
        noun_meaning: wordDetailModal.detail?.noun_meaning || "",
        verb_meaning: wordDetailModal.detail?.verb_meaning || "",
        adj_meaning: wordDetailModal.detail?.adj_meaning || "",
        usage: wordDetailModal.detail?.usage || "",
        synonym: wordDetailModal.detail?.synonym || "",
        structure: wordDetailModal.detail?.structure || "",
        topic: wordDetailModal.detail?.topic || ""
    });
    setIsEditingManual(true);
  }

  const saveManualEdit = () => {
      const hasAnyMeaning = manualInputs.meaning.trim() || manualInputs.noun_meaning.trim() || manualInputs.verb_meaning.trim() || manualInputs.adj_meaning.trim();
      if (!hasAnyMeaning) { alert("Bạn phải nhập ít nhất 1 Nghĩa nhé (Nghĩa chung hoặc (n)/(v)/(adj))."); return; }
      playSound("click");
      // Nếu đã nhập riêng (n)/(v)/(adj) thì không cần Nghĩa chung nữa (tránh trùng lặp khi ôn tập)
      const hasSplitMeaning = manualInputs.noun_meaning.trim() || manualInputs.verb_meaning.trim() || manualInputs.adj_meaning.trim();
      const updatedWordObj = {
          word: wordDetailModal.wordStr, 
          phonetic: manualInputs.phonetic.trim(),
          meaning: hasSplitMeaning ? "" : manualInputs.meaning.trim(),
          noun_meaning: manualInputs.noun_meaning.trim(),
          verb_meaning: manualInputs.verb_meaning.trim(),
          adj_meaning: manualInputs.adj_meaning.trim(),
          usage: manualInputs.usage.trim(),
          synonym: manualInputs.synonym.trim(),
          structure: manualInputs.structure.trim(),
          topic: (manualInputs.topic || "").trim()
      };
      onSaveWord(activeTab, updatedWordObj);
      setWordDetailModal({ ...wordDetailModal, detail: updatedWordObj });
      setIsEditingManual(false);
  }

  const openDetail = (w, listType) => {
      // Grammar: w có thể là object câu hỏi (có trường question)
      if (activeTab === "grammar" && typeof w === 'object' && w !== null) {
          setWordDetailModal({ wordStr: w.question || w.word || "", listType, detail: w });
          setIsEditingManual(false);
          return;
      }
      const wStr = typeof w === 'string' ? w : (w.word || w.question || "");
      const dict = globalStats[activeTab]?.addedWordsObj || [];
      const normalizeDetailWord = (value) => (value || "")
        .toLowerCase()
        .replace(/\s*\(.*?\)\s*/g, "")
        .trim();
      const itemDetail = typeof w === "object" && w !== null ? w : null;
<<<<<<< HEAD
      const listPool = [
        ...(globalStats[activeTab]?.masteredWords || []),
        ...(globalStats[activeTab]?.wrongWords || []),
        ...(globalStats[activeTab]?.savedWords || []),
      ];
      const foundDetail = [...dict].reverse().find(item =>
        normalizeDetailWord(item.word) === normalizeDetailWord(wStr)
      ) || listPool.find(item =>
        typeof item === "object" && item !== null
        && normalizeDetailWord(item.word || item.question || "") === normalizeDetailWord(wStr)
=======
      const foundDetail = [...dict].reverse().find(item =>
        normalizeDetailWord(item.word) === normalizeDetailWord(wStr)
>>>>>>> db61ebddcc0367505d9b208cf01cdd45017a13e1
      );
      setWordDetailModal({ wordStr: wStr, listType, detail: itemDetail || foundDetail || null });
      setIsEditingManual(false); 
  };

  const closeDetailModal = () => {
    playSound("click");
    setWordDetailModal(null);
    setIsEditingManual(false); 
  }

  // --- ĐÃ NÂNG CẤP: THÊM NÚT "V" CHO CẢ Ô VÀNG VÀ Ô ĐỎ ---
  const getWordStr = (item) => {
    if (typeof item === 'string') return item;
    return item.word || item.question || "";
  };

  const renderTags = (wordsArray, color, bgColor, listType, limit = null, isModal = false) => {
    if (!wordsArray || wordsArray.length === 0) return <p style={{ color: "#aaa", fontSize: "14px", fontStyle: "italic", margin: 0 }}>Chưa có từ nào.</p>;
    const sorted = [...wordsArray].sort((a, b) => {
        const wa = getWordStr(a).toLowerCase();
        const wb = getWordStr(b).toLowerCase();
        return wa.localeCompare(wb);
    });
    const displayWords = limit ? sorted.slice(0, limit) : sorted;
    // 🏷️ Tra chủ đề của từng từ (nếu có) từ kho từ điển cá nhân, để hiện kèm bên cạnh từ cho dễ nhớ
    const normalizeTopicKey = (w) => (w || "").toLowerCase().replace(/\s*\(.*?\)\s*/g, "").trim();

    const topicLookup = {};
    if (activeTab !== "grammar") {
      // Ưu tiên lấy topic ngay trên chính item của danh sách hiện tại
      wordsArray.forEach(w => {
        if (typeof w === "object" && w?.word && w?.topic) {
<<<<<<< HEAD
          const lbl = resolveTopicLabel(w.topic, w);
          if (lbl) topicLookup[normalizeTopicKey(w.word)] = lbl;
=======
          topicLookup[normalizeTopicKey(w.word)] = w.topic;
>>>>>>> db61ebddcc0367505d9b208cf01cdd45017a13e1
        }
      });
      // Fallback: tra thêm ở addedWordsObj (ô vàng) cho từ chưa có topic gắn trực tiếp trên item
      (globalStats[activeTab]?.addedWordsObj || []).forEach(w => {
        const key = normalizeTopicKey(w.word);
        if (w.word && w.topic && !topicLookup[key]) {
<<<<<<< HEAD
          const lbl = resolveTopicLabel(w.topic, w);
          if (lbl) topicLookup[key] = lbl;
=======
          topicLookup[key] = w.topic;
>>>>>>> db61ebddcc0367505d9b208cf01cdd45017a13e1
        }
      });
    }
    
    return (
    <div style={{ display: "flex", flexDirection: "column", gap: "8px", width: "100%" }}>
              {displayWords.map(word => {
                  const wordStr = getWordStr(word);
                  const isSelected = selectedToDelete.has(wordStr) && selectedListType === listType; // 👈 thêm dòng này
                  const toggleSelect = () => {
                    setSelectedToDelete(prev => {
                      const next = new Set(prev);
                      if (next.has(wordStr)) {
                        next.delete(wordStr);
                        if (next.size === 0) setSelectedListType(null);
                      } else {
                        next.add(wordStr);
                        setSelectedListType(listType);
                      }
                      return next;
                    });
                  };
                  return (
                      <div key={wordStr} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", textTransform: "none", width: "100%", boxSizing: "border-box" }}>
                          
                          {/* 1. Phần Bấm vào Chữ để mở Modal */}
                          <span
                           onTouchStart={(e) => {
                                    if (!isModal) return;
                                    let isLongPress = false;
                                    const timer = setTimeout(() => {
                                        isLongPress = true;
                                        setSelectedToDelete(prev => {
                                        const next = new Set(prev);
                                        next.has(wordStr) ? next.delete(wordStr) : next.add(wordStr);
                                        return next;
                                    });
                                }, 500);
                                e.currentTarget._longPressTimer = timer;
                                e.currentTarget._isLongPress = false;
                                e.currentTarget._longPressTimer2 = () => isLongPress;
                            }}
                            onTouchEnd={(e) => {
                                  if (!isModal) return;
                                  clearTimeout(e.currentTarget._longPressTimer);
                                  const wasLongPress = e.currentTarget._longPressTimer2?.();
                                  if (wasLongPress) {
                                    e.preventDefault(); // Chặn click sau long press, KHÔNG toggle lại
                                    return;
                                }
                                // Nếu đang ở chế độ chọn nhiều và chỉ tap nhẹ -> toggle từ đó
                                if (selectedToDelete.size > 0) {
                                    e.preventDefault();
                                    toggleSelect();
                                }
                            }}
                            onClick={(e) => {
                                  if (isModal && (e.ctrlKey || e.metaKey)) {
                                      e.stopPropagation();
                                      toggleSelect();
                                  } else if (selectedToDelete.size === 0) {
                                      openDetail(wordStr, listType);
                                  }
                              }}
                              style={{
                                  padding: "6px 12px", borderRadius: "20px", fontSize: "14px", wordBreak: "break-word", textAlign: "center", flex: "0 1 70%", minWidth: 0,
                                  backgroundColor: isSelected ? "#ffebee" : bgColor,
                                  color: isSelected ? "#f44336" : color,
                                  fontWeight: "500", cursor: "pointer",
                                  border: isSelected ? "2px solid #f44336" : `1px solid ${color}80`,
                                  boxShadow: isSelected ? "0 0 0 2px #ffcdd2" : "0 2px 4px rgba(0,0,0,0.05)",
                                  transition: "all 0.15s"
                                  }}>
                                  {isSelected ? "✓ " : ""}{wordStr}
                              {topicLookup[normalizeTopicKey(wordStr)] && (
                                <span style={{ display: "block", fontSize: "10px", fontWeight: "bold", color: "#8e24aa", marginTop: "2px" }}>
                                  🏷️ {topicLookup[normalizeTopicKey(wordStr)]}
                                </span>
                              )}
                          </span>
                          
                          {/* 2. Cụm Nút Bấm Chức Năng (V và X) */}
                          <div style={{ display: "flex", gap: "2px", flexShrink: 0 }}>
                              
                              {/* NÚT V (Hiện ở cả Ô Đỏ và Ô Vàng) */}
                              {(listType === "wrongWords" || listType === "savedWords") && (
                                  <button 
                                      onClick={(e) => { 
                                          e.stopPropagation(); 
                                          if (listType === "wrongWords") {
                                              onMoveWord(activeTab, "wrongWords", "savedWords", wordStr); // Đỏ -> Vàng
                                          } else if (listType === "savedWords") {
                                              onMoveWord(activeTab, "savedWords", "masteredWords", wordStr); // Vàng -> Xanh
                                          }
                                      }}
                                      style={{ width: "20px", height: "20px", borderRadius: "50%", backgroundColor: "#4CAF50", color: "white", border: "1px solid white", cursor: "pointer", fontSize: "11px", display: "flex", alignItems: "center", justifyContent: "center", padding: 0, fontWeight: "bold", boxShadow: "0 1px 3px rgba(0,0,0,0.3)" }}
                                      title={listType === "wrongWords" ? "Đã sửa sai -> Chuyển lên Ô Vàng" : "Đã thuộc -> Chuyển xuống Ô Xanh"}
                                  >✓</button>
                              )}
                              
                              {/* NÚT X (Luôn luôn là XÓA VĨNH VIỄN) */}
                              <button 
                                  onMouseDown={(e) => e.stopPropagation()}
                                  onTouchStart={(e) => e.stopPropagation()}
                                  onClick={(e) => { 
                                      e.stopPropagation(); 
                                      e.preventDefault();
                                      onRemoveWord(activeTab, listType, wordStr); 
                                  }} 
                                  style={{ 
                                      width: "20px", 
                                      height: "20px", 
                                      borderRadius: "50%", 
                                      backgroundColor: color, 
                                      color: "white", 
                                      border: "1px solid white", 
                                      cursor: "pointer", 
                                      fontSize: "11px", 
                                      display: "flex", 
                                      alignItems: "center", 
                                      justifyContent: "center", 
                                      padding: 0, 
                                      fontWeight: "bold", 
                                      boxShadow: "0 1px 3px rgba(0,0,0,0.3)" 
                                  }}
                                  title="Xóa vĩnh viễn khỏi Sổ tay"
                              >×</button>
                          </div>
                      </div>
                  );
              })}
              
              {/* Nút Xem Thêm */}
              {limit && wordsArray.length > limit && (
                  <span onClick={() => { playSound("click"); setViewAllModal({ title: activeTab === "grammar" ? "📘 Cấu trúc đã lưu" : "Tất cả mục", words: wordsArray, color, bgColor, listType }); }} style={{ padding: "6px 12px", borderRadius: "20px", fontSize: "13px", backgroundColor: "#f5f5f5", color: "#666", cursor: "pointer", border: "1px dashed #ccc", display: "inline-flex", alignItems: "center" }}>
                      +{wordsArray.length - limit} xem thêm
                  </span>
              )}
          </div>
      );
  };

  const renderWordList = (title, words, icon, color, bgColor, listType) => (
    <div style={{ marginBottom: "20px", textAlign: "left", backgroundColor: "#fff", padding: "15px", borderRadius: "12px", border: `1px solid ${color}`, boxShadow: "0 2px 8px rgba(0,0,0,0.05)" }}>
      <h3 style={{ color: color, marginTop: 0, marginBottom: "15px", display: "flex", alignItems: "center", gap: "8px", fontSize: "16px" }}>
          {icon} {title} ({words?.length || 0})
      </h3>
      {renderTags(words, color, bgColor, listType, 8)}
    </div>
  );

  const editInputStyle = { width: "100%", padding: "10px", borderRadius: "6px", border: "1px solid #90caf9", boxSizing: "border-box", fontSize: "15px", marginBottom: "10px" };

  const stats = globalStats[activeTab] || {};
  const tabColor = activeTab === "vocab" ? "#FF9800" : activeTab === "collocation" ? "#9C27B0" : "#2196F3";
  const tabGrad  = activeTab === "vocab"
    ? "linear-gradient(135deg,#e65100,#ff6f00)"
    : activeTab === "collocation"
    ? "linear-gradient(135deg,#6a1b9a,#9c27b0)"
    : "linear-gradient(135deg,#1565c0,#1e88e5)";

  return (
    <div style={{ position:"fixed", top:0, left:0, right:0, bottom:0, display:"flex", flexDirection:"column", overflow:"hidden", background:"linear-gradient(135deg,#f0f2f5,#e4e8f0)", fontFamily:"inherit", boxSizing:"border-box" }}>


      {/* ===== HÀNG 1: TOPBAR ===== */}
      <div style={{ background: tabGrad, padding:"0 20px", height:"56px", display:"flex", alignItems:"center", justifyContent:"flex-start", flexShrink:0, boxShadow:"0 2px 12px rgba(0,0,0,0.18)" }}>
        <div style={{ display:"flex", alignItems:"center", gap:"12px", flex:1, minWidth:0 }}>
          <button onClick={() => { onBack(); }} style={{ background:"rgba(255,255,255,0.18)", border:"none", color:"white", borderRadius:"10px", padding:"6px 12px", cursor:"pointer", fontWeight:"bold", fontSize:"14px", fontFamily:"inherit" }}>← Về</button>
          <span style={{ color:"white", fontWeight:"900", fontSize:"18px", letterSpacing:"0.5px" }}>📖 Sổ Tay Của Tôi</span>
        </div>
        <div style={{ display:"flex", alignItems:"center", gap:"8px", flexShrink:0 }}>
        <button
          disabled={isReloading || isAdding}
          onClick={() => {
            const stats = globalStats[activeTab] || {};
            const dict = stats.addedWordsObj || [];

            const hasMeaning = (item) => {
              if (!item || typeof item !== "object") return false;
              return !!(item.meaning?.trim() || item.noun_meaning?.trim() || item.verb_meaning?.trim() || item.adj_meaning?.trim());
            };
            const hasTopic = (item) => !!(item && typeof item === "object" && item.topic?.trim());

            // Chỉ reload từ ở ô vàng và ô xanh; ô đỏ không thuộc phạm vi reload.
            // Ô xanh không còn nằm trong addedWordsObj sau khi chuyển ô,
            // nên phải kiểm tra nghĩa ngay trên item của ô xanh.
            const wordsToCheck = [
              ...(stats.savedWords || []).map(item => ({ item, listType: "savedWords" })),
              ...(stats.masteredWords || []).map(item => ({ item, listType: "masteredWords" })),
            ];
            const normalizeW = (w) => (typeof w === "string" ? w : (w?.word || "")).toLowerCase().replace(/\s*\(.*?\)\s*/g, "").trim();

            // Tìm từ thiếu nghĩa hoặc topic.
            const wordsMissingFields = [];
            const seen = new Set();
            for (const { item: w, listType } of wordsToCheck) {
              const wStr = normalizeW(w);
              if (!wStr || seen.has(wStr)) continue;
              seen.add(wStr);
              const existing = dict.find(obj => normalizeW(obj) === wStr);
              const source = listType === "masteredWords" ? w : (hasMeaning(w) || hasTopic(w) ? w : existing);
              const missingFields = [];
              if (!hasMeaning(source)) missingFields.push("meaning");
              if (!hasTopic(source)) missingFields.push("topic");
              if (missingFields.length > 0) {
                wordsMissingFields.push({ word: typeof w === "string" ? w : (w?.word || wStr), missingFields });
              }
            }

            if (wordsMissingFields.length === 0) return alert("✅ Tất cả từ ở ô vàng và ô xanh đã có nghĩa và topic rồi!");

            const prompt = `Bạn là trợ lý từ vựng TOEIC. Hãy bổ sung dữ liệu cho các từ dưới đây.
CHỈ TRẢ VỀ DUY NHẤT 1 MẢNG JSON, KHÔNG giải thích thêm.
Giữ nguyên trường "word". Bắt buộc trả đầy đủ các trường sau:
[
  {
    "word": "Từ gốc giữ nguyên",
    "phonetic": "Phiên âm IPA",
    "noun_meaning": "Nghĩa danh từ, để trống nếu không có",
    "verb_meaning": "Nghĩa động từ, để trống nếu không có",
    "adj_meaning": "Nghĩa tính từ/trạng từ, để trống nếu không có",
    "meaning": "Nghĩa chung nếu không chia loại từ được",
    "synonym": "Từ đồng nghĩa",
    "usage": "Một ví dụ ngắn",
    "topic": "Chủ đề tiếng Việt, 1-3 từ"
  }
]

DANH SÁCH CẦN BỔ SUNG:
${wordsMissingFields.map((entry, index) => `${index + 1}. ${entry.word} (thiếu: ${entry.missingFields.join(", ")})`).join("\n")}`;

            setExternalReloadPrompt(prompt);
            setExternalReloadInput("");
            setExternalReloadStatus("");
            setShowExternalReloadModal(true);
          }}
          style={{ background:"rgba(255,255,255,0.18)", border:"none", color:"white", borderRadius:"10px", padding:"6px 14px", cursor: isReloading ? "not-allowed":"pointer", fontWeight:"bold", fontSize:"13px", fontFamily:"inherit", opacity: isReloading ? 0.6 : 1 }}>
          {isReloading ? `🔄 ${reloadProgress.done}/${reloadProgress.total}` : "🔄 Reload nghĩa + topic"}
        </button>

        {/* 🏷️ AI TỰ ĐỘNG PHÂN LOẠI CHỦ ĐỀ CHO TỪ CHƯA CÓ (chỉ hiện ở Vocab/Collocation) */}
        {activeTab !== "grammar" && (
          <button
            disabled={isTagging || isReloading || isAdding}
            onClick={async () => {
              const stats2 = globalStats[activeTab] || {};
              const dict2 = stats2.addedWordsObj || [];
              const normalizeW2 = (w) => (typeof w === "string" ? w : (w?.word || "")).toLowerCase().replace(/\s*\(.*?\)\s*/g, "").trim();

              const allWords2 = [
                ...(stats2.savedWords || []),
                ...(stats2.masteredWords || []),
                ...(stats2.wrongWords || []),
              ];
              const seen2 = new Set();
              const wordsMissingTopic = [];
              for (const w of allWords2) {
                const wStr = normalizeW2(w);
                if (!wStr || seen2.has(wStr)) continue;
                seen2.add(wStr);
                const existing = dict2.find(obj => normalizeW2(obj) === wStr);
                if (!existing?.topic?.trim()) {
                  wordsMissingTopic.push(typeof w === "string" ? w : (w?.word || wStr));
                }
              }

              if (wordsMissingTopic.length === 0) return alert("✅ Tất cả từ đã có chủ đề rồi!");
              if (!window.confirm(`Tìm thấy ${wordsMissingTopic.length} từ chưa có chủ đề.\nCho AI tự động phân loại chủ đề cho các từ này?`)) return;

              setIsTagging(true);
              setTagProgress({ done: 0, total: wordsMissingTopic.length });

              const existingTopicsList = [...new Set(dict2.map(o => o.topic).filter(Boolean))];
              let updatedObjs2 = [...dict2];
              const BATCH_SIZE = 15;

              for (let i = 0; i < wordsMissingTopic.length; i += BATCH_SIZE) {
                const batch = wordsMissingTopic.slice(i, i + BATCH_SIZE);
                try {
                  const results = await fetchTopicsBatch(batch, existingTopicsList);
                  results.forEach(r => {
                    if (!r?.word || !r?.topic) return;
                    const normStr = normalizeW2(r.word);
                    const idx = updatedObjs2.findIndex(obj => normalizeW2(obj) === normStr);
                    if (idx !== -1) {
                      updatedObjs2[idx] = { ...updatedObjs2[idx], topic: r.topic.trim() };
                    } else {
                      updatedObjs2.push({ word: batch.find(b => normalizeW2(b) === normStr) || r.word, topic: r.topic.trim() });
                    }
                    if (!existingTopicsList.includes(r.topic.trim())) existingTopicsList.push(r.topic.trim());
                  });
                } catch (e) {
                  console.warn("Lỗi phân loại chủ đề batch:", batch, e);
                }
                setTagProgress({ done: Math.min(i + BATCH_SIZE, wordsMissingTopic.length), total: wordsMissingTopic.length });
                await new Promise(r => setTimeout(r, 300));
              }

              if (onUpdateWordObjs) {
                await onUpdateWordObjs(activeTab, updatedObjs2);
              } else {
                await onSaveWord(activeTab, updatedObjs2);
              }
              setIsTagging(false);
              alert(`✅ Đã tự động gắn chủ đề cho ${wordsMissingTopic.length} từ!`);
            }}
            style={{ background:"rgba(255,255,255,0.18)", border:"none", color:"white", borderRadius:"10px", padding:"6px 14px", cursor: isTagging ? "not-allowed":"pointer", fontWeight:"bold", fontSize:"13px", fontFamily:"inherit", opacity: isTagging ? 0.6 : 1, marginLeft: "6px" }}>
            {isTagging ? `🏷️ ${tagProgress.done}/${tagProgress.total}` : "🏷️ AI phân loại chủ đề"}
          </button>
        )}
        </div>
      </div>

      {/* ===== HÀNG 2: THANH NHẬP TỪ ===== */}
      <div style={{ background:"white", padding:"8px 16px", display:"flex", alignItems:"center", gap:"8px", flexShrink:0, borderBottom:"1px solid #e0e0e0", boxShadow:"0 1px 4px rgba(0,0,0,0.06)", overflow:"hidden", minWidth:0 }}>
        <form onSubmit={handleAddNew} style={{ display:"flex", gap:"8px", flex:1 }} noValidate>
          <input
            type="text" value={newWord} onChange={(e) => setNewWord(e.target.value)} disabled={isAdding}
            placeholder={activeTab === "grammar" ? "Nhập cấu trúc ngữ pháp (cách nhau bằng dấu phẩy)..." : "Nhập nhiều từ cách nhau bằng dấu phẩy (,)..."}
            style={{ flex:1, padding:"8px 14px", borderRadius:"10px", border:`1.5px solid ${tabColor}50`, outline:"none", fontSize:"14px", textTransform: activeTab === "grammar" ? "none" : "lowercase", fontFamily:"inherit" }}
            autoComplete="off" autoCorrect="off" spellCheck="false"
          />
          <button type="submit" disabled={!newWord.trim() || isAdding} style={{ padding:"8px 20px", backgroundColor: newWord.trim() ? (isAdding ? "#9e9e9e" : tabColor) : "#e0e0e0", color:"white", border:"none", borderRadius:"10px", fontWeight:"bold", cursor: newWord.trim() && !isAdding ? "pointer":"not-allowed", fontSize:"14px", fontFamily:"inherit", whiteSpace:"nowrap" }}>
            {isAdding ? "🤖 ..." : "➕ Thêm"}
          </button>
        </form>
                <button onClick={() => { playSound("click"); setShowJsonModal(true); setJsonModalStep(1); setJsonWordsInput(""); setJsonPasteInput(""); setJsonSaveStatus(""); }}
          style={{ padding:"8px 14px", background:"#e8f5e9", color:"#2e7d32", border:"1px dashed #4CAF50", borderRadius:"10px", fontWeight:"bold", cursor:"pointer", fontSize:"13px", fontFamily:"inherit", whiteSpace:"nowrap" }}>
          📋 Nhập AI ngoài
        </button>
        
        {/* ===== THÊM NÚT NÀY ===== */}
        {activeTab === "grammar" && (
          <button 
            onClick={() => { playSound("click"); setShowToeicJsonModal(true); setToeicJsonInput(""); setToeicJsonSaveStatus(""); }}
            style={{ padding:"8px 14px", background:"#fff3e0", color:"#e65100", border:"1px dashed #FF9800", borderRadius:"10px", fontWeight:"bold", cursor:"pointer", fontSize:"13px", fontFamily:"inherit", whiteSpace:"nowrap" }}
          >
            📝 Nhập câu TOEIC
          </button>
        )}
        {/* ===== KẾT THÚC THÊM ===== */}
        
        {activeTab === "grammar" && (
          <label style={{ padding:"8px 14px", background:"#e3f2fd", color:"#1565c0", border:"1px dashed #90caf9", borderRadius:"10px", fontWeight:"bold", cursor:"pointer", fontSize:"13px", whiteSpace:"nowrap" }}>
            📄 Upload .docx
            <input type="file" accept=".docx" style={{ display:"none" }} onChange={(e) => { const f=e.target.files[0]; if(f && onUploadGrammarFile){ onUploadGrammarFile(f); e.target.value=""; } }} />
          </label>
        )}
      </div>

      {/* ===== HÀNG 2.5: DANH SÁCH FILE NGỮ PHÁP (CHỈ HIỆN KHI TAB GRAMMAR) ===== */}
      {activeTab === "grammar" && customGrammarNotes.length > 0 && (
        <GrammarNotesPanel notes={customGrammarNotes} currentUser={currentUser} onRefreshNotes={onRefreshNotes} />
      )}

      {/* ===== HÀNG 3: 3 CỘT TỪ VỰNG ===== */}
      <div style={{ flex:1, display:"grid", gridTemplateColumns:"1fr 1fr 1fr", overflow:"hidden", minHeight:0 }}>

        {/* CỘT 1: Ô VÀNG */}
        <div style={{ display:"flex", flexDirection:"column", overflow:"hidden", borderRight:"2px solid #ffe0b2" }}>
          <div style={{ background:"linear-gradient(135deg,#ff6f00,#ffa000)", padding:"10px 14px", display:"flex", alignItems:"center", gap:"8px", flexShrink:0 }}>
            <span style={{ fontSize:"16px" }}>🔖</span>
            <span style={{ color:"white", fontWeight:"900", fontSize:"13px" }}>
              {activeTab === "grammar" ? "Cấu trúc đã lưu" : "Đang học / Khó nhớ"}
            </span>
            <div style={{ marginLeft:"auto", display:"flex", alignItems:"center", gap:"6px" }}>
              {selectedListType === "savedWords" && selectedToDelete.size > 0 ? (
                <>
                  <span style={{ fontSize:"11px", color:"white", whiteSpace:"nowrap" }}>{selectedToDelete.size} đã chọn</span>
                  <button title="Xóa vĩnh viễn" onClick={() => {
                      if (!window.confirm(`Xóa vĩnh viễn ${selectedToDelete.size} từ đã chọn?`)) return;
                      onRemoveManyWords(activeTab, "savedWords", [...selectedToDelete]);
                      setSelectedToDelete(new Set()); setSelectedListType(null);
                    }} style={{ width:"26px", height:"26px", borderRadius:"50%", backgroundColor:"#f44336", color:"white", border:"1px solid white", fontSize:"13px", cursor:"pointer" }}>❌</button>
                </>
              ) : (
                <span style={{ background:"rgba(255,255,255,0.25)", color:"white", borderRadius:"20px", padding:"2px 10px", fontSize:"12px", fontWeight:"bold" }}>{(stats.savedWords||[]).length}</span>
              )}
            </div>
          </div>
<<<<<<< HEAD
          {/* 🔍 Ô TÌM KIẾM + LỌC THEO CHỦ ĐỀ CHO Ô VÀNG (giống ô xanh) */}
          <div style={{ padding: "8px 12px 4px 12px", flexShrink: 0, display: "flex", gap: "6px" }}>
            <div style={{ flex: 1, position: "relative" }}>
              <input
                type="text"
                value={yellowSearchTerm}
                onChange={(e) => setYellowSearchTerm(e.target.value)}
                placeholder="🔍 Tìm từ đang học..."
                style={{ width:"100%", padding:"8px 30px 8px 10px", borderRadius:"8px", border:"1px solid #ffe0b2", fontSize:"13px", boxSizing:"border-box", outline:"none", backgroundColor:"#fff8f0", color:"#e65100" }}
              />
              {yellowSearchTerm && (
                <button
                  onClick={() => setYellowSearchTerm("")}
                  title="Xóa tìm kiếm"
                  style={{ position:"absolute", right:"18px", top:"50%", transform:"translateY(-50%)", width:"20px", height:"20px", borderRadius:"50%", border:"none", backgroundColor:"#ffe0b2", color:"#e65100", fontSize:"12px", fontWeight:"bold", cursor:"pointer", display:"flex", alignItems:"center", justifyContent:"center", padding:0 }}
                >×</button>
              )}
            </div>
            <button
              onClick={() => {
                setYellowViewMode(prev => prev === "topics" ? "list" : "topics");
                setActiveYellowTopic(null);
                setYellowSearchTerm("");
              }}
              title="Lọc theo chủ đề"
              style={{ flexShrink:0, padding:"0 12px", borderRadius:"8px", border: yellowViewMode === "topics" ? "1px solid #fb8c00" : "1px solid #ffe0b2", backgroundColor: yellowViewMode === "topics" ? "#fb8c00" : "#fff3e0", color: yellowViewMode === "topics" ? "white" : "#e65100", fontSize:"12px", fontWeight:"bold", cursor:"pointer", whiteSpace:"nowrap" }}
            >🏷️ Chủ đề</button>
          </div>
          <div style={{ flex:1, overflowY:"auto", padding:"6px 12px 10px 12px", display:"flex", flexDirection:"column", gap:"6px", scrollbarWidth:"none", msOverflowStyle:"none" }}>
          {yellowViewMode === "topics" ? (() => {
            const normKey = (w) => (w || "").toLowerCase().replace(/\s*\(.*?\)\s*/g, "").trim();
            const addedDict = globalStats[activeTab]?.addedWordsObj || [];
            const getTopicOf = (word) => {
              // Chuan hoa moi nhan (ke ca nhan tu do cu) ve dung 10 chu de TOEIC chuan
              if (typeof word === "object" && word !== null && word.topic) return resolveTopicLabel(word.topic, word);
              const key = normKey(getWordStr(word));
              const found = addedDict.find(w => normKey(w.word) === key && w.topic);
              if (found?.topic) return resolveTopicLabel(found.topic, found);
              return resolveTopicLabel("", word);
            };
            const groups = {};
            (stats.savedWords || []).forEach(w => {
              const t = getTopicOf(w) || "Chưa phân loại";
              if (!groups[t]) groups[t] = [];
              groups[t].push(w);
            });
            if (activeYellowTopic) {
              return (
                <>
                  <button onClick={() => setActiveYellowTopic(null)}
                    style={{ alignSelf:"flex-start", marginBottom:"4px", padding:"6px 12px", borderRadius:"8px", border:"none", background:"#ffe0b2", color:"#e65100", fontWeight:"bold", cursor:"pointer", fontSize:"12px" }}>
                    ← Quay lại danh sách chủ đề
                  </button>
                  {renderTags(groups[activeYellowTopic] || [], "#FF9800", "#fff3e0", "savedWords", null, true)}
                </>
              );
            }
            const entries = Object.entries(groups).sort((a, b) => b[1].length - a[1].length);
            if (entries.length === 0) {
              return <p style={{ color:"#aaa", fontSize:"14px", fontStyle:"italic", margin:0 }}>Chưa có từ nào.</p>;
            }
            return entries.map(([topic, words]) => (
              <button key={topic} onClick={() => setActiveYellowTopic(topic)}
                style={{ display:"flex", justifyContent:"space-between", alignItems:"center", padding:"10px 14px", borderRadius:"10px", border:"1px solid #ffcc80", backgroundColor:"#fff3e0", color:"#e65100", fontWeight:"bold", cursor:"pointer", fontSize:"14px" }}>
                <span>🏷️ {topic}</span>
                <span style={{ background:"#fb8c00", color:"white", borderRadius:"20px", padding:"2px 10px", fontSize:"12px" }}>{words.length}</span>
              </button>
            ));
          })() : (() => {
            const term = yellowSearchTerm.trim().toLowerCase();
            const filteredSaved = term
              ? (stats.savedWords || []).filter(w => getWordStr(w).toLowerCase().includes(term))
              : (stats.savedWords || []);
            if (term && filteredSaved.length === 0) {
              return <p style={{ color:"#aaa", fontSize:"14px", fontStyle:"italic", margin:0 }}>Không tìm thấy từ nào khớp "{yellowSearchTerm}".</p>;
            }
            return renderTags(filteredSaved, "#FF9800", "#fff3e0", "savedWords", null, true);
          })()}
=======
          <div style={{ flex:1, overflowY:"auto", padding:"10px 12px", display:"flex", flexDirection:"column", gap:"6px", scrollbarWidth:"none", msOverflowStyle:"none" }}>
            {renderTags(stats.savedWords, "#FF9800", "#fff3e0", "savedWords", null, true)}
>>>>>>> db61ebddcc0367505d9b208cf01cdd45017a13e1
          </div>
        </div>

        {/* CỘT 2: Ô ĐỎ */}
        <div style={{ display:"flex", flexDirection:"column", overflow:"hidden", borderRight:"2px solid #ffcdd2" }}>
          <div style={{ background:"linear-gradient(135deg,#c62828,#e53935)", padding:"10px 14px", display:"flex", alignItems:"center", gap:"8px", flexShrink:0 }}>
            <span style={{ fontSize:"16px" }}>❌</span>
            <span style={{ color:"white", fontWeight:"900", fontSize:"13px" }}>Làm sai / Cần khắc phục</span>
            <div style={{ marginLeft:"auto", display:"flex", alignItems:"center", gap:"6px" }}>
              {selectedListType === "wrongWords" && selectedToDelete.size > 0 ? (
                <>
                  <span style={{ fontSize:"11px", color:"white", whiteSpace:"nowrap" }}>{selectedToDelete.size} đã chọn</span>
                  <button title="Chuyển lên Ô Vàng" onClick={() => {
                      if (!window.confirm(`Đánh dấu ${selectedToDelete.size} từ là ĐÃ THUỘC?`)) return;
                      onMoveManyWords(activeTab, "wrongWords", "savedWords", [...selectedToDelete]);
                      setSelectedToDelete(new Set()); setSelectedListType(null);
                    }} style={{ width:"26px", height:"26px", borderRadius:"50%", backgroundColor:"#4CAF50", color:"white", border:"1px solid white", fontSize:"13px", cursor:"pointer" }}>✅</button>
                  <button title="Xóa vĩnh viễn" onClick={() => {
                      if (!window.confirm(`Xóa vĩnh viễn ${selectedToDelete.size} từ đã chọn?`)) return;
                      onRemoveManyWords(activeTab, "wrongWords", [...selectedToDelete]);
                      setSelectedToDelete(new Set()); setSelectedListType(null);
                    }} style={{ width:"26px", height:"26px", borderRadius:"50%", backgroundColor:"#f44336", color:"white", border:"1px solid white", fontSize:"13px", cursor:"pointer" }}>❌</button>
                </>
              ) : (
                <span style={{ background:"rgba(255,255,255,0.25)", color:"white", borderRadius:"20px", padding:"2px 10px", fontSize:"12px", fontWeight:"bold" }}>{(stats.wrongWords||[]).length}</span>
              )}
            </div>
          </div>
          <div style={{ flex:1, overflowY:"auto", padding:"10px 12px", display:"flex", flexDirection:"column", gap:"6px", scrollbarWidth:"none", msOverflowStyle:"none" }}>
            {renderTags(stats.wrongWords, "#F44336", "#ffebee", "wrongWords", null, true)}
          </div>
        </div>

        {/* CỘT 3: Ô XANH */}
        <div style={{ display:"flex", flexDirection:"column", overflow:"hidden" }}>
          <div style={{ background:"linear-gradient(135deg,#2e7d32,#43a047)", padding:"10px 14px", display:"flex", alignItems:"center", gap:"8px", flexShrink:0 }}>
            <span style={{ fontSize:"16px" }}>✅</span>
            <span style={{ color:"white", fontWeight:"900", fontSize:"13px" }}>Đã thuộc / Ôn ở Lv Cao</span>
            <div style={{ marginLeft:"auto", display:"flex", alignItems:"center", gap:"6px" }}>
              {selectedListType === "masteredWords" && selectedToDelete.size > 0 ? (
                <>
                  <span style={{ fontSize:"11px", color:"white", whiteSpace:"nowrap" }}>{selectedToDelete.size} đã chọn</span>
                  <button title="Xóa vĩnh viễn" onClick={() => {
                      if (!window.confirm(`Xóa vĩnh viễn ${selectedToDelete.size} từ đã chọn?`)) return;
                      onRemoveManyWords(activeTab, "masteredWords", [...selectedToDelete]);
                      setSelectedToDelete(new Set()); setSelectedListType(null);
                    }} style={{ width:"26px", height:"26px", borderRadius:"50%", backgroundColor:"#f44336", color:"white", border:"1px solid white", fontSize:"13px", cursor:"pointer" }}>❌</button>
                </>
              ) : (
                <span style={{ background:"rgba(255,255,255,0.25)", color:"white", borderRadius:"20px", padding:"2px 10px", fontSize:"12px", fontWeight:"bold" }}>{(stats.masteredWords||[]).length}</span>
              )}
            </div>
          </div>
          {/* 🔍 Ô TÌM KIẾM RIÊNG CHO Ô XANH */}
          <div style={{ padding: "8px 12px 4px 12px", flexShrink: 0, display: "flex", gap: "6px" }}>
            <div style={{ flex: 1, position: "relative" }}>
              <input
                type="text"
                value={greenSearchTerm}
                onChange={(e) => setGreenSearchTerm(e.target.value)}
                placeholder="🔍 Tìm từ đã thuộc..."
                style={{ width:"100%", padding:"8px 30px 8px 10px", borderRadius:"8px", border:"1px solid #c8e6c9", fontSize:"13px", boxSizing:"border-box", outline:"none", backgroundColor:"#f1f8f1", color:"#2e7d32" }}
              />
              {greenSearchTerm && (
                <button
                  onClick={() => setGreenSearchTerm("")}
                  title="Xóa tìm kiếm"
                  style={{ position:"absolute", right:"18px", top:"50%", transform:"translateY(-50%)", width:"20px", height:"20px", borderRadius:"50%", border:"none", backgroundColor:"#c8e6c9", color:"#2e7d32", fontSize:"12px", fontWeight:"bold", cursor:"pointer", display:"flex", alignItems:"center", justifyContent:"center", padding:0 }}
                >×</button>
              )}
            </div>
            <button
              onClick={() => {
                setGreenViewMode(prev => prev === "topics" ? "list" : "topics");
                setActiveGreenTopic(null);
                setGreenSearchTerm("");
              }}
              title="Lọc theo chủ đề"
              style={{ flexShrink:0, padding:"0 12px", borderRadius:"8px", border: greenViewMode === "topics" ? "1px solid #2e7d32" : "1px solid #c8e6c9", backgroundColor: greenViewMode === "topics" ? "#2e7d32" : "#f1f8f1", color: greenViewMode === "topics" ? "white" : "#2e7d32", fontSize:"12px", fontWeight:"bold", cursor:"pointer", whiteSpace:"nowrap" }}
            >🏷️ Chủ đề</button>
          </div>
          <div style={{ flex:1, overflowY:"auto", padding:"6px 12px 10px 12px", display:"flex", flexDirection:"column", gap:"6px", scrollbarWidth:"none", msOverflowStyle:"none" }}>
          {greenViewMode === "topics" ? (() => {
            // Chuẩn hóa từ để tra topic khớp cả khi có/không có "(adv)/(n)..."
            const normKey = (w) => (w || "").toLowerCase().replace(/\s*\(.*?\)\s*/g, "").trim();
            const addedDict = globalStats[activeTab]?.addedWordsObj || [];
            const getTopicOf = (word) => {
<<<<<<< HEAD
              // Chuan hoa moi nhan (ke ca nhan tu do cu) ve dung 10 chu de TOEIC chuan
              if (typeof word === "object" && word !== null && word.topic) return resolveTopicLabel(word.topic, word);
              const key = normKey(getWordStr(word));
              const found = addedDict.find(w => normKey(w.word) === key && w.topic);
              if (found?.topic) return resolveTopicLabel(found.topic, found);
              return resolveTopicLabel("", word);
=======
              if (typeof word === "object" && word !== null && word.topic) return word.topic;
              const key = normKey(getWordStr(word));
              const found = addedDict.find(w => normKey(w.word) === key && w.topic);
              return found?.topic || "";
>>>>>>> db61ebddcc0367505d9b208cf01cdd45017a13e1
            };

            // Gom nhóm theo chủ đề
            const groups = {};
            (stats.masteredWords || []).forEach(w => {
              const t = getTopicOf(w) || "Chưa phân loại";
              if (!groups[t]) groups[t] = [];
              groups[t].push(w);
            });

            // ĐANG XEM 1 CHỦ ĐỀ CỤ THỂ → hiện danh sách từ của chủ đề đó (như 1 cửa sổ mini)
            if (activeGreenTopic) {
              return (
                <>
                  <button onClick={() => setActiveGreenTopic(null)}
                    style={{ alignSelf:"flex-start", marginBottom:"4px", padding:"6px 12px", borderRadius:"8px", border:"none", background:"#c8e6c9", color:"#2e7d32", fontWeight:"bold", cursor:"pointer", fontSize:"12px" }}>
                    ← Quay lại danh sách chủ đề
                  </button>
                  {renderTags(groups[activeGreenTopic] || [], "#4CAF50", "#e8f5e9", "masteredWords", null, true)}
                </>
              );
            }

            // CHƯA CHỌN CHỦ ĐỀ → hiện danh sách các chủ đề kèm số từ
            const entries = Object.entries(groups).sort((a, b) => b[1].length - a[1].length);
            if (entries.length === 0) {
              return <p style={{ color:"#aaa", fontSize:"14px", fontStyle:"italic", margin:0 }}>Chưa có từ nào.</p>;
            }
            return entries.map(([topic, words]) => (
              <button key={topic} onClick={() => setActiveGreenTopic(topic)}
                style={{ display:"flex", justifyContent:"space-between", alignItems:"center", padding:"10px 14px", borderRadius:"10px", border:"1px solid #a5d6a7", backgroundColor:"#e8f5e9", color:"#2e7d32", fontWeight:"bold", cursor:"pointer", fontSize:"14px" }}>
                <span>🏷️ {topic}</span>
                <span style={{ background:"#4CAF50", color:"white", borderRadius:"20px", padding:"2px 10px", fontSize:"12px" }}>{words.length}</span>
              </button>
            ));
          })() : (() => {
            // CHẾ ĐỘ CŨ: danh sách thường + tìm kiếm
            const term = greenSearchTerm.trim().toLowerCase();
            const filteredMastered = term
              ? (stats.masteredWords || []).filter(w => getWordStr(w).toLowerCase().includes(term))
              : (stats.masteredWords || []);
            if (term && filteredMastered.length === 0) {
              return <p style={{ color:"#aaa", fontSize:"14px", fontStyle:"italic", margin:0 }}>Không tìm thấy từ nào khớp "{greenSearchTerm}".</p>;
            }
            return renderTags(filteredMastered, "#4CAF50", "#e8f5e9", "masteredWords", null, true);
          })()}
        </div>
        </div>
      </div>

      {/* ===== MODAL JSON 3 BƯỚC ===== */}
      {showJsonModal && (
        <div onClick={() => setShowJsonModal(false)} style={{ position:"fixed", top:0, left:0, width:"100%", height:"100%", backgroundColor:"rgba(0,0,0,0.6)", zIndex:1200, display:"flex", justifyContent:"center", alignItems:"center", padding:"16px", boxSizing:"border-box" }}>
          <div onClick={e => e.stopPropagation()} style={{ backgroundColor:"white", width:"100%", maxWidth:"440px", borderRadius:"16px", padding:"22px", animation:"popIn 0.3s", boxShadow:"0 10px 30px rgba(0,0,0,0.3)", maxHeight:"90vh", overflowY:"auto" }}>
            <h3 style={{ margin:"0 0 6px 0", color:"#2c3e50" }}>📋 Nhập từ bằng AI ngoài</h3>
            <p style={{ margin:"0 0 14px 0", fontSize:"13px", color:"#888" }}>Dùng khi API key hết quota</p>
            <div style={{ display:"flex", gap:"6px", marginBottom:"18px" }}>
              {[1,2,3].map(s => <div key={s} style={{ flex:1, height:"4px", borderRadius:"2px", backgroundColor: jsonModalStep>=s ? "#4CAF50":"#e0e0e0", transition:"0.3s" }} />)}
            </div>
            {jsonModalStep === 1 && (<>
              <p style={{ fontWeight:"bold", color:"#333", marginBottom:"8px" }}>Bước 1: Nhập danh sách từ</p>
              <textarea value={jsonWordsInput} onChange={e => setJsonWordsInput(e.target.value)} placeholder={"apply, absorb, accurate, achieve"} rows={4} style={{ width:"100%", padding:"10px", borderRadius:"8px", border:"1px solid #ccc", fontSize:"15px", boxSizing:"border-box", resize:"vertical", outline:"none", fontFamily:"inherit" }} />
              <button disabled={!jsonWordsInput.trim()} onClick={() => { playSound("click"); setJsonModalStep(2); }} style={{ width:"100%", marginTop:"12px", padding:"12px", backgroundColor: jsonWordsInput.trim()?"#4CAF50":"#ccc", color:"white", border:"none", borderRadius:"8px", fontWeight:"bold", cursor: jsonWordsInput.trim()?"pointer":"not-allowed" }}>Tiếp theo →</button>
            </>)}
            {jsonModalStep === 2 && (<>
              <p style={{ fontWeight:"bold", color:"#333", marginBottom:"8px" }}>Bước 2: Copy prompt → paste vào AI</p>
              <textarea readOnly value={getPromptForWords(jsonWordsInput.trim(), activeTab)} rows={8} style={{ width:"100%", padding:"10px", borderRadius:"8px", border:"1px solid #90caf9", fontSize:"13px", boxSizing:"border-box", backgroundColor:"#f0f8ff", fontFamily:"monospace", resize:"none", outline:"none", color:"#1565c0" }} />
              <button onClick={() => { navigator.clipboard.writeText(getPromptForWords(jsonWordsInput.trim(), activeTab)); playSound("click"); alert("✅ Đã copy! Mở ChatGPT/Gemini/Claude → paste → gửi → copy JSON về."); }} style={{ width:"100%", marginTop:"10px", padding:"12px", backgroundColor:"#2196F3", color:"white", border:"none", borderRadius:"8px", fontWeight:"bold", cursor:"pointer" }}>📋 Copy Prompt</button>
              <div style={{ display:"flex", gap:"8px", marginTop:"8px" }}>
                <button onClick={() => setJsonModalStep(1)} style={{ flex:1, padding:"10px", backgroundColor:"#e0e0e0", color:"#333", border:"none", borderRadius:"8px", fontWeight:"bold", cursor:"pointer" }}>← Quay lại</button>
                <button onClick={() => { playSound("click"); setJsonModalStep(3); }} style={{ flex:2, padding:"10px", backgroundColor:"#FF9800", color:"white", border:"none", borderRadius:"8px", fontWeight:"bold", cursor:"pointer" }}>Đã có JSON →</button>
              </div>
            </>)}
            {jsonModalStep === 3 && (<>
              <p style={{ fontWeight:"bold", color:"#333", marginBottom:"8px" }}>Bước 3: Paste JSON từ AI vào đây</p>
              <textarea value={jsonPasteInput} onChange={e => { setJsonPasteInput(e.target.value); setJsonSaveStatus(""); }} placeholder={'[\n  {"word": "apply (v)", "meaning": "áp dụng", ...}\n]'} rows={8} style={{ width:"100%", padding:"10px", borderRadius:"8px", border:"1px solid #ccc", fontSize:"13px", boxSizing:"border-box", fontFamily:"monospace", resize:"vertical", outline:"none" }} />
              {jsonSaveStatus && <p style={{ margin:"8px 0 0 0", fontWeight:"bold", color: jsonSaveStatus.startsWith("✅")?"#4CAF50":"#f44336" }}>{jsonSaveStatus}</p>}
              <div style={{ display:"flex", gap:"8px", marginTop:"10px" }}>
                <button onClick={() => setJsonModalStep(2)} style={{ flex:1, padding:"10px", backgroundColor:"#e0e0e0", color:"#333", border:"none", borderRadius:"8px", fontWeight:"bold", cursor:"pointer" }}>← Quay lại</button>
                <button disabled={!jsonPasteInput.trim()} onClick={handleSaveJson} style={{ flex:2, padding:"10px", backgroundColor: jsonPasteInput.trim()?"#4CAF50":"#ccc", color:"white", border:"none", borderRadius:"8px", fontWeight:"bold", cursor: jsonPasteInput.trim()?"pointer":"not-allowed" }}>💾 Lưu vào Sổ Tay</button>
              </div>
            </>)}
            <button onClick={() => setShowJsonModal(false)} style={{ width:"100%", marginTop:"12px", padding:"10px", backgroundColor:"#f5f5f5", color:"#666", border:"none", borderRadius:"8px", cursor:"pointer", fontWeight:"bold" }}>✕ Đóng</button>
          </div>
        </div>
      )}

      {showExternalReloadModal && (
        <div onClick={() => setShowExternalReloadModal(false)} style={{ position:"fixed", inset:0, backgroundColor:"rgba(0,0,0,0.65)", zIndex:1450, display:"flex", justifyContent:"center", alignItems:"center", padding:"16px", boxSizing:"border-box" }}>
          <div onClick={e => e.stopPropagation()} style={{ backgroundColor:"white", width:"100%", maxWidth:"680px", borderRadius:"16px", padding:"22px", boxShadow:"0 10px 30px rgba(0,0,0,0.3)", maxHeight:"90vh", overflowY:"auto" }}>
            <h3 style={{ margin:"0 0 6px", color:"#1565c0" }}>🔄 Reload nghĩa + topic bằng AI ngoài</h3>
            <p style={{ margin:"0 0 14px", color:"#666", fontSize:"13px" }}>
              Chỉ gồm các từ thiếu nghĩa hoặc topic trong ô vàng và ô xanh. Kết quả sẽ được lưu lại đúng ô hiện tại.
            </p>
            <button onClick={() => { navigator.clipboard.writeText(externalReloadPrompt); setExternalReloadStatus("✅ Đã copy prompt. Hãy gửi prompt cho ChatGPT/Gemini/Claude rồi copy JSON trả về."); }} style={{ width:"100%", marginTop:"8px", padding:"10px", border:"none", borderRadius:"8px", background:"#2196F3", color:"white", fontWeight:"bold", cursor:"pointer" }}>
              📋 Copy prompt
            </button>
            <textarea value={externalReloadInput} onChange={e => setExternalReloadInput(e.target.value)} rows={10} placeholder={'Paste mảng JSON từ AI vào đây...'} style={{ width:"100%", marginTop:"14px", padding:"10px", border:"1px solid #ccc", borderRadius:"8px", boxSizing:"border-box", resize:"vertical", fontFamily:"monospace", fontSize:"12px" }} />
            {externalReloadStatus && <p style={{ margin:"8px 0 0", color:externalReloadStatus.startsWith("✅") ? "#2e7d32" : "#d32f2f", fontWeight:"bold", fontSize:"13px" }}>{externalReloadStatus}</p>}
            <div style={{ display:"flex", gap:"8px", marginTop:"12px" }}>
              <button disabled={!externalReloadInput.trim()} onClick={async () => {
                try {
                  const raw = externalReloadInput.trim().replace(/```json/gi, "").replace(/```/g, "").trim();
                  const match = raw.match(/\[[\s\S]*\]/);
                  if (!match) throw new Error("Không tìm thấy mảng JSON hợp lệ.");
                  const parsed = JSON.parse(match[0]);
                  if (!Array.isArray(parsed) || parsed.length === 0) throw new Error("Mảng JSON đang rỗng.");
                  const normalizeW = value => (typeof value === "string" ? value : (value?.word || "")).toLowerCase().replace(/\s*\(.*?\)\s*/g, "").trim();
                  const validItems = parsed.filter(item => item && typeof item === "object" && normalizeW(item));
                  if (validItems.length !== parsed.length) throw new Error("Mỗi phần tử phải là object có trường word.");
                  const updatedObjs = [...(globalStats[activeTab]?.addedWordsObj || [])];
                  validItems.forEach(item => {
                    const index = updatedObjs.findIndex(existing => normalizeW(existing) === normalizeW(item));
                    if (index === -1) updatedObjs.push(item);
                    else updatedObjs[index] = { ...updatedObjs[index], ...item };
                  });
                  if (!onUpdateWordObjs) throw new Error("Không thể lưu mà không làm thay đổi vị trí từ.");
                  await onUpdateWordObjs(activeTab, updatedObjs);
                  setExternalReloadStatus(`✅ Đã lưu ${validItems.length} từ. Các từ vẫn ở nguyên ô vàng/ô xanh.`);
                  setTimeout(() => { setShowExternalReloadModal(false); setExternalReloadInput(""); setExternalReloadStatus(""); }, 1200);
                } catch (error) {
                  setExternalReloadStatus(`❌ ${error.message}`);
                }
              }} style={{ flex:1, padding:"11px", border:"none", borderRadius:"8px", background:externalReloadInput.trim() ? "#4CAF50" : "#ccc", color:"white", fontWeight:"bold", cursor:externalReloadInput.trim() ? "pointer" : "not-allowed" }}>
                💾 Lưu JSON
              </button>
              <button onClick={() => setShowExternalReloadModal(false)} style={{ flex:1, padding:"11px", border:"none", borderRadius:"8px", background:"#e0e0e0", color:"#333", fontWeight:"bold", cursor:"pointer" }}>Đóng</button>
            </div>
          </div>
        </div>
      )}

      {/* 1. OVERLAY MODAL: XEM TẤT CẢ (CÓ THANH CUỘN) - ĐÃ FIX REALTIME */}
      {viewAllModal && (
        <div onClick={() => { playSound("click"); setSelectedToDelete(new Set()); setViewAllModal(null); }} style={{ position: "fixed", top: 0, left: 0, width: "100%", height: "100%", backgroundColor: "rgba(0,0,0,0.6)", zIndex: 1000, display: "flex", justifyContent: "center", alignItems: "center", padding: "20px", boxSizing: "border-box", cursor: "pointer" }}>
            <div onClick={(e) => e.stopPropagation()} style={{ backgroundColor: "white", width: "100%", maxWidth: "400px", borderRadius: "15px", padding: "20px", maxHeight: "80vh", display: "flex", flexDirection: "column", animation: "popIn 0.3s", boxShadow: "0 10px 30px rgba(0,0,0,0.2)", cursor: "default" }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", borderBottom: "1px solid #eee", paddingBottom: "10px", marginBottom: "10px" }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", borderBottom: "1px solid #eee", paddingBottom: "10px", marginBottom: "8px", width: "100%" }}>
                    <h3 style={{ color: viewAllModal.color, margin: 0 }}>
                        {viewAllModal.title} ({(globalStats[activeTab][viewAllModal.listType] || []).length})
                    </h3>
                    <div style={{ minWidth: "80px", display: "flex", justifyContent: "flex-end" }}>
                    {selectedToDelete.size > 0 && (
                    <div style={{ display: "flex", gap: "6px", alignItems: "center" }}>
                        <span style={{ fontSize: "12px", color: "#999", whiteSpace: "nowrap" }}>{selectedToDelete.size} từ</span>
                        {viewAllModal.listType !== "masteredWords" && (
                            <button
                                title="Chuyển lên Ô Vàng"
                                onClick={() => {
                                    if (!window.confirm(`Đánh dấu ${selectedToDelete.size} từ là ĐÃ THUỘC?`)) return;
                                    onMoveManyWords(activeTab, viewAllModal.listType, "savedWords", [...selectedToDelete]);
                                    setSelectedToDelete(new Set());
                                }}
                                style={{ width: "34px", height: "34px", borderRadius: "50%", backgroundColor: "#4CAF50", color: "white", border: "none", fontSize: "16px", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 2px 6px rgba(76,175,80,0.4)", flexShrink: 0 }}
                            >✅</button>
                        )}
                        <button
                            title="Xóa vĩnh viễn"
                            onClick={() => {
                                if (!window.confirm(`Xóa vĩnh viễn ${selectedToDelete.size} từ đã chọn?`)) return;
                                onRemoveManyWords(activeTab, viewAllModal.listType, [...selectedToDelete]);
                                setSelectedToDelete(new Set());
                            }}
                            style={{ width: "34px", height: "34px", borderRadius: "50%", backgroundColor: "#f44336", color: "white", border: "none", fontSize: "16px", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 2px 6px rgba(244,67,54,0.4)", flexShrink: 0 }}
                        >❌</button>
                    </div>
                )}
                </div>
              </div>
              {/* {selectedToDelete.size === 0 && <p style={{ fontSize: "12px", color: "#aaa", margin: "0 0 8px 0" }}>💡 Giữ Ctrl + click để chọn nhiều từ xóa cùng lúc</p>} */}
              </div>
              {selectedToDelete.size === 0 && <p style={{ fontSize: "12px", color: "#aaa", margin: "0 0 10px 0" }}>💡 PC: Giữ Ctrl + click · Mobile: Nhấn giữ để chọn nhiều từ</p>}
                <div style={{ overflowY: "auto", overflowX: "hidden", flex: 1, padding: "10px 0", paddingRight: "4px" }}>                   {renderTags(globalStats[activeTab][viewAllModal.listType] || [], viewAllModal.color, viewAllModal.bgColor, viewAllModal.listType, null, true)}
                </div>
                <button onClick={() => { playSound("click"); setSelectedToDelete(new Set()); setViewAllModal(null); }} style={{ width: "100%", padding: "12px", marginTop: "15px", fontSize: "16px", backgroundColor: "#e0e0e0", color: "#333", borderRadius: "8px", border: "none", cursor: "pointer", fontWeight: "bold" }}>Đóng</button>
            </div>
        </div>
      )}

      {/* 2. OVERLAY MODAL: XEM CHI TIẾT TỪ & CẬP NHẬT/SỬA HÈN */}
     {wordDetailModal && (() => {
        const currentList = ([...(globalStats[activeTab]?.[wordDetailModal.listType] || [])]).sort((a, b) => {
            const wa = (typeof a === 'string' ? a : a.word).toLowerCase();
            const wb = (typeof b === 'string' ? b : b.word).toLowerCase();
            return wa.localeCompare(wb);
        }); 
        const currentIdx = currentList.findIndex(w => (typeof w === "string" ? w : w.word).toLowerCase() === wordDetailModal.wordStr.toLowerCase());
        const goTo = (offset) => {
          const total = currentList.length;
          const newIdx = (currentIdx + offset + total) % total; // vòng lặp
          const newWord = typeof currentList[newIdx] === "string" ? currentList[newIdx] : currentList[newIdx].word;
          openDetail(newWord, wordDetailModal.listType);
        };

        return (
        <div onClick={closeDetailModal} style={{ position: "fixed", top: 0, left: 0, width: "100%", height: "100%", backgroundColor: "rgba(0,0,0,0.7)", zIndex: 1100, display: "flex", justifyContent: "center", alignItems: "center", padding: "20px", boxSizing: "border-box", cursor: "pointer" }}>
            <div style={{ width: "100%", maxWidth: "430px" }} onClick={(e) => e.stopPropagation()}>

            <div style={{ backgroundColor: "white", borderRadius: "16px", padding: "22px 25px 25px", textAlign: "center", animation: "popIn 0.3s", boxShadow: "0 10px 30px rgba(0,0,0,0.3)", cursor: "default", height: "480px", display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "14px" }}>
                    <button onClick={() => goTo(-1)} disabled={currentIdx <= 0} style={{
                        width: "34px", height: "34px", borderRadius: "50%", border: "none",
                        backgroundColor: currentIdx <= 0 ? "#f5f5f5" : "#e3f2fd",
                        color: currentIdx <= 0 ? "#ccc" : "#1565c0",
                        fontSize: "20px", cursor: currentIdx <= 0 ? "not-allowed" : "pointer",
                        display: "flex", alignItems: "center", justifyContent: "center",
                        boxShadow: currentIdx <= 0 ? "none" : "0 2px 8px rgba(33,150,243,0.25)",
                        transition: "all 0.2s", flexShrink: 0
                    }}>‹</button>

                    {currentIdx >= 0 && (
                        <div style={{ display: "flex", alignItems: "center", gap: "5px" }}>
                            {Array.from({length: Math.min(currentList.length, 7)}, (_, i) => {
                                const offset = Math.max(0, Math.min(currentIdx - 3, currentList.length - 7));
                                const realIdx = i + offset;
                                return (
                                    <div key={realIdx} style={{
                                        width: realIdx === currentIdx ? "18px" : "6px",
                                        height: "6px", borderRadius: "3px",
                                        backgroundColor: realIdx === currentIdx ? "#2196F3" : "#ddd",
                                        transition: "all 0.3s", flexShrink: 0
                                    }} />
                                );
                            })}
                            <span style={{ fontSize: "12px", color: "#aaa", marginLeft: "4px", whiteSpace: "nowrap" }}>
                                {currentIdx + 1}/{currentList.length}
                            </span>
                        </div>
                    )}

                    <button onClick={() => goTo(1)} disabled={currentIdx >= currentList.length - 1} style={{
                        width: "34px", height: "34px", borderRadius: "50%", border: "none",
                        backgroundColor: currentIdx >= currentList.length - 1 ? "#f5f5f5" : "#e3f2fd",
                        color: currentIdx >= currentList.length - 1 ? "#ccc" : "#1565c0",
                        fontSize: "20px", cursor: currentIdx >= currentList.length - 1 ? "not-allowed" : "pointer",
                        display: "flex", alignItems: "center", justifyContent: "center",
                        boxShadow: currentIdx >= currentList.length - 1 ? "none" : "0 2px 8px rgba(33,150,243,0.25)",
                        transition: "all 0.2s", flexShrink: 0
                    }}>›</button>
                </div>

                <h2 style={{ fontSize: "26px", color: "#2196F3", margin: "0 0 5px 0", display: "flex", alignItems: "center", justifyContent: "center", gap: "10px", flexWrap: "wrap" }}>
                  {wordDetailModal.wordStr}
                  {activeTab !== "grammar" && wordDetailModal.detail?.topic && (
                    <span style={{ fontSize: "13px", fontWeight: "bold", color: "#8e24aa", backgroundColor: "#f3e5f5", padding: "3px 10px", borderRadius: "20px", border: "1px solid #ce93d8" }}>
                      🏷️ {wordDetailModal.detail.topic}
                    </span>
                  )}
                </h2>
                {!isEditingManual && (
                    <>
                        {wordDetailModal.detail ? (
                            <div style={{ textAlign: "left", backgroundColor: "#f0f8ff", padding: "15px", borderRadius: "8px", marginTop: "15px", border: "1px dashed #90caf9", flex: 1 }}>
                                {/* ĐÃ FIX: Hiện Công Thức nếu đang ở Tab Ngữ Pháp */}
                                {wordDetailModal.detail.phonetic && (
                                    <p style={{ margin: "0 0 10px 0", fontSize: "15px", fontStyle: "italic", color: "#666", display: "flex", alignItems: "center", gap: "8px" }}>
                                        {activeTab === "grammar" ? (
                                            <span style={{ 
                                              backgroundColor: "#fff3cd", 
                                              color: "#b45309", 
                                              fontWeight: "bold", 
                                              padding: "4px 10px", 
                                              borderRadius: "6px",
                                              border: "1px solid #f59e0b",
                                              fontSize: "15px"
                                            }}>
                                              📐 {wordDetailModal.detail.phonetic}
                                            </span>
                                          ) : wordDetailModal.detail.phonetic}
                                        {activeTab !== "grammar" && (
                                            <button
                                                onClick={() => speakWord(wordDetailModal.wordStr, 'en-US')}
                                                onKeyDown={(e) => { if (e.key === "v" || e.key === "V") speakWord(wordDetailModal.wordStr, 'en-US'); }}
                                                style={{ background: "none", border: "none", cursor: "pointer", fontSize: "18px", padding: "2px 6px", borderRadius: "50%", backgroundColor: "#e3f2fd", lineHeight: 1 }}
                                            >
                                                🔊
                                            </button>
                                        )}
                                    </p>
                                )}
                                {/* Hiển thị nghĩa theo từng loại từ */}
                                {(wordDetailModal.detail.noun_meaning || wordDetailModal.detail.verb_meaning || wordDetailModal.detail.adj_meaning) ? (
                                    <div style={{ marginBottom: "10px" }}>
                                        <p style={{ margin: "0 0 6px 0", fontSize: "13px", fontWeight: "bold", color: "#555" }}>📖 Nghĩa:</p>
                                        {wordDetailModal.detail.noun_meaning && <p style={{ margin: "0 0 6px 0", fontSize: "18px", color: "#2e7d32" }}>• <strong>(n)</strong> {wordDetailModal.detail.noun_meaning}</p>}
                                        {wordDetailModal.detail.verb_meaning && <p style={{ margin: "0 0 6px 0", fontSize: "18px", color: "#1565c0" }}>• <strong>(v)</strong> {wordDetailModal.detail.verb_meaning}</p>}
                                        {wordDetailModal.detail.adj_meaning && <p style={{ margin: "0 0 6px 0", fontSize: "18px", color: "#6a1b9a" }}>• <strong>(adj/adv)</strong> {wordDetailModal.detail.adj_meaning}</p>}
                                        {wordDetailModal.detail.synonym && <p style={{ margin: "8px 0 0 0", fontSize: "15px", color: "#e65100" }}>🔀 <strong>Đồng nghĩa:</strong> {wordDetailModal.detail.synonym}</p>}
                                                                            </div>
                                ) : (
                                    <p style={{ margin: "0 0 10px 0", fontSize: "18px", fontWeight: "bold", color: "#4CAF50" }}>{wordDetailModal.detail.meaning}</p>
                                )}
                                {wordDetailModal.detail.usage && <p style={{ margin: "0 0 0 0", fontSize: "14px", color: "#333", borderTop: "1px solid rgba(0,0,0,0.1)", paddingTop: "10px" }}>"{wordDetailModal.detail.usage}"</p>}
                                {wordDetailModal.detail.structure && <p style={{ margin: "6px 0 0 0", fontSize: "13px", color: "#0277bd" }}>🔗 <strong>Cấu trúc liên quan:</strong> {wordDetailModal.detail.structure}</p>}
                            </div>
                        ) : (
                            <div style={{ marginTop: "15px", padding: "15px", backgroundColor: "#fff3e0", borderRadius: "8px", border: "1px dashed #ffb74d", color: "#e65100", fontSize: "14px" }}>
                                {activeTab === "grammar" ? "Cấu trúc này chưa có giải nghĩa chi tiết." : "Từ này chưa có giải nghĩa chi tiết trong Sổ tay."}<br/>Bạn có thể Sửa bằng tay hoặc nhờ AI tra cứu nhé.
                            </div>
                        )}

                        <div style={{ display: "flex", gap: "8px", marginTop: "20px" }}>
                            <button onClick={() => handleRetranslate(wordDetailModal.wordStr)} disabled={isAdding} style={{ flex: 1, padding: "10px", fontSize: "14px", backgroundColor: "#FF9800", color: "white", borderRadius: "8px", border: "none", cursor: isAdding ? "not-allowed" : "pointer", fontWeight: "bold" }}>
                                {isAdding ? "🤖 Đang xử lý..." : "🤖 AI tra nghĩa"}
                            </button>
                            <button onClick={startManualEdit} disabled={isAdding} style={{ flex: 1, padding: "10px", fontSize: "14px", backgroundColor: "#3f51b5", color: "white", borderRadius: "8px", border: "none", cursor: "pointer", fontWeight: "bold" }}>
                                ✏️ Sửa bằng tay
                            </button>
                            <button onClick={closeDetailModal} style={{ flex: 1, padding: "10px", fontSize: "14px", backgroundColor: "#e0e0e0", color: "#333", borderRadius: "8px", border: "none", cursor: "pointer", fontWeight: "bold" }}>
                                Đóng
                            </button>
                        </div>
                    </>
                  )
                }

                
                {isEditingManual && (
                    <div style={{ marginTop: "15px", textAlign: "left" }}>
                        {/* ĐÃ FIX: Nhãn sửa thủ công đổi theo Tab */}
                        <label style={{ fontSize: "12px", color: "#666", fontWeight: "bold" }}>{activeTab === "grammar" ? "📐 Công thức / Cấu trúc:" : "🗣️ Phiên âm:"}</label>
                        <input type="text" value={manualInputs.phonetic} onChange={(e) => setManualInputs({...manualInputs, phonetic: e.target.value})} placeholder={activeTab === "grammar" ? "VD: S + suggest + V-ing" : "/Phiên âm quốc tế/"} style={editInputStyle}/>
                        
                        {activeTab === "grammar" ? (
                          <>
                            <label style={{ fontSize: "12px", color: "#666", fontWeight: "bold" }}>🔖 Cách dùng / Nghĩa (Bắt buộc):</label>
                            <input type="text" value={manualInputs.meaning} onChange={(e) => setManualInputs({...manualInputs, meaning: e.target.value})} placeholder="Định nghĩa ngắn gọn..." style={editInputStyle}/>
                          </>
                        ) : (
                          <>
                            <label style={{ fontSize: "12px", color: "#666", fontWeight: "bold" }}>📗 Nghĩa (n) — danh từ:</label>
                            <input type="text" value={manualInputs.noun_meaning} onChange={(e) => setManualInputs({...manualInputs, noun_meaning: e.target.value})} placeholder="VD: quyển sách" style={editInputStyle}/>

                            <label style={{ fontSize: "12px", color: "#666", fontWeight: "bold" }}>📘 Nghĩa (v) — động từ:</label>
                            <input type="text" value={manualInputs.verb_meaning} onChange={(e) => setManualInputs({...manualInputs, verb_meaning: e.target.value})} placeholder="VD: đặt chỗ trước" style={editInputStyle}/>

                            <label style={{ fontSize: "12px", color: "#666", fontWeight: "bold" }}>📙 Nghĩa (adj/adv) — tính từ/trạng từ:</label>
                            <input type="text" value={manualInputs.adj_meaning} onChange={(e) => setManualInputs({...manualInputs, adj_meaning: e.target.value})} placeholder="VD: đầy đủ" style={editInputStyle}/>

                            <label style={{ fontSize: "12px", color: "#666", fontWeight: "bold" }}>🔖 Nghĩa chung (chỉ dùng nếu từ không chia được loại từ trên):</label>
                            <input type="text" value={manualInputs.meaning} onChange={(e) => setManualInputs({...manualInputs, meaning: e.target.value})} placeholder="Định nghĩa ngắn gọn..." style={editInputStyle}/>
                          </>
                        )}
                        
                        <label style={{ fontSize: "12px", color: "#666", fontWeight: "bold" }}>📖 Ví dụ:</label>
                        <textarea value={manualInputs.usage} onChange={(e) => setManualInputs({...manualInputs, usage: e.target.value})} placeholder="Một câu ví dụ ngắn..." style={{ ...editInputStyle, height: "60px", resize: "none", fontFamily: "inherit" }}/>

                        <label style={{ fontSize: "12px", color: "#666", fontWeight: "bold" }}>🔀 Từ đồng nghĩa:</label>
                        <input type="text" value={manualInputs.synonym || ""} onChange={(e) => setManualInputs({...manualInputs, synonym: e.target.value})} placeholder="VD: attempt, endeavor..." style={editInputStyle}/>

                        <label style={{ fontSize: "12px", color: "#666", fontWeight: "bold" }}>🔗 Cấu trúc liên quan:</label>
                        <input type="text" value={manualInputs.structure || ""} onChange={(e) => setManualInputs({...manualInputs, structure: e.target.value})} placeholder="VD: make an effort to V..." style={editInputStyle}/>

                        {activeTab !== "grammar" && (
                          <>
                            <label style={{ fontSize: "12px", color: "#666", fontWeight: "bold" }}>🏷️ Chủ đề (giúp bạn nhớ từ theo nhóm, VD: Công việc, Du lịch, Y tế...):</label>
                            <input type="text" value={manualInputs.topic || ""} onChange={(e) => setManualInputs({...manualInputs, topic: e.target.value})} placeholder="VD: Công việc" style={editInputStyle} list="topic-suggestions"/>
                            <datalist id="topic-suggestions">
                              {[...new Set((globalStats[activeTab]?.addedWordsObj || []).map(w => w.topic).filter(Boolean))].map(t => (
                                <option key={t} value={t} />
                              ))}
                            </datalist>
                          </>
                        )}

                        <div style={{ display: "flex", gap: "8px", marginTop: "10px" }}>
                            <button onClick={saveManualEdit} style={{ flex: 1, padding: "10px", fontSize: "14px", backgroundColor: "#4CAF50", color: "white", borderRadius: "8px", border: "none", cursor: "pointer", fontWeight: "bold" }}>
                                ✅ Lưu thay đổi
                            </button>
                            <button onClick={() => { setIsEditingManual(false); playSound("click"); }} style={{ flex: 1, padding: "10px", fontSize: "14px", backgroundColor: "#e0e0e0", color: "#333", borderRadius: "8px", border: "none", cursor: "pointer", fontWeight: "bold" }}>
                                ❌ Hủy
                            </button>
                        </div>
                    </div>
                )}
            </div>
             </div>
            </div>
        )
      })()}
      {/* ===== THÊM MODAL MỚI VÀO ĐÂY ===== */}
      {/* ===== MODAL LƯU CẤU TRÚC NGỮ PHÁP VÀO FILE ===== */}
{showSaveToFileModal && (
    <div onClick={() => setShowSaveToFileModal(false)} style={{ position:"fixed", top:0, left:0, width:"100%", height:"100%", backgroundColor:"rgba(0,0,0,0.6)", zIndex:1400, display:"flex", justifyContent:"center", alignItems:"center", padding:"16px", boxSizing:"border-box" }}>
        <div onClick={e => e.stopPropagation()} style={{ backgroundColor:"white", width:"100%", maxWidth:"450px", borderRadius:"16px", padding:"22px", animation:"popIn 0.3s", boxShadow:"0 10px 30px rgba(0,0,0,0.3)" }}>
            <h3 style={{ margin:"0 0 6px 0", color:"#1565c0" }}>📝 Lưu cấu trúc ngữ pháp</h3>
            <p style={{ margin:"0 0 14px 0", fontSize:"13px", color:"#666" }}>
                {pendingGrammarText.split(',').length} cấu trúc sẽ được lưu:
            </p>
            <div style={{ backgroundColor:"#f5f5f5", padding:"10px", borderRadius:"8px", marginBottom:"16px", maxHeight:"120px", overflowY:"auto", fontSize:"13px" }}>
                {pendingGrammarText.split(',').map((item, i) => (
                    <div key={i}>• {item.trim()}</div>
                ))}
            </div>

            {/* Chọn chế độ */}
            <div style={{ marginBottom:"16px" }}>
                <label style={{ display:"flex", alignItems:"center", gap:"10px", marginBottom:"10px", cursor:"pointer" }}>
                    <input type="radio" name="saveMode" value="new" checked={saveMode === "new"} onChange={() => setSaveMode("new")} />
                    <span>📄 Tạo file mới</span>
                </label>
                <label style={{ display:"flex", alignItems:"center", gap:"10px", cursor:"pointer" }}>
                    <input type="radio" name="saveMode" value="append" checked={saveMode === "append"} onChange={() => setSaveMode("append")} />
                    <span>📂 Thêm vào file có sẵn</span>
                </label>
            </div>

            {/* Nếu chọn thêm vào file cũ */}
            {saveMode === "append" && (
                <div style={{ marginBottom:"16px" }}>
                    <label style={{ fontSize:"13px", fontWeight:"bold", color:"#555" }}>Chọn file:</label>
                    <select 
                        value={selectedAppendFileId || ""} 
                        onChange={(e) => setSelectedAppendFileId(e.target.value)}
                        style={{ width:"100%", padding:"10px", borderRadius:"8px", border:"1px solid #ccc", marginTop:"5px" }}
                    >
                        <option value="">-- Chọn file --</option>
                        {customGrammarNotes.filter(n => n.isManual).map(note => (
                            <option key={note.id} value={note.id}>{note.filename}</option>
                        ))}
                    </select>
                    {customGrammarNotes.filter(n => n.isManual).length === 0 && (
                        <p style={{ fontSize:"12px", color:"#f44336", marginTop:"5px" }}>Chưa có file nào. Hãy tạo file mới trước.</p>
                    )}
                </div>
            )}

            {/* Nhập tên file (cho chế độ tạo mới) */}
            {saveMode === "new" && (
                <div style={{ marginBottom:"20px" }}>
                    <label style={{ fontSize:"13px", fontWeight:"bold", color:"#555" }}>Tên file (.txt sẽ tự động thêm):</label>
                    <input 
                        type="text" 
                        value={newFileName} 
                        onChange={(e) => setNewFileName(e.target.value)}
                        placeholder="VD: Cau_truc_dieu_kien"
                        style={{ width:"100%", padding:"10px", borderRadius:"8px", border:"1px solid #ccc", marginTop:"5px" }}
                        autoFocus
                    />
                </div>
            )}

            <div style={{ display:"flex", gap:"10px", marginTop:"10px" }}>
                <button 
                    onClick={handleSaveToFile} 
                    disabled={saveMode === "new" ? !newFileName.trim() : !selectedAppendFileId}
                    style={{ flex:1, padding:"12px", backgroundColor: (saveMode === "new" ? newFileName.trim() : selectedAppendFileId) ? "#4CAF50" : "#ccc", color:"white", border:"none", borderRadius:"8px", fontWeight:"bold", cursor: (saveMode === "new" ? newFileName.trim() : selectedAppendFileId) ? "pointer" : "not-allowed" }}
                >
                    💾 Lưu
                </button>
                <button onClick={() => setShowSaveToFileModal(false)} style={{ flex:1, padding:"12px", backgroundColor:"#e0e0e0", color:"#333", border:"none", borderRadius:"8px", fontWeight:"bold", cursor:"pointer" }}>
                    Hủy
                </button>
            </div>
        </div>
    </div>
)}
      {/* ===== MODAL NHẬP CÂU HỎI TOEIC TỪ AI NGOÀI ===== */}
      {showToeicJsonModal && (
        <div onClick={() => setShowToeicJsonModal(false)} style={{ position:"fixed", top:0, left:0, width:"100%", height:"100%", backgroundColor:"rgba(0,0,0,0.6)", zIndex:1300, display:"flex", justifyContent:"center", alignItems:"center", padding:"16px", boxSizing:"border-box" }}>
          <div onClick={e => e.stopPropagation()} style={{ backgroundColor:"white", width:"100%", maxWidth:"700px", borderRadius:"16px", padding:"22px", animation:"popIn 0.3s", boxShadow:"0 10px 30px rgba(0,0,0,0.3)", maxHeight:"90vh", overflowY:"auto" }}>
            <h3 style={{ margin:"0 0 6px 0", color:"#e65100" }}>📝 Nhập câu hỏi TOEIC từ AI ngoài</h3>
            <p style={{ margin:"0 0 14px 0", fontSize:"13px", color:"#888" }}>Copy prompt → Gửi AI → Paste JSON kết quả vào đây</p>
            
            {/* Chọn Part */}
            <div style={{ marginBottom: "16px", display: "flex", alignItems: "center", gap: "12px" }}>
              <span style={{ fontWeight: "bold", color: "#555", fontSize: "14px" }}>Chọn Part:</span>
              {["part5", "part6", "part7"].map(part => (
                <label key={part} style={{ display: "flex", alignItems: "center", gap: "6px", cursor: "pointer" }}>
                  <input type="radio" name="toeicPart" value={part} checked={toeicPartForJson === part} onChange={(e) => setToeicPartForJson(e.target.value)} style={{ accentColor: "#FF9800" }} />
                  <span style={{ textTransform: "uppercase", fontWeight: "bold", color: toeicPartForJson === part ? "#e65100" : "#888" }}>{part}</span>
                </label>
              ))}
            </div>

            {/* BƯỚC 1: COPY PROMPT */}
            <div style={{ marginBottom: "20px", padding: "12px", backgroundColor: "#fff3e0", borderRadius: "10px", border: "1px solid #FF9800" }}>
              <div style={{ fontWeight: "bold", color: "#e65100", marginBottom: "8px", fontSize: "13px" }}>
                📋 Bước 1: Copy prompt bên dưới → Gửi vào AI kèm FILE WORD
              </div>
              
              <p style={{ fontSize: "12px", color: "#666", marginBottom: "8px" }}>
                ⚡ Prompt này sẽ yêu cầu AI tạo <strong>30 câu Part 5 + 30 câu Part 6 + 30 câu Part 7</strong> (tổng 90 câu) dựa trên nội dung file Word.
              </p>
              
              {(() => {
                // Prompt cố định yêu cầu 30 câu mỗi part
                const promptText = `Bạn là chuyên gia luyện thi TOEIC chuẩn ETS.

            Tôi sẽ gửi kèm FILE WORD chứa lý thuyết ngữ pháp. Hãy dựa vào nội dung file đó để tạo câu hỏi.

            YÊU CẦU: Tạo chính xác:
            - 30 câu hỏi PART 5 (hoàn thành câu, điền từ)
            - 30 câu hỏi PART 6 (1 đoạn văn có 4 chỗ trống ___1___ ___2___ ___3___ ___4___)
            - 30 câu hỏi PART 7 (đoạn văn đọc hiểu, mỗi đoạn 5 câu hỏi)

            Trả về DUY NHẤT 1 OBJECT JSON với cấu trúc sau (KHÔNG có chữ thừa):

            {
              "part5": [
                {
                  "passage": "",
                  "question": "Câu có ___ chỗ trống",
                  "options": ["A) đáp án A", "B) đáp án B", "C) đáp án C", "D) đáp án D"],
                  "answer": "B) đáp án B",
                  "explanation": {
                    "translation": "Dịch câu hoàn chỉnh sang tiếng Việt",
                    "grammar_points": "Giải thích điểm ngữ pháp",
                    "wrong_options": "- A) đáp án A: lý do sai\\n- C) đáp án C: lý do sai\\n- D) đáp án D: lý do sai",
                    "key_vocab": "- từ 1: nghĩa\\n- từ 2: nghĩa"
                  }
                }
              ],
              "part6": [
                {
                  "doc_type": "text",
                  "passage": "Đoạn văn có ___1___, ___2___, ___3___, ___4___",
                  "questions": [
                    {
                      "question": "Câu 1: Chọn từ điền vào ô ___1___",
                      "options": ["A) đáp án A", "B) đáp án B", "C) đáp án C", "D) đáp án D"],
                      "answer": "B) đáp án B",
                      "explanation": {
                        "translation": "Dịch/giải thích ngữ cảnh",
                        "grammar_points": "Điểm ngữ pháp",
                        "wrong_options": "- A) đáp án A: lý do sai\\n- C) đáp án C: lý do sai\\n- D) đáp án D: lý do sai",
                        "key_vocab": "- từ: nghĩa"
                      }
                    }
                  ]
                }
              ],
              "part7": [
                {
                  "doc_type": "text",
                  "passage": "Toàn bộ đoạn văn (email, thông báo, quảng cáo...)",
                  "questions": [
                    {
                      "question": "What is the purpose of this email?",
                      "options": ["A) đáp án A", "B) đáp án B", "C) đáp án C", "D) đáp án D"],
                      "answer": "A) đáp án A",
                      "explanation": {
                        "translation": "Giải thích ngữ cảnh",
                        "grammar_points": "Kỹ năng đọc hiểu",
                        "wrong_options": "- B) đáp án B: lý do sai\\n- C) đáp án C: lý do sai\\n- D) đáp án D: lý do sai",
                        "key_vocab": "- từ: nghĩa"
                      }
                    }
                  ]
                }
              ]
            }

            LƯU Ý QUAN TRỌNG:
            - Part 5: Tạo ĐÚNG 30 câu, mỗi câu 1 chỗ trống
            - Part 6: Tạo các đoạn văn sao cho TỔNG SỐ CÂU HỎI là 30 (ví dụ: 7 đoạn × 4 câu + 1 đoạn × 2 câu = 30)
            - Part 7: Tạo các đoạn văn sao cho TỔNG SỐ CÂU HỎI là 30 (ví dụ: 6 đoạn × 5 câu = 30)
            - CHỈ TRẢ VỀ JSON, KHÔNG giải thích gì thêm.`;
                
                return (
                  <>
                    <textarea
                      readOnly
                      value={promptText}
                      rows={16}
                      style={{ width: "100%", padding: "10px", borderRadius: "8px", border: "1px solid #FF9800", fontSize: "12px", fontFamily: "monospace", backgroundColor: "#fff", resize: "vertical", boxSizing: "border-box" }}
                    />
                    <div style={{ display: "flex", gap: "8px", marginTop: "8px" }}>
                      <button 
                        onClick={() => {
                          navigator.clipboard.writeText(promptText);
                          playSound("click");
                          alert("✅ Đã copy prompt!\n\n📌 CÁCH GỬI:\n1. Mở ChatGPT/Gemini/Claude\n2. Paste prompt này\n3. ĐÍNH KÈM FILE WORD\n4. Gửi và copy JSON kết quả");
                        }}
                        style={{ flex: 1, padding: "8px 12px", backgroundColor: "#FF9800", color: "white", border: "none", borderRadius: "6px", fontSize: "13px", cursor: "pointer", fontWeight: "bold" }}
                      >
                        📋 Copy Prompt
                      </button>
                    </div>
                    <p style={{ margin: "8px 0 0 0", fontSize: "11px", color: "#666" }}>
                      💡 AI sẽ trả về 1 object JSON với 3 mảng: part5 (30 câu), part6 (30 câu), part7 (30 câu). Paste toàn bộ JSON vào ô bên dưới.
                    </p>
                  </>
                );
              })()}
            </div>
                        {/* BƯỚC 2: PASTE JSON KẾT QUẢ */}
            <div style={{ marginBottom: "15px" }}>
              <div style={{ fontWeight: "bold", color: "#1565c0", marginBottom: "8px", fontSize: "13px" }}>
                📌 Bước 2: Paste JSON từ AI vào đây (object có 3 mảng part5, part6, part7)
              </div>
              <textarea
                value={toeicJsonInput}
                onChange={(e) => setToeicJsonInput(e.target.value)}
                placeholder={`{
              "part5": [ ... 30 câu ... ],
              "part6": [ ... các đoạn văn part 6 ... ],
              "part7": [ ... các đoạn văn part 7 ... ]
            }`}
                rows={15}
                style={{ width: "100%", padding: "12px", borderRadius: "10px", border: "1px solid #ccc", fontSize: "12px", lineHeight: "1.5", fontFamily: "monospace", resize: "vertical", boxSizing: "border-box" }}
              />
            </div>

            {/* Trạng thái lưu */}
            {toeicJsonSaveStatus && (
              <p style={{ margin: "8px 0", fontWeight: "bold", color: toeicJsonSaveStatus.startsWith("✅") ? "#4CAF50" : "#f44336" }}>
                {toeicJsonSaveStatus}
              </p>
            )}

            {/* Nút chức năng */}
            <div style={{ display: "flex", gap: "10px", marginTop: "10px" }}>
              <button 
                onClick={async () => {
                  if (!toeicJsonInput.trim()) {
                    setToeicJsonSaveStatus("❌ Vui lòng paste JSON!");
                    return;
                  }
                  setToeicJsonSaveStatus("⏳ Đang xử lý...");
                  try {
                    let raw = toeicJsonInput.trim().replace(/```json/gi, '').replace(/```/g, '').trim();
                    
                    // Tìm object JSON (có thể bọc trong { })
                    const match = raw.match(/\{[\s\S]*\}/);
                    if (!match) throw new Error("Không tìm thấy object JSON hợp lệ!");
                    
                    const parsed = JSON.parse(match[0]);
                    
                    // Kiểm tra cấu trúc
                    if (!parsed.part5 || !Array.isArray(parsed.part5)) throw new Error("Thiếu mảng part5!");
                    if (!parsed.part6 || !Array.isArray(parsed.part6)) throw new Error("Thiếu mảng part6!");
                    if (!parsed.part7 || !Array.isArray(parsed.part7)) throw new Error("Thiếu mảng part7!");
                    
                    let totalQuestions = 0;
                    const allQuestions = [];
                    
                    // Xử lý Part 5
                    parsed.part5.forEach(q => {
                      allQuestions.push({ ...q, toeicPart: "part5" });
                      totalQuestions++;
                    });
                    
                    // Xử lý Part 6
                    parsed.part6.forEach(doc => {
                      if (doc.questions && Array.isArray(doc.questions)) {
                        doc.questions.forEach(q => {
                          allQuestions.push({
                            ...q,
                            passage: doc.passage,
                            doc_type: doc.doc_type || "text",
                            toeicPart: "part6"
                          });
                          totalQuestions++;
                        });
                      }
                    });
                    
                    // Xử lý Part 7
                    parsed.part7.forEach(doc => {
                      if (doc.questions && Array.isArray(doc.questions)) {
                        doc.questions.forEach(q => {
                          allQuestions.push({
                            ...q,
                            passage: doc.passage,
                            doc_type: doc.doc_type || "text",
                            toeicPart: "part7"
                          });
                          totalQuestions++;
                        });
                      }
                    });
                    
                    await onSaveWord("grammar", allQuestions);
                    setToeicJsonSaveStatus(`✅ Đã lưu ${totalQuestions} câu hỏi (Part5: ${parsed.part5.length}, Part6: ${parsed.part6.reduce((sum, d) => sum + (d.questions?.length || 0), 0)}, Part7: ${parsed.part7.reduce((sum, d) => sum + (d.questions?.length || 0), 0)})!`);
                    
                    setTimeout(() => {
                      setShowToeicJsonModal(false);
                      setToeicJsonInput("");
                      setToeicJsonSaveStatus("");
                    }, 2000);
                  } catch (e) {
                    setToeicJsonSaveStatus("❌ Lỗi: " + e.message);
                  }
                }} 
                disabled={!toeicJsonInput.trim()}
                style={{ flex: 1, padding: "12px", backgroundColor: toeicJsonInput.trim() ? "#4CAF50" : "#ccc", color: "white", border: "none", borderRadius: "8px", fontWeight: "bold", cursor: toeicJsonInput.trim() ? "pointer" : "not-allowed" }}
              >
                💾 Lưu vào Sổ Tay
              </button>
              <button onClick={() => { setShowToeicJsonModal(false); setToeicJsonInput(""); }} style={{ flex: 1, padding: "12px", backgroundColor: "#e0e0e0", color: "#333", border: "none", borderRadius: "8px", fontWeight: "bold", cursor: "pointer" }}>
                Hủy
              </button>
            </div>
          </div>
        </div>
      )}
      {/* ===== KẾT THÚC MODAL MỚI ===== */}
    </div>
  );
}
// HÀM TÁCH LOGIC RENDER: HIỂN THỊ CẢ 3 CẤP ĐỘ
function renderListLogic(globalStats, activeTab, renderWordList) {
    const stats = globalStats[activeTab] || {};
    return (
        <>
            {/* Ô VÀNG: Ghim thủ công */}
            {renderWordList(activeTab === "grammar" ? "📘 Cấu trúc đã lưu" : "🔖 Đang học (Đang khó nhớ)", stats.savedWords, "🔖", "#FF9800", "#fff3e0", "savedWords")}
            
            {activeTab !== "grammar" && renderWordList("❌ Làm sai nhiều (Cần khắc phục)", stats.wrongWords, "❌", "#F44336", "#ffebee", "wrongWords")}
            {activeTab !== "grammar" && renderWordList("✅ Đã thực sự thuộc (Sẽ ôn ở Lv Cao)", stats.masteredWords, "✅", "#4CAF50", "#e8f5e9", "masteredWords")}

            {/* Grammar chỉ hiển thị savedWords (cấu trúc đã lưu) */}
            {activeTab === "grammar" && (
              <div style={{ marginBottom: "20px", textAlign: "left", backgroundColor: "#fff", padding: "15px", borderRadius: "12px", border: "1px solid #2196F3", boxShadow: "0 2px 8px rgba(0,0,0,0.05)" }}>
                <h3 style={{ color: "#2196F3", marginTop: 0, marginBottom: "15px", display: "flex", alignItems: "center", gap: "8px", fontSize: "16px" }}>
                  📘 Cấu trúc ngữ pháp đã lưu ({stats.savedWords?.length || 0})
                </h3>
                {renderTags(stats.savedWords, "#2196F3", "#e3f2fd", "savedWords", null, true)}
              </div>
            )}        </>
    )
}

<<<<<<< HEAD
// Danh sach man hinh hop le de gan voi lich su trinh duyet (#home, #notebook...)
const VALID_SCREENS = ["home", "notebook", "vocab", "collocation", "grammar", "vocab_settings", "collocation_settings", "grammar_settings", "farm", "smart_review", "topic_learn", "trainer"];
const getScreenFromHash = () => {
  try {
    const h = decodeURIComponent((window.location.hash || "").replace(/^#/, ""));
    return VALID_SCREENS.includes(h) ? h : null;
  } catch {
    return null;
  }
};

=======
>>>>>>> db61ebddcc0367505d9b208cf01cdd45017a13e1
// --- COMPONENT: APP CHÍNH ---
function App() {
  const [currentUser, setCurrentUser] = useState(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [externalImport, setExternalImport] = useState(null);
<<<<<<< HEAD
  const [screen, setScreen] = useState(() => getScreenFromHash() || "home");
=======
  const [screen, setScreen] = useState("home"); 
>>>>>>> db61ebddcc0367505d9b208cf01cdd45017a13e1
  const [notebookTab, setNotebookTab] = useState("vocab"); 
  const [customGrammarNotes, setCustomGrammarNotes] = useState([]); // Danh sách file ngữ pháp đã upload
  const [selectedGrammarNoteId, setSelectedGrammarNoteId] = useState(null); // File đang chọn để luyện

  useEffect(() => {
    const rawImport = new URLSearchParams(window.location.search).get("importWord");
    if (!rawImport) return;

    try {
      const importedWord = JSON.parse(rawImport);
      if (importedWord?.word) setExternalImport(importedWord);
    } catch (error) {
      console.error("Không đọc được từ gửi từ app Dictionary:", error);
    }

    window.history.replaceState({}, document.title, window.location.pathname);
  }, []);

<<<<<<< HEAD
  // --- NUT BACK/FORWARD CUA TRINH DUYET = quay ve man hinh truoc TRONG web ---
  // Moi lan doi man hinh se push them 1 muc lich su (#notebook, #smart_review...),
  // nen bam Back o trinh duyet tu Sổ Tay se ve Trang chu thay vi thoat khoi web.
  const screenHistoryRef = useRef(screen);
  useEffect(() => {
    window.history.replaceState({ screen }, document.title, `#${screen}`);
    const syncFromHistory = (event) => {
      const fromState = event?.state?.screen;
      const target = (fromState && VALID_SCREENS.includes(fromState) ? fromState : null) || getScreenFromHash() || "home";
      screenHistoryRef.current = target;
      setScreen(target);
    };
    window.addEventListener("popstate", syncFromHistory);
    window.addEventListener("hashchange", syncFromHistory);
    return () => {
      window.removeEventListener("popstate", syncFromHistory);
      window.removeEventListener("hashchange", syncFromHistory);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (screenHistoryRef.current === screen) return;
    screenHistoryRef.current = screen;
    window.history.pushState({ screen }, document.title, `#${screen}`);
  }, [screen]);

  const [showProfileMenu, setShowProfileMenu] = useState(false);
=======
  const [showProfileMenu, setShowProfileMenu] = useState(false); 
>>>>>>> db61ebddcc0367505d9b208cf01cdd45017a13e1

  // --- TÍNH NĂNG MỚI: KẾ HOẠCH HỌC TẬP (KỶ LUẬT THÉP) ---
  const [showPlanModal, setShowPlanModal] = useState(false);
  const [dailyTarget, setDailyTarget] = useState(() => parseInt(localStorage.getItem("toeic_daily_target")) || 0);
  const [studyTime, setStudyTime] = useState(() => localStorage.getItem("toeic_study_time") || "20:00");
  // --- KỶ LUẬT THÉP: ĐẾM SỐ TỪ ĐÃ THUỘC TRONG NGÀY ---
  const [todayMasteredCount, setTodayMasteredCount] = useState(() => {
      const savedDate = localStorage.getItem("toeic_last_study_date");
      const today = new Date().toLocaleDateString();
      if (savedDate !== today) {
          localStorage.setItem("toeic_today_mastered", "0");
          localStorage.setItem("toeic_last_study_date", today);
          return 0;
      }
      return parseInt(localStorage.getItem("toeic_today_mastered")) || 0;
  });

  const [countdownText, setCountdownText] = useState(null); // Lưu chuỗi đếm ngược (VD: "04:59")

  // --- TÍNH NĂNG MỚI: ĐỒNG HỒ & LỊCH TRỰC TUYẾN ---
  const [time, setTime] = useState(new Date());

  useEffect(() => {
      const timer = setInterval(() => setTime(new Date()), 1000);
      return () => clearInterval(timer);
  }, []);

  const dayTranslations = ["Chủ Nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"];
  const currentFormattedDate = dayTranslations[time.getDay()] + ', Ngày ' + time.getDate() + ' Tháng ' + (time.getMonth() + 1) + ', Năm ' + time.getFullYear();
  const currentFormattedTime = time.getHours().toString().padStart(2, '0') + ':' + time.getMinutes().toString().padStart(2, '0')+ ':' + time.getSeconds().toString().padStart(2, '0');

  // HỆ THỐNG BÁO THỨC ĐẾN GIỜ HỌC & ĐẾM NGƯỢC 5 PHÚT
  useEffect(() => {
      if (dailyTarget === 0) {
          setCountdownText(null);
          return;
      }
      
      // Xin quyền gửi thông báo về điện thoại/PC
      if (Notification.permission !== "granted" && Notification.permission !== "denied") {
          Notification.requestPermission();
      }

      const timer = setInterval(() => {
          const now = new Date();
          const currentHourMin = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`;
          
          // --- MÁY TÍNH ĐẾM NGƯỢC 5 PHÚT ---
          const [targetHour, targetMin] = studyTime.split(':').map(Number);
          const targetDate = new Date();
          targetDate.setHours(targetHour, targetMin, 0, 0);
          
          const diffMs = targetDate.getTime() - now.getTime();
          
          // Nếu còn <= 5 phút (300,000 ms) và lớn hơn 0
          if (diffMs > 0 && diffMs <= 5 * 60 * 1000) {
              const m = Math.floor(diffMs / 60000);
              const s = Math.floor((diffMs % 60000) / 1000);
              setCountdownText(`⏳ Sắp tới giờ: ${m}:${s.toString().padStart(2, '0')}`);
          } else {
              setCountdownText(null);
          }

          // Đúng giờ vàng -> Bắn thông báo
          if (currentHourMin === studyTime && now.getSeconds() === 0) {
              playSound("finish");
              if (Notification.permission === "granted") {
                  new Notification("⏰ Đến giờ Tu Tiên rồi!", {
                      body: `Mục tiêu hôm nay: ${dailyTarget} từ. Vào cày ngay kẻo rớt trình!`,
                      icon: "🚀"
                  });
              } else {
                  alert(`⏰ ĐẾN GIỜ RỒI! Mục tiêu hôm nay của bạn là ${dailyTarget} từ. Vào cày ngay!`);
              }
          }
      }, 1000);
      return () => clearInterval(timer);
  }, [dailyTarget, studyTime]);

  const saveStudyPlan = () => {
      playSound("click");
      localStorage.setItem("toeic_daily_target", dailyTarget.toString());
      localStorage.setItem("toeic_study_time", studyTime);
      setShowPlanModal(false);
      alert("✅ Đã thiết lập Kỷ Luật Thép! Hệ thống sẽ khóa nút thoát nếu chưa cày đủ chỉ tiêu.");
  };
  
  // BƯỚC 2: Thêm các States và hàm xử lý Profile VIP Pro Max
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [profileNameInput, setProfileNameInput] = useState("");
  const [profileAvatarFile, setProfileAvatarFile] = useState(null); // Giữ file ảnh mới chọn
  const [avatarPreview, setAvatarPreview] = useState(null); // Giữ link ảnh để xem trước (preview)
  const [isUpdatingProfile, setIsUpdatingProfile] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0); // Thanh tiến trình 0-100%

  // MÁY XAY ẢNH "TÀ ĐẠO": Đã bọc thép Base64 chống chặn file
  const handleProfileUpdate = async () => {
      if (!currentUser) return;
      
      const trimmedName = profileNameInput.trim();
      const hasNameChange = trimmedName && trimmedName !== currentUser.displayName;
      const hasAvatarChange = !!profileAvatarFile;
      
      if (!hasNameChange && !hasAvatarChange) {
          setShowProfileModal(false);
          return;
      }

      setIsUpdatingProfile(true);
      setUploadProgress(10); 
      try {
          const updateData = {};
          if (hasNameChange) updateData.displayName = trimmedName;

          if (hasAvatarChange) {
              setUploadProgress(40); 
              
              // 1. ĐÃ FIX: Ép file ảnh thành chuỗi mã hóa (Base64) để lách qua mọi tường lửa/Adblock
              const base64Image = await new Promise((resolve, reject) => {
                  const reader = new FileReader();
                  reader.readAsDataURL(profileAvatarFile);
                  reader.onload = () => resolve(reader.result.split(',')[1]);
                  reader.onerror = error => reject(error);
              });

              const formData = new FormData();
              formData.append("image", base64Image);
              
              // 2. Gọi API đẩy ảnh
              const API_KEY = "d5f05cd567b23cdc4af244c9ef4c4d15"; 
              const res = await fetch(`https://api.imgbb.com/1/upload?key=${API_KEY}`, {
                  method: "POST",
                  body: formData
              });
              
              const imgData = await res.json();
              setUploadProgress(80); 
              
              if (imgData.success) {
                  updateData.photoURL = imgData.data.url; 
              } else {
                  // ĐÃ FIX: In chính xác lý do lỗi từ máy chủ để dễ bắt bệnh
                  throw new Error(imgData.error?.message || "Máy chủ ImgBB từ chối ảnh!");
              }
          }

          // 3. Cập nhật profile Firebase Auth
          await updateProfile(currentUser, updateData);
          setUploadProgress(100);
          
          setCurrentUser({ 
             ...currentUser, 
             displayName: updateData.displayName || currentUser.displayName,
             photoURL: updateData.photoURL || currentUser.photoURL
          }); 
          
          setShowProfileModal(false);
          setProfileAvatarFile(null);
          setAvatarPreview(null);
          playSound("finish");
      } catch (error) {
          console.error("Lỗi cập nhật profile:", error);
          alert(`Lỗi upload ảnh: ${error.message}\n(Nếu vẫn bị, có thể API Key công cộng đã hết hạn)`);
      }
      setIsUpdatingProfile(false);
      setUploadProgress(0);
  };
  
  // --- TÍNH NĂNG MỚI: ĐỔI TÊN HIỂN THỊ ---
  const [showNameModal, setShowNameModal] = useState(false);
  const [newNameInput, setNewNameInput] = useState("");
  const [isUpdatingName, setIsUpdatingName] = useState(false);

  const handleUpdateName = async () => {
      const trimmedName = newNameInput.trim();
      if (!trimmedName) return alert("Bác chưa nhập tên kìa!");
      
      setIsUpdatingName(true);
      try {
          // Lưu tên mới lên Đám mây Firebase
          await updateProfile(currentUser, { displayName: trimmedName });
          // Cập nhật lại UI ngay lập tức
          setCurrentUser({ ...currentUser, displayName: trimmedName }); 
          setShowNameModal(false);
          playSound("finish");
      } catch (error) {
          console.error("Lỗi đổi tên:", error);
          alert("Có lỗi xảy ra, không thể đổi tên lúc này!");
      }
      setIsUpdatingName(false);
  };
  
  const [quizSettings, setQuizSettings] = useState(null);
<<<<<<< HEAD
  const [smartPresetQueue, setSmartPresetQueue] = useState(null); // hang doi the rieng cho phien hoc theo chu de
  const trainerFrameRef = useRef(null);
  // Trainer (iframe) xin key dung chung cua web -> gui lai bo VITE_GEMINI_API_KEY
  useEffect(() => {
    if (screen !== "trainer") return;
    const onTrainerReady = (event) => {
      if (event.origin !== window.location.origin) return;
      if (event.data?.type !== "toeic-trainer:ready") return;
      try {
        trainerFrameRef.current?.contentWindow?.postMessage(
          { type: "toeic-master:gemini-config", keys: GLOBAL_API_KEYS },
          window.location.origin
        );
      } catch { /* iframe chua san sang */ }
    };
    window.addEventListener("message", onTrainerReady);
    return () => window.removeEventListener("message", onTrainerReady);
  }, [screen]);
=======
>>>>>>> db61ebddcc0367505d9b208cf01cdd45017a13e1
  
  // STATE ĐỂ LƯU TỔNG SỐ BÀI TRÊN GOOGLE SHEET
  const [totalDbWords, setTotalDbWords] = useState(() => parseInt(localStorage.getItem("toeic_total_db_words")) || 0);
  const [totalCollocDbWords, setTotalCollocDbWords] = useState(() => parseInt(localStorage.getItem("toeic_total_colloc_db_words")) || 0);

  // STATE ĐỂ LƯU DANH SÁCH TỪ CỦA SHEET CUSTOM (ĐỂ LỌC TỪ MỚI)
  const [customSheetWords, setCustomSheetWords] = useState(() => JSON.parse(localStorage.getItem("toeic_custom_words")) || []);
  // Tìm khoảng dòng ~7240, sau các useState khác
  const [vocabData, setVocabData] = useState([]);  // ← THÊM DÒNG NÀY
  const [showTutorial, setShowTutorial] = useState(false);
  const [isMusicPlaying, setIsMusicPlaying] = useState(() => {
    const saved = localStorage.getItem("toeic_music_playing");
    return saved !== null ? saved === "true" : true;
  });
  // 🎧 Danh sách nhạc người dùng tự tải lên từ máy (nội dung file nằm trong IndexedDB, đây chỉ là metadata)
  const [customTracks, setCustomTracks] = useState([]);
  useEffect(() => {
    idbGetAllTracks().then(setCustomTracks).catch(e => console.log("Lỗi tải danh sách nhạc đã lưu:", e));
  }, []);
  // Ghép playlist có sẵn + nhạc người dùng tải lên thành 1 danh sách duy nhất, mỗi bài có 1 "id" cố định
  const playlist = useMemo(() => ([
    ...BGM_PLAYLIST.map((src, idx) => ({ id: `builtin-${idx}`, name: BGM_NAMES[idx] || `🎵 Nhạc nền ${idx + 1}`, src, custom: false })),
    ...customTracks.map((t) => ({ id: t.id, name: t.name, src: t.dataUrl, custom: true })),
  ]), [customTracks]);
  const [currentTrackId, setCurrentTrackId] = useState(() => {
    return localStorage.getItem("toeic_music_track_id") || `builtin-${Math.floor(Math.random() * BGM_PLAYLIST.length)}`;
  });
  const [volume, setVolume] = useState(() => {
    const saved = localStorage.getItem("toeic_music_volume");
    const v = saved !== null ? parseFloat(saved) : NaN;
    return !isNaN(v) ? v : 0.4;
  });

  // State cho background ảnh
  const [backgroundImage, setBackgroundImage] = useState(() => {
    const saved = localStorage.getItem("toeic_background");
    return saved || null;
  });

  const currentTrack = playlist.find(t => t.id === currentTrackId) || playlist[0];
  const lastLoadedTrackIdRef = useRef(null);

  const forcePlayMusic = () => {
    if (isMusicPlaying && currentTrack) {
      if (lastLoadedTrackIdRef.current !== currentTrack.id) {
        globalBgm.src = currentTrack.src;
        lastLoadedTrackIdRef.current = currentTrack.id;
      }
      tryPlayGlobalBgm("Trình duyệt đợi tương tác:");
    }
  };

  // Hàm upload background
  const handleUploadBackground = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    
    if (file.size > 5 * 1024 * 1024) {
      alert("Ảnh quá lớn! Vui lòng chọn ảnh dưới 5MB.");
      return;
    }
    
    const reader = new FileReader();
    reader.onload = (event) => {
      const imageUrl = event.target.result;
      setBackgroundImage(imageUrl);
      localStorage.setItem("toeic_background", imageUrl);
      playSound("click");
    };
    reader.readAsDataURL(file);
  };

  // 🎵 Hàm upload nhạc từ máy lên (lưu vĩnh viễn trong IndexedDB của trình duyệt)
  const handleUploadMusic = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    if (!file.type.startsWith("audio/")) {
      alert("Vui lòng chọn 1 file âm thanh (mp3, wav, m4a...) nhé!");
      e.target.value = "";
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      alert("File nhạc quá lớn! Vui lòng chọn file dưới 10MB để tránh đầy bộ nhớ trình duyệt.");
      e.target.value = "";
      return;
    }

    const reader = new FileReader();
    reader.onload = async (event) => {
      const dataUrl = event.target.result;
      const id = `custom-${Date.now()}`;
      const name = `🎧 ${file.name.replace(/\.[^/.]+$/, "")}`;
      const newTrack = { id, name, dataUrl };
      try {
        await idbPutTrack(newTrack);
        setCustomTracks(prev => [...prev, newTrack]);
        setCurrentTrackId(id);
        if (!isMusicPlaying) setIsMusicPlaying(true);
        playSound("click");
      } catch (err) {
        console.log("Lỗi lưu nhạc:", err);
        alert("Không lưu được bài nhạc này, thử file khác nhỏ hơn nhé!");
      }
    };
    reader.readAsDataURL(file);
    e.target.value = ""; // reset để chọn lại đúng file đó vẫn kích hoạt được
  };

  // 🗑️ Xóa 1 bài nhạc đã tải lên
  const handleDeleteCustomTrack = async (id) => {
    try {
      await idbDeleteTrack(id);
      setCustomTracks(prev => prev.filter(t => t.id !== id));
      if (currentTrackId === id) {
        setCurrentTrackId(`builtin-0`);
      }
      playSound("click");
    } catch (err) {
      console.log("Lỗi xóa nhạc:", err);
    }
  };

  // Hàm xóa background
  const handleRemoveBackground = () => {
    setBackgroundImage(null);
    localStorage.removeItem("toeic_background");
    playSound("click");
  };

  useEffect(() => {
    if (currentUser) {
      const hasSeenTutorial = localStorage.getItem("toeic_tutorial_seen");
      if (!hasSeenTutorial) {
        setShowTutorial(true);
      } else {
        forcePlayMusic();
      }
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser]);

  useEffect(() => {
    globalBgm.volume = volume;
    localStorage.setItem("toeic_music_volume", String(volume));
  }, [volume]);

  // 💾 Lưu lại bài nhạc đang chọn (kể cả nhạc tự tải lên) để mở web lại vẫn đúng bài đó
  useEffect(() => {
    localStorage.setItem("toeic_music_track_id", currentTrackId);
  }, [currentTrackId]);

  // 💾 Lưu lại trạng thái bật/tắt nhạc
  useEffect(() => {
    localStorage.setItem("toeic_music_playing", String(isMusicPlaying));
  }, [isMusicPlaying]);

  // Mắt thần tự động dừng nhạc khi thu nhỏ web
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.hidden) {
        globalBgm.pause();
      } else {
        // ĐÃ FIX: Bật lại nhạc cho cả Sổ tay khi mở lại web
        if (isMusicPlaying && (screen === "home" || screen === "notebook") && !showTutorial && currentUser) {
          tryPlayGlobalBgm("Lỗi bật lại nhạc:");
        }
      }
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => document.removeEventListener("visibilitychange", handleVisibilityChange);
  }, [isMusicPlaying, screen, showTutorial, currentUser]);

  useEffect(() => {
    const handleEnded = () => {
      setCurrentTrackId((prevId) => {
        const idx = playlist.findIndex((t) => t.id === prevId);
        const nextIdx = idx >= 0 ? (idx + 1) % playlist.length : 0;
        return playlist[nextIdx]?.id || prevId;
      });
    };
    globalBgm.addEventListener("ended", handleEnded);
    return () => globalBgm.removeEventListener("ended", handleEnded);
  }, [playlist]);

  useEffect(() => {
    if (!currentTrack) return;
    if (lastLoadedTrackIdRef.current !== currentTrack.id) {
      globalBgm.src = currentTrack.src;
      lastLoadedTrackIdRef.current = currentTrack.id;
    }
    // ĐÃ FIX: Đổi bài hát thì phát nhạc cho cả Sổ tay
    if (isMusicPlaying && (screen === "home" || screen === "notebook") && !showTutorial) {
      tryPlayGlobalBgm("Đợi tương tác...");
    }
  }, [currentTrackId, currentTrack, isMusicPlaying, screen, showTutorial]);

  useEffect(() => {
    // ĐÃ FIX: Cho phép nhạc phát khi đang ở Trang chủ HOẶC Sổ tay
    if ((screen === "home" || screen === "notebook") && isMusicPlaying && !showTutorial && currentUser) {
      tryPlayGlobalBgm("Đợi tương tác...");
    } else {
      globalBgm.pause();
    }
  }, [screen, isMusicPlaying, showTutorial, currentUser]);

  const toggleMusic = () => {
    playSound("click");
    if (isMusicPlaying) {
      globalBgm.pause();
    } else {
      globalBgm.play().catch(() => alert("Vui lòng click nhẹ vào màn hình 1 cái rồi bật lại nhạc nhé!"));
    }
    setIsMusicPlaying(!isMusicPlaying);
  };

  const playNextTrack = () => {
    playSound("click");
    setCurrentTrackId((prevId) => {
      const idx = playlist.findIndex((t) => t.id === prevId);
      const nextIdx = idx >= 0 ? (idx + 1) % playlist.length : 0;
      return playlist[nextIdx]?.id || prevId;
    });
    if (!isMusicPlaying) setIsMusicPlaying(true);
  };

  // 🎶 Cho người dùng chọn thẳng 1 bài nhạc cụ thể (kể cả nhạc tự tải lên)
  const selectTrack = (id) => {
    playSound("click");
    setCurrentTrackId(id);
    if (!isMusicPlaying) setIsMusicPlaying(true);
  };
  
  const [globalStats, setGlobalStats] = useState({
    vocab: { correct: 0, total: 0, learnedWords: [] },
    collocation: { correct: 0, total: 0, learnedWords: [] },
<<<<<<< HEAD
    grammar: { correct: 0, total: 0, learnedWords: [] },
    reviewSchedule: []
  });

  // HÀM LẤY TỔNG SỐ CÂU TỪ GOOGLE SHEET CHẠY NGẦM ĐÃ FIX LỖI CACHE ĐÃ FIX LỖI CACHE
=======
    grammar: { correct: 0, total: 0, learnedWords: [] }
  });

>>>>>>> db61ebddcc0367505d9b208cf01cdd45017a13e1
  // HÀM LẤY TỔNG SỐ CÂU TỪ GOOGLE SHEET CHẠY NGẦM ĐÃ FIX LỖI CACHE
  useEffect(() => {
    const fetchTotalWords = async () => {
      try {
        const SHEET_ID = "1nAdOxZBZ3-Bawh3Ks54KaIYLPgGZfTuchebwbCYW8dU";
        const fetchSheetRows = async (sheetName) => {
          const url = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:json&headers=1&sheet=${sheetName}`;
          const res = await fetch(url);
          const text = await res.text();
          const jsonString = text.substring(text.indexOf('{'), text.lastIndexOf('}') + 1);
          const result = JSON.parse(jsonString);
          return result.table.rows.length;
        };

        const vocabRows = await fetchSheetRows("Vocab");
        setTotalDbWords(vocabRows);
        localStorage.setItem("toeic_total_db_words", vocabRows);
        
        const collocRows = await fetchSheetRows("Collocation");
        setTotalCollocDbWords(collocRows);
        localStorage.setItem("toeic_total_colloc_db_words", collocRows);
      } catch (e) {
        console.error("Lỗi đếm tổng số từ:", e);
      }
    };

    fetchTotalWords();
  }, []); 

  // Tìm dòng ~7350: useEffect(() => { const fetchTotalWords = async () => { ... }
// SAU useEffect đó, THÊM useEffect mới:

// ===== FETCH VOCAB DATA CHO FARM GAME =====
useEffect(() => {
  const fetchVocabForFarm = async () => {
    try {
      const SHEET_ID = "1nAdOxZBZ3-Bawh3Ks54KaIYLPgGZfTuchebwbCYW8dU";
      const url = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:json&headers=1&sheet=Vocab`;
      const response = await fetch(url);
      const text = await response.text();
      const jsonString = text.substring(text.indexOf("{"), text.lastIndexOf("}") + 1);
      const result = JSON.parse(jsonString);
      const headers = result.table.cols.map(col => col.label ? col.label.toLowerCase().trim() : "");
      let fullData = result.table.rows.map(row => {
        let obj = {};
        headers.forEach((header, index) => {
          obj[header] = (row.c[index] && row.c[index].v) ? row.c[index].v.toString() : "";
        });
        return obj;
      });
      setVocabData(fullData);
    } catch (e) {
      console.error("Lỗi fetch vocab cho Farm:", e);
    }
  };
  if (currentUser) fetchVocabForFarm();
}, [currentUser]);

  useEffect(() => {
    const timeout = setTimeout(() => setAuthChecking(false), 8000);

        const unsubscribe = onAuthStateChanged(auth, async (user) => {
      clearTimeout(timeout);
      if (window.__skipAuthGuard) return; // 👈 bỏ qua khi đang trong luồng đặt username
      if (user) {
        if (!user.emailVerified) {
          setCurrentUser(null);
          setAuthChecking(false);
          await signOut(auth);
          return;
        }
        setCurrentUser(user);
        const docRef = doc(db, "users", user.uid);
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
          const data = docSnap.data();
          
          // Fallback cho user cũ bảo vệ cấu trúc mảng mới
          if (!data.vocab) data.vocab = { correct: 0, total: 0, learnedWords: [] };
          if (!data.vocab.learnedWords) data.vocab.learnedWords = [];
          if (!data.collocation) data.collocation = { correct: 0, total: 0, learnedWords: [] };
          if (!data.collocation.learnedWords) data.collocation.learnedWords = [];
          if (!data.grammar) data.grammar = { correct: 0, total: 0, learnedWords: [] };
          if (!data.grammar.learnedWords) data.grammar.learnedWords = [];
<<<<<<< HEAD
          if (!Array.isArray(data.reviewSchedule)) data.reviewSchedule = [];
=======
>>>>>>> db61ebddcc0367505d9b208cf01cdd45017a13e1
          
          setGlobalStats(data);
          // Load custom grammar notes
          if (data.grammar && data.grammar.customNotes) {
            setCustomGrammarNotes(data.grammar.customNotes);
          }
        }
      } else {
        setCurrentUser(null);
      }
      setAuthChecking(false);
    });
    return () => unsubscribe();
  }, []);

  // Tự động sinh đề ngữ pháp khi vào web (nếu chưa có đủ câu trong Sổ tay)
  const isPreloadingRef = useRef(false);
  useEffect(() => {
    return;
    const autoPreloadGrammar = async () => {
      if (!currentUser) return;
      if (isPreloadingRef.current) return;

        // ===== THÊM KIỂM TRA NGÀY =====
      const lastPreloadDate = localStorage.getItem(`toeic_last_preload_${currentUser.uid}`);
      const today = new Date().toLocaleDateString();
      
      if (lastPreloadDate === today) {
        console.log("📅 Hôm nay đã sinh đề ngữ pháp rồi, bỏ qua!");
        return;
      }

      const grammarStats = globalStats.grammar;
      const allNotebook = [
        ...(grammarStats.savedWords || []),
        ...(grammarStats.wrongWords || []),
        ...(grammarStats.masteredWords || []),
      ];
      // Đếm câu hỏi hợp lệ (có trường question) trong Sổ tay
      const validCount = allNotebook.filter(q => q && typeof q === 'object' && q.question).length;

      // Nếu đã có đủ 90 câu (30 × 3 part) thì thôi
      if (validCount >= 90) return;

      const GEMINI_API_KEY = getActiveKey();
      if (!GEMINI_API_KEY || String(GEMINI_API_KEY).includes("DÁN_MÃ")) return;

      isPreloadingRef.current = true;

      // Sinh 30 câu cho từng part còn thiếu
      const partsToGenerate = ["part5", "part6", "part7"];

      const shuffleArr = (arr) => {
        const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a;
      };
      const stripPrefix = (str) => (str || "").replace(/^\s*[A-Da-d][).:：\-]\s*/g, '').trim();
      const normalizeAnswer = (origOpts, shuffledOpts, answer) => {
        let clean = stripPrefix(answer);
        const match = shuffledOpts.find(o => stripPrefix(o).toLowerCase() === clean.toLowerCase());
        if (match) return match;
        if (/^[a-d]$/i.test(clean)) {
          const idx = clean.toUpperCase().charCodeAt(0) - 65;
          const text = origOpts[idx];
          if (text) { const m2 = shuffledOpts.find(o => stripPrefix(o).toLowerCase() === stripPrefix(text).toLowerCase()); if (m2) return m2; }
        }
        return answer;
      };

      try {
        // Đảm bảo document tồn tại trước khi updateDoc
        const userDocRef = doc(db, "users", currentUser.uid);
        const userDocSnap = await getDoc(userDocRef);
        if (!userDocSnap.exists()) {
          await setDoc(userDocRef, {
            vocab: { correct: 0, total: 0, learnedWords: [] },
            collocation: { correct: 0, total: 0, learnedWords: [] },
            grammar: { correct: 0, total: 0, learnedWords: [], savedWords: [], wrongWords: [], masteredWords: [] }
          });
        }

        // Cache model name
        if (!window.globalCachedModel) {
          const listRes = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${GEMINI_API_KEY}`);
          const listData = await listRes.json();
          if (listData.error) { isPreloadingRef.current = false; return; }
          const textModels = (listData.models || []).filter(m => m.supportedGenerationMethods?.includes("generateContent"));
          const flashModel = textModels.find(m => m.name.includes("1.5-flash")) || textModels.find(m => m.name.includes("flash"));
<<<<<<< HEAD
          window.globalCachedModel = flashModel ? flashModel.name : (textModels[0]?.name || "models/gemini-3.8-flash");
=======
          window.globalCachedModel = flashModel ? flashModel.name : (textModels[0]?.name || "models/gemini-1.5-flash");
>>>>>>> db61ebddcc0367505d9b208cf01cdd45017a13e1
        }

        const existingQSet = new Set(allNotebook.filter(q => q?.question).map(q => q.question));
        let totalNewQuestions = [];

        for (const part of partsToGenerate) {
          // Đếm số câu của part này đã có trong notebook
          const partKeyword = part === "part5" ? "điền từ" : part === "part6" ? "Part 6" : "Part 7";
          // Sinh đơn giản: luôn sinh 30 câu mới cho mỗi part, lọc trùng trước khi lưu
          const isPassage = part === "part6" || part === "part7";
          let prompt = "";
          if (!isPassage) {
            prompt = `Bạn là chuyên gia TOEIC. Tạo 30 câu hỏi PART 5 (hoàn thành câu). Trả về DUY NHẤT 1 mảng JSON không có chữ thừa. Mỗi câu có đúng 1 chỗ trống (___), 4 đáp án, 1 đúng. Đa dạng điểm ngữ pháp.
[{"passage":"","question":"Câu có ___","options":["A","B","C","D"],"answer":"đáp án đúng","explanation":{"translation":"Dịch tiếng Việt","grammar_points":"Điểm ngữ pháp","wrong_options":"- đáp án: lý do sai","key_vocab":"- từ: nghĩa"}}]`;
          } else {
            const qPerDoc = part === "part6" ? 4 : 5;
            const numDocs = Math.ceil(30 / qPerDoc);
            prompt = `Bạn là chuyên gia TOEIC. Tạo ${numDocs} đoạn văn cho ${part.toUpperCase()}, mỗi đoạn có đúng ${qPerDoc} câu hỏi. Trả về DUY NHẤT 1 mảng JSON.
${part === "part6" ? "Đoạn văn có 4 chỗ trống ___1___ ___2___ ___3___ ___4___, mỗi câu hỏi tương ứng 1 chỗ trống." : "Đoạn văn hoàn chỉnh, câu hỏi đọc hiểu đa dạng."}
[{"doc_type":"text","passage":"Đoạn văn","questions":[{"question":"Câu hỏi","options":["","","",""],"answer":"đáp án đúng","explanation":{"translation":"Dịch/giải thích","grammar_points":"Kỹ năng","wrong_options":"- đáp án: lý do sai","key_vocab":"- từ: nghĩa"}}]}]`;
          }

          try {
            const reqBody = { contents: [{ parts: [{ text: prompt }] }] };
            if (window.globalCachedModel?.includes("1.5")) {
              reqBody.generationConfig = { response_mime_type: "application/json" };
            }
            const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/${window.globalCachedModel}:generateContent?key=${getActiveKey()}`, {
              method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(reqBody)
            });
            const data = await res.json();
            if (data.error) {
              const msg = data.error.message?.toLowerCase() || "";
              if (msg.includes("quota") || msg.includes("429") || data.error.code === 429) {
                break; // Hết quota thì dừng, không báo lỗi
              }
              console.warn(`[PRELOAD] Lỗi sinh ${part}:`, data.error.message);
              continue;
            }
            let rawText = data.candidates[0].content.parts[0].text;
            rawText = rawText.replace(/```json/g, '').replace(/```/g, '').trim();
            const parsed = JSON.parse(rawText);

            let partPool = [];
            if (!isPassage) {
              partPool = parsed.map(q => {
                const orig = [...q.options]; const shuffled = shuffleArr(q.options);
                return { ...q, options: shuffled, answer: normalizeAnswer(orig, shuffled, q.answer) };
              });
            } else {
              parsed.forEach(doc => {
                doc.questions.forEach(q => {
                  const orig = [...q.options]; const shuffled = shuffleArr(q.options);
                  partPool.push({ passage: doc.passage, doc_type: doc.doc_type || "", question: q.question, options: shuffled, answer: normalizeAnswer(orig, shuffled, q.answer), explanation: q.explanation });
                });
              });
            }

            const newForThisPart = partPool.filter(q => q.question && !existingQSet.has(q.question));
            newForThisPart.forEach(q => existingQSet.add(q.question));
            totalNewQuestions = [...totalNewQuestions, ...newForThisPart];

            // Delay nhẹ tránh spam API
            await new Promise(r => setTimeout(r, 1500));
          } catch(partErr) {
            console.warn(`[PRELOAD] Lỗi khi sinh ${part}:`, partErr);
          }
        }

        // Lưu tất cả câu mới vào Sổ tay trực tiếp qua Firebase
        if (totalNewQuestions.length > 0 && currentUser) {
          const normalizeQ = (w) => w ? w.toLowerCase().replace(/\s*\(.*?\)\s*/g, '').trim() : "";
          const currentState = globalStats.grammar || {};
          let cleanSaved = [...(currentState.savedWords || [])];

          for (const q of totalNewQuestions) {
            const normStr = normalizeQ(q.question || q.word || "");
            if (!normStr) continue;
            const alreadyIn = cleanSaved.some(w => {
              const wStr = typeof w === 'string' ? w : (w.question || w.word || "");
              return normalizeQ(wStr) === normStr;
            });
            if (!alreadyIn) cleanSaved.push(q);
            localStorage.setItem(`toeic_last_preload_${currentUser.uid}`, new Date().toLocaleDateString());

          }

          try {
            await updateDoc(doc(db, "users", currentUser.uid), {
              "grammar.savedWords": cleanSaved
            });
            setGlobalStats(prev => ({
              ...prev,
              grammar: { ...prev.grammar, savedWords: cleanSaved }
            }));
          } catch(saveErr) {
            console.warn("[PRELOAD] Lỗi lưu Sổ tay:", saveErr);
          }
        }
      } catch(e) {
        console.warn("[PRELOAD] Lỗi preload grammar:", e);
      } finally {
        isPreloadingRef.current = false;
      }
    };
    
    // Delay 2s sau khi login để Firebase load xong globalStats
    const preloadTimer = setTimeout(autoPreloadGrammar, 2000);
    return () => clearTimeout(preloadTimer);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser]);

  const disableRightClick = (e) => e.preventDefault();

  const handleLogout = async () => {
    playSound("click");
    await signOut(auth);
    setCurrentUser(null);
    globalBgm.pause(); 
    setIsMusicPlaying(false);
  };

<<<<<<< HEAD
  const bumpTodayMastered = () => {
    const v = (parseInt(localStorage.getItem("toeic_today_mastered")) || 0) + 1;
    localStorage.setItem("toeic_today_mastered", v.toString());
    setTodayMasteredCount(v);
  };

  // --- TRUYỀN THÊM TỪ/CÂU HỎI VÀO CƠ SỞ DỮ LIỆU (ĐÃ FIX: X-QUANG CHỐNG TRÙNG) ---
  const updateGlobalStats = async (type, isCorrect, itemValue = null, itemPayload = itemValue) => {
=======
  // --- TRUYỀN THÊM TỪ/CÂU HỎI VÀO CƠ SỞ DỮ LIỆU (ĐÃ FIX: X-QUANG CHỐNG TRÙNG) ---
  const updateGlobalStats = async (type, isCorrect, itemValue = null) => {
>>>>>>> db61ebddcc0367505d9b208cf01cdd45017a13e1
    if (!currentUser) return;
    
    const newCorrect = globalStats[type].correct + (isCorrect ? 1 : 0);
    const newTotal = globalStats[type].total + 1;
    
    const currentState = globalStats[type] || {};
<<<<<<< HEAD
    const newReviewSchedule = scheduleStudyAnswer(
      globalStats.reviewSchedule,
      type,
      itemPayload,
      isCorrect
    );

    // MÁY QUÉT X-QUANG: Xóa chữ hoa, xóa khoảng trắng thừa, lột sạch các tag loại từ (n), (v)...
    const normalizeWord = (w) => { const t = typeof w === "string" ? w : (w?.word || w?.question || ""); return t.toLowerCase().replace(/\s*\(.*?\)\s*/g, "").trim(); };

    const updatePayload = {
      [`${type}.correct`]: newCorrect,
      [`${type}.total`]: newTotal,
      reviewSchedule: newReviewSchedule
=======

    // MÁY QUÉT X-QUANG: Xóa chữ hoa, xóa khoảng trắng thừa, lột sạch các tag loại từ (n), (v)...
    const normalizeWord = (w) => w ? w.toLowerCase().replace(/\s*\(.*?\)\s*/g, '').trim() : "";

    const updatePayload = {
      [`${type}.correct`]: newCorrect,
      [`${type}.total`]: newTotal
>>>>>>> db61ebddcc0367505d9b208cf01cdd45017a13e1
    };

    let newSaved = currentState.savedWords || [];
    let newWrong = currentState.wrongWords || [];
    let newMastered = currentState.masteredWords || [];
    let shouldUpdateArrays = false;

    if (itemValue) {
      updatePayload[`${type}.learnedWords`] = arrayUnion(itemValue);

      if (!isCorrect && type !== "grammar") {
          const normStr = normalizeWord(itemValue);
<<<<<<< HEAD

=======
          
>>>>>>> db61ebddcc0367505d9b208cf01cdd45017a13e1
          // Chỉ thêm vào Ô Đỏ nếu chưa có, KHÔNG xóa khỏi Ô Vàng
          const alreadyWrong = newWrong.some(w => normalizeWord(w) === normStr);
          if (!alreadyWrong) {
              newWrong.push(itemValue);
              updatePayload[`${type}.wrongWords`] = newWrong;
              shouldUpdateArrays = true;
          }
      }
<<<<<<< HEAD
      // Tu lam dung lai o cac lan on sau thi tu roi khoi O do (truoc day chi co
      // cach chuyen thu cong), va du dieu kien thi len O xanh (da thuoc):
      // can nho dung qua it nhat 3 lan-doc-cach, lan on gan nhat cach >= 7 ngay.
      if (isCorrect && type !== "grammar") {
          const normStr = normalizeWord(itemValue);
          const scheduledEntry = newReviewSchedule.find(
            (e) => e?.type === type && normalizeWord(e.item?.word || e.item?.question || "") === normStr
          );
          if (scheduledEntry && scheduledEntry.reps >= 2 && newWrong.some(w => normalizeWord(w) === normStr)) {
              newWrong = newWrong.filter(w => normalizeWord(w) !== normStr);
              updatePayload[`${type}.wrongWords`] = newWrong;
              shouldUpdateArrays = true;
          }
          if (scheduledEntry && scheduledEntry.reps >= 3 && scheduledEntry.intervalDays >= 7
              && !newMastered.some(w => normalizeWord(w) === normStr)) {
              newMastered.push(itemValue);
              updatePayload[`${type}.masteredWords`] = newMastered;
              shouldUpdateArrays = true;
              bumpTodayMastered();
          }
      }
=======
>>>>>>> db61ebddcc0367505d9b208cf01cdd45017a13e1
    }

    try {
      await updateDoc(doc(db, "users", currentUser.uid), updatePayload);
    } catch(e) { console.error("Lỗi cập nhật tiến độ:", e); }

    setGlobalStats(prev => {
      const newState = { ...prev };
      newState[type] = { ...newState[type], correct: newCorrect, total: newTotal };
<<<<<<< HEAD

      if (itemValue) {
        const currentWords = prev[type].learnedWords || [];
        if (!currentWords.includes(itemValue)) {
          newState[type].learnedWords = [...currentWords, itemValue];
        }
        if (shouldUpdateArrays) {
          newState[type].savedWords = newSaved;
          newState[type].wrongWords = newWrong;
          newState[type].masteredWords = newMastered;
        }
      }
      newState.reviewSchedule = newReviewSchedule;
=======
      
      if (itemValue) {
        const currentWords = prev[type].learnedWords || [];
        if (!currentWords.includes(itemValue)) {
           newState[type].learnedWords = [...currentWords, itemValue];
        }
        
        if (shouldUpdateArrays) {
            newState[type].savedWords = newSaved;
            newState[type].wrongWords = newWrong;
            newState[type].masteredWords = newMastered;
        }
      }
>>>>>>> db61ebddcc0367505d9b208cf01cdd45017a13e1
      return newState;
    });
  };

<<<<<<< HEAD
  const dueStudyItems = getDueStudyItems(globalStats.reviewSchedule);
  const startReviewSession = (type) => {
    const reviewItems = dueStudyItems
      .filter((entry) => entry.type === type)
      .slice(0, 20);
    if (reviewItems.length === 0) return;

    setQuizSettings({
      difficultyLevel: 1,
      quizLimit: reviewItems.length,
      timePerQuestion: 30,
      requiredStreak: 3,
      survivalLives: 3,
      timeAttackSeconds: 30,
      toeicPart: "part5",
      dataSource: "default",
      grammarSource: "default",
      reviewItems
    });
    setScreen(type === "grammar" ? "grammar" : type);
  };

  // --- PHIEN ON THONG MINH: dung hang doi the theo thu tu uu tien ---
  // 1) The den han trong lich SM-2, 2) tu sai o do, 3) tu moi trong so tay.
  // Nho vay tai khoan chua tung lam bai (chua co lich) van hoc ngay duoc.
  const buildSmartQueue = () => {
    const seen = new Set();
    const queue = [];
    const push = (type, item, entry) => {
      const key = getStudyItemKey(type, item);
      if (!key || seen.has(key)) return false;
      seen.add(key);
      queue.push({ key, type, item, entry: entry || null });
      return true;
    };
    const enrich = (type, w) => {
      const wordStr = typeof w === "string" ? w : (w?.word || "");
      const clean = wordStr.replace(/\s*\([^)]*\)\s*/g, " ").trim().toLowerCase();
      const found = (globalStats[type]?.addedWordsObj || []).find(
        (o) => typeof o === "object" && (o.word || "").replace(/\s*\([^)]*\)\s*/g, " ").trim().toLowerCase() === clean
      );
      return found || (typeof w === "object" ? w : { word: wordStr });
    };
    const findEntry = (type, item) =>
      (globalStats.reviewSchedule || []).find((e) => e.id === getStudyItemKey(type, item)) || null;

    dueStudyItems.forEach((e) => push(e.type, e.item, e));
    ["vocab", "collocation"].forEach((type) => {
      (globalStats[type]?.wrongWords || []).forEach((w) => {
        const it = enrich(type, w);
        push(type, it, findEntry(type, it));
      });
    });
    let newAdded = 0;
    ["vocab", "collocation", "grammar"].forEach((type) => {
      (globalStats[type]?.savedWords || []).forEach((w) => {
        if (newAdded >= 10 || queue.length >= 20) return;
        const it = type === "grammar"
          ? (typeof w === "object" ? w : { question: String(w) })
          : enrich(type, w);
        if (push(type, it, findEntry(type, it))) newAdded += 1;
      });
    });
    return queue.slice(0, 20);
  };
  const smartQueuePreview = buildSmartQueue();
  const studyOverview = getStudyStats(globalStats.reviewSchedule);

  // --- HOC THEO CHU DE: tien do tung chu de (10 chu de TOEIC + nhom tong hop) ---
  // Nguon tu gom ca kho Google Sheet lan ngan hang tu theo chu de (khong trung lap)
  const topicWordSource = useMemo(() => {
    const seen = new Set();
    const out = [];
    (vocabData || []).forEach((w) => {
      if (!w?.word) return;
      const k = normalizeTopicWord(w);
      if (!k || seen.has(k)) return;
      seen.add(k);
      out.push(w);
    });
    TOEIC_TOPICS.forEach((t) => {
      (TOPIC_WORD_BANK[t.id] || []).forEach(([word, meaning]) => {
        const k = normalizeTopicWord(word);
        if (!k || seen.has(k)) return;
        seen.add(k);
        out.push({ word, phonetic: "", meaning, usage: "", topicId: t.id, topic: t.label });
      });
    });
    return out;
  }, [vocabData]);

  const topicStats = useMemo(() => {
    const learned = new Set();
    const mastered = new Set();
    const due = new Set();
    (globalStats.reviewSchedule || []).forEach((e) => {
      if (e.type !== "vocab") return;
      const k = normalizeTopicWord(e.item);
      if (!k) return;
      learned.add(k);
      if ((e.reps ?? e.correctStreak ?? 0) >= 3) mastered.add(k);
    });
    (globalStats.vocab?.learnedWords || []).forEach((w) => learned.add(normalizeTopicWord(w)));
    (globalStats.vocab?.masteredWords || []).forEach((w) => {
      const k = normalizeTopicWord(w);
      learned.add(k);
      mastered.add(k);
    });
    getDueStudyItems(globalStats.reviewSchedule).forEach((e) => {
      if (e.type === "vocab") due.add(normalizeTopicWord(e.item));
    });
    return buildTopicStats(topicWordSource, { learnedKeys: learned, masteredKeys: mastered, dueKeys: due });
  }, [topicWordSource, globalStats.reviewSchedule, globalStats.vocab?.learnedWords, globalStats.vocab?.masteredWords]);
  const topicsCompletedCount = topicStats.filter((s) => s.id !== TOPIC_GENERAL_ID && isTopicCompleted(s)).length;

  // Xep hang the cho 1 chu de: den han truoc, tu moi tiep theo, da hoc chua den han de day sau (toi da 15 the/phien)
  const buildTopicQueue = (topicId) => {
    const entryByWord = new Map();
    (globalStats.reviewSchedule || []).filter((e) => e.type === "vocab")
      .forEach((e) => entryByWord.set(normalizeTopicWord(e.item), e));
    const nowMs = Date.now();
    const due = [];
    const fresh = [];
    const learned = [];
    topicWordSource.forEach((w) => {
      if (!w?.word || classifyWordTopic(w) !== topicId) return;
      const entry = entryByWord.get(normalizeTopicWord(w)) || null;
      const item = { key: getStudyItemKey("vocab", w), type: "vocab", item: w, entry };
      const dueAt = entry ? Date.parse(entry.nextReviewAt) : NaN;
      if (entry && Number.isFinite(dueAt) && dueAt <= nowMs) due.push(item);
      else if (!entry) fresh.push(item);
      else learned.push(item);
    });
    return [...due, ...fresh, ...learned].slice(0, 15);
  };

  // On tron tat ca chu de (mo khoa khi hoc xong 10 chu de): the den han truoc,
  // con lai boc tham tu da thuoc de xao tron giua cac chu de nhu thi that.
  const buildTopicMixedQueue = () => {
    const dueVocab = dueStudyItems
      .filter((e) => e.type === "vocab")
      .map((e) => ({ key: e.id, type: "vocab", item: e.item, entry: e }));
    const entryByWord = new Map();
    (globalStats.reviewSchedule || []).filter((e) => e.type === "vocab")
      .forEach((e) => entryByWord.set(normalizeTopicWord(e.item), e));
    const pool = topicWordSource
      .map((w) => ({ w, entry: entryByWord.get(normalizeTopicWord(w)) || null }))
      .filter(({ entry }) => entry && (entry.reps ?? entry.correctStreak ?? 0) >= 2)
      .map(({ w, entry }) => ({ key: getStudyItemKey("vocab", w), type: "vocab", item: w, entry }));
    const shuffled = shuffleArray(pool);
    const seen = new Set();
    return [...dueVocab, ...shuffled]
      .filter((it) => {
        if (!it.key || seen.has(it.key)) return false;
        seen.add(it.key);
        return true;
      })
      .slice(0, 20);
  };

  const handleStartTopicLearning = (topicId) => {
    const queue = topicId === "mixed" ? buildTopicMixedQueue() : buildTopicQueue(topicId);
    if (!queue.length) return;
    playSound("click");
    setSmartPresetQueue(queue);
    setScreen("smart_review");
  };

  // Cham diem trong phien on thong minh: len lich SM-2 + cap nhat diem so va cac o.
  const handleSmartGrade = async (type, item, grade) => {
    if (!currentUser) return;
    const isGood = grade >= 2;
    const newSchedule = scheduleStudyGrade(globalStats.reviewSchedule, type, item, grade);
    const scheduledEntry = newSchedule.find((e) => e.id === getStudyItemKey(type, item));
    const cur = globalStats[type] || {};
    const norm = (w) => (typeof w === "string" ? w : (w?.word || w?.question || ""))
      .toLowerCase().replace(/\s*\(.*?\)\s*/g, " ").trim();
    const wordStr = typeof item === "string" ? item : (item?.word || item?.question || "");
    const inList = (arr) => (arr || []).some((w) => norm(w) === norm(wordStr));

    let wrong = [...(cur.wrongWords || [])];
    let mastered = [...(cur.masteredWords || [])];
    const payload = {
      [`${type}.correct`]: (cur.correct || 0) + (isGood ? 1 : 0),
      [`${type}.total`]: (cur.total || 0) + 1,
      reviewSchedule: newSchedule,
    };

    if (type !== "grammar" && wordStr) {
      if (!isGood && !inList(wrong)) {
        wrong.push(wordStr);
        payload[`${type}.wrongWords`] = wrong;
      }
      if (isGood && scheduledEntry && scheduledEntry.reps >= 2 && inList(wrong)) {
        wrong = wrong.filter((w) => norm(w) !== norm(wordStr));
        payload[`${type}.wrongWords`] = wrong;
      }
      if (isGood && scheduledEntry && scheduledEntry.reps >= 3 && scheduledEntry.intervalDays >= 7 && !inList(mastered)) {
        mastered.push(wordStr);
        payload[`${type}.masteredWords`] = mastered;
        bumpTodayMastered();
      }
    }

    try {
      await updateDoc(doc(db, "users", currentUser.uid), payload);
    } catch (e) {
      console.error("Loi luu diem phien on thong minh:", e);
    }
    setGlobalStats((prev) => ({
      ...prev,
      reviewSchedule: newSchedule,
      [type]: {
        ...prev[type],
        correct: (prev[type]?.correct || 0) + (isGood ? 1 : 0),
        total: (prev[type]?.total || 0) + 1,
        ...(payload[`${type}.wrongWords`] ? { wrongWords: wrong } : {}),
        ...(payload[`${type}.masteredWords`] ? { masteredWords: mastered } : {}),
      },
    }));
  };

=======
>>>>>>> db61ebddcc0367505d9b208cf01cdd45017a13e1
  if (authChecking) {
    return <div style={{textAlign:"center", marginTop:"100px"}}><h2>Đang kết nối hệ thống... ⏳</h2></div>;
  }

  if (!currentUser) {
    return (
      <div onContextMenu={disableRightClick} onClick={forcePlayMusic}>
        <AuthScreen />
      </div>
    );
  }


  // --- TÍNH NĂNG MỚI: LƯU TỪ VÀ ĐỊNH NGHĨA AI (HỖ TRỢ LƯU SỈ 1 LÚC NHIỀU TỪ CHỐNG GHI ĐÈ) ---
  const handleSaveDifficultWord = async (type, wordDataOrArray) => {
    if (!currentUser) return;
    playSound("click");

<<<<<<< HEAD
    const normalizeWord = (w) => { const t = typeof w === "string" ? w : (w?.word || w?.question || ""); return t.toLowerCase().replace(/\s*\(.*?\)\s*/g, "").trim(); };
=======
    const normalizeWord = (w) => w ? w.toLowerCase().replace(/\s*\(.*?\)\s*/g, '').trim() : "";
>>>>>>> db61ebddcc0367505d9b208cf01cdd45017a13e1
    
    // ĐÃ FIX: Chuyển thành mảng để xử lý chung (dù truyền vào 1 từ hay 10 từ)
    const wordsToProcess = Array.isArray(wordDataOrArray) ? wordDataOrArray : [wordDataOrArray];

    try {
        const currentState = globalStats[type] || {};
        let cleanSaved = [...(currentState.savedWords || [])];
        let cleanWrong = [...(currentState.wrongWords || [])];
        let cleanMastered = [...(currentState.masteredWords || [])];
        let cleanObjs = [...(currentState.addedWordsObj || [])];

        // Lắp từng từ vào mảng cục bộ trước
        for (let wordData of wordsToProcess) {
            const isFromAI = typeof wordData === "object";
            // Nếu là object (câu hỏi grammar), lấy question làm định danh
            let wordStr;
            if (isFromAI) {
              wordStr = wordData.question || wordData.word || JSON.stringify(wordData).slice(0, 50);
            } else {
              wordStr = wordData;
            }
            const normStr = normalizeWord(wordStr);

            // Càn quét và lọc sạch biến thể của từ này ở 3 Ô
            cleanSaved = cleanSaved.filter(w => {
              const wStr = typeof w === 'string' ? w : (w.question || w.word || "");
              return normalizeWord(wStr) !== normStr;
            });
            cleanWrong = cleanWrong.filter(w => {
              const wStr = typeof w === 'string' ? w : (w.question || w.word || "");
              return normalizeWord(wStr) !== normStr;
            });
            cleanMastered = cleanMastered.filter(w => {
              const wStr = typeof w === 'string' ? w : (w.question || w.word || "");
              return normalizeWord(wStr) !== normStr;
            });

            // Đưa từ chuẩn mới nhất vào đúng Ô Vàng
            cleanSaved.push(wordStr);
            
            if (isFromAI) {
                cleanObjs = cleanObjs.filter(obj => {
                  const objWord = obj.question || obj.word || "";
                  return normalizeWord(objWord) !== normStr;
                });
                cleanObjs.push(wordData);
            }
        }

        // Đẩy lên Firebase 1 lần duy nhất cho toàn bộ mảng
        const updatePayload = {
            [`${type}.savedWords`]: cleanSaved,
            [`${type}.wrongWords`]: cleanWrong,
            [`${type}.masteredWords`]: cleanMastered,
            [`${type}.addedWordsObj`]: cleanObjs
        };

        await updateDoc(doc(db, "users", currentUser.uid), updatePayload);
        
        setGlobalStats(prev => {
            const newState = { ...prev };
            newState[type] = { 
                ...newState[type], 
                savedWords: cleanSaved, 
                wrongWords: cleanWrong, 
                masteredWords: cleanMastered,
                addedWordsObj: cleanObjs
            };
            return newState;
        });
    } catch(e) { console.error("Lỗi lưu từ:", e); }
  };



  // === HÀM CHỈ CẬP NHẬT addedWordsObj (KHÔNG đụng đến savedWords/masteredWords/wrongWords) ===
  const handleUpdateWordObjs = async (type, newObjsArray) => {
    if (!currentUser) return;
    try {
      await updateDoc(doc(db, "users", currentUser.uid), {
        [`${type}.addedWordsObj`]: newObjsArray
      });
      setGlobalStats(prev => ({
        ...prev,
        [type]: { ...prev[type], addedWordsObj: newObjsArray }
      }));
    } catch(e) { console.error("Lỗi cập nhật addedWordsObj:", e); }
  };

  // === HÀM MỚI: UPLOAD FILE WORD NGỮ PHÁP + SO SÁNH NỘI DUNG MỚI ===
  const handleUploadGrammarFile = async (file) => {
    if (!currentUser) return;
    playSound("click");

    if (!file.name.toLowerCase().endsWith('.docx')) {
      alert("Chỉ hỗ trợ file .docx!");
      return;
    }

    try {
      const arrayBuffer = await file.arrayBuffer();
      const mammoth = await import('mammoth');
      const result = await mammoth.extractRawText({ arrayBuffer });
      const newContent = result.value.trim();

      if (!newContent) {
        alert("File rỗng hoặc không đọc được nội dung!");
        return;
      }

      // Lấy file cũ cùng tên (Grammar.docx) từ Firestore
      const userDocRef = doc(db, "users", currentUser.uid);
      const docSnap = await getDoc(userDocRef);
      let existingNote = null;
      let existingSummary = null;
      
      if (docSnap.exists()) {
        const notes = docSnap.data()?.grammar?.customNotes || [];
        // Tìm file cùng tên (không phân biệt hoa thường)
        existingNote = notes.find(n => n.filename.toLowerCase() === file.name.toLowerCase());
        
        // Lấy summary cũ nếu có
        const summaries = docSnap.data()?.grammar?.notesSummaries || {};
        existingSummary = summaries[existingNote?.id];
      }

      // So sánh nội dung mới với nội dung cũ
      let finalContent = newContent;
      let finalSummary = existingSummary?.text || "";
      let onlyNewPart = "";

      if (existingNote) {
        const oldContent = existingNote.content || "";
        
        // Nếu nội dung mới dài hơn nội dung cũ → có thêm phần mới
        if (newContent.length > oldContent.length) {
          // Tìm phần nội dung mới (thường là ở cuối)
          onlyNewPart = newContent.slice(oldContent.length);
          
          if (onlyNewPart.trim().length > 50) {
            // Chỉ tóm tắt phần mới nếu đủ dài
            finalContent = newContent; // Lưu toàn bộ
            
            // Gọi AI tóm tắt PHẦN MỚI
            const newSummary = await summarizeNewPartOnly(onlyNewPart, file.name);
            
            // Ghép summary cũ + summary mới
            finalSummary = existingSummary?.text 
              ? `${existingSummary.text}\n\n--- PHẦN MỚI (${new Date().toLocaleDateString('vi-VN')}) ---\n${newSummary}`
              : newSummary;
          } else {
            // Nội dung mới quá ngắn, không cần tóm tắt lại
            finalSummary = existingSummary?.text || "";
          }
        } else {
          // Nội dung không thay đổi hoặc ngắn hơn → giữ nguyên summary cũ
          finalSummary = existingSummary?.text || "";
        }
      }

      // Tạo object note mới
      const newNote = {
        id: existingNote?.id || Date.now().toString(),
        filename: file.name,
        content: finalContent,
        uploadedAt: new Date().toISOString(),
        version: (existingNote?.version || 0) + 1,
        lastSummaryUpdate: existingSummary?.text !== finalSummary ? new Date().toISOString() : (existingNote?.lastSummaryUpdate || null)
      };

      // Cập nhật summaries
      const updatedSummaries = {
        ...(docSnap.data()?.grammar?.notesSummaries || {}),
        [newNote.id]: {
          status: "done",
          text: finalSummary,
          savedAt: Date.now(),
          lastNewPart: onlyNewPart ? onlyNewPart.slice(0, 500) : null
        }
      };

      // Xóa file cũ nếu có (thay thế)
      let updatedNotes = [...(docSnap.data()?.grammar?.customNotes || [])];
      if (existingNote) {
        updatedNotes = updatedNotes.filter(n => n.id !== existingNote.id);
      }
      updatedNotes.push(newNote);

      // Lưu vào Firebase
      await updateDoc(userDocRef, {
        "grammar.customNotes": updatedNotes,
        "grammar.notesSummaries": updatedSummaries
      });

      // Cập nhật state local
      setCustomGrammarNotes(updatedNotes);

      alert(`✅ Đã cập nhật file "${file.name}"!\n${onlyNewPart ? "Đã tóm tắt phần nội dung mới." : "Nội dung không thay đổi, giữ nguyên tóm tắt cũ."}`);
    } catch (error) {
      console.error("Lỗi upload file Word:", error);
      alert("Có lỗi khi đọc file. Vui lòng thử file .docx khác.");
    }
  };

  // Hàm phụ: Tóm tắt phần nội dung mới
  const summarizeNewPartOnly = async (newPart, filename) => {
    try {
      if (!window.globalCachedModel) {
        const listRes = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${getActiveKey()}`);
        const listData = await listRes.json();
        const textModels = (listData.models || []).filter(m => m.supportedGenerationMethods?.includes("generateContent"));
        const flash = textModels.find(m => m.name.includes("1.5-flash")) || textModels.find(m => m.name.includes("flash")) || textModels[0];
<<<<<<< HEAD
        window.globalCachedModel = flash ? flash.name : "models/gemini-3.8-flash";
=======
        window.globalCachedModel = flash ? flash.name : "models/gemini-1.5-flash";
>>>>>>> db61ebddcc0367505d9b208cf01cdd45017a13e1
      }

      const truncated = newPart.length > 3000 ? newPart.slice(0, 3000) + "\n[...còn tiếp]" : newPart;

      const prompt = `Bạn là giáo viên TOEIC. Dưới đây là PHẦN NỘI DUNG MỚI được thêm vào file "${filename}". Hãy tóm tắt NGẮN GỌN những điểm chính trong phần mới này, tập trung vào công thức, cấu trúc, ví dụ mới. Viết bằng tiếng Việt, dạng bullet points.

  NỘI DUNG MỚI:
  ${truncated}

  Tóm tắt phần mới:`;

      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/${window.globalCachedModel}:generateContent?key=${getActiveKey()}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] })
      });
      const data = await res.json();

      if (data.error) throw new Error(data.error.message);
      return data.candidates?.[0]?.content?.parts?.[0]?.text || "Không thể tóm tắt phần mới.";
    } catch (err) {
      console.error("Lỗi tóm tắt phần mới:", err);
      return `*[Phần mới được thêm vào ngày ${new Date().toLocaleDateString('vi-VN')}]*\n(Xem chi tiết trong file gốc)`;
    }
  };

  // --- TÍNH NĂNG MỚI: DI CHUYỂN TỪ GIỮA CÁC DANH SÁCH (ĐÃ FIX X-QUANG CHỐNG TRÙNG) ---
  // --- TÍNH NĂNG MỚI: DI CHUYỂN TỪ GIỮA CÁC DANH SÁCH (ĐÃ FIX X-QUANG CHỐNG TRÙNG) ---
const handleMoveWord = async (type, fromList, toList, wordToMove) => {
  if (!currentUser) return;
  playSound("click");
  
  const normalizeWord = (w) => {
    if (!w) return "";
    if (typeof w === 'string') return w.toLowerCase().replace(/\s*\(.*?\)\s*/g, '').trim();
    const text = w.question || w.word || "";
    return text.toLowerCase().replace(/\s*\(.*?\)\s*/g, '').trim();
  };
  
  const wordText = typeof wordToMove === 'string' ? wordToMove : (wordToMove.question || wordToMove.word || "");
  const normStr = normalizeWord(wordText);
  
  const cleanObject = (obj) => {
    if (!obj || typeof obj !== 'object') return obj;
    if (typeof obj === 'string') return obj;
    
    const cleaned = {};
    for (const [key, value] of Object.entries(obj)) {
      if (value === undefined || value === null) continue;
      if (typeof value === 'function') continue;
      
      if (typeof value === 'object' && !Array.isArray(value)) {
        cleaned[key] = cleanObject(value);
      } else {
        cleaned[key] = value;
      }
    }
    return cleaned;
  };

  try {
    const currentState = globalStats[type] || {};
    
    // Lấy dữ liệu hiện tại
    let saved = [...(currentState.savedWords || [])];
    let wrong = [...(currentState.wrongWords || [])];
    let mastered = [...(currentState.masteredWords || [])];
    let addedObjs = [...(currentState.addedWordsObj || [])];
    
<<<<<<< HEAD
    // Tim ban ghi day du (co nghia) neu nguoi goi chi truyen chuoi tu:
    // nho vay tu khi sang o dich van giu duoc nghia chi tiet de xem lai.
    const sourceObj = typeof wordToMove === "string"
      ? [...addedObjs, ...saved, ...wrong, ...mastered].find(
          (x) => typeof x === "object" && x !== null && normalizeWord(x) === normStr
        )
      : null;

=======
>>>>>>> db61ebddcc0367505d9b208cf01cdd45017a13e1
    // ===== XÓA KHỎI MẢNG NGUỒN (fromList) =====
    if (fromList === "savedWords") {
      saved = saved.filter(w => normalizeWord(w) !== normStr);
    } else if (fromList === "wrongWords") {
      wrong = wrong.filter(w => normalizeWord(w) !== normStr);
    } else if (fromList === "masteredWords") {
      mastered = mastered.filter(w => normalizeWord(w) !== normStr);
    }
    
    // Chuẩn bị dữ liệu để lưu
<<<<<<< HEAD
    let itemToSave = (typeof wordToMove === "string" && sourceObj) ? cleanObject(sourceObj) : wordToMove;
    if (typeof itemToSave === 'object' && itemToSave !== null) {
      itemToSave = cleanObject(itemToSave);
=======
    let itemToSave = wordToMove;
    if (typeof wordToMove === 'object' && wordToMove !== null) {
      itemToSave = cleanObject(wordToMove);
>>>>>>> db61ebddcc0367505d9b208cf01cdd45017a13e1
      if (!itemToSave.question && !itemToSave.word && wordText) {
        itemToSave.question = wordText;
      }
    }
    
    // ===== KIỂM TRA TRÙNG TRƯỚC KHI THÊM VÀO MẢNG ĐÍCH =====
    if (toList === "savedWords") {
      const alreadyExists = saved.some(w => normalizeWord(w) === normStr);
      if (!alreadyExists) saved.push(itemToSave);
    } else if (toList === "wrongWords") {
      const alreadyExists = wrong.some(w => normalizeWord(w) === normStr);
      if (!alreadyExists) wrong.push(itemToSave);
    } else if (toList === "masteredWords") {
      const alreadyExists = mastered.some(w => normalizeWord(w) === normStr);
      if (!alreadyExists) {
        mastered.push(itemToSave);
        
        // Lưu vào localStorage để FarmGame biết
        localStorage.setItem("last_mastered_word", JSON.stringify({
          word: wordText,
          timestamp: Date.now()
        }));
        
        // Chỉ cộng KPI nếu từ này CHƯA TỪNG nằm trong Ô Xanh
        const isAlreadyMastered = (currentState.masteredWords || []).some(w => normalizeWord(w) === normStr);
        if (!isAlreadyMastered && type !== "grammar") {
          setTodayMasteredCount(prev => {
            const newVal = prev + 1;
            localStorage.setItem("toeic_today_mastered", newVal.toString());
            return newVal;
          });
        }
      }
      
      // ===== XÓA KHỎI addedWordsObj KHI CHUYỂN SANG Ô XANH =====
      // Từ đã thuộc thì không cần giữ lại trong addedWordsObj (ô vàng) nữa
      addedObjs = addedObjs.filter(obj => {
        const objWord = obj.question || obj.word || "";
        return normalizeWord(objWord) !== normStr;
      });
    }
    
    // Cập nhật lên Firebase
    const updatePayload = {
      [`${type}.savedWords`]: saved,
      [`${type}.wrongWords`]: wrong,
      [`${type}.masteredWords`]: mastered,
      [`${type}.addedWordsObj`]: addedObjs
    };
    
    await updateDoc(doc(db, "users", currentUser.uid), updatePayload);
    
    // Cập nhật state local
    setGlobalStats(prev => {
      const newState = { ...prev };
      newState[type] = { 
        ...newState[type], 
        savedWords: saved, 
        wrongWords: wrong, 
        masteredWords: mastered,
        addedWordsObj: addedObjs
      };
      return newState;
    });
    
  } catch (error) {
    console.error("Lỗi di chuyển từ:", error);
  }
};

  // --- TÍNH NĂNG MỚI: XÓA TỪ KHỎI SỔ TAY ---
  const handleRemoveWord = async (type, listType, wordToRemove) => {
    if (!currentUser) return;
    try {
      playSound("click");
      // 1. Xóa khỏi cơ sở dữ liệu đám mây (Firebase)
      await updateDoc(doc(db, "users", currentUser.uid), {
        [`${type}.${listType}`]: arrayRemove(wordToRemove)
      });
      
      // 2. Xóa khỏi màn hình hiển thị ngay lập tức
      setGlobalStats(prev => {
        const newState = { ...prev };
        const currentList = newState[type][listType] || [];
        newState[type][listType] = currentList.filter(w => w !== wordToRemove);
        return newState;
      });
    } catch(e) { console.error("Lỗi xóa từ:", e); }
  };


  const handleMoveManyWords = async (type, fromList, toList, wordsArray) => {
    if (!currentUser || !wordsArray || wordsArray.length === 0) return;
    playSound("click");
<<<<<<< HEAD
    const normalizeWord = (w) => { const t = typeof w === "string" ? w : (w?.word || w?.question || ""); return t.toLowerCase().replace(/\s*\(.*?\)\s*/g, "").trim(); };
=======
    const normalizeWord = (w) => w ? w.toLowerCase().replace(/\s*\(.*?\)\s*/g, '').trim() : "";
>>>>>>> db61ebddcc0367505d9b208cf01cdd45017a13e1
    const normSet = new Set(wordsArray.map(w => normalizeWord(w)));
    try {
        const currentState = globalStats[type] || {};
        let cleanSaved = (currentState.savedWords || []).filter(w => !normSet.has(normalizeWord(w)));
        let cleanWrong = (currentState.wrongWords || []).filter(w => !normSet.has(normalizeWord(w)));
        let cleanMastered = (currentState.masteredWords || []).filter(w => !normSet.has(normalizeWord(w)));

<<<<<<< HEAD
        // Lam giau cac tu dang gui dang chuoi bang ban ghi day du trong kho tu dien
        const enrichMoved = wordsArray.map((w) => {
            if (typeof w !== "string") return w;
            const found = [...(currentState.addedWordsObj || []), ...(currentState.savedWords || []), ...(currentState.wrongWords || []), ...(currentState.masteredWords || [])]
                .find((x) => typeof x === "object" && x !== null && normalizeWord(x) === normalizeWord(w));
            return found || w;
        });
        if (toList === "savedWords") cleanSaved = [...cleanSaved, ...enrichMoved];
        if (toList === "wrongWords") cleanWrong = [...cleanWrong, ...enrichMoved];
        if (toList === "masteredWords") {
            cleanMastered = [...cleanMastered, ...enrichMoved];
=======
        if (toList === "savedWords") cleanSaved = [...cleanSaved, ...wordsArray];
        if (toList === "wrongWords") cleanWrong = [...cleanWrong, ...wordsArray];
        if (toList === "masteredWords") {
            cleanMastered = [...cleanMastered, ...wordsArray];
>>>>>>> db61ebddcc0367505d9b208cf01cdd45017a13e1
            const alreadyMasteredNorms = new Set((currentState.masteredWords || []).map(w => normalizeWord(w)));
            const newlyMasteredCount = wordsArray.filter(w => !alreadyMasteredNorms.has(normalizeWord(w))).length;
            if (newlyMasteredCount > 0) {
                setTodayMasteredCount(prev => {
                    const newVal = prev + newlyMasteredCount;
                    localStorage.setItem("toeic_today_mastered", newVal.toString());
                    return newVal;
                });
            }
        }
        await updateDoc(doc(db, "users", currentUser.uid), {
            [`${type}.savedWords`]: cleanSaved,
            [`${type}.wrongWords`]: cleanWrong,
            [`${type}.masteredWords`]: cleanMastered
        });
        setGlobalStats(prev => {
            const newState = { ...prev };
            newState[type] = { ...newState[type], savedWords: cleanSaved, wrongWords: cleanWrong, masteredWords: cleanMastered };
            return newState;
        });
    } catch (error) { console.error("Lỗi di chuyển nhiều từ:", error); }
};

const handleRemoveManyWords = async (type, listType, wordsArray) => {
    if (!currentUser || !wordsArray || wordsArray.length === 0) return;
    try {
        playSound("click");
<<<<<<< HEAD
        const normalizeWord = (w) => { const t = typeof w === "string" ? w : (w?.word || w?.question || ""); return t.toLowerCase().replace(/\s*\(.*?\)\s*/g, "").trim(); };
=======
        const normalizeWord = (w) => w ? w.toLowerCase().replace(/\s*\(.*?\)\s*/g, '').trim() : "";
>>>>>>> db61ebddcc0367505d9b208cf01cdd45017a13e1
        const normSet = new Set(wordsArray.map(w => normalizeWord(w)));
        const cleanList = (globalStats[type][listType] || []).filter(w => !normSet.has(normalizeWord(w)));
        await updateDoc(doc(db, "users", currentUser.uid), {
            [`${type}.${listType}`]: cleanList
        });
        setGlobalStats(prev => {
            const newState = { ...prev };
            newState[type] = { ...newState[type], [listType]: cleanList };
            return newState;
        });
    } catch(e) { console.error("Lỗi xóa nhiều từ:", e); }
};

  
// TÍNH TOÁN SỐ TỪ TRONG SỔ TAY ĐỂ LÀM NGUỒN CUSTOM
  const customVocabSet = new Set([...(globalStats.vocab.savedWords || []), ...(globalStats.vocab.wrongWords || [])]);
  const customVocabCount = customVocabSet.size;

  const customCollocSet = new Set([...(globalStats.collocation.savedWords || []), ...(globalStats.collocation.wrongWords || [])]);
  const customCollocCount = customCollocSet.size;

  // --- ĐIỀU HƯỚNG MÀN HÌNH ---
<<<<<<< HEAD
  if (screen === "trainer") {
    return (
      <div style={{ height: "100vh", display: "flex", flexDirection: "column", background: "#f6f7f9" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "12px", padding: "10px 16px", background: "#123b56", color: "#fff", flexShrink: 0, flexWrap: "wrap" }}>
          <button type="button" onClick={() => { playSound("click"); setScreen("home"); }} style={{ background: "rgba(255,255,255,0.14)", color: "#fff", border: "1.5px solid rgba(255,255,255,0.45)", borderRadius: "999px", padding: "7px 14px", fontWeight: "800", fontSize: "13px", cursor: "pointer", fontFamily: "inherit" }}>← Trang chủ</button>
          <strong style={{ fontSize: "15px" }}>🎧 TOEIC Trainer — Luyện Nghe &amp; Đọc (đề PDF)</strong>
          <span style={{ marginLeft: "auto", fontSize: "12px", opacity: 0.85 }}>App luyện đề của bạn nhúng vào web · dùng chung Gemini API của web · chọn thư mục đề trên máy</span>
        </div>
        <iframe
          ref={trainerFrameRef}
          title="TOEIC Trainer — Luyện nghe & đọc"
          src="/trainer/index.html"
          style={{ flex: 1, width: "100%", border: "none", minHeight: 0 }}
          onLoad={() => {
            try {
              trainerFrameRef.current?.contentWindow?.postMessage(
                { type: "toeic-master:gemini-config", keys: GLOBAL_API_KEYS },
                window.location.origin
              );
            } catch { /* iframe chua san sang */ }
          }}
        />
      </div>
    );
  }
  if (screen === "topic_learn") {
    return (
      <Suspense fallback={<div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "Arial, sans-serif", color: "#123b56" }}>📚 Đang tải các chủ đề TOEIC...</div>}>
        <TopicLearning
          stats={topicStats}
          topicsDone={topicsCompletedCount}
          totalTopics={TOEIC_TOPICS.length}
          onBack={() => { playSound("click"); setScreen("home"); }}
          onStartTopic={handleStartTopicLearning}
        />
      </Suspense>
    );
  }
  if (screen === "smart_review") {
    return (
      <Suspense fallback={<div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "Arial, sans-serif", color: "#123b56" }}>🧠 Đang chuẩn bị phiên ôn...</div>}>
        <SmartReview
          entries={smartPresetQueue || buildSmartQueue()}
          onGrade={handleSmartGrade}
          onExit={() => { playSound("click"); setSmartPresetQueue(null); setScreen("home"); }}
          playSound={playSound}
        />
      </Suspense>
    );
  }
=======
  // ✅ THÊM VÀO ĐÂY (trước vocab_settings)
>>>>>>> db61ebddcc0367505d9b208cf01cdd45017a13e1
  if (screen === "farm") {
  // Lấy từ từ Sổ tay (Ô vàng + Ô đỏ)
  const savedWords = globalStats.vocab?.savedWords || [];
  const wrongWords = globalStats.vocab?.wrongWords || [];
  const addedWordsObj = globalStats.vocab?.addedWordsObj || [];
  
  const notebookVocab = [];
  const seen = new Set();
  const normalizeFarmWord = (value) => (value || "")
    .toLowerCase()
    .replace(/\s*\(.*?\)\s*/g, "")
    .trim();
  
  // 🔥 ƯU TIÊN LẤY TỪ addedWordsObj (có đầy đủ meaning)
  addedWordsObj.forEach(item => {
    const key = normalizeFarmWord(item.word);
    if (key && !seen.has(key)) {
      seen.add(key);
      notebookVocab.push(item);
    }
  });
  
  // Sau đó mới lấy từ savedWords và wrongWords (nếu chưa có)
  [...savedWords, ...wrongWords].forEach(word => {
    const wordStr = typeof word === 'string' ? word : word.word;
    const key = normalizeFarmWord(wordStr);
    if (key && !seen.has(key)) {
      seen.add(key);
      notebookVocab.push(typeof word === "object" ? word : { word: wordStr });
    }
  });
  
  if (notebookVocab.length < 4) {
    return (
      <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", flexDirection: "column", gap: "16px", textAlign: "center", padding: "20px" }}>
        <div style={{ fontSize: "48px" }}>🌾</div>
        <h2 style={{ color: "#16a34a" }}>Chưa đủ từ vựng!</h2>
        <p style={{ color: "#666", maxWidth: "300px" }}>
          Cần ít nhất <strong>4 từ</strong> trong Sổ tay để chơi Nông Trại.
        </p>
        <p style={{ fontSize: "13px", color: "#888" }}>
          📌 Hiện bạn có <strong>{notebookVocab.length}</strong> từ<br/>
          (Ô vàng + Ô đỏ)
        </p>
        <div style={{ display: "flex", gap: "12px", marginTop: "8px" }}>
          <button onClick={() => setScreen("notebook")} style={{ padding: "10px 20px", background: "#FF9800", color: "white", border: "none", borderRadius: "8px", cursor: "pointer" }}>
            📖 Vào Sổ tay
          </button>
          <button onClick={() => setScreen("home")} style={{ padding: "10px 20px", background: "#6b7280", color: "white", border: "none", borderRadius: "8px", cursor: "pointer" }}>
            ← Quay lại
          </button>
        </div>
      </div>
    );
  }
  
  return (
<<<<<<< HEAD
    <Suspense fallback={<div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "Arial, sans-serif", color: "#123b56" }}>🌱 Đang tải Nông Trại...</div>}>
      <FarmGame
        onBack={() => { playSound("click"); setScreen("home"); }}
        vocabData={notebookVocab}
        updateGlobal={updateGlobalStats}
        onSaveWord={handleSaveDifficultWord}
        onMoveWord={handleMoveWord}
        stats={globalStats.vocab}
        currentUser={currentUser}
        playSound={playSound}
      />
    </Suspense>
=======
    <FarmGame
      onBack={() => { playSound("click"); setScreen("home"); }}
      vocabData={notebookVocab}
      updateGlobal={updateGlobalStats}
      onSaveWord={handleSaveDifficultWord}
      onMoveWord={handleMoveWord}
      stats={globalStats.vocab}
      currentUser={currentUser}
      playSound={playSound}
    />
>>>>>>> db61ebddcc0367505d9b208cf01cdd45017a13e1
  );
}
  if (screen === "vocab_settings") {
    return <QuizSettings mode="vocab" onBack={() => setScreen("home")} onStart={(settings) => { setQuizSettings(settings); setScreen("vocab"); }} customWordsCount={customVocabCount} />
  }
  if (screen === "collocation_settings") {
    return <QuizSettings mode="collocation" onBack={() => setScreen("home")} onStart={(settings) => { setQuizSettings(settings); setScreen("collocation"); }} customWordsCount={customCollocCount} />
  }
  // THAY ĐỔI DÒNG NÀY:
  if (screen === "grammar_settings") {
    return <QuizSettings 
      mode="grammar" 
      onBack={() => setScreen("home")} 
      onStart={(settings) => { setQuizSettings(settings); setScreen("grammar"); }} 
      // Thêm dòng này:
      customGrammarNotes={customGrammarNotes}
    />
  }
  // Line ~1170
  if (screen === "notebook") return <NotebookScreen 
    globalStats={globalStats} 
    onBack={() => { playSound("click"); setScreen("home"); }} 
    onSaveWord={handleSaveDifficultWord} 
    onRemoveWord={handleRemoveWord} 
    onMoveWord={handleMoveWord} 
    onMoveManyWords={handleMoveManyWords} 
    onRemoveManyWords={handleRemoveManyWords} 
    onUploadGrammarFile={handleUploadGrammarFile} 
    customGrammarNotes={customGrammarNotes} 
    defaultTab={notebookTab} 
    currentUser={currentUser}
    onUpdateWordObjs={handleUpdateWordObjs}
    onRefreshNotes={async () => {
        if (currentUser) {
            const docRef = doc(db, "users", currentUser.uid);
            const docSnap = await getDoc(docRef);
            if (docSnap.exists()) {
                const notes = docSnap.data()?.grammar?.customNotes || [];
                setCustomGrammarNotes(notes);
            }
        }
    }}
/>;  
  // ĐÃ FIX BƯỚC 1: Truyền thêm onMoveWord={handleMoveWord} vào 2 dòng này
  // TÍNH NĂNG MỚI: Nếu Level 3 + Bắn Từ -> Render BlastGameScreen thay vì WordQuiz
  if (screen === "vocab") {
    if (quizSettings?.difficultyLevel === 3 && quizSettings?.blastMode) {
      return <BlastGameScreen mode="vocab" onBack={() => { playSound("click"); setScreen("home"); }} settings={quizSettings} stats={globalStats.vocab} />;
    }
<<<<<<< HEAD
    return <WordQuiz mode="vocab" onBack={() => { playSound("click"); setScreen("home"); }} updateGlobal={updateGlobalStats} onSaveWord={handleSaveDifficultWord} onMoveWord={handleMoveWord} settings={quizSettings} stats={globalStats.vocab} isMusicPlaying={isMusicPlaying} kpi={{target: dailyTarget, current: todayMasteredCount}} reviewItems={quizSettings?.reviewItems || null} />;
=======
    return <WordQuiz mode="vocab" onBack={() => { playSound("click"); setScreen("home"); }} updateGlobal={updateGlobalStats} onSaveWord={handleSaveDifficultWord} onMoveWord={handleMoveWord} settings={quizSettings} stats={globalStats.vocab} isMusicPlaying={isMusicPlaying} kpi={{target: dailyTarget, current: todayMasteredCount}} />;
>>>>>>> db61ebddcc0367505d9b208cf01cdd45017a13e1
  }
  if (screen === "collocation") {
    if (quizSettings?.difficultyLevel === 3 && quizSettings?.blastMode) {
      return <BlastGameScreen mode="collocation" onBack={() => { playSound("click"); setScreen("home"); }} settings={quizSettings} stats={globalStats.collocation} />;
    }
<<<<<<< HEAD
    return <WordQuiz mode="collocation" onBack={() => { playSound("click"); setScreen("home"); }} updateGlobal={updateGlobalStats} onSaveWord={handleSaveDifficultWord} onMoveWord={handleMoveWord} settings={quizSettings} stats={globalStats.collocation} isMusicPlaying={isMusicPlaying} kpi={{target: dailyTarget, current: todayMasteredCount}} reviewItems={quizSettings?.reviewItems || null} />;
=======
    return <WordQuiz mode="collocation" onBack={() => { playSound("click"); setScreen("home"); }} updateGlobal={updateGlobalStats} onSaveWord={handleSaveDifficultWord} onMoveWord={handleMoveWord} settings={quizSettings} stats={globalStats.collocation} isMusicPlaying={isMusicPlaying} kpi={{target: dailyTarget, current: todayMasteredCount}} />;
>>>>>>> db61ebddcc0367505d9b208cf01cdd45017a13e1
  }
  if (screen === "grammar") {
    return <GrammarQuiz 
      onBack={() => { playSound("click"); setScreen("home"); }} 
      updateGlobal={updateGlobalStats} 
      onSaveWord={handleSaveDifficultWord} 
      onMoveWord={handleMoveWord} 
      settings={quizSettings} 
      learnedQuestions={globalStats.grammar.learnedWords || []} 
      globalStats={globalStats} 
      kpi={{target: dailyTarget, current: todayMasteredCount}}
      customGrammarNotes={customGrammarNotes}
      selectedNoteId={quizSettings?.selectedNoteId || null}
<<<<<<< HEAD
      reviewItems={quizSettings?.reviewItems || null}
=======
>>>>>>> db61ebddcc0367505d9b208cf01cdd45017a13e1
    />;
  }
  // --- TÍNH TOÁN THÔNG SỐ TỪ VỰNG ---
  const vocabTotal = globalStats.vocab.total;
  const vocabCorrect = globalStats.vocab.correct;
  const uniqueVocabCount = globalStats.vocab.learnedWords?.length || 0;
  const vocabPercentage = totalDbWords > 0 ? Math.round((uniqueVocabCount / totalDbWords) * 100) : 0;

  // --- TÍNH TOÁN THÔNG SỐ COLLOCATION ---
  const collocTotal = globalStats.collocation.total;
  const collocCorrect = globalStats.collocation.correct;
  const uniqueCollocCount = globalStats.collocation.learnedWords?.length || 0;
  const collocPercentage = totalCollocDbWords > 0 ? Math.round((uniqueCollocCount / totalCollocDbWords) * 100) : 0;

  // --- TÍNH TOÁN THÔNG SỐ NGỮ PHÁP ---
  const grammarTotal = globalStats.grammar.total;
  const grammarCorrect = globalStats.grammar.correct;
  const uniqueGrammarCount = globalStats.grammar.learnedWords?.length || 0;

return (
  <div 
    style={{ 
      height: "100vh", 
      width: "100vw", 
      overflow: "hidden", 
      background: backgroundImage ? `url(${backgroundImage})` : "linear-gradient(135deg, #f5f7fa 0%, #e8edf5 100%)",
      backgroundSize: "cover",
      backgroundPosition: "center",
      backgroundAttachment: "fixed",
      fontFamily: "inherit",
      position: "relative"
    }}
  >
    {/* Lớp phủ mờ nếu có ảnh nền để chữ đọc dễ hơn */}
    {backgroundImage && null}

    {externalImport && (
      <div onClick={() => setExternalImport(null)} style={{ position: "fixed", inset: 0, backgroundColor: "rgba(0,0,0,0.65)", zIndex: 3000, display: "flex", alignItems: "center", justifyContent: "center", padding: "20px" }}>
        <div onClick={(event) => event.stopPropagation()} style={{ width: "100%", maxWidth: "420px", background: "white", borderRadius: "16px", padding: "24px", boxShadow: "0 16px 40px rgba(0,0,0,0.3)" }}>
          <div style={{ fontSize: "13px", color: "#607d8b", fontWeight: "700", marginBottom: "8px" }}>TỪ TỪ APP DICTIONARY</div>
          <h2 style={{ margin: "0 0 4px", color: "#1565c0", fontSize: "26px" }}>{externalImport.word}</h2>
          {externalImport.partOfSpeech && <div style={{ display: "inline-block", color: "#283593", background: "#e8eaf6", borderRadius: "12px", padding: "3px 9px", fontSize: "12px", fontWeight: "700", marginBottom: "14px" }}>{externalImport.partOfSpeech}</div>}
          <div style={{ background: "#f5f9ff", border: "1px solid #d7e8ff", borderRadius: "10px", padding: "13px", color: "#37474f" }}>
            {externalImport.phonetic && <div style={{ fontStyle: "italic", color: "#78909c", marginBottom: "6px" }}>{externalImport.phonetic}</div>}
            <div style={{ fontWeight: "700", color: "#2e7d32", marginBottom: "6px" }}>{externalImport.meaningVi || externalImport.meaning || "Chưa có nghĩa tiếng Việt"}</div>
            {externalImport.meaningEn && <div style={{ fontSize: "13px", fontStyle: "italic", color: "#607d8b" }}>{externalImport.meaningEn}</div>}
            {externalImport.examples?.[0] && <div style={{ marginTop: "10px", fontSize: "13px" }}>“{externalImport.examples[0]}”</div>}
          </div>
          <div style={{ display: "flex", gap: "10px", marginTop: "18px" }}>
            <button onClick={() => setExternalImport(null)} style={{ flex: 1, padding: "11px", border: "none", borderRadius: "9px", background: "#eceff1", color: "#455a64", cursor: "pointer", fontWeight: "700" }}>Bỏ qua</button>
            <button onClick={async () => {
              const wordData = {
                ...externalImport,
                meaning: externalImport.meaning || externalImport.meaningVi || "",
                usage: externalImport.usage || externalImport.examples?.[0] || "",
                synonyms: Array.isArray(externalImport.synonyms) ? externalImport.synonyms.join(", ") : (externalImport.synonyms || ""),
              };
              await handleSaveDifficultWord("vocab", wordData);
              setExternalImport(null);
              setScreen("notebook");
            }} style={{ flex: 1, padding: "11px", border: "none", borderRadius: "9px", background: "#ff9800", color: "white", cursor: "pointer", fontWeight: "700" }}>🔖 Lưu vào Sổ Tay</button>
          </div>
        </div>
      </div>
    )}
    
    {showTutorial && (
      <WelcomeTutorial 
        onDismiss={() => {
          localStorage.setItem("toeic_tutorial_seen", "true");
          setShowTutorial(false);
          forcePlayMusic(); 
        }} 
      />
    )}

      {/* ===== SIDEBAR TRÁI (desktop) + TOPBAR (mobile) ===== */}
      <style>{`
        *, *::before, *::after { box-sizing:border-box; }
        html, body, #root { height:100%; overflow:hidden; margin:0; padding:0; }
        ::-webkit-scrollbar { display: none; }
        @keyframes gradientMove { 0%{background-position:100% 0} 100%{background-position:-100% 0} }
        @keyframes heartbeat { 0%,100%{transform:scale(1)} 20%,60%{transform:scale(1.18)} }
        @keyframes fadeSlideUp { from{opacity:0;transform:translateY(18px)} to{opacity:1;transform:translateY(0)} }
        @keyframes shimmer { 0%{background-position:-200% 0} 100%{background-position:200% 0} }
        @keyframes popIn { from{opacity:0;transform:scale(0.92)} to{opacity:1;transform:scale(1)} }
        .home-card { transition: transform 0.18s, box-shadow 0.18s; }
        .home-card:hover { transform: translateY(-3px); box-shadow: 0 8px 24px rgba(0,0,0,0.12) !important; }
        .mode-btn { transition: transform 0.15s, box-shadow 0.15s; }
        .mode-btn:hover { transform: none; }
        .options button { border-radius:12px !important; padding:14px !important; font-size:15px !important; transition:all 0.15s !important; font-weight:600 !important; }
        .options button:not(:disabled):hover { border-color:#1565c0 !important; background:#e3f2fd !important; transform:translateY(-2px); }
        .options button.correct { background:linear-gradient(135deg,#2e7d32,#43a047) !important; color:white !important; border-color:transparent !important; }
        .options button.wrong { background:linear-gradient(135deg,#c62828,#e53935) !important; color:white !important; border-color:transparent !important; }
        button.next { background:linear-gradient(135deg,#1565c0,#1976d2) !important; color:white !important; border:none !important; border-radius:14px !important; padding:15px !important; font-size:17px !important; font-weight:bold !important; box-shadow:0 6px 18px rgba(21,101,192,0.3) !important; }
        .container { padding:16px; margin:0 auto; }
        html, body, #root { height: 100%; overflow: hidden; margin: 0; padding: 0; }
        ::-webkit-scrollbar { display: none; }
        .home-layout { display: flex; height: 100vh; width: 100vw; overflow: hidden; }
        @media (min-width: 900px) {
          .home-sidebar { width: clamp(300px, 18vw, 340px); flex-shrink: 0; background: linear-gradient(180deg,#1a237e 0%,#283593 60%,#1565c0 100%); padding: clamp(22px, 1.5vw, 30px) clamp(20px, 1.1vw, 26px); display:flex; flex-direction:column; justify-content: space-evenly; height: 100vh; overflow-y: auto; overflow-x: hidden; box-sizing: border-box; }
          .sidebar-brand { margin-bottom: 16px !important; }
          .sidebar-brand > div:first-child { font-size: clamp(38px, 3vw, 48px) !important; }
          .sidebar-brand > div:nth-child(2) { font-size: clamp(24px, 1.7vw, 30px) !important; }
          .sidebar-brand > div:nth-child(3) { font-size: clamp(13px, 1vw, 15px) !important; }
          .sidebar-account { margin-bottom: 16px !important; padding: clamp(15px, 1.2vw, 20px) !important; }
          .sidebar-account img, .sidebar-account > div:first-child { width: 52px !important; height: 52px !important; }
          .sidebar-account > div:nth-child(2) > div:first-child { font-size: 16px !important; }
          .sidebar-account > div:nth-child(2) > div:nth-child(2) { font-size: 12px !important; }
          .sidebar-clock { margin-bottom: 16px !important; padding: clamp(18px, 1.4vw, 24px) !important; }
          .sidebar-clock > div:first-child { font-size: clamp(32px, 2.2vw, 40px) !important; }
          .sidebar-clock > div:nth-child(2) { font-size: 13px !important; }
          .sidebar-music { margin-bottom: 16px !important; padding: clamp(15px, 1.2vw, 20px) !important; }
          .sidebar-music > div:first-child { font-size: 14px !important; }
          .sidebar-music button { width: 38px !important; height: 38px !important; font-size: 16px !important; }
          .sidebar-music select, .sidebar-music label { font-size: 13px !important; padding: 9px 10px !important; }
<<<<<<< HEAD
          .home-main { flex: 1; min-width: 0; padding: clamp(18px, 1.4vw, 28px) clamp(20px, 1.6vw, 32px); display: flex; flex-direction: column; justify-content: space-between; gap: clamp(12px, 1vw, 18px); height: 100vh; overflow-y: auto; overflow-x: hidden; box-sizing: border-box; }
          .home-main > * { width: 100%; margin-left: auto; margin-right: auto; }
=======
          .home-main { flex: 1; min-width: 0; padding: clamp(24px, 1.7vw, 36px) clamp(28px, 2vw, 48px); display: flex; flex-direction: column; gap: clamp(16px, 1.2vw, 24px); height: 100vh; overflow: hidden; box-sizing: border-box; }
          .home-main > * { width: 100%; max-width: 1700px; margin-left: auto; margin-right: auto; }
>>>>>>> db61ebddcc0367505d9b208cf01cdd45017a13e1
          .home-topbar { display: none !important; }
          .sidebar-only { display: flex !important; }
          .main-only-header { display: none !important; }
        }
<<<<<<< HEAD
        @media (min-width: 900px) and (max-height: 840px) {
          .home-main { gap: 10px; padding-top: 14px; padding-bottom: 14px; }
          .home-sidebar { padding-top: 16px; padding-bottom: 16px; }
        }
=======
>>>>>>> db61ebddcc0367505d9b208cf01cdd45017a13e1
        @media (max-width: 899px) {
          .home-layout { flex-direction: column; }
          .home-sidebar { display: none; }
          .home-main { flex: 1; min-width: 0; padding: 8px 10px; display: flex; flex-direction: column; gap: 7px; height: 100vh; overflow-y: auto; overflow-x: hidden; box-sizing: border-box; -webkit-overflow-scrolling: touch; }
          .home-topbar { display: flex !important; margin-bottom: 0 !important; }
          .sidebar-only { display: none !important; }
          .main-only-header { display: flex !important; }
        }
      `}</style>

      <div className="home-layout">

        {/* ===== SIDEBAR (desktop only) ===== */}
        <div className="home-sidebar">
          {/* Logo */}
          <div className="sidebar-brand" style={{ marginBottom: "28px", textAlign: "center" }}>
            <div style={{ fontSize: "34px", marginBottom: "6px" }}>🚀</div>
            <div style={{ color: "white", fontWeight: "900", fontSize: "22px", letterSpacing: "1px" }}>TOEIC Master</div>
            <div style={{ color: "rgba(255,255,255,0.5)", fontSize: "12px", marginTop: "3px" }}>Luyện thi thông minh</div>
          </div>

          {/* Avatar + tên */}
          <div className="sidebar-account" style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "28px", padding: "12px 14px", backgroundColor: "rgba(255,255,255,0.1)", borderRadius: "14px", cursor: "pointer" }}
            onClick={() => { playSound("click"); setShowProfileMenu(!showProfileMenu); }}>
            {currentUser.photoURL
              ? <img src={currentUser.photoURL} alt="Avatar" style={{ width: "42px", height: "42px", borderRadius: "50%", objectFit: "cover", border: "2px solid rgba(255,255,255,0.4)" }} />
              : <div style={{ width: "42px", height: "42px", borderRadius: "50%", backgroundColor: "#4facfe", color: "white", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "18px", fontWeight: "bold", border: "2px solid rgba(255,255,255,0.4)", flexShrink: 0 }}>
                  {(currentUser.displayName || currentUser.email).charAt(0).toUpperCase()}
                </div>
            }
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ color: "white", fontWeight: "bold", fontSize: "14px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {currentUser.displayName || currentUser.email.split('@')[0]}
              </div>
              <div style={{ color: "rgba(255,255,255,0.55)", fontSize: "11px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{currentUser.email}</div>
            </div>
            <span style={{ color: "rgba(255,255,255,0.5)", fontSize: "11px" }}>▼</span>

            {/* Dropdown */}
            {showProfileMenu && (
            <>
              <div onClick={(e) => { e.stopPropagation(); setShowProfileMenu(false); }} style={{ position: "fixed", top: 0, left: 0, width: "100%", height: "100%", zIndex: 998 }}/>
              <div onClick={e => e.stopPropagation()} style={{ 
                position: "absolute", 
                top: "72px", 
                left: "16px", 
                right: "auto",
                minWidth: "200px",
                backgroundColor: "white", 
                borderRadius: "12px", 
                boxShadow: "0 8px 24px rgba(0,0,0,0.12)", 
                overflow: "hidden", 
                zIndex: 999, 
                animation: "popIn 0.2s ease-out",
                border: "1px solid #eef2f6"
              }}>
                
                {/* Header với email - giống hình */}
                <div style={{ 
                  padding: "14px 16px", 
                  borderBottom: "1px solid #f0f0f0",
                  backgroundColor: "#ffffff"
                }}>
                  <div style={{ fontWeight: "600", fontSize: "14px", color: "#1a237e", marginBottom: "4px" }}>
                    {currentUser.displayName || currentUser.email.split('@')[0]}
                  </div>
                  <div style={{ fontSize: "11px", color: "#aaa" }}>
                    {currentUser.email}
                  </div>
                </div>

                {/* Menu items - dạng cột dọc, đơn giản */}
                <button 
                  onClick={() => { 
                    playSound("click"); 
                    setShowProfileMenu(false); 
                    setProfileNameInput(currentUser.displayName || ""); 
                    setProfileAvatarFile(null); 
                    setAvatarPreview(null); 
                    setShowProfileModal(true); 
                  }}
                  style={{ 
                    width: "100%", 
                    padding: "12px 16px", 
                    textAlign: "left", 
                    backgroundColor: "transparent", 
                    border: "none", 
                    cursor: "pointer", 
                    fontSize: "14px", 
                    color: "#333", 
                    display: "flex", 
                    alignItems: "center", 
                    gap: "12px",
                    transition: "background 0.2s"
                  }}
                  onMouseEnter={e => e.currentTarget.style.backgroundColor = "#f5f7fa"} 
                  onMouseLeave={e => e.currentTarget.style.backgroundColor = "transparent"}
                >
                  <span style={{ fontSize: "16px", width: "24px", textAlign: "center" }}>👤</span>
                  <span>Hồ sơ</span>
                </button>

                <button 
                  onClick={() => { 
                    playSound("click"); 
                    setShowProfileMenu(false); 
                    setShowPlanModal(true); 
                  }}
                  style={{ 
                    width: "100%", 
                    padding: "12px 16px", 
                    textAlign: "left", 
                    backgroundColor: "transparent", 
                    border: "none", 
                    cursor: "pointer", 
                    fontSize: "14px", 
                    color: "#333", 
                    display: "flex", 
                    alignItems: "center", 
                    gap: "12px",
                    transition: "background 0.2s"
                  }}
                  onMouseEnter={e => e.currentTarget.style.backgroundColor = "#f5f7fa"} 
                  onMouseLeave={e => e.currentTarget.style.backgroundColor = "transparent"}
                >
                  <span style={{ fontSize: "16px", width: "24px", textAlign: "center" }}>📅</span>
                  <span>Kế hoạch học</span>
                </button>

                <button 
                  onClick={() => {
                    playSound("click");
                    setShowProfileMenu(false);
                    document.getElementById('backgroundUploadInput').click();
                  }}
                  style={{ 
                    width: "100%", 
                    padding: "12px 16px", 
                    textAlign: "left", 
                    backgroundColor: "transparent", 
                    border: "none", 
                    cursor: "pointer", 
                    fontSize: "14px", 
                    color: "#333", 
                    display: "flex", 
                    alignItems: "center", 
                    gap: "12px",
                    transition: "background 0.2s"
                  }}
                  onMouseEnter={e => e.currentTarget.style.backgroundColor = "#f5f7fa"} 
                  onMouseLeave={e => e.currentTarget.style.backgroundColor = "transparent"}
                >
                  <span style={{ fontSize: "16px", width: "24px", textAlign: "center" }}>🖼️</span>
                  <span>Đổi ảnh nền</span>
                </button>

                {backgroundImage && (
                  <button 
                    onClick={() => {
                      playSound("click");
                      handleRemoveBackground();
                      setShowProfileMenu(false);
                    }}
                    style={{ 
                      width: "100%", 
                      padding: "12px 16px", 
                      textAlign: "left", 
                      backgroundColor: "transparent", 
                      border: "none", 
                      cursor: "pointer", 
                      fontSize: "14px", 
                      color: "#d32f2f", 
                      display: "flex", 
                      alignItems: "center", 
                      gap: "12px",
                      transition: "background 0.2s"
                    }}
                    onMouseEnter={e => e.currentTarget.style.backgroundColor = "#ffebee"} 
                    onMouseLeave={e => e.currentTarget.style.backgroundColor = "transparent"}
                  >
                    <span style={{ fontSize: "16px", width: "24px", textAlign: "center" }}>🗑️</span>
                    <span>Xóa ảnh nền</span>
                  </button>
                )}

                {/* Divider */}
                <div style={{ height: "1px", backgroundColor: "#f0f0f0", margin: "0 16px" }} />

                {/* Logout button */}
                <button 
                  onClick={() => { setShowProfileMenu(false); handleLogout(); }}
                  style={{ 
                    width: "100%", 
                    padding: "12px 16px", 
                    textAlign: "left", 
                    backgroundColor: "transparent", 
                    border: "none", 
                    cursor: "pointer", 
                    fontSize: "14px", 
                    color: "#F44336", 
                    fontWeight: "500", 
                    display: "flex", 
                    alignItems: "center", 
                    gap: "12px",
                    transition: "background 0.2s"
                  }}
                  onMouseEnter={e => e.currentTarget.style.backgroundColor = "#ffebee"} 
                  onMouseLeave={e => e.currentTarget.style.backgroundColor = "transparent"}
                >
                  <span style={{ fontSize: "16px", width: "24px", textAlign: "center" }}>🚪</span>
                  <span>Đăng xuất</span>
                </button>
              </div>
            </>
          )}
          </div>

          {/* Đồng hồ sidebar */}
          <div className="sidebar-clock" style={{ padding: "16px 14px", backgroundColor: "rgba(255,255,255,0.08)", borderRadius: "14px", marginBottom: "20px" }}>
            <div style={{ color: "white", fontWeight: "900", fontSize: "28px", letterSpacing: "2px", lineHeight: 1 }}>{currentFormattedTime}</div>
            <div style={{ color: "rgba(255,255,255,0.55)", fontSize: "12px", marginTop: "5px" }}>{currentFormattedDate}</div>
          </div>

          {/* Nhạc sidebar */}
          <div className="sidebar-music" style={{ padding: "12px 14px", backgroundColor: "rgba(255,255,255,0.08)", borderRadius: "14px", marginBottom: "20px" }}>
            <div style={{ color: "rgba(255,255,255,0.7)", fontSize: "12px", fontWeight: "bold", marginBottom: "8px", textTransform: "uppercase", letterSpacing: "1px" }}>🎵 Âm nhạc</div>
            <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "8px" }}>
              <button onClick={toggleMusic} style={{ width: "32px", height: "32px", borderRadius: "50%", backgroundColor: isMusicPlaying ? "#FF9800" : "rgba(255,255,255,0.15)", color: "white", border: "none", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "14px", flexShrink: 0 }}>
                {isMusicPlaying ? "🔊" : "🔇"}
              </button>
              <button onClick={playNextTrack} style={{ width: "32px", height: "32px", borderRadius: "50%", backgroundColor: "rgba(255,255,255,0.15)", color: "white", border: "none", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "14px", flexShrink: 0 }}>⏭️</button>
              <input type="range" min="0" max="1" step="0.05" value={volume} onChange={(e) => setVolume(parseFloat(e.target.value))} style={{ width: "70px", cursor: "pointer", accentColor: "#4facfe" }} />
            </div>
            {/* Dropdown chọn thẳng bài nhạc mong muốn (có sẵn + tự tải lên) - tự lưu lại, mở web lại vẫn giữ đúng bài này */}
            <select
              value={currentTrackId}
              onChange={(e) => selectTrack(e.target.value)}
              style={{ width: "100%", padding: "7px 8px", borderRadius: "8px", border: "1px solid rgba(255,255,255,0.25)", backgroundColor: "rgba(255,255,255,0.1)", color: "white", fontSize: "12px", cursor: "pointer", outline: "none", marginBottom: "8px" }}
            >
              {playlist.map((t) => (
                <option key={t.id} value={t.id} style={{ color: "#333" }}>
                  {t.name}
                </option>
              ))}
            </select>

            {/* 📤 Tải nhạc từ máy lên */}
            <label style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "6px", width: "100%", padding: "7px 8px", borderRadius: "8px", border: "1px dashed rgba(255,255,255,0.35)", color: "rgba(255,255,255,0.85)", fontSize: "12px", cursor: "pointer", boxSizing: "border-box" }}>
              📤 Tải nhạc từ máy lên
              <input type="file" accept="audio/*" onChange={handleUploadMusic} style={{ display: "none" }} />
            </label>

            {/* Danh sách nhạc đã tải lên, kèm nút xóa */}
            {customTracks.length > 0 && (
              <div style={{ marginTop: "8px", display: "flex", flexDirection: "column", gap: "4px", maxHeight: "110px", overflowY: "auto" }}>
                {customTracks.map((t) => (
                  <div key={t.id} style={{ display: "flex", alignItems: "center", gap: "6px", backgroundColor: currentTrackId === t.id ? "rgba(255,152,0,0.25)" : "rgba(255,255,255,0.06)", borderRadius: "6px", padding: "4px 6px" }}>
                    <span
                      onClick={() => selectTrack(t.id)}
                      style={{ flex: 1, color: "rgba(255,255,255,0.85)", fontSize: "11px", cursor: "pointer", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}
                      title={t.name}
                    >
                      {t.name}
                    </span>
                    <button
                      onClick={() => handleDeleteCustomTrack(t.id)}
                      title="Xóa bài nhạc này"
                      style={{ width: "18px", height: "18px", borderRadius: "50%", border: "none", backgroundColor: "rgba(255,255,255,0.15)", color: "white", fontSize: "11px", cursor: "pointer", flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", padding: 0 }}
                    >×</button>
                  </div>
                ))}
              </div>
            )}
          </div>


        </div>

        {/* ===== MAIN CONTENT ===== */}
        <div className="home-main">

          {/* TOPBAR (mobile only) */}
          <div className="home-topbar" style={{ display: "none", justifyContent: "space-between", alignItems: "center", padding: "8px 12px", background: "linear-gradient(135deg,#1a237e,#1565c0)", borderRadius: "14px", flexShrink: 0 }}>
            <div>
              <div style={{ color: "white", fontWeight: "900", fontSize: "20px" }}>{currentFormattedTime}</div>
              <div style={{ color: "rgba(255,255,255,0.6)", fontSize: "11px" }}>{currentFormattedDate}</div>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <button onClick={toggleMusic} style={{ width: "30px", height: "30px", borderRadius: "50%", backgroundColor: isMusicPlaying ? "#FF9800" : "rgba(255,255,255,0.2)", color: "white", border: "none", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "13px" }}>{isMusicPlaying ? "🔊" : "🔇"}</button>
              <button onClick={playNextTrack} style={{ width: "30px", height: "30px", borderRadius: "50%", backgroundColor: "rgba(255,255,255,0.2)", color: "white", border: "none", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "13px" }}>⏭️</button>
              {/* Avatar mobile */}
              <div onClick={() => { playSound("click"); setShowProfileMenu(!showProfileMenu); }} style={{ position: "relative", cursor: "pointer" }}>
                {currentUser.photoURL
                  ? <img src={currentUser.photoURL} alt="av" style={{ width: "32px", height: "32px", borderRadius: "50%", objectFit: "cover", border: "2px solid rgba(255,255,255,0.5)" }} />
                  : <div style={{ width: "32px", height: "32px", borderRadius: "50%", backgroundColor: "#4facfe", color: "white", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: "bold", fontSize: "14px", border: "2px solid rgba(255,255,255,0.5)" }}>
                      {(currentUser.displayName || currentUser.email).charAt(0).toUpperCase()}
                    </div>
                }
                {showProfileMenu && (
                    <>
                      <div onClick={(e) => { e.stopPropagation(); setShowProfileMenu(false); }} style={{ position: "fixed", top: 0, left: 0, width: "100%", height: "100%", zIndex: 998 }}/>
                      <div onClick={e => e.stopPropagation()} style={{ 
                        position: "absolute", 
                        top: "44px", 
                        right: 0, 
                        backgroundColor: "white", 
                        borderRadius: "16px", 
                        boxShadow: "0 8px 24px rgba(0,0,0,0.15)", 
                        width: "200px", 
                        overflow: "hidden", 
                        zIndex: 999, 
                        animation: "popIn 0.2s",
                        border: "1px solid #eef2f6"
                      }}>
                        {/* Header */}
                        <div style={{ 
                          padding: "12px 16px", 
                          borderBottom: "1px solid #f0f0f0",
                          backgroundColor: "#fafbfc"
                        }}>
                          <div style={{ fontWeight: "bold", fontSize: "13px", color: "#1a237e" }}>
                            {currentUser.displayName || currentUser.email.split('@')[0]}
                          </div>
                          <div style={{ fontSize: "10px", color: "#888" }}>
                            {currentUser.email}
                          </div>
                        </div>

                        <button 
                          onClick={() => { 
                            playSound("click"); 
                            setShowProfileMenu(false); 
                            setProfileNameInput(currentUser.displayName || ""); 
                            setProfileAvatarFile(null); 
                            setAvatarPreview(null); 
                            setShowProfileModal(true); 
                          }}
                          style={{ 
                            width: "100%", 
                            padding: "12px 16px", 
                            textAlign: "left", 
                            backgroundColor: "transparent", 
                            border: "none", 
                            cursor: "pointer", 
                            fontSize: "13px", 
                            color: "#333", 
                            display: "flex", 
                            alignItems: "center", 
                            gap: "10px",
                            transition: "background 0.2s"
                          }}
                          onMouseOver={e => e.currentTarget.style.backgroundColor = "#f5f7fa"} 
                          onMouseOut={e => e.currentTarget.style.backgroundColor = "transparent"}
                        >
                          <span style={{ fontSize: "16px", width: "22px", textAlign: "center" }}>👤</span>
                          <span>Hồ sơ</span>
                        </button>

                        <button 
                          onClick={() => { 
                            playSound("click"); 
                            setShowProfileMenu(false); 
                            setShowPlanModal(true); 
                          }}
                          style={{ 
                            width: "100%", 
                            padding: "12px 16px", 
                            textAlign: "left", 
                            backgroundColor: "transparent", 
                            border: "none", 
                            cursor: "pointer", 
                            fontSize: "13px", 
                            color: "#333", 
                            display: "flex", 
                            alignItems: "center", 
                            gap: "10px",
                            transition: "background 0.2s"
                          }}
                          onMouseOver={e => e.currentTarget.style.backgroundColor = "#f5f7fa"} 
                          onMouseOut={e => e.currentTarget.style.backgroundColor = "transparent"}
                        >
                          <span style={{ fontSize: "16px", width: "22px", textAlign: "center" }}>📅</span>
                          <span>Kế hoạch học</span>
                        </button>

                        <button 
                          onClick={() => {
                            playSound("click");
                            setShowProfileMenu(false);
                            document.getElementById('backgroundUploadInput').click();
                          }}
                          style={{ 
                            width: "100%", 
                            padding: "12px 16px", 
                            textAlign: "left", 
                            backgroundColor: "transparent", 
                            border: "none", 
                            cursor: "pointer", 
                            fontSize: "13px", 
                            color: "#333", 
                            display: "flex", 
                            alignItems: "center", 
                            gap: "10px",
                            transition: "background 0.2s"
                          }}
                          onMouseOver={e => e.currentTarget.style.backgroundColor = "#f5f7fa"} 
                          onMouseOut={e => e.currentTarget.style.backgroundColor = "transparent"}
                        >
                          <span style={{ fontSize: "16px", width: "22px", textAlign: "center" }}>🖼️</span>
                          <span>Đổi ảnh nền</span>
                        </button>

                        {backgroundImage && (
                          <button 
                            onClick={() => {
                              playSound("click");
                              handleRemoveBackground();
                              setShowProfileMenu(false);
                            }}
                            style={{ 
                              width: "100%", 
                              padding: "12px 16px", 
                              textAlign: "left", 
                              backgroundColor: "transparent", 
                              border: "none", 
                              cursor: "pointer", 
                              fontSize: "13px", 
                              color: "#d32f2f", 
                              display: "flex", 
                              alignItems: "center", 
                              gap: "10px",
                              transition: "background 0.2s"
                            }}
                            onMouseOver={e => e.currentTarget.style.backgroundColor = "#ffebee"} 
                            onMouseOut={e => e.currentTarget.style.backgroundColor = "transparent"}
                          >
                            <span style={{ fontSize: "16px", width: "22px", textAlign: "center" }}>🗑️</span>
                            <span>Xóa ảnh nền</span>
                          </button>
                        )}

                        <div style={{ height: "1px", backgroundColor: "#f0f0f0", margin: "0 12px" }} />

                        <button 
                          onClick={() => { setShowProfileMenu(false); handleLogout(); }}
                          style={{ 
                            width: "100%", 
                            padding: "12px 16px", 
                            textAlign: "left", 
                            backgroundColor: "transparent", 
                            border: "none", 
                            cursor: "pointer", 
                            fontSize: "13px", 
                            color: "#F44336", 
                            fontWeight: "bold", 
                            display: "flex", 
                            alignItems: "center", 
                            gap: "10px",
                            transition: "background 0.2s"
                          }}
                          onMouseOver={e => e.currentTarget.style.backgroundColor = "#ffebee"} 
                          onMouseOut={e => e.currentTarget.style.backgroundColor = "transparent"}
                        >
                          <span style={{ fontSize: "16px", width: "22px", textAlign: "center" }}>🚪</span>
                          <span>Đăng xuất</span>
                        </button>
                      </div>
                    </>
                  )}
              </div>
            </div>
          </div>

          {/* GREETING + KPI — desktop: 2 block riêng | mobile: gộp 1 row ngang */}
          <div className="greeting-kpi-wrapper" style={{ animation: "fadeSlideUp 0.4s ease-out", flexShrink: 0 }}>

            {/* Desktop: Greeting đầy đủ */}
            <div className="greeting-card greeting-desktop" style={{ 
              background: "rgba(255,255,255,0.92)", backdropFilter: "blur(12px)", 
              borderRadius: "20px", padding: "16px 20px",
              boxShadow: "0 4px 12px rgba(0,0,0,0.05)", border: "1px solid rgba(255,255,255,0.6)",
              marginBottom: "0"
            }}>
              <h1 style={{ margin: "0 0 4px 0", fontSize: "clamp(18px, 3vw, 30px)", fontWeight: "900", color: "#1a237e" }}>
                Xin chào, {currentUser.displayName?.split(' ').pop() || currentUser.email.split('@')[0]} 👋
              </h1>
              <p style={{ margin: 0, color: "#5a6a7a", fontSize: "13px", fontWeight: "500", lineHeight: "1.4" }}>Đừng học cho tương lai, hãy học cho hiện tại – vì tương lai chỉ là hiện tại chưa xảy ra.</p>
            </div>

            {/* Mobile: Greeting + KPI nằm ngang trong 1 row */}
            <div className="greeting-kpi-mobile-row">
              {/* Greeting compact */}
              <div style={{ background: "rgba(255,255,255,0.92)", backdropFilter: "blur(12px)", borderRadius: "16px", padding: "10px 14px", flex: 1, minWidth: 0, boxShadow: "0 2px 8px rgba(0,0,0,0.06)", border: "1px solid rgba(255,255,255,0.7)" }}>
                <div style={{ fontWeight: "900", color: "#1a237e", fontSize: "15px", marginBottom: "2px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  Xin chào, {currentUser.displayName?.split(' ').pop() || currentUser.email.split('@')[0]} 👋
                </div>
                <div style={{ color: "#5a6a7a", fontSize: "10px", lineHeight: "1.3", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
                  Đừng học cho tương lai, hãy học cho hiện tại.
                </div>
              </div>

              {/* KPI compact */}
              <div onClick={() => { playSound("click"); setShowPlanModal(true); }}
                style={{ background: "linear-gradient(135deg,#fff8f0,#fff3e0)", borderRadius: "16px", padding: "10px 12px", border: "2px solid #ffe0b2", cursor: "pointer", minWidth: "110px", flexShrink: 0, boxShadow: "0 2px 8px rgba(255,152,0,0.12)" }}>
                <div style={{ fontWeight: "800", color: "#e65100", fontSize: "12px", marginBottom: "3px" }}>🔥 Kỷ Luật</div>
                <div style={{ fontSize: "10px", color: "#bf360c", marginBottom: "6px" }}><strong>{todayMasteredCount}</strong>/{dailyTarget > 0 ? dailyTarget : "?"} từ</div>
                <div style={{ height: "5px", backgroundColor: "#ffe0b2", borderRadius: "3px", overflow: "hidden" }}>
                  <div style={{ width: (dailyTarget > 0 ? Math.min((todayMasteredCount / dailyTarget) * 100, 100) : 0) + "%", height: "100%", background: "linear-gradient(90deg,#FF9800,#ffb74d)", borderRadius: "3px" }}/>
                </div>
                <div style={{ fontSize: "9px", color: "#e65100", marginTop: "3px", textAlign: "center", fontWeight: "bold" }}>
                  {dailyTarget > 0 ? (countdownText || "⏰ " + studyTime) : "Cài đặt →"}
                </div>
              </div>
            </div>
          </div>

          {/* KỶ LUẬT THÉP — desktop only */}
          <div className="kpi-bar-desktop home-card kpi-bar" onClick={() => { playSound("click"); setShowPlanModal(true); }}
            style={{ background: "linear-gradient(135deg,#fff8f0,#fff3e0)", padding: "11px 16px", borderRadius: "16px", border: "2px solid #ffe0b2", cursor: "pointer", boxShadow: "0 4px 16px rgba(255,152,0,0.1)", animation: "fadeSlideUp 0.45s ease-out", flexShrink: 0 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "10px" }}>
              <div>
                <div className="kpi-title" style={{ fontWeight: "800", color: "#e65100", fontSize: "15px" }}>🔥 Kỷ Luật Thép</div>
                <div style={{ fontSize: "11px", color: "#bf360c", marginTop: "2px" }}>Hôm nay: <strong>{todayMasteredCount}</strong> / {dailyTarget > 0 ? dailyTarget : "?"} từ</div>
              </div>
              <span className="kpi-badge" style={{ fontSize: "12px", backgroundColor: countdownText ? "#ffcdd2" : "#ffe0b2", color: countdownText ? "#d32f2f" : "#e65100", padding: "5px 11px", borderRadius: "20px", fontWeight: "bold", animation: countdownText ? "heartbeat 1s infinite" : "none" }}>
                {dailyTarget > 0 ? (countdownText || "⏰ " + studyTime) : "Cài đặt →"}
              </span>
            </div>
            <div style={{ height: "8px", backgroundColor: "#ffe0b2", borderRadius: "5px", overflow: "hidden" }}>
              <div style={{ width: (dailyTarget > 0 ? Math.min((todayMasteredCount / dailyTarget) * 100, 100) : 0) + "%", height: "100%", background: todayMasteredCount >= dailyTarget && dailyTarget > 0 ? "linear-gradient(90deg,#43a047,#66bb6a)" : "linear-gradient(90deg,#FF9800,#ffb74d)", transition: "width 0.5s ease-out", borderRadius: "5px" }}/>
            </div>
          </div>

<<<<<<< HEAD
          <section className="study-dashboard-card" aria-labelledby="study-dashboard-title">
            <div className="study-dashboard-heading">
              <div>
                <h2 id="study-dashboard-title">Ôn tập đến hạn</h2>
                <p>{dueStudyItems.length > 0
                  ? `${dueStudyItems.length} nội dung cần ôn hôm nay`
                  : smartQueuePreview.length > 0
                    ? `Có ${smartQueuePreview.length} thẻ sẵn sàng học ngay (từ sai + từ mới trong Sổ tay)`
                    : "Chưa có nội dung đến hạn. Hãy học một lượt để tạo lịch ôn."}</p>
              </div>
              <strong className="study-due-count">{dueStudyItems.length}</strong>
            </div>
            <button
              type="button"
              className="study-smart-cta"
              disabled={smartQueuePreview.length === 0}
              onClick={() => { playSound("click"); setScreen("smart_review"); }}
              aria-label={`Bắt đầu phiên ôn thông minh, ${smartQueuePreview.length} thẻ`}
            >
              🎯 Ôn tập thông minh — {smartQueuePreview.length} thẻ
              <span>{dueStudyItems.length > 0 ? "nhìn → nghe → nhập lại từ → chấm mức đã thuộc" : "nhìn từ, nghe phát âm, nhập lại rồi mới tự chấm — sai thì ôn lại cuối phiên"}</span>
            </button>
            <button
              type="button"
              className="study-topic-btn"
              onClick={() => { playSound("click"); setScreen("topic_learn"); }}
              aria-label="Học từ vựng theo 10 chủ đề TOEIC"
            >
              📚 Học theo chủ đề <span>10 chủ đề · học xong sẽ mở khóa Ôn trộn</span>
            </button>
            <button
              type="button"
              className="study-trainer-btn"
              onClick={() => { playSound("click"); setScreen("trainer"); }}
              aria-label="Mở TOEIC Trainer luyện nghe và đọc đề PDF"
            >
              🎧 Luyện Nghe &amp; Đọc — Đề PDF <span>TOEIC Trainer nhúng vào web · Part 1–7, chấm AI</span>
            </button>
            {studyOverview.masteredCount > 0 && (
              <p className="study-mastered-note">🏅 Đã thuộc vững: <strong>{studyOverview.masteredCount} thẻ</strong> (khoảng cách ôn ≥ 21 ngày)</p>
            )}
            <div className="study-review-actions">
              {[
                { type: "vocab", label: "Từ vựng" },
                { type: "collocation", label: "Collocation" },
                { type: "grammar", label: "Ngữ pháp" }
              ].map(({ type, label }) => {
                const count = dueStudyItems.filter((item) => item.type === type).length;
                return (
                  <button
                    key={type}
                    type="button"
                    disabled={count === 0}
                    onClick={() => startReviewSession(type)}
                    aria-label={`Ôn ${label}, ${count} mục đến hạn`}
                  >
                    {label} <span>{count}</span>
                  </button>
                );
              })}
            </div>
            <div className="study-progress-grid" aria-label="Thống kê học tập">
              {[
                { type: "vocab", label: "Từ vựng" },
                { type: "collocation", label: "Collocation" },
                { type: "grammar", label: "Ngữ pháp" }
              ].map(({ type, label }) => {
                const stats = globalStats[type] || {};
                const total = stats.total || 0;
                const accuracy = total > 0 ? `${Math.round((stats.correct / total) * 100)}%` : "—";
                return (
                  <div key={type}>
                    <span>{label}</span>
                    <strong>{total} lượt · {accuracy}</strong>
                  </div>
                );
              })}
            </div>
          </section>

=======
>>>>>>> db61ebddcc0367505d9b208cf01cdd45017a13e1
          {/* SHORTCUT SỔ TAY 3 Ô */}
          <div className="notebook-shortcut-grid" style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "10px", animation: "fadeSlideUp 0.5s ease-out", flexShrink: 0 }}>
            {[
              { icon: "📚", label: "Từ Vựng", tab: "vocab", saved: (globalStats.vocab.savedWords||[]).length, wrong: (globalStats.vocab.wrongWords||[]).length, mastered: (globalStats.vocab.masteredWords||[]).length, color: "#2e7d32", bg: "linear-gradient(135deg,#e8f5e9,#f1f8f1)", border: "#c8e6c9", bar: "#4CAF50" },
              { icon: "🔗", label: "Colloc.", tab: "collocation", saved: (globalStats.collocation.savedWords||[]).length, wrong: (globalStats.collocation.wrongWords||[]).length, mastered: (globalStats.collocation.masteredWords||[]).length, color: "#6a1b9a", bg: "linear-gradient(135deg,#f3e5f5,#f9f2fb)", border: "#e1bee7", bar: "#9C27B0" },
              { icon: "🤖", label: "Ngữ Pháp", tab: "grammar", saved: (globalStats.grammar.savedWords||[]).length, wrong: (globalStats.grammar.wrongWords||[]).length, mastered: (globalStats.grammar.masteredWords||[]).length, color: "#1565c0", bg: "linear-gradient(135deg,#e3f2fd,#f0f7ff)", border: "#bbdefb", bar: "#2196F3" },
            ].map(c => (
              <div key={c.label} className="home-card notebook-shortcut-card" onClick={() => { playSound("click"); setNotebookTab(c.tab); setScreen("notebook"); }}
                style={{ background: c.bg, padding: "12px 10px", borderRadius: "14px", border: `1.5px solid ${c.border}`, boxShadow: "0 2px 10px rgba(0,0,0,0.05)", textAlign: "left", cursor: "pointer" }}>
                <div className="card-icon" style={{ fontSize: "20px", marginBottom: "4px" }}>{c.icon}</div>
                <div className="card-label" style={{ fontWeight: "800", color: c.color, fontSize: "11px", marginBottom: "7px" }}>{c.label}</div>
                <div style={{ display: "flex", flexDirection: "column", gap: "2px", marginBottom: "7px" }}>
                  <div className="stat-row" style={{ display: "flex", justifyContent: "space-between", fontSize: "10px" }}>
                    <span style={{ color: "#FF9800" }}>⭐</span>
                    <span style={{ fontWeight: "bold", color: "#555" }}>{c.saved}</span>
                  </div>
                  <div className="stat-row" style={{ display: "flex", justifyContent: "space-between", fontSize: "10px" }}>
                    <span style={{ color: "#f44336" }}>❌</span>
                    <span style={{ fontWeight: "bold", color: "#555" }}>{c.wrong}</span>
                  </div>
                  <div className="stat-row" style={{ display: "flex", justifyContent: "space-between", fontSize: "10px" }}>
                    <span style={{ color: "#4CAF50" }}>✅</span>
                    <span style={{ fontWeight: "bold", color: "#555" }}>{c.mastered}</span>
                  </div>
                </div>
                <div style={{ height: "3px", backgroundColor: c.border, borderRadius: "2px" }}>
                  <div style={{ width: `${c.pct}%`, height: "100%", backgroundColor: c.bar, borderRadius: "2px" }}/>
                </div>
                <div style={{ marginTop: "5px", fontSize: "9px", color: c.color, fontWeight: "bold", textAlign: "right" }}>Sổ tay →</div>
              </div>
            ))}
          </div>

          {/* MENU CHÍNH */}
<<<<<<< HEAD
          <div style={{ animation: "fadeSlideUp 0.55s ease-out", flex: "0 0 auto", paddingBottom: "8px" }}>
=======
          <div style={{ animation: "fadeSlideUp 0.55s ease-out", flex: 1, minHeight: 0, paddingBottom: "8px" }}>
>>>>>>> db61ebddcc0367505d9b208cf01cdd45017a13e1
            <ModeSelectionScreen 
              onModeSelect={(targetScreen) => { playSound("click"); setScreen(targetScreen); }}
              onNotebookClick={() => { playSound("click"); setScreen("notebook"); }}
              globalStats={globalStats}
            />
          </div>

        </div>{/* end home-main */}
      </div>{/* end home-layout */}

      {/* Modals đặt ngoài layout để luôn hiện full screen */}

        {/* --- MODAL ĐỔI TÊN HIỂN THỊ --- */}
      {showNameModal && (
        <div onClick={() => !isUpdatingName && setShowNameModal(false)} style={{ position: "fixed", top: 0, left: 0, width: "100%", height: "100%", backgroundColor: "rgba(0,0,0,0.6)", zIndex: 1100, display: "flex", justifyContent: "center", alignItems: "center", padding: "20px", boxSizing: "border-box" }}>
            <div onClick={(e) => e.stopPropagation()} style={{ backgroundColor: "white", width: "100%", maxWidth: "350px", borderRadius: "16px", padding: "25px", textAlign: "center", animation: "popIn 0.3s", boxShadow: "0 10px 30px rgba(0,0,0,0.3)", cursor: "default" }}>
                <h2 style={{ fontSize: "22px", color: "#2c3e50", margin: "0 0 15px 0" }}>✏️ Đổi Tên Của Bạn</h2>
                <input 
                    type="text" 
                    value={newNameInput} 
                    onChange={(e) => setNewNameInput(e.target.value)}
                    // placeholder="Ví dụ: Đạt VIP Pro..."
                    maxLength={20}
                    autoFocus
                    style={{ width: "100%", padding: "12px", borderRadius: "8px", border: "1px solid #ccc", fontSize: "16px", marginBottom: "20px", boxSizing: "border-box", textAlign: "center", fontWeight: "bold", outline: "none" }}
                />
                <div style={{ display: "flex", gap: "10px" }}>
                    <button disabled={isUpdatingName} onClick={handleUpdateName} style={{ flex: 1, padding: "12px", backgroundColor: isUpdatingName ? "#9e9e9e" : "#4CAF50", color: "white", border: "none", borderRadius: "8px", fontWeight: "bold", cursor: isUpdatingName ? "not-allowed" : "pointer" }}>
                        {isUpdatingName ? "Đang lưu..." : "Lưu thay đổi"}
                    </button>
                    <button disabled={isUpdatingName} onClick={() => setShowNameModal(false)} style={{ flex: 1, padding: "12px", backgroundColor: "#e0e0e0", color: "#333", border: "none", borderRadius: "8px", fontWeight: "bold", cursor: "pointer" }}>
                        Hủy
                    </button>
                </div>
            </div>
        </div>
      )}

      {/* --- MODAL ĐỔI PROFILE VIP PRO MAX (TÊN + ẢNH) --- */}
      {showProfileModal && (
        <div onClick={() => !isUpdatingProfile && setShowProfileModal(false)} style={{ position: "fixed", top: 0, left: 0, width: "100%", height: "100%", backgroundColor: "rgba(0,0,0,0.6)", zIndex: 1100, display: "flex", justifyContent: "center", alignItems: "center", padding: "20px", boxSizing: "border-box" }}>
            <div onClick={(e) => e.stopPropagation()} style={{ backgroundColor: "white", width: "100%", maxWidth: "380px", borderRadius: "16px", padding: "25px", textAlign: "center", animation: "popIn 0.3s", boxShadow: "0 10px 30px rgba(0,0,0,0.3)", cursor: "default", border: "1px solid #eee" }}>
                <h2 style={{ fontSize: "22px", color: "#2c3e50", margin: "0 0 20px 0" }}>⚙️ Cài Đặt Hồ Sơ</h2>
                
                {/* 1. KHU VỰC ẢNH ĐẠI DIỆN TRÒN */}
                <div style={{ position: "relative", width: "100px", height: "100px", margin: "0 auto 20px auto", cursor: "pointer" }} onClick={() => document.getElementById('avatarInput').click()} title="Bấm để chọn ảnh mới">
                    {/* Hiển thị ảnh đang xem trước (preview) hoặc ảnh cũ ( photoURL ) hoặc lấy chữ cái đầu */}
                    {avatarPreview || currentUser.photoURL ? (
                       <img src={avatarPreview || currentUser.photoURL} alt="Avatar Preview" style={{ width: "100%", height: "100%", borderRadius: "50%", objectFit: "cover", border: "4px solid #fff", boxShadow: "0 3px 10px rgba(0,0,0,0.15)", transition: "0.2s" }} />
                    ) : (
                       <div style={{ width: "100%", height: "100%", borderRadius: "50%", backgroundColor: "#4facfe", color: "white", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "40px", fontWeight: "bold", border: "4px solid #fff", boxShadow: "0 3px 10px rgba(0,0,0,0.15)" }}>
                          {currentUser.displayName ? currentUser.displayName.charAt(0).toUpperCase() : currentUser.email.charAt(0).toUpperCase()}
                       </div>
                    )}
                    {/* Biểu tượng cái bút đè lên trên ảnh đại diện */}
                    <div style={{ position: "absolute", bottom: "0", right: "0", backgroundColor: "white", padding: "6px", borderRadius: "50%", boxShadow: "0 2px 5px rgba(0,0,0,0.2)" }}>
                       ✏️
                    </div>
                </div>
                
                {/* THANH TIẾN TRÌNH UPLOAD 0-100% (Ẩn khi không upload) */}
                {isUpdatingProfile && uploadProgress > 0 && uploadProgress < 100 && (
                   <div style={{ width: "100%", height: "5px", backgroundColor: "#e0e0e0", borderRadius: "5px", margin: "0 auto 15px auto", overflow: "hidden" }}>
                       <div style={{ width: `${uploadProgress}%`, height: "100%", backgroundColor: "#4CAF50", transition: "width 0.1s" }}></div>
                   </div>
                )}

                {/* Ô INPUT CHỌN FILE (ẨN ĐI) */}
                <input 
                    id="avatarInput"
                    type="file" 
                    accept="image/*" // Chỉ nhận ảnh
                    onChange={(e) => {
                        const file = e.target.files[0];
                        if (file) {
                            if (file.size > 2 * 1024 * 1024) { return alert("File chà bá chè bác! Bác chọn ảnh nào dưới 2MB nhé!"); } // Giới hạn 2MB
                            setProfileAvatarFile(file);
                            setAvatarPreview(URL.createObjectURL(file)); // Tạo link xem trước ngay lập tức
                        }
                    }}
                    style={{ display: "none" }}
                />

                {/* 2. KHU VỰC ĐỔI TÊN */}
                <div style={{ textAlign: "left", marginBottom: "25px" }}>
                   <label style={{ fontSize: "14px", color: "#666", fontWeight: "bold", marginLeft: "2px" }}>Tên hiển thị (Tối đa 20 chữ)</label>
                   <input 
                       type="text" 
                       value={profileNameInput} 
                       onChange={(e) => setProfileNameInput(e.target.value)}
                      //  placeholder="Ví dụ: Đạt VIP Pro..."
                       maxLength={20}
                       style={{ width: "100%", padding: "12px", borderRadius: "8px", border: "1px solid #ccc", fontSize: "16px", marginTop: "5px", boxSizing: "border-box", fontWeight: "bold", outline: "none", backgroundColor: isUpdatingProfile ? "#f5f5f5" : "#fff" }}
                       disabled={isUpdatingProfile}
                   />
                </div>

                {/* 3. NÚT CHỨC NĂNG */}
                <div style={{ display: "flex", gap: "10px" }}>
                    <button disabled={isUpdatingProfile} onClick={handleProfileUpdate} style={{ flex: 1, padding: "12px", backgroundColor: isUpdatingProfile ? "#9e9e9e" : "#4CAF50", color: "white", border: "none", borderRadius: "8px", fontWeight: "bold", cursor: isUpdatingProfile ? "not-allowed" : "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: "8px" }}>
                        {isUpdatingProfile ? `Đang lưu (${uploadProgress}%)...` : "Lưu thay đổi"}
                    </button>
                    <button disabled={isUpdatingProfile} onClick={() => setShowProfileModal(false)} style={{ flex: 1, padding: "12px", backgroundColor: "#e0e0e0", color: "#333", border: "none", borderRadius: "8px", fontWeight: "bold", cursor: "pointer" }}>
                        Hủy
                    </button>
                </div>
            </div>
        </div>
      )}

      {/* --- MODAL CÀI ĐẶT KẾ HOẠCH HỌC TẬP (KỶ LUẬT THÉP) --- */}
      {showPlanModal && (
        <div onClick={() => setShowPlanModal(false)} style={{ position: "fixed", top: 0, left: 0, width: "100%", height: "100%", backgroundColor: "rgba(0,0,0,0.7)", zIndex: 1200, display: "flex", justifyContent: "center", alignItems: "center", padding: "20px", boxSizing: "border-box" }}>
            <div onClick={(e) => e.stopPropagation()} style={{ backgroundColor: "white", width: "100%", maxWidth: "350px", borderRadius: "20px", padding: "25px", textAlign: "center", animation: "popIn 0.3s", boxShadow: "0 10px 30px rgba(0,0,0,0.3)", cursor: "default", border: "2px solid #FF9800" }}>
                <h2 style={{ fontSize: "24px", color: "#e65100", margin: "0 0 5px 0" }}>🔥 Kỷ Luật Thép</h2>
                <p style={{ color: "#666", fontSize: "13px", marginBottom: "20px" }}>Đã bật chế độ này, bạn sẽ <strong>BỊ KHÓA NÚT THOÁT</strong> cho đến khi học đủ số câu quy định.</p>
                
                <div style={{ textAlign: "left", marginBottom: "15px" }}>
                   <label style={{ fontSize: "14px", color: "#333", fontWeight: "bold" }}>🎯 Mục tiêu số câu đúng/ngày:</label>
                   <input type="number" min="0" max="500" value={dailyTarget} onChange={(e) => setDailyTarget(parseInt(e.target.value) || 0)} style={{ width: "100%", padding: "12px", borderRadius: "8px", border: "1px solid #ccc", fontSize: "18px", marginTop: "5px", boxSizing: "border-box", fontWeight: "bold", textAlign: "center", color: "#4CAF50" }} />
                   <p style={{ fontSize: "11px", color: "#999", marginTop: "5px" }}>*Nhập số 0 để Tắt chế độ giam lỏng.</p>
                </div>

                <div style={{ textAlign: "left", marginBottom: "25px" }}>
                   <label style={{ fontSize: "14px", color: "#333", fontWeight: "bold" }}>⏰ Giờ báo thức (Gửi thông báo):</label>
                   <input type="time" value={studyTime} onChange={(e) => setStudyTime(e.target.value)} style={{ width: "100%", padding: "12px", borderRadius: "8px", border: "1px solid #ccc", fontSize: "18px", marginTop: "5px", boxSizing: "border-box", fontWeight: "bold", textAlign: "center", fontFamily: "inherit" }} />
                </div>

                <div style={{ display: "flex", gap: "10px" }}>
                    <button onClick={saveStudyPlan} style={{ flex: 1, padding: "12px", backgroundColor: "#FF9800", color: "white", border: "none", borderRadius: "8px", fontWeight: "bold", cursor: "pointer", fontSize: "16px" }}>Lưu Kế Hoạch</button>
                    <button onClick={() => setShowPlanModal(false)} style={{ flex: 1, padding: "12px", backgroundColor: "#e0e0e0", color: "#333", border: "none", borderRadius: "8px", fontWeight: "bold", cursor: "pointer" }}>Đóng</button>
                </div>
            </div>
        </div>
      )}

      <input 
        id="backgroundUploadInput"
        type="file" 
        accept="image/*"
        style={{ display: "none" }}
        onChange={handleUploadBackground}
      />

    </div>

  );
}

export default App;