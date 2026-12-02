import assert from "node:assert/strict";
import { createServer } from "node:http";
import test from "node:test";
import express from "express";
import { createAiRateLimit } from "../dist/middlewares/aiRateLimit.js";

test("AI rate limit is shared by authenticated user and returns 429", async () => {
  const app = express();
  app.use((request, _response, next) => {
    request.user = { _id: "test-user" };
    next();
  });
  app.post("/ai", createAiRateLimit({ limit: 2, windowMs: 60_000 }), (_request, response) => {
    response.json({ ok: true });
  });

  const server = createServer(app);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  assert.ok(address && typeof address !== "string");

  try {
    const url = `http://127.0.0.1:${address.port}/ai`;
    const first = await fetch(url, { method: "POST" });
    const second = await fetch(url, { method: "POST" });
    const third = await fetch(url, { method: "POST" });

    assert.equal(first.status, 200);
    assert.equal(second.status, 200);
    assert.equal(third.status, 429);
    assert.deepEqual(await third.json(), {
      message: "AI request limit reached. Please try again later.",
    });
  } finally {
    await new Promise((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve()))
    );
  }
});
