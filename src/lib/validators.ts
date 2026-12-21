import { z } from "zod";

export const idSchema = z.coerce.number().int().positive();
export const optionalIdSchema = z.coerce.number().int().positive().optional();
export const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD format.")
  .refine((value) => {
    const parsed = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
  }, "Not a real calendar date.");

export function parseSearchParams<T extends z.ZodRawShape>(
  request: Request,
  schema: z.ZodObject<T>,
) {
  const params = Object.fromEntries(new URL(request.url).searchParams.entries());
  return schema.parse(params);
}

export function normalizeMobileNumber(number: string) {
  const compact = number.replace(/[\s.-]/g, "");
  if (compact.startsWith("+880")) return `0${compact.slice(4)}`;
  if (compact.startsWith("880")) return `0${compact.slice(3)}`;
  return compact;
}

export function isValidBdMobile(number: string) {
  return /^01[3-9]\d{8}$/.test(normalizeMobileNumber(number));
}

export function isValidNid(nid: string) {
  return /^\d{10}$|^\d{13}$|^\d{17}$/.test(nid);
}

/**
 * Structural details of a Bangladeshi NID number (format only; this cannot confirm
 * that a number was issued or who holds it).
 * - 10 digits: smart card NID (issued since 2016).
 * - 13 digits: older laminated NID.
 * - 17 digits: the 13-digit number prefixed with the holder's 4-digit birth year.
 */
export function describeNid(nid: string, currentYear = new Date().getUTCFullYear()) {
  const digits = nid.replace(/[\s-]/g, "");
  if (/^\d{10}$/.test(digits)) return { valid: true, format: "smart-card", length: 10 } as const;
  if (/^\d{13}$/.test(digits)) return { valid: true, format: "legacy-13", length: 13 } as const;
  if (/^\d{17}$/.test(digits)) {
    const birthYear = Number(digits.slice(0, 4));
    const plausible = birthYear >= 1900 && birthYear <= currentYear;
    return {
      valid: plausible,
      format: "legacy-17",
      length: 17,
      birth_year: birthYear,
      ...(plausible ? {} : { reason: "The first four digits should be the holder's birth year." }),
    };
  }
  return { valid: false, format: "unknown", length: digits.length, reason: "NID numbers have 10, 13 or 17 digits." };
}

/**
 * Bangladesh vehicle registration plate (BRTA format), English or Bengali script:
 * "DHAKA METRO-GA-11-1234", "Dhaka Metro Ga 11-1234", "ঢাকা মেট্রো-গ ১১-১২৩৪".
 * City/district, optional METRO, a class letter, a 2-digit series and a 4-digit number.
 */
export function parseVehiclePlate(raw: string) {
  const text = raw.trim().replace(/\s+/g, " ");
  const english = /^([A-Za-z' ]+?)(?:\s*-?\s*(METRO))?\s*-?\s*([A-Za-z]{1,4})\s*-?\s*(\d{2})\s*-?\s*(\d{4})$/i.exec(text);
  if (english) {
    return {
      valid: true,
      script: "english",
      area: english[1].trim().toUpperCase(),
      metro: Boolean(english[2]),
      class: english[3].toUpperCase(),
      series: english[4],
      number: english[5],
      normalized: `${english[1].trim().toUpperCase()}${english[2] ? " METRO" : ""}-${english[3].toUpperCase()}-${english[4]}-${english[5]}`,
    };
  }
  const bengali = /^([\u0980-\u09FF ]+?)(?:\s*-?\s*(মেট্রো))?\s*-?\s*([\u0985-\u09B9][\u09BC-\u09D7]?)\s*-?\s*([০-৯]{2})\s*-?\s*([০-৯]{4})$/.exec(text);
  if (bengali) {
    return {
      valid: true,
      script: "bengali",
      area: bengali[1].trim(),
      metro: Boolean(bengali[2]),
      class: bengali[3],
      series: bengali[4],
      number: bengali[5],
      normalized: `${bengali[1].trim()}${bengali[2] ? " মেট্রো" : ""}-${bengali[3]} ${bengali[4]}-${bengali[5]}`,
    };
  }
  return { valid: false, reason: "Expected AREA [METRO]-CLASS-NN-NNNN, for example DHAKA METRO-GA-11-1234." };
}

export function isValidTin(tin: string) {
  return /^\d{12}$/.test(tin);
}

export function isValidPostcode(postcode: string) {
  return /^\d{4}$/.test(postcode);
}
