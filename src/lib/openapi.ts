import { API_BASE_URL, endpointDefinitions, type EndpointDefinition } from "@/lib/developer-content";

const schemas = {
  ApiSuccess: {
    type: "object",
    required: ["success", "version", "timestamp", "data"],
    properties: {
      success: { type: "boolean", example: true },
      version: { type: "string", example: "v1" },
      timestamp: { type: "string", format: "date-time" },
      data: { description: "The payload. Its shape is shown in each endpoint's example." },
      meta: { $ref: "#/components/schemas/Meta" },
    },
  },
  Meta: {
    type: "object",
    properties: {
      pagination: {
        type: "object",
        properties: {
          page: { type: "integer", minimum: 1, maximum: 1000 },
          limit: { type: "integer", minimum: 1, maximum: 100 },
          total: { type: "integer" },
          total_pages: { type: "integer" },
        },
      },
    },
    additionalProperties: true,
  },
  ApiError: {
    type: "object",
    required: ["success", "version", "timestamp", "error"],
    properties: {
      success: { type: "boolean", example: false },
      version: { type: "string", example: "v1" },
      timestamp: { type: "string", format: "date-time" },
      error: {
        type: "object",
        required: ["code", "message", "docs"],
        properties: {
          code: { type: "string" },
          message: { type: "string" },
          docs: { type: "string", format: "uri" },
        },
      },
    },
  },
};

function openApiType(type: string) {
  if (type === "integer") return { type: "integer" };
  if (type === "number") return { type: "number" };
  return { type: "string" };
}

const errorResponses = {
  "304": { $ref: "#/components/responses/NotModified" },
  "400": { $ref: "#/components/responses/BadRequest" },
  "401": { $ref: "#/components/responses/Unauthorized" },
  "404": { $ref: "#/components/responses/NotFound" },
  "429": { $ref: "#/components/responses/RateLimited" },
  "500": { $ref: "#/components/responses/ServerError" },
};

const successHeaders = {
  ETag: { description: "Validator for conditional requests (send it back as If-None-Match).", schema: { type: "string" } },
  "RateLimit-Remaining": { description: "Requests left in the window. Omitted on CDN-cacheable responses.", schema: { type: "integer" } },
  "X-Request-ID": { description: "Quote this when reporting a problem.", schema: { type: "string" } },
};

function operation(endpoint: EndpointDefinition, method: "get" | "post") {
  const parameters = endpoint.parameters
    .filter((parameter) => method === "get" || parameter.location === "path")
    .map((parameter) => ({
      name: parameter.name,
      in: parameter.location,
      required: parameter.required,
      description: parameter.description,
      schema: openApiType(parameter.type),
      example: parameter.example,
    }));
  return {
    tags: [endpoint.group],
    summary: endpoint.summary,
    description: `${endpoint.description}\n\nCache TTL: ${endpoint.cacheTtl}.`,
    operationId: `${endpoint.slug.replace(/-/g, "_")}${method === "post" ? "_post" : ""}`,
    parameters,
    ...(method === "post"
      ? {
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["query"],
                  properties: { query: { type: "string", maxLength: 10000 }, variables: { type: "object" }, operationName: { type: "string" } },
                },
                example: { query: endpoint.parameters.find((parameter) => parameter.name === "query")?.example ?? "" },
              },
            },
          },
        }
      : {}),
    responses: {
      "200": {
        description: "Successful response",
        headers: successHeaders,
        content: {
          "application/json": {
            schema: { $ref: "#/components/schemas/ApiSuccess" },
            example: { success: true, version: "v1", timestamp: "2026-06-02T00:00:00.000Z", data: endpoint.sampleResponse },
          },
        },
      },
      ...errorResponses,
    },
  };
}

function pathItem(endpoint: EndpointDefinition) {
  // GraphQL accepts both GET (?query=) and POST (JSON body).
  return endpoint.path === "/graphql"
    ? { get: operation(endpoint, "get"), post: operation(endpoint, "post") }
    : { get: operation(endpoint, "get") };
}

export function createOpenApiDocument() {
  return {
    openapi: "3.1.0",
    info: {
      title: "BDApi4All",
      version: "1.0.0",
      description: "Free Bangladesh REST API for geo data, prayer times, holidays, exchange rates, mobile operators, validators, and Bengali utilities.",
      license: { name: "MIT" },
    },
    servers: [{ url: API_BASE_URL }],
    // The key is optional: anonymous requests are allowed at a lower rate limit.
    security: [{}, { ApiKeyAuth: [] }],
    tags: Array.from(new Set(endpointDefinitions.map((endpoint) => endpoint.group))).map((name) => ({
      name,
    })),
    paths: {
      ...Object.fromEntries(endpointDefinitions.map((endpoint) => [endpoint.path, pathItem(endpoint)])),
      "/": {
        get: {
          tags: ["Discovery"],
          summary: "Index of every endpoint.",
          operationId: "api_index",
          responses: { "200": { description: "Endpoint index", content: { "application/json": { schema: { $ref: "#/components/schemas/ApiSuccess" } } } } },
        },
      },
    },
    components: {
      securitySchemes: {
        ApiKeyAuth: {
          type: "apiKey",
          in: "header",
          name: "X-API-Key",
          description: "Optional API key for higher rate limits. Anonymous requests are permitted without a key.",
        },
      },
      schemas,
      responses: {
        NotModified: { description: "Not modified: the If-None-Match ETag still matches." },
        Unauthorized: {
          description: "The API key is invalid or revoked",
          content: { "application/json": { schema: { $ref: "#/components/schemas/ApiError" } } },
        },
        NotFound: {
          description: "Not found",
          content: { "application/json": { schema: { $ref: "#/components/schemas/ApiError" } } },
        },
        BadRequest: {
          description: "Bad request",
          content: { "application/json": { schema: { $ref: "#/components/schemas/ApiError" } } },
        },
        UnprocessableEntity: {
          description: "Invalid parameter",
          content: { "application/json": { schema: { $ref: "#/components/schemas/ApiError" } } },
        },
        RateLimited: {
          description: "Rate limit exceeded",
          content: { "application/json": { schema: { $ref: "#/components/schemas/ApiError" } } },
        },
        ServerError: {
          description: "Server error",
          content: { "application/json": { schema: { $ref: "#/components/schemas/ApiError" } } },
        },
      },
    },
  };
}
