export const CACHE_INVALIDATION_QUEUE = "cache-invalidation";
export const CACHE_INVALIDATION_RETRY_QUEUE = "cache-invalidation.retry";
export const CACHE_INVALIDATION_DEAD_LETTER_QUEUE =
  "cache-invalidation.dead-letter";
export const CACHE_INVALIDATION_RETRY_DELAY_MS = 5_000;
export const CACHE_INVALIDATION_MAX_RETRIES = 3;

export const cacheInvalidationRetryQueueOptions = {
  durable: true,
  arguments: {
    "x-message-ttl": CACHE_INVALIDATION_RETRY_DELAY_MS,
    "x-dead-letter-exchange": "",
    "x-dead-letter-routing-key": CACHE_INVALIDATION_QUEUE,
  },
};
