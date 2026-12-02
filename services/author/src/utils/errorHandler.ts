import type { ErrorRequestHandler } from "express";

export function errorHandler(service: string): ErrorRequestHandler {
  return (error: unknown, request, response, _next) => {
    const candidate = error as { code?: string; status?: number; statusCode?: number; name?: string };
    const status = candidate?.code === "LIMIT_FILE_SIZE"
      ? 413
      : Number(candidate?.statusCode || candidate?.status) >= 400 && Number(candidate?.statusCode || candidate?.status) < 500
        ? Number(candidate.statusCode || candidate.status)
        : candidate?.name === "MulterError" ? 400 : 500;
    console.error(JSON.stringify({
      timestamp: new Date().toISOString(), level: "error", service,
      event: "request_failed", request_id: response.getHeader("X-Request-Id"),
      method: request.method, route: request.route?.path || request.path,
      status, error_type: candidate?.name || "Error",
      ...(typeof candidate?.code === "string" && /^[A-Z0-9_-]{2,16}$/.test(candidate.code)
        ? { error_code: candidate.code }
        : {}),
    }));
    response.status(status).json({
      message: status === 413 ? "Uploaded image is too large" : status >= 500 ? "Request could not be completed" : "Invalid request",
    });
  };
}
