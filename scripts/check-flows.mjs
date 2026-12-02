import { spawn } from "node:child_process";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const innerScript = await readFile(path.join(root, "scripts", "check-flows-in-container.mjs"));
const skipGemini = process.argv.includes("--skip-gemini");
const child = spawn(
  "docker",
  ["compose", "--env-file", "frontend/.env.local", "exec", "-T", ...(skipGemini ? ["-e", "CHECK_GEMINI=0"] : []), "user", "node", "--input-type=module", "-"],
  { cwd: root, stdio: ["pipe", "pipe", "pipe"] }
);

let output = "";
let diagnostics = "";
child.stdout.setEncoding("utf8");
child.stdout.on("data", (chunk) => { output += chunk; });
child.stderr.setEncoding("utf8");
child.stderr.on("data", (chunk) => { diagnostics += chunk; });
child.stdin.end(innerScript);

const code = await new Promise((resolve, reject) => {
  child.once("error", reject);
  child.once("close", resolve);
});

if (output) process.stdout.write(output);
const safeDiagnostics = diagnostics
  .replace(/Bearer\s+[^\s,"']+/gi, "Bearer [redacted]")
  .replace(/\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/g, "[jwt redacted]")
  .replace(/AQ\.[A-Za-z0-9_-]{10,}/g, "[api key redacted]")
  .replace(/AIza[0-9A-Za-z_-]{20,}/g, "[api key redacted]");
if (safeDiagnostics) process.stderr.write(safeDiagnostics);
if (code !== 0) {
  console.error("The local flow check failed. It uses disposable data and cleans up any post it created.");
  process.exitCode = 1;
}
