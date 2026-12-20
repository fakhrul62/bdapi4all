import { toBanglaDigits } from "@/lib/bn";

/**
 * Bangla calendar (Bongabdo) as officially revised by Bangla Academy in 2019 and used
 * by the Government of Bangladesh:
 * - 1 Boishakh is always 14 April.
 * - Boishakh to Ashwin (months 1-6) have 31 days.
 * - Kartik to Chaitra have 30 days, except Falgun: 29 days, 30 in a Gregorian leap year
 *   (Falgun contains 29 February).
 */
export const BANGLA_MONTHS = [
  { en: "Boishakh", bn: "বৈশাখ" },
  { en: "Joishtho", bn: "জ্যৈষ্ঠ" },
  { en: "Asharh", bn: "আষাঢ়" },
  { en: "Shrabon", bn: "শ্রাবণ" },
  { en: "Bhadro", bn: "ভাদ্র" },
  { en: "Ashwin", bn: "আশ্বিন" },
  { en: "Kartik", bn: "কার্তিক" },
  { en: "Ogrohayon", bn: "অগ্রহায়ণ" },
  { en: "Poush", bn: "পৌষ" },
  { en: "Magh", bn: "মাঘ" },
  { en: "Falgun", bn: "ফাল্গুন" },
  { en: "Chaitra", bn: "চৈত্র" },
];

/** Two months per season, starting with Grishmo (summer) in Boishakh. */
export const BANGLA_SEASONS = [
  { en: "Grishmo (Summer)", bn: "গ্রীষ্ম" },
  { en: "Borsha (Monsoon)", bn: "বর্ষা" },
  { en: "Shorot (Autumn)", bn: "শরৎ" },
  { en: "Hemonto (Late autumn)", bn: "হেমন্ত" },
  { en: "Sheet (Winter)", bn: "শীত" },
  { en: "Boshonto (Spring)", bn: "বসন্ত" },
];

export const BANGLA_WEEKDAYS = [
  { en: "Robibar", bn: "রবিবার" },
  { en: "Shombar", bn: "সোমবার" },
  { en: "Mongolbar", bn: "মঙ্গলবার" },
  { en: "Budhbar", bn: "বুধবার" },
  { en: "Brihoshpotibar", bn: "বৃহস্পতিবার" },
  { en: "Shukrobar", bn: "শুক্রবার" },
  { en: "Shonibar", bn: "শনিবার" },
];

