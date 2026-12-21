/**
 * Structured JSON logging. One line per event, so Vercel/Docker log search and log
 * drains (Axiom, Better Stack, Datadog) can filter by `event`, `requestId` or `level`.
 */
type Level = "debug" | "info" | "warn" | "error";
type Fields = Record<string, unknown>;

const LEVELS: Record<Level, number> = { debug: 10, info: 20, warn: 30, error: 40 };
const minimum = LEVELS[(process.env.LOG_LEVEL as Level) ?? "info"] ?? LEVELS.info;

function serializeError(error: unknown) {
  if (error instanceof Error) {
    return { name: error.name, message: error.message, stack: error.stack?.split("\n").slice(0, 8).join("\n") };
  }
  return { message: String(error) };
}

function write(level: Level, event: string, fields: Fields = {}) {
  if (LEVELS[level] < minimum) return;
  const entry: Fields = {
    level,
    event,
    time: new Date().toISOString(),
    commit: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7),
    ...fields,
  };
  if ("error" in entry) entry.error = serializeError(entry.error);
  const line = JSON.stringify(entry);
  if (level === "error") console.error(line);
  else if (level === "warn") console.warn(line);
  else console.log(line);
}

export const logger = {
  debug: (event: string, fields?: Fields) => write("debug", event, fields),
  info: (event: string, fields?: Fields) => write("info", event, fields),
  warn: (event: string, fields?: Fields) => write("warn", event, fields),
  error: (event: string, fields?: Fields) => write("error", event, fields),
};

/**
 * Optional alerting: set ALERT_WEBHOOK_URL to a Slack, Discord or generic webhook
 * to be told when a cron job or the keep-alive fails.
 */
export async function sendAlert(title: string, details: Fields = {}) {
  logger.error("alert", { title, ...details });
  const url = process.env.ALERT_WEBHOOK_URL;
  if (!url) return;
  const text = `BDApi4All: ${title}\n${JSON.stringify(details, null, 2).slice(0, 1500)}`;
  try {
    await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, content: text }),
      signal: AbortSignal.timeout(5_000),
    });
  } catch (error) {
    logger.warn("alert.delivery_failed", { error });
  }
}
