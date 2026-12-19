// 10 nhom chu de tu vung TOEIC chuan (theo cac linh vuc noi dung thi TOEIC)
// va bo phan loai tu dong: kho tu tren Google Sheet hien chua co cot chu de,
// nen web tu xep moi tu vao chu de dua tren tu khoa dac trung cua tung nhom.
// Tu khong khop chu de nao se roi vao nhom "general" (tong hop) de hoc xao tron.

export const TOPIC_GENERAL_ID = "general";

export const TOEIC_TOPICS = [
  {
    id: "finance",
    label: "Tài chính & Ngân sách",
    labelEn: "Finance & Budgeting",
    icon: "💰",
    keywords: [
      "budget", "invoice", "accountant", "accounting", "banking", "dividend",
      "mortgage", "audit", "revenue", "profit", "expense", "billing", "billed",
      "currency", "investment", "investor", "invest", "capital", "asset",
      "liability", "debit", "deposit", "withdraw", "fee", "fees", "fiscal",
      "monetary", "inflation", "recession", "surplus", "deficit", "gross",
      "margin", "commission", "bonus", "allowance", "fine", "penalty",
      "tax", "taxes", "loan", "loans", "credit", "financial", "finance",
      "salary", "wage", "payroll", "compensation", "income", "earnings",
      "balance", "transaction", "fund", "funds", "stock", "shareholder",
      "economic", "economy", "price", "pricing", "cost", "costs", "charge",
      "cash", "cheque", "currency", "exchange rate", "interest rate",
      "insurance", "premium", "pension", "retirement fund", "budgetary",
      "overdue", "outstanding", "debt", "borrow", "lend", "lending",
    ],
  },
  {
    id: "hr",
    label: "Nhân sự & Tuyển dụng",
    labelEn: "Human Resources",
    icon: "🧑‍💼",
    keywords: [
      "employee", "staff", "recruitment", "recruit", "candidate", "applicant",
      "resume", "interview", "interviewer", "hiring", "hire", "hired",
      "vacancy", "position", "career", "promotion", "promote", "promoted",
      "resignation", "resign", "retire", "retirement", "dismiss", "fire", "fired",
      "supervisor", "subordinate", "workforce", "personnel", "executive",
      "manager", "management", "director", "colleague", "coworker",
      "qualification", "qualified", "experience", "experienced", "training",
      "trainee", "orientation", "workshop", "performance", "appraisal",
      "benefit", "benefits", "welfare", "strike", "labor", "labour",
      "unemployment", "job", "employment", "employer", "occupation",
      "profession", "professional", "workload", "overtime", "worker",
      "crew", "boss", "superior", "delegate", "transfer", "appoint",
      "appointment", "apply", "application", "grant", "reward", "incentive",
      "probation", "onboard", "workforce", "manpower", "staffing",
    ],
  },
  {
    id: "travel",
    label: "Du lịch & Giao thông",
    labelEn: "Travel & Transportation",
    icon: "✈️",
    keywords: [
      "travel", "trip", "tour", "tourist", "tourism", "flight", "airline",
      "airport", "ticket", "itinerary", "voyage", "journey", "destination",
      "boarding", "departure", "arrival", "arrive", "depart", "luggage",
      "baggage", "passport", "visa", "hotel", "motel", "accommodation",
      "reservation", "booked", "booking", "check-in", "check in", "checkout",
      "vehicle", "train", "railway", "station", "taxi", "bus", "ferry",
      "cruise", "transport", "transportation", "traffic", "route", "highway",
      "shipment", "ship", "shipping", "delivery", "deliver", "cargo",
      "freight", "courier", "package", "parcel", "customs", "harbor", "port",
      "holiday", "vacation", "sightseeing", "guided", "guide", "fare",
      "passenger", "passengers", "subway", "metro", "resort", "lodging",
      "overseas", "abroad", "aboard", "domestic", "international", "border",
      "dispatch", "carrier", "driver", "congestion", "commute", "pedestrian",
      "platform", "terminal", "runway", "harbour", "seaport", "voyage",
    ],
  },
  {
    id: "marketing",
    label: "Kinh doanh & Tiếp thị",
    labelEn: "Business & Marketing",
    icon: "📣",
    keywords: [
      "marketing", "advertise", "advertisement", "advertising", "campaign",
      "brand", "branding", "customer", "client", "consumer", "sales",
      "retail", "wholesale", "merchant", "trade", "trading", "commerce",
      "commercial", "sponsor", "sponsorship", "promotion", "promotional",
      "product", "products", "market", "marketplace", "survey", "research",
      "negotiate", "negotiation", "deal", "agreement",
      "launch", "launched", "target audience", "audience", "demand",
      "supply and demand", "competitor", "competition", "competitive",
      "quality", "reputation", "image", "flyer", "brochure", "catalog",
      "merchandise", "vendor", "bargain", "discount", "coupon", "clientele",
      "goodwill", "reputation",
    ],
  },
  {
    id: "technology",
    label: "Công nghệ & Máy tính",
    labelEn: "Technology",
    icon: "💻",
    keywords: [
      "computer", "software", "hardware", "internet", "website", "online",
      "digital", "database", "network", "technology", "technological",
      "electronic", "electronics", "device", "devices", "smartphone",
      "mobile", "laptop", "keyboard", "monitor", "password", "username",
      "program", "programm", "application software", "install", "installed",
      "upgrade", "upgraded", "data", "server", "cloud", "cyber", "virus",
      "machine", "machinery", "automat", "robot", "screen", "display",
      "connection", "connect", "wireless", "technology", "technical support",
      "support", "helpdesk", "download", "upload", "file sharing", "access",
      "activate", "activation", "adjust", "adjustment", "setting", "settings",
      "update", "version", "platform", "digital", "virtual", "automation",
      "robotics", "semiconductor", "chip", "circuit", "battery", "charger",
      "camera", "speaker", "microphone", "headphone", "tablet", "gadget",
    ],
  },
  {
    id: "health",
    label: "Y tế & Sức khỏe",
    labelEn: "Health",
    icon: "🏥",
    keywords: [
      "health", "healthy", "medical", "medicine", "medic", "doctor",
      "physician", "patient", "hospital", "clinic", "hospitality", "treatment",
      "treat", "therapy", "therapist", "disease", "illness", "ill", "sick",
      "symptom", "diagnos", "pharmacy", "drug", "drugs", "vaccin",
      "emergency", "injury", "injured", "pain", "nurse", "nursing",
      "dentist", "dental", "insurance card", "wellness", "hygiene",
      "sanitary", "sanitation", "infection", "infectious", "contagious",
      "symptoms", "prescription", "prescribe", "dose", "dosage", "vitamin",
      "treatment", "ailment", "condition", "chronic", "acute", "recovery",
      "recover", "hospitalize", "surgery", "surgical", "clinic", "ward",
      "ambulance", "emergency room", "checkup", "examination", "blood",
      "temperature", "fever", "cough", "allergy", "allergic", "diet", "nutrition",
    ],
  },
  {
    id: "education",
    label: "Giáo dục & Đào tạo",
    labelEn: "Education & Training",
    icon: "🎓",
    keywords: [
      "education", "educational", "school", "university", "college",
      "student", "teacher", "teaching", "course", "curriculum", "lesson",
      "lecture", "seminar", "workshop", "training course", "exam",
      "examination", "test", "grade", "grades", "degree", "diploma",
      "certificate", "scholarship", "tuition", "homework", "assignment",
      "study", "studies", "academic", "academy", "classroom", "class",
      "graduate", "graduation", "enroll", "enrollment", "admission",
      "library", "librarian", "textbook", "knowledge", "skill", "skills",
      "language", "major", "minor", "semester", "quarter", "lecture hall",
      "tuition", "tutor", "tutorial", "kindergarten", "primary", "secondary",
      "syllabus", "faculty", "lecturer", "professor", "principal", "dean",
      "campus", "dormitory", "cafeteria", "textbook", "notebook", "quiz",
    ],
  },
  {
    id: "manufacturing",
    label: "Sản xuất & Công nghiệp",
    labelEn: "Manufacturing",
    icon: "🏭",
    keywords: [
      "manufactur", "factory", "factories", "production", "produce",
      "producer", "industrial", "industry", "industries", "assembly",
      "assemble", "assembled", "machinery", "machine", "equipment",
      "raw material", "warehouse", "inventory", "workshop", "workplace",
      "engineer", "engineering", "technical", "technician", "defect",
      "defective", "productivity", "output", "input", "transform",
      "processing", "process", "operator", "plant",
      "supply", "supplies", "supplier", "shipment", "packaging", "package",
      "quality control", "inspection", "inspect", "safety", "hazard",
      "pollution", "environmental", "emission", "resource", "resources",
    ],
  },
  {
    id: "realestate",
    label: "Bất động sản & Xây dựng",
    labelEn: "Real Estate & Construction",
    icon: "🏢",
    keywords: [
      "construction", "construct", "building", "architect", "architectur",
      "property", "properties", "real estate", "apartment", "apartments",
      "housing", "house", "home", "residence", "residential", "rent", "rental",
      "lease", "leasing", "landlord", "tenant", "contractor", "cement",
      "brick", "renovation", "renovat", "premises", "interior", "exterior",
      "blueprint", "structure", "structural", "facility", "facilities",
      "condominium", "condo", "villa", "estate", "land", "plot", "site",
      "crane", "tool", "tools", "hammer", "repair", "maintenance", "maintain",
      "facility", "facilities", "warehouse", "storage", "unit", "suite",
      "office space", "floor", "flooring", "roof", "wall", "door", "window",
      "elevator", "staircase", "corridor", "hallway", "lobby", "entrance",
    ],
  },
  {
    id: "office",
    label: "Văn phòng & Hành chính",
    labelEn: "Office & Administration",
    icon: "🗂️",
    keywords: [
      "office", "meeting", "meetings", "memo", "memorandum", "document",
      "documents", "file", "files", "folder", "report", "reports",
      "schedule", "agenda", "appointment", "deadline", "secretary",
      "clerk", "paperwork", "correspondence", "draft", "record", "archive",
      "archives", "minute", "minutes", "conference", "presentation",
      "present", "form", "forms", "signature", "sign", "procedure",
      "routine", "administration", "administrative", "admin", "manage",
      "management", "organize", "organized", "organization", "plan",
      "planning", "arrange", "arrangement", "prepare", "preparation",
      "copy", "photocopy", "printer", "stationery", "supplies", "supply",
      "workspace", "workstation", "cubicle", "headquarters", "head office",
      "branch office", "reception", "receptionist", "mail", "email", "letter",
      "contract", "address", "attend", "attendance", "approval", "approve",
      "approved", "announce", "announcement", "notify", "notification",
      "remind", "reminder", "inquiry", "enquiry", "request", "submit",
      "submission", "confirm", "confirmation", "cancel", "cancellation",
      "postpone", "reschedule", "delay", "urgent", "priority", "efficient",
      "efficiency", "accurate", "accuracy", "detail", "details", "brief",
      "summary", "content", "appendix", "attachment", "enclose", "enclosed",
    ],
  },
];