function isLeapYear(year: number) {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

function monthLengths(gregorianYearOfFalgun: number) {
  return [31, 31, 31, 31, 31, 31, 30, 30, 30, 30, isLeapYear(gregorianYearOfFalgun) ? 30 : 29, 30];
}

const DAY_MS = 86_400_000;

/** Convert a Gregorian date (YYYY-MM-DD) to the Bangla calendar. */
export function toBanglaDate(isoDate: string) {
  const date = new Date(`${isoDate}T00:00:00.000Z`);
  const year = date.getUTCFullYear();
  const newYear = Date.UTC(year, 3, 14);
  const startYear = date.getTime() >= newYear ? year : year - 1;
  const start = Date.UTC(startYear, 3, 14);
  let dayOfYear = Math.round((date.getTime() - start) / DAY_MS);
  const lengths = monthLengths(startYear + 1);

  let monthIndex = 0;
  while (dayOfYear >= lengths[monthIndex]) {
    dayOfYear -= lengths[monthIndex];
    monthIndex += 1;
  }
  const day = dayOfYear + 1;
  const banglaYear = startYear - 593;
  const month = BANGLA_MONTHS[monthIndex];
  const season = BANGLA_SEASONS[Math.floor(monthIndex / 2)];
  const weekday = BANGLA_WEEKDAYS[date.getUTCDay()];

  return {
    gregorian: isoDate,
    year: banglaYear,
    month: monthIndex + 1,
    day,
    month_name_en: month.en,
    month_name_bn: month.bn,
    season_en: season.en,
    season_bn: season.bn,
    weekday_en: weekday.en,
    weekday_bn: weekday.bn,
    days_in_month: lengths[monthIndex],
    formatted_bn: `${weekday.bn}, ${toBanglaDigits(String(day))} ${month.bn} ${toBanglaDigits(String(banglaYear))} বঙ্গাব্দ`,
    formatted_en: `${day} ${month.en} ${banglaYear} BS`,
  };
}

/** Convert a Bangla date back to Gregorian (YYYY-MM-DD). */
export function fromBanglaDate(year: number, month: number, day: number) {
  const startYear = year + 593;
  const lengths = monthLengths(startYear + 1);
  if (month < 1 || month > 12) throw new RangeError("month must be between 1 and 12");
  if (day < 1 || day > lengths[month - 1]) throw new RangeError(`${BANGLA_MONTHS[month - 1].en} ${year} has ${lengths[month - 1]} days`);
  const offset = lengths.slice(0, month - 1).reduce((sum, length) => sum + length, 0) + day - 1;
  return new Date(Date.UTC(startYear, 3, 14) + offset * DAY_MS).toISOString().slice(0, 10);
}

/**
 * Hijri date from the Umm al-Qura calendar (ICU). Bangladesh fixes Islamic dates by
 * local moon sighting, so the local date is often one day behind this calculation.
 */
export function toHijriDate(isoDate: string) {
  const date = new Date(`${isoDate}T12:00:00.000Z`);
  const parts = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura", { day: "numeric", month: "numeric", year: "numeric", timeZone: "UTC" })
    .formatToParts(date);
  const read = (type: string) => Number(parts.find((part) => part.type === type)?.value?.replace(/\D/g, ""));
  const monthNames = ["Muharram", "Safar", "Rabi al-Awwal", "Rabi al-Thani", "Jumada al-Ula", "Jumada al-Akhirah", "Rajab", "Sha'ban", "Ramadan", "Shawwal", "Dhu al-Qadah", "Dhu al-Hijjah"];
  const month = read("month");
  return {
    calendar: "islamic-umalqura",
    year: read("year"),
    month,
    day: read("day"),
    month_name_en: monthNames[month - 1] ?? null,
    note: "Calculated (Umm al-Qura). Bangladesh follows local moon sighting, which can be one day later.",
  };
}

/* ---------------- Numbers in words ---------------- */

const BN_0_99 = "শূন্য এক দুই তিন চার পাঁচ ছয় সাত আট নয় দশ এগারো বারো তেরো চৌদ্দ পনেরো ষোলো সতেরো আঠারো উনিশ বিশ একুশ বাইশ তেইশ চব্বিশ পঁচিশ ছাব্বিশ সাতাশ আটাশ ঊনত্রিশ ত্রিশ একত্রিশ বত্রিশ তেত্রিশ চৌত্রিশ পঁয়ত্রিশ ছত্রিশ সাঁইত্রিশ আটত্রিশ ঊনচল্লিশ চল্লিশ একচল্লিশ বিয়াল্লিশ তেতাল্লিশ চুয়াল্লিশ পঁয়তাল্লিশ ছেচল্লিশ সাতচল্লিশ আটচল্লিশ ঊনপঞ্চাশ পঞ্চাশ একান্ন বায়ান্ন তিপ্পান্ন চুয়ান্ন পঞ্চান্ন ছাপ্পান্ন সাতান্ন আটান্ন ঊনষাট ষাট একষট্টি বাষট্টি তেষট্টি চৌষট্টি পঁয়ষট্টি ছেষট্টি সাতষট্টি আটষট্টি ঊনসত্তর সত্তর একাত্তর বাহাত্তর তিয়াত্তর চুয়াত্তর পঁচাত্তর ছিয়াত্তর সাতাত্তর আটাত্তর ঊনআশি আশি একাশি বিরাশি তিরাশি চুরাশি পঁচাশি ছিয়াশি সাতাশি আটাশি ঊননব্বই নব্বই একানব্বই বিরানব্বই তিরানব্বই চুরানব্বই পঁচানব্বই ছিয়ানব্বই সাতানব্বই আটানব্বই নিরানব্বই".split(" ");

const EN_ONES = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(" ");
const EN_TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];

function enBelowHundred(n: number) {
  if (n < 20) return EN_ONES[n];
  const tens = EN_TENS[Math.floor(n / 10)];
  return n % 10 ? `${tens}-${EN_ONES[n % 10]}` : tens;
}

