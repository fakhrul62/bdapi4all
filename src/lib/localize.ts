/**
 * ?lang=bn|en adds language-neutral fields next to the paired ones, so clients can
 * render `name` without choosing between name_en and name_bn themselves:
 *   name, title, description  ->  the requested language, falling back to English.
 * The original *_en / *_bn fields are kept.
 */
export type Lang = "en" | "bn";

const PAIRS = ["name", "title", "description", "headquarters"] as const;

export function parseLang(url: URL): Lang | null {
  const value = url.searchParams.get("lang")?.toLowerCase();
  return value === "bn" || value === "en" ? value : null;
}

export function localize<T>(value: T, lang: Lang, depth = 0): T {
  if (depth > 6 || value === null || typeof value !== "object") return value;
  if (Array.isArray(value)) return value.map((item) => localize(item, lang, depth + 1)) as T;
  if (value instanceof Date) return value;
  const source = value as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const [key, child] of Object.entries(source)) out[key] = localize(child, lang, depth + 1);
  for (const base of PAIRS) {
    const en = source[`${base}_en`];
    const bn = source[`${base}_bn`];
    if ((en !== undefined || bn !== undefined) && !(base in source)) {
      out[base] = lang === "bn" ? (bn || en || null) : (en || bn || null);
    }
  }
  return out as T;
}
