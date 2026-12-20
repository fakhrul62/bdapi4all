import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, statSync } from "node:fs";
import path from "node:path";
import { endpointDefinitions } from "../src/lib/developer-content";
import { createOpenApiDocument } from "../src/lib/openapi";

function routeFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    return statSync(full).isDirectory() ? routeFiles(full) : name === "route.ts" ? [full] : [];
  });
}

const apiRoot = path.join("src", "app", "api", "v1");
const routes = routeFiles(apiRoot).map((file) => {
  const relative = path.relative(apiRoot, path.dirname(file)).split(path.sep).join("/");
  return `/${relative}`.replace(/\/$/, "") .replace(/\[([^\]]+)\]/g, "{$1}") || "/";
});

/** Routes documented under concrete paths instead of their dynamic segment. */
const expandedRoutes: Record<string, RegExp> = {
  "/validate/{type}": /^\/validate\/[a-z]+$/,
  "/{category}": /^\/[a-z-]+$/,
  "/{category}/{id}": /^\/[a-z-]+\/\{id\}$/,
  "/{category}/search": /^\/[a-z-]+\/search$/,
};
// /events is admin-only; POST /keys is documented on the /get-key page (the spec lists GET operations).
const internalRoutes = new Set(["/events", "/keys"]);

test("every public API route is documented in the OpenAPI spec", () => {
  const spec = createOpenApiDocument();
  const documented = Object.keys(spec.paths);
  const missing = routes.filter((route) => {
    if (internalRoutes.has(route) || route === "/") return false;
    if (documented.includes(route)) return false;
    const expanded = expandedRoutes[route];
    return !(expanded && documented.some((pathName) => expanded.test(pathName)));
  });
  assert.deepEqual(missing, [], `Add these routes to developer-content.ts: ${missing.join(", ")}`);
});

test("every documented path has a route handler", () => {
  const orphaned = endpointDefinitions
    .map((endpoint) => endpoint.path)
    .filter((documented) => !routes.some((route) => {
      if (route === documented) return true;
      const pattern = new RegExp(`^${route.replace(/\{[^}]+\}/g, "[^/]+")}$`);
      return pattern.test(documented);
    }));
  assert.deepEqual(orphaned, []);
});

test("the spec marks API keys optional and documents GraphQL POST", () => {
  const spec = createOpenApiDocument();
  assert.deepEqual(spec.security[0], {});
  assert.ok((spec.paths as Record<string, Record<string, unknown>>)["/graphql"]?.post);
});
