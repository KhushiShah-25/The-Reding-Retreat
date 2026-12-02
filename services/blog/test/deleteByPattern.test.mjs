import assert from "node:assert/strict";
import test from "node:test";
import { deleteKeysByPattern } from "../dist/utils/deleteByPattern.js";

test("deletes every matching feed variant in bounded batches", async () => {
  const keys = new Set([
    "blogs::",
    "blogs:fantasy:",
    "blogs::Travel",
    "blogs:retreat:Travel",
    "profile:one",
  ]);
  const client = {
    async *scanIterator({ MATCH }) {
      const prefix = MATCH.slice(0, MATCH.indexOf("*"));
      for (const key of [...keys]) if (key.startsWith(prefix)) yield key;
    },
    async del(batch) {
      let count = 0;
      for (const key of batch) if (keys.delete(key)) count += 1;
      return count;
    },
  };

  const removed = await deleteKeysByPattern(client, "blogs:*", 2);
  assert.equal(removed, 4);
  assert.deepEqual([...keys], ["profile:one"]);
  assert.equal(await deleteKeysByPattern(client, "blogs:*", 2), 0);
});
