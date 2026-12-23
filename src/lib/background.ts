import { after } from "next/server";

/** Run work after the response is sent, so it never adds to the caller's wait. */
export function runInBackground(task: () => Promise<unknown>) {
  const safe = () => task().catch(() => undefined);
  try {
    after(safe);
  } catch {
    // Outside a request scope (tests, scripts).
    void safe();
  }
}
