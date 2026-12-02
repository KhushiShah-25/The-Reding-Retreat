import { randomUUID } from "node:crypto";
import type { RequestHandler } from "express";

const requestCounts = new Map<string, number>();

export function requestLogger(service: string): RequestHandler {
  return (req, res, next) => {
    const requestId = randomUUID();
    const started = process.hrtime.bigint();
    res.setHeader("X-Request-Id", requestId);
    res.once("finish", () => {
      const route = req.route?.path ? `${req.baseUrl}${req.route.path}` : req.path;
      const metricKey = `${req.method} ${route} ${res.statusCode}`;
      requestCounts.set(metricKey, (requestCounts.get(metricKey) || 0) + 1);
      console.log(JSON.stringify({
        timestamp: new Date().toISOString(), level: res.statusCode >= 500 ? "error" : "info",
        service, event: "http_request", request_id: requestId,
        method: req.method, route, status: res.statusCode,
        duration_ms: Number(process.hrtime.bigint() - started) / 1_000_000,
      }));
    });
    next();
  };
}

export function renderHttpMetrics(service: string) {
  const lines = [`# HELP app_http_requests_total Completed HTTP requests.`, `# TYPE app_http_requests_total counter`];
  for (const [key, value] of requestCounts) {
    const [method, route, status] = key.split(" ");
    const safeRoute = route.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
    lines.push(`app_http_requests_total{service="${service}",method="${method}",route="${safeRoute}",status="${status}"} ${value}`);
  }
  return `${lines.join("\n")}\n`;
}
