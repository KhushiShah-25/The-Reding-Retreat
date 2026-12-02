import { ipKeyGenerator, rateLimit } from "express-rate-limit";
import type { Request } from "express";
import type { AuthenticatedRequest } from "./isAuth.js";

interface AiRateLimitOptions {
  limit?: number;
  windowMs?: number;
}

export function createAiRateLimit({
  limit = 10,
  windowMs = 15 * 60 * 1000,
}: AiRateLimitOptions = {}) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: (request: Request) => {
      const userId = (request as AuthenticatedRequest).user?._id;
      return userId || ipKeyGenerator(request.ip || "127.0.0.1");
    },
    handler: (_request, response) => {
      response.status(429).json({
        message: "AI request limit reached. Please try again later.",
      });
    },
  });
}

export const aiRateLimit = createAiRateLimit();