export const normalizeTopicWord = (item) => {
  const raw = typeof item === "string" ? item : item?.word || item?.question || "";
  return String(raw)
    .toLowerCase()
    .replace(/\s*\([^)]*\)\s*/g, " ")
    .replace(/[^a-z0-9\s-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
};

const topicWordSets = TOEIC_TOPICS.map((topic) => ({
  topic,
  phrases: topic.keywords.filter((k) => k.includes(" ")),
  singles: topic.keywords.filter((k) => !k.includes(" ")),
}));

// Cum tu tieng Viet dac trung trong phan nghia cua tu (khi ten tu tieng Anh
// khong ro chu de, vi du tu "client" co nghia chua "khach hang").
const VIETNAMESE_THEME_PHRASES = [
  ["finance", ["ngân hàng", "tài chính", "ngân sách", "hoá đơn", "hóa đơn", "thuế", "lãi suất", "khoản vay", "tín dụng", "kế toán", "doanh thu", "lợi nhuận", "chi phí", "tiền lương"]],
  ["hr", ["nhân viên", "tuyển dụng", "người lao động", "nhà tuyển dụng", "sơ yếu lý lịch", "cuộc phỏng vấn", "tiền lương", "bổ nhiệm", "sa thải", "thăng chức"]],
  ["travel", ["du lịch", "chuyến đi", "sân bay", "chuyến bay", "khách sạn", "hành lý", "điểm đến", "vé máy bay", "vé xe", "hộ chiếu"]],
  ["marketing", ["khách hàng", "quảng cáo", "tiếp thị", "bán hàng", "thương hiệu", "người tiêu dùng", "khuyến mãi", "thị trường", "doanh số"]],
  ["technology", ["máy tính", "phần mềm", "trang web", "mạng máy tính", "thiết bị điện tử", "điện thoại thông minh", "dữ liệu", "công nghệ thông tin"]],
  ["health", ["bệnh viện", "bác sĩ", "bệnh nhân", "y tế", "điều trị", "dược phẩm", "vắc-xin", "phòng khám", "triệu chứng", "bệnh tật"]],
  ["education", ["giáo dục", "trường học", "sinh viên", "học sinh", "khoá học", "khóa học", "giáo viên", "bài giảng", "kỳ thi", "sinh hoạt học tập"]],
  ["manufacturing", ["nhà máy", "sản xuất", "công nghiệp", "dây chuyền", "kho hàng", "hàng tồn kho", "lắp ráp", "chế tạo"]],
  ["realestate", ["bất động sản", "toà nhà", "tòa nhà", "căn hộ", "nhà ở", "cho thuê", "xây dựng", "kiến trúc", "mặt bằng"]],
  ["office", ["văn phòng", "hồ sơ", "tài liệu", "cuộc họp", "thư điện tử", "biên bản", "hành chính", "giấy tờ", "lịch làm việc"]],
];

// Phan loai 1 tu vao chu de: quet cac nhom theo thu tu dac thu -> chung,
// tu khong khop nhom nao tra ve "general".
export const classifyWordTopic = (item) => {
  // Uu tien gan nhan chu de san co tren chinh ban ghi (vi du tu ngan hang chu de
  // hoac tu da luu trong So tay) truoc khi doan theo tu khoa.
  if (item && typeof item === "object") {
    if (item.topicId && TOEIC_TOPICS.some((t) => t.id === item.topicId)) return item.topicId;
    if (item.topic) {
      const byLabel = TOEIC_TOPICS.find((t) => t.label === item.topic);
      if (byLabel) return byLabel.id;
    }
  }
  const normalized = normalizeTopicWord(item);
  if (!normalized) return TOPIC_GENERAL_ID;
  const tokens = normalized.split(/[\s-]+/).filter(Boolean);

  for (const { topic, phrases, singles } of topicWordSets) {
    if (phrases.some((p) => normalized.includes(p))) return topic.id;
    for (const token of tokens) {
      for (const kw of singles) {
        if (token === kw) return topic.id;
        // Stem dai: "accountant" khop "account", "advertising" khop "advertise"
        if (kw.length >= 5 && token.startsWith(kw)) return topic.id;
        if (token.length >= 6 && kw.startsWith(token)) return topic.id;
      }
    }
  }

  // Vong hai: suy tu nghia tieng Viet neu ten tu khong ro chu de
  const meaningVi = String(item?.meaning || "").toLowerCase();
  if (meaningVi) {
    for (const [topicId, phrases] of VIETNAMESE_THEME_PHRASES) {
      if (phrases.some((p) => meaningVi.includes(p))) return topicId;
    }
  }
  return TOPIC_GENERAL_ID;
};

export const getTopicById = (id) =>
  TOEIC_TOPICS.find((t) => t.id === id) || null;

// Nhãn chủ đề tự do do AI gắn cho các từ cũ trong Sổ tay (ví dụ "Công việc",
// "Mua sắm", "Kỹ thuật"...) -> quy về đúng 1 trong 10 chủ đề chuẩn ở trên,
// de bo loc chi con 10 nhom thay vi hang chuc nhom le.
export const LEGACY_TOPIC_MAP = {
  "Công việc": "office",
  "Văn phòng": "office",
  "Hành chính": "office",
  "Giao tiếp": "office",
  "Quản lý": "hr",
  "Nhân sự": "hr",
  "Tuyển dụng": "hr",
  "Kinh doanh": "marketing",
  "Marketing": "marketing",
  "Mua sắm": "marketing",
  "Thương mại": "marketing",
  "Tài chính": "finance",
  "Kinh tế": "finance",
  "Ngân hàng": "finance",
  "Du lịch": "travel",
  "Giao thông": "travel",
  "Vận tải": "travel",
  "Công nghệ": "technology",
  "Kỹ thuật": "manufacturing",
  "Sản xuất": "manufacturing",
  "Công nghiệp": "manufacturing",
  "Nông nghiệp": "manufacturing",
  "Y tế": "health",
  "Sức khỏe": "health",
  "Giáo dục": "education",
  "Học thuật": "education",
  "Đào tạo": "education",
  "Xây dựng": "realestate",
  "Thiết kế": "realestate",
  "Bất động sản": "realestate",
};

// Chuan hoa 1 nhan chu de bat ky ve ten chu de chuan (10 chu de).
// Thu tu: khop ten chuan -> phan loai theo tu/nghia -> map nhan cu -> "" (chua phan loai).
export const resolveTopicLabel = (rawTopic, itemForClassify) => {
  if (rawTopic) {
    const byLabel = TOEIC_TOPICS.find((t) => t.label === rawTopic);
    if (byLabel) return byLabel.label;
  }
  if (itemForClassify) {
    const byId = getTopicById(classifyWordTopic(itemForClassify));
    if (byId) return byId.label;
  }
  if (rawTopic && LEGACY_TOPIC_MAP[rawTopic]) {
    const byId = getTopicById(LEGACY_TOPIC_MAP[rawTopic]);
    if (byId) return byId.label;
  }
  return "";
};

export const TOPIC_GENERAL = {
  id: TOPIC_GENERAL_ID,
  label: "Tổng hợp",
  labelEn: "General & Mixed",
  icon: "🔀",
};

// Thong ke tien do hoc theo tung chu de tu kho tu goc.
// learnedKeys/masteredKeys/dueKeys: cac Set chua khoa tu da chuan hoa
// (dung normalizeTopicWord). Tra ve mang gom 10 chu de + nhom tong hop cuoi.
export const buildTopicStats = (words, { learnedKeys = new Set(), masteredKeys = new Set(), dueKeys = new Set() } = {}) => {
  const byId = new Map();
  const ensure = (meta) => {
    if (!byId.has(meta.id)) {
      byId.set(meta.id, { ...meta, total: 0, learned: 0, mastered: 0, due: 0 });
    }
    return byId.get(meta.id);
  };
  TOEIC_TOPICS.forEach(ensure);
  ensure(TOPIC_GENERAL);

  const seen = new Set();
  for (const item of words || []) {
    const key = normalizeTopicWord(item);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    const stat = ensure(getTopicById(classifyWordTopic(item)) || TOPIC_GENERAL);
    stat.total += 1;
    if (learnedKeys.has(key)) stat.learned += 1;
    if (masteredKeys.has(key)) stat.mastered += 1;
    if (dueKeys.has(key)) stat.due += 1;
  }
  return [...TOEIC_TOPICS.map((t) => byId.get(t.id)), byId.get(TOPIC_GENERAL_ID)];
};

// Mot chu de coi nhu "hoc xong" khi da cham >= 80% so tu cua chu de do.
export const isTopicCompleted = (stat, ratio = 0.8) =>
  Boolean(stat && stat.total > 0 && stat.learned / stat.total >= ratio);
