export interface RedisPatternClient {
  scanIterator(options: { MATCH: string; COUNT: number }): AsyncIterable<string>;
  del(keys: string[]): Promise<number>;
}

export async function deleteKeysByPattern(
  client: RedisPatternClient,
  pattern: string,
  batchSize = 500
): Promise<number> {
  let removed = 0;
  let batch: string[] = [];

  for await (const key of client.scanIterator({ MATCH: pattern, COUNT: batchSize })) {
    batch.push(key);
    if (batch.length >= batchSize) {
      removed += await client.del(batch);
      batch = [];
    }
  }

  if (batch.length) removed += await client.del(batch);
  return removed;
}
