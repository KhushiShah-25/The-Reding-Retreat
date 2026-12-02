import { generateKeyPairSync } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const { publicKey, privateKey } = generateKeyPairSync("rsa", {
  modulusLength: 2048,
  publicKeyEncoding: { type: "spki", format: "pem" },
  privateKeyEncoding: { type: "pkcs8", format: "pem" },
});

const publicKeyValue = Buffer.from(publicKey).toString("base64");
const privateKeyValue = Buffer.from(privateKey).toString("base64");

for (const [service, entries] of [
  ["user", { JWT_PRIVATE_KEY_BASE64: privateKeyValue, JWT_PUBLIC_KEY_BASE64: publicKeyValue }],
  ["author", { JWT_PUBLIC_KEY_BASE64: publicKeyValue }],
  ["blog", { JWT_PUBLIC_KEY_BASE64: publicKeyValue }],
]) {
  const envPath = path.join(root, "services", service, ".env");
  const current = await readFile(envPath, "utf8");
  const managed = new Set(["JWT_SEC", "JWT_PRIVATE_KEY_BASE64", "JWT_PUBLIC_KEY_BASE64"]);
  const preserved = current.split(/\r?\n/).filter((line) => {
    const key = line.slice(0, line.indexOf("=")).trim();
    return !managed.has(key);
  });
  const content = [...preserved, ...Object.entries(entries).map(([key, value]) => `${key}=${value}`)]
    .filter((line, index, rows) => line || index < rows.length - 1)
    .join("\n");
  await writeFile(envPath, `${content.replace(/\n+$/, "")}\n`, "utf8");
}

console.log("Generated an RS256 signing key pair and updated the ignored local service environments. The private key is stored only in services/user/.env; sign in again after rebuilding the stack.");
