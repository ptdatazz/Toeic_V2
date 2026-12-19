// Logic thuc te cho nong trai: do am dat, suc khoe cay, chat luong nong san
// va gia cho bien dong theo ngay. Toan bo la ham thuan (pure) de test duoc.

export const MOISTURE_START = 70;
export const WATER_AMOUNT = 45;
export const HEALTH_START = 100;

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

// Moi giay thuc: nang lam dat kho nhanh, mua lam dat am tro lai.
const MOISTURE_DELTA_PER_SEC = {
  sunny: -0.7,
  cloudy: -0.35,
  rainy: 3,
  stormy: 2,
  snowy: -0.15,
};

export const tickMoisture = (moisture, weatherKey) => {
  const m = Number.isFinite(moisture) ? moisture : MOISTURE_START;
  const delta = MOISTURE_DELTA_PER_SEC[weatherKey] ?? -0.5;
  return Math.round(clamp(m + delta, 0, 100) * 10) / 10;
};

export const waterMoisture = (moisture) => {
  const m = Number.isFinite(moisture) ? moisture : MOISTURE_START;
  return clamp(m + WATER_AMOUNT, 0, 100);
};

// He so toc do lon theo do am: du am nhat (40-85%) cay lon nhanh hon binh thuong,
// kho han thi cham lai, dat kho cong (<5%) cay ngung lon.
export const getMoistureGrowthMult = (moisture) => {
  const m = Number.isFinite(moisture) ? moisture : MOISTURE_START;
  if (m <= 5) return 0;
  if (m < 20) return 0.5;
  if (m < 40) return 0.85;
  if (m <= 85) return 1.15;
  return 0.9; // am qua (ung nuoc) cung cham hon
};

// Suc khoe cay: co sau hoac dat qua kho lam cay yeu dan, du am vua phai cay hoi phuc.
export const tickHealth = (health, moisture, hasPest) => {
  const h = Number.isFinite(health) ? health : HEALTH_START;
  const m = Number.isFinite(moisture) ? moisture : MOISTURE_START;
  if (hasPest) return clamp(h - 1.2, 0, 100);
  if (m < 15) return clamp(h - 1.5, 0, 100);
  if (m >= 30 && m <= 90) return clamp(h + 0.6, 0, 100);
  return h;
};

export const isWithered = (health) => {
  const h = Number.isFinite(health) ? health : HEALTH_START;
  return h <= 0;
};

// Chat luong nong san tinh theo suc khoe cay luc thu hoach.
export const getQualityTier = (health) => {
  const h = Number.isFinite(health) ? health : HEALTH_START;
  if (h >= 85) return { id: "gold", label: "Vàng", emoji: "✨", coinMult: 2, qtyBonus: 1, expMult: 1.5 };
  if (h >= 60) return { id: "silver", label: "Bạc", emoji: "🥈", coinMult: 1.5, qtyBonus: 0, expMult: 1.25 };
  return { id: "normal", label: "Thường", emoji: "🌿", coinMult: 1, qtyBonus: 0, expMult: 1 };
};

// Gia cho bien dong theo ngay (xac dinh theo nam + ngay trong nam + loai nong san):
// cung mot ngay thi gia khong doi qua cac lan tai trang, sang ngay moi gia moi.
export const getMarketMultiplier = (produceId, farmYear, dayOfYear) => {
  const seedStr = `${farmYear ?? 1}-${dayOfYear ?? 1}-${produceId || ""}`;
  let h = 0;
  for (let i = 0; i < seedStr.length; i++) {
    h = (h * 31 + seedStr.charCodeAt(i)) >>> 0;
  }
  const ratio = (h % 130) / 100; // 0 .. 1.29
  return Math.round((0.6 + ratio) * 10) / 10; // 0.6 .. 1.9
};
