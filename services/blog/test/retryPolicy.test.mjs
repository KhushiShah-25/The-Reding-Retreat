import assert from "node:assert/strict";
import test from "node:test";
import {
  CACHE_INVALIDATION_DEAD_LETTER_QUEUE,
  CACHE_INVALIDATION_MAX_RETRIES,
  CACHE_INVALIDATION_RETRY_QUEUE,
  getFailureQueue,
  getRetryCount,
} from "../dist/utils/retryPolicy.js";

test("invalid or missing retry headers start at zero", () => {
  assert.equal(getRetryCount(undefined), 0);
  assert.equal(getRetryCount({ "x-cache-retry-count": "bad" }), 0);
  assert.equal(getRetryCount({ "x-cache-retry-count": -1 }), 0);
});

test("cache invalidations retry three times, then route to the dead-letter queue", () => {
  assert.equal(getFailureQueue(0), CACHE_INVALIDATION_RETRY_QUEUE);
  assert.equal(getFailureQueue(CACHE_INVALIDATION_MAX_RETRIES - 1), CACHE_INVALIDATION_RETRY_QUEUE);
  assert.equal(getFailureQueue(CACHE_INVALIDATION_MAX_RETRIES), CACHE_INVALIDATION_DEAD_LETTER_QUEUE);
});