function enBelowThousand(n: number) {
  const hundreds = Math.floor(n / 100);
  const rest = n % 100;
  return [hundreds ? `${EN_ONES[hundreds]} hundred` : "", rest ? enBelowHundred(rest) : ""].filter(Boolean).join(" ");
}

function bnBelowThousand(n: number) {
  const hundreds = Math.floor(n / 100);
  const rest = n % 100;
  return [hundreds ? `${BN_0_99[hundreds]}শ` : "", rest ? BN_0_99[rest] : ""].filter(Boolean).join(" ");
}

/**
 * South Asian grouping: crore (10^7), lakh (10^5), thousand, hundred.
 * Amounts of 100 crore and more repeat the crore group ("one hundred crore").
 */
function groups(n: number): Array<[number, "crore" | "lakh" | "thousand" | ""]> {
  const crore = Math.floor(n / 10_000_000);
  const lakh = Math.floor((n % 10_000_000) / 100_000);
  const thousand = Math.floor((n % 100_000) / 1000);
  const rest = n % 1000;
  return [[crore, "crore"], [lakh, "lakh"], [thousand, "thousand"], [rest, ""]];
}

export function numberToWordsEn(value: number): string {
  if (!Number.isSafeInteger(value) || value < 0) throw new RangeError("Use a whole number between 0 and 9,007,199,254,740,991.");
  if (value === 0) return "zero";
  const words: string[] = [];
  for (const [amount, unit] of groups(value)) {
    if (!amount) continue;
    const text = unit === "crore" && amount >= 1000 ? numberToWordsEn(amount) : unit === "crore" || unit === "" ? enBelowThousand(amount) : enBelowHundred(amount);
    words.push(unit ? `${text} ${unit}` : text);
  }
  return words.join(" ");
}

export function numberToWordsBn(value: number): string {
  if (!Number.isSafeInteger(value) || value < 0) throw new RangeError("Use a whole number between 0 and 9,007,199,254,740,991.");
  if (value === 0) return BN_0_99[0];
  const unitsBn = { crore: "কোটি", lakh: "লক্ষ", thousand: "হাজার", "": "" } as const;
  const words: string[] = [];
  for (const [amount, unit] of groups(value)) {
    if (!amount) continue;
    const text = unit === "crore" && amount >= 1000 ? numberToWordsBn(amount) : unit === "crore" || unit === "" ? bnBelowThousand(amount) : BN_0_99[amount];
    words.push(unit ? `${text} ${unitsBn[unit]}` : text);
  }
  return words.join(" ");
}

function capitalize(text: string) {
  return text.replace(/(^|[\s-])([a-z])/g, (_, space: string, letter: string) => `${space}${letter.toUpperCase()}`);
}

/** Cheque/invoice style amount: "Taka One Lakh Twenty Thousand and Fifty Paisa Only". */
export function takaInWords(amount: number) {
  if (!Number.isFinite(amount) || amount < 0 || amount > Number.MAX_SAFE_INTEGER / 100) {
    throw new RangeError("Use a non-negative amount.");
  }
  const totalPaisa = Math.round(amount * 100);
  const taka = Math.floor(totalPaisa / 100);
  const paisa = totalPaisa % 100;
  const en = `Taka ${capitalize(numberToWordsEn(taka))}${paisa ? ` and ${capitalize(numberToWordsEn(paisa))} Paisa` : ""} Only`;
  const bn = `${numberToWordsBn(taka)} টাকা${paisa ? ` ${numberToWordsBn(paisa)} পয়সা` : ""} মাত্র`;
  return {
    amount: taka + paisa / 100,
    taka,
    paisa,
    formatted_en: formatLakhCrore(taka, paisa),
    formatted_bn: toBanglaDigits(formatLakhCrore(taka, paisa)),
    words_en: en,
    words_bn: bn,
  };
}

/** 12345678.5 -> "1,23,45,678.50" (South Asian digit grouping). */
export function formatLakhCrore(taka: number, paisa = 0) {
  const digits = String(taka);
  const last3 = digits.slice(-3);
  const rest = digits.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ",");
  const grouped = rest ? `${rest},${last3}` : last3;
  return paisa ? `${grouped}.${String(paisa).padStart(2, "0")}` : grouped;
}
