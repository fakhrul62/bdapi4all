import test from "node:test";
import assert from "node:assert/strict";
import { fromBanglaDate, numberToWordsBn, numberToWordsEn, takaInWords, toBanglaDate } from "../src/lib/bn-calendar";
import { describeNid, parseVehiclePlate } from "../src/lib/validators";
import { normalizeCacheKey } from "../src/lib/cache";
import { dhakaDateString } from "../src/lib/dhaka-time";

test("Bangla calendar matches government anchor dates", () => {
  assert.equal(toBanglaDate("2026-04-14").formatted_en, "1 Boishakh 1433 BS");
  assert.equal(toBanglaDate("2026-12-16").formatted_en, "1 Poush 1433 BS");
  assert.equal(toBanglaDate("2027-02-21").formatted_en, "8 Falgun 1433 BS");
  assert.equal(toBanglaDate("2026-03-26").formatted_en, "12 Chaitra 1432 BS");
  assert.equal(toBanglaDate("2028-02-29").days_in_month, 30);
  for (let day = 0; day < 800; day += 7) {
    const iso = new Date(Date.UTC(2026, 0, 1) + day * 86_400_000).toISOString().slice(0, 10);
    const bangla = toBanglaDate(iso);
    assert.equal(fromBanglaDate(bangla.year, bangla.month, bangla.day), iso);
  }
});

test("numbers use lakh and crore in both languages", () => {
  assert.equal(numberToWordsEn(1234567), "twelve lakh thirty-four thousand five hundred sixty-seven");
  assert.equal(numberToWordsBn(25000000), "দুই কোটি পঞ্চাশ লক্ষ");
  assert.equal(numberToWordsBn(1971), "এক হাজার নয়শ একাত্তর");
  assert.equal(takaInWords(120050.75).formatted_en, "1,20,050.75");
  assert.match(takaInWords(500).words_en, /^Taka Five Hundred Only$/);
});

test("NID and vehicle plate parsing", () => {
  assert.equal(describeNid("19901234567890123").valid, true);
  assert.equal(describeNid("30001234567890123").valid, false);
  assert.equal(parseVehiclePlate("Dhaka Metro Ga 11 1234").normalized, "DHAKA METRO-GA-11-1234");
  assert.equal(parseVehiclePlate("ঢাকা মেট্রো-গ ১১-১২৩৪").valid, true);
  assert.equal(parseVehiclePlate("nonsense").valid, false);
});

test("cache keys drop API keys, sort parameters and keep namespaces apart", () => {
  const a = normalizeCacheKey("geo:districts:list:page=1&limit=20&apikey=secret");
  const b = normalizeCacheKey("geo:districts:list:limit=20&page=1");
  assert.equal(a, b);
  assert.ok(!a.includes("secret"));
  assert.notEqual(normalizeCacheKey("geo:divisions:list:page=1"), normalizeCacheKey("geo:districts:list:page=1"));
});

test("Dhaka date rolls over at 18:00 UTC", () => {
  assert.equal(dhakaDateString(new Date("2026-12-20T17:59:00Z")), "2026-12-20");
  assert.equal(dhakaDateString(new Date("2026-12-20T18:00:00Z")), "2026-12-21");
});

test("?lang adds localized fields without removing the originals", async () => {
  const { localize } = await import("../src/lib/localize");
  const out = localize([{ id: 1, name_en: "Dhaka", name_bn: "ঢাকা", division: { name_en: "Dhaka", name_bn: "" } }], "bn") as unknown as Array<Record<string, unknown> & { division: Record<string, unknown> }>;
  assert.equal(out[0].name, "ঢাকা");
  assert.equal(out[0].name_en, "Dhaka");
  assert.equal(out[0].division.name, "Dhaka");
});

test("the fast rate limiter enforces the limit per caller", async () => {
  const { checkKeyFast } = await import("../src/lib/rate-limit");
  const key = `fast-${crypto.randomUUID()}`;
  for (let index = 0; index < 3; index += 1) assert.equal((await checkKeyFast(key, 3)).success, true);
  const refused = await checkKeyFast(key, 3);
  assert.equal(refused.success, false);
  assert.ok(refused.retryAfter >= 1);
  assert.equal((await checkKeyFast(`${key}-other`, 3)).success, true);
});

test("withCache loads once for concurrent and repeat calls", async () => {
  const { withCache, invalidateCache } = await import("../src/lib/cache");
  let loads = 0;
  const load = () => withCache("test:once", 60, async () => { loads += 1; return { ok: true }; });
  await Promise.all([load(), load(), load()]);
  await load();
  assert.equal(loads, 1);
  await invalidateCache();
  await load();
  assert.equal(loads, 2);
});
