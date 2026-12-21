import type { Instrumentation } from "next";

export async function register() {
  // Nothing to initialise: logging is plain structured stdout.
}

/** Every uncaught server error (pages, route handlers, server actions) lands here. */
export const onRequestError: Instrumentation.onRequestError = async (error, request, context) => {
  const { logger } = await import("@/lib/logger");
  logger.error("next.request_error", {
    error,
    path: request.path,
    method: request.method,
    routePath: context.routePath,
    routeType: context.routeType,
    digest: (error as { digest?: string }).digest,
  });
};
