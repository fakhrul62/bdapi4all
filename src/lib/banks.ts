import { readFile } from "node:fs/promises";
import path from "node:path";

export type Branch = {
  routing_number: string;
  bank_code: string;
  bank_name: string;
  branch_code: string;
  branch_name: string;
  district_code: string;
  district: string;
};
type BankFile = { source: Record<string, string>; banks: Array<{ bank_code: string; bank_name: string; branches: number }>; branches: Branch[] };

let cached: Promise<BankFile & { byRouting: Map<string, Branch> }> | null = null;

/** About 1.7 MB, read once per warm instance (kept out of the JS bundle). */
export function loadBanks() {
  cached ??= readFile(path.join(process.cwd(), "data", "reference", "bank-branches.json"), "utf8").then((text) => {
    const file = JSON.parse(text) as BankFile;
    return { ...file, byRouting: new Map(file.branches.map((branch) => [branch.routing_number, branch])) };
  });
  return cached;
}

/**
 * BEFTN routing numbers are 9 digits: bank code (3), district code (2), branch code (3)
 * and a check digit. Returns the parts; validity of the check digit is not published.
 */
export function splitRouting(routing: string) {
  return { bank_code: routing.slice(0, 3), district_code: routing.slice(3, 5), branch_code: routing.slice(5, 8), check_digit: routing.slice(8) };
}
