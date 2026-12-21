import { mcpTools } from "@/lib/mcp-tools";
import { checkRateLimit } from "@/lib/rate-limit";
import { baseHeaders } from "@/lib/response";

export const runtime = "nodejs";
export const maxDuration = 30;

/**
 * Model Context Protocol server (Streamable HTTP transport, stateless JSON responses).
 * Add it to an MCP client as https://bdapi4all.vercel.app/api/mcp
 */
const PROTOCOL_VERSION = "2025-06-18";
type RpcRequest = { jsonrpc: "2.0"; id?: string | number | null; method: string; params?: Record<string, unknown> };

const json = (body: unknown, status = 200, extra: Record<string, string> = {}) =>
  new Response(body === null ? null : JSON.stringify(body), {
    status,
    headers: baseHeaders({ cacheControl: "no-store", headers: { "Content-Type": "application/json", ...extra } }),
  });

const rpcError = (id: RpcRequest["id"], code: number, message: string) => ({ jsonrpc: "2.0", id: id ?? null, error: { code, message } });

async function callTool(origin: string, name: string, args: Record<string, unknown>) {
  const tool = mcpTools.find((candidate) => candidate.name === name);
  if (!tool) return { isError: true, content: [{ type: "text", text: `Unknown tool: ${name}` }] };
  const url = new URL(`/api/v1${tool.path(args)}`, origin);
  for (const [key, value] of Object.entries(tool.query(args))) url.searchParams.set(key, String(value));
  const response = await fetch(url, { headers: { Accept: "application/json", "User-Agent": "BDApi4All-MCP/1.0" }, signal: AbortSignal.timeout(20_000) });
  const text = await response.text();
  return { isError: !response.ok, content: [{ type: "text", text: text.length > 60_000 ? `${text.slice(0, 60_000)}\n...truncated` : text }] };
}

async function handle(message: RpcRequest, origin: string) {
  switch (message.method) {
    case "initialize":
      return {
        jsonrpc: "2.0",
        id: message.id ?? null,
        result: {
          protocolVersion: PROTOCOL_VERSION,
          capabilities: { tools: { listChanged: false } },
          serverInfo: { name: "bdapi4all", title: "BDApi4All: Bangladesh data", version: "1.0.0" },
          instructions: "Free Bangladesh data: geography, census, prayer times, holidays, exchange rates, Bangla calendar, weather and an encyclopedia. Start with search_bangladesh, then get_record.",
        },
      };
    case "ping":
      return { jsonrpc: "2.0", id: message.id ?? null, result: {} };
    case "tools/list":
      return {
        jsonrpc: "2.0",
        id: message.id ?? null,
        result: { tools: mcpTools.map(({ name, description, inputSchema }) => ({ name, description, inputSchema, annotations: { readOnlyHint: true, openWorldHint: false } })) },
      };
    case "tools/call": {
      const params = message.params ?? {};
      const result = await callTool(origin, String(params.name ?? ""), (params.arguments as Record<string, unknown>) ?? {});
      return { jsonrpc: "2.0", id: message.id ?? null, result };
    }
    default:
      if (message.method.startsWith("notifications/")) return null;
      return rpcError(message.id, -32601, `Method not found: ${message.method}`);
  }
}

export async function POST(request: Request) {
  const limit = await checkRateLimit(request);
  if (!limit.success) return json(rpcError(null, -32000, "Rate limit exceeded."), 429, { "Retry-After": String(limit.retryAfter) });

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return json(rpcError(null, -32700, "Parse error"), 400);
  }
  const origin = new URL(request.url).origin;
  const messages = (Array.isArray(payload) ? payload : [payload]) as RpcRequest[];
  if (messages.length > 20) return json(rpcError(null, -32600, "Batch too large (max 20)."), 400);

  const responses = (await Promise.all(messages.map((message) =>
    message && message.jsonrpc === "2.0" && typeof message.method === "string"
      ? handle(message, origin).catch(() => rpcError(message.id, -32603, "Internal error"))
      : Promise.resolve(rpcError(null, -32600, "Invalid request")),
  ))).filter(Boolean);

  if (responses.length === 0) return json(null, 202);
  return json(Array.isArray(payload) ? responses : responses[0]);
}

/** No server-initiated stream: this server is stateless. */
export function GET() {
  return json({ name: "bdapi4all", transport: "streamable-http", endpoint: "/api/mcp", tools: mcpTools.map((tool) => tool.name) }, 200, { Allow: "POST, GET, OPTIONS" });
}

export function OPTIONS() {
  return new Response(null, { status: 204, headers: baseHeaders({ headers: { "Access-Control-Allow-Headers": "Content-Type, Mcp-Session-Id, Mcp-Protocol-Version, Authorization" } }) });
}
