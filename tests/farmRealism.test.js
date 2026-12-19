// Chay bang: npm run test:farm
import assert from "node:assert/strict";
import {
  tickMoisture,
  waterMoisture,
  getMoistureGrowthMult,
  tickHealth,
  isWithered,
  getQualityTier,
  getMarketMultiplier,
  MOISTURE_START,
} from "../src/farmRealism.js";

// Do am: nang lam kho, mua lam am, khong vuot qua 0-100
assert.ok(tickMoisture(70, "sunny") < 70);
assert.ok(tickMoisture(70, "rainy") > 70);
assert.equal(tickMoisture(99, "rainy"), 100);
assert.equal(tickMoisture(1, "sunny"), 0.3);
assert.equal(tickMoisture(undefined, "rainy"), 73); // mac dinh 70 roi mua +3
assert.equal(waterMoisture(70), 100); // 70 + 45 -> cat o 100
assert.equal(MOISTURE_START, 70);

// Toc do lon theo do am
assert.equal(getMoistureGrowthMult(0), 0);
assert.equal(getMoistureGrowthMult(10), 0.5);
assert.equal(getMoistureGrowthMult(30), 0.85);
assert.equal(getMoistureGrowthMult(60), 1.15);
assert.equal(getMoistureGrowthMult(95), 0.9);

// Suc khoe: kho han + co sau lam yeu cay, du am giup hoi phuc
assert.ok(tickHealth(100, 5, false) < 100);
assert.ok(tickHealth(100, 60, true) < 99);
assert.equal(tickHealth(90, 60, false), 90.6);
assert.equal(tickHealth(100, 60, false), 100); // khong vuot qua 100
assert.equal(isWithered(0), true);
assert.equal(isWithered(undefined), false);

// Chat luong nong san theo suc khoe
assert.equal(getQualityTier(100).id, "gold");
assert.equal(getQualityTier(85).coinMult, 2);
assert.equal(getQualityTier(60).id, "silver");
assert.equal(getQualityTier(30).id, "normal");
assert.equal(getQualityTier(undefined).id, "gold");

// Gia cho: xac dinh theo ngay, nam trong khoang 0.6-1.9
const m1 = getMarketMultiplier("wheat_bundle", 1, 50);
const m2 = getMarketMultiplier("wheat_bundle", 1, 50);
assert.equal(m1, m2);
assert.ok(m1 >= 0.6 && m1 <= 1.9);
assert.ok(getMarketMultiplier("corn_item", 2, 200) >= 0.6);

console.log("farmRealism: tat ca test PASS");
