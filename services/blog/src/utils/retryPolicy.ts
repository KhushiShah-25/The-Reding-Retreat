export const CACHE_INVALIDATION_QUEUE = "cache-invalidation";
export const CACHE_INVALIDATION_RETRY_QUEUE = "cache-invalidation.retry";
export const CACHE_INVALIDATION_DEAD_LETTER_QUEUE =
  "cache-invalidation.dead-letter";
export const CACHE_INVALIDATION_RETRY_DELAY_MS = 5_000;
export const CACHE_INVALIDATION_MAX_RETRIES = 3;

export function getRetryCount(headers: Record<string, unknown> | undefined) {
  const count = Number(headers?.["x-cache-retry-count"] ?? 0);
  return Number.isInteger(count) && count > 0 ? count : 0;
}

export function getFailureQueue(retryCount: number) {
  return retryCount < CACHE_INVALIDATION_MAX_RETRIES
    ? CACHE_INVALIDATION_RETRY_QUEUE
    : CACHE_INVALIDATION_DEAD_LETTER_QUEUE;
}

export const cacheInvalidationRetryQueueOptions = {
  durable: true,
  arguments: {
    "x-message-ttl": CACHE_INVALIDATION_RETRY_DELAY_MS,
    "x-dead-letter-exchange": "",
    "x-dead-letter-routing-key": CACHE_INVALIDATION_QUEUE,
  },
};
