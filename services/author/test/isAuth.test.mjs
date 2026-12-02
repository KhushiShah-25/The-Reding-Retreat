import assert from "node:assert/strict";
import { createServer } from "node:http";
import test from "node:test";
import express from "express";
import jwt from "jsonwebtoken";
import { generateKeyPairSync } from "node:crypto";
import { isAuth } from "../dist/middlewares/isAuth.js";

const secret = "test-only-secret-with-sufficient-entropy";
const user = { _id: "user-123", name: "Reader", email: "reader@example.test" };
const keys = generateKeyPairSync("rsa", { modulusLength: 2048 });
const privateKey = keys.privateKey.export({ type: "pkcs8", format: "pem" });
const publicKey = keys.publicKey.export({ type: "spki", format: "pem" });
process.env.JWT_PUBLIC_KEY_BASE64 = Buffer.from(publicKey).toString("base64");

function sign(options = {}) {
  const payload = options.user === undefined ? { user } : { user: options.user };
  return jwt.sign(payload, options.algorithm === "HS256" ? secret : privateKey, {
    algorithm: options.algorithm || "RS256",
    issuer: options.issuer || "the-reading-retreat.user",
    audience: options.audience || "the-reading-retreat.services",
    subject: options.subject || user._id,
    expiresIn: "1m",
  });
}

async function withServer(run) {
  const app = express();
  app.get("/protected", isAuth, (request, response) => response.json({ id: request.user._id }));
  const server = createServer(app);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  try {
    await run(`http://127.0.0.1:${address.port}/protected`);
  } finally {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
}

test("accepts only an application token with the expected issuer and subject", async () => {
  await withServer(async (url) => {
    const response = await fetch(url, { headers: { authorization: `Bearer ${sign()}` } });
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { id: user._id });
  });
});

test("rejects missing, legacy, wrong-audience, and mismatched-subject tokens", async () => {
  await withServer(async (url) => {
    const requests = [
      fetch(url),
      fetch(url, { headers: { authorization: `Bearer ${jwt.sign({ user }, secret, { expiresIn: "1m" })}` } }),
      fetch(url, { headers: { authorization: `Bearer ${sign({ audience: "other-service" })}` } }),
      fetch(url, { headers: { authorization: `Bearer ${sign({ subject: "different-user" })}` } }),
      fetch(url, { headers: { authorization: `Bearer ${sign({ algorithm: "HS256" })}` } }),
    ];
    const responses = await Promise.all(requests);
    assert.deepEqual(responses.map((response) => response.status), [401, 401, 401, 401, 401]);
  });
});
