import { spawn } from "node:child_process";
import { createWriteStream } from "node:fs";
import { mkdir, readFile, rm, stat } from "node:fs/promises";
import { pipeline } from "node:stream/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const backupDirectory = path.join(root, "backups");
const timestamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
const postgresFile = `thereadingretreat-neon-${timestamp}.dump`;
const mongoFile = `thereadingretreat-mongodb-${timestamp}.archive.gz`;

function readEnvValue(contents, key) {
  const line = contents.split(/\r?\n/).find((entry) => entry.trim().startsWith(`${key}=`));
  if (!line) throw new Error(`Missing ${key} in the local service environment file`);
  let value = line.slice(line.indexOf("=") + 1).trim();
  if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
    value = value.slice(1, -1);
  }
  return value;
}

async function outputToFile(command, args, outputPath, env = process.env) {
  const child = spawn(command, args, { cwd: root, env, stdio: ["ignore", "pipe", "ignore"] });
  const close = new Promise((resolve, reject) => {
    child.once("error", (error) => reject(new Error(`Could not start ${command}: ${error.message}`)));
    child.once("close", resolve);
  });

  try {
    await pipeline(child.stdout, createWriteStream(outputPath));
    const code = await close;
    if (code !== 0) throw new Error(`${command} exited with status ${code}`);
  } catch (error) {
    await rm(outputPath, { force: true });
    throw error;
  }
}

async function run(command, args, env = process.env, redactions = []) {
  await new Promise((resolve, reject) => {
    const child = spawn(command, args, { cwd: root, env, stdio: ["ignore", "ignore", "pipe"] });
    let diagnostic = "";
    child.stderr.setEncoding("utf8");
    child.stderr.on("data", (chunk) => { diagnostic += chunk; });
    child.once("error", (error) => reject(new Error(`Could not start ${command}: ${error.message}`)));
    child.once("close", (code) => {
      if (code === 0) return resolve();
      const safeDiagnostic = redactions.reduce(
        (value, secret) => secret ? value.replaceAll(secret, "[redacted]") : value,
        diagnostic.trim()
      );
      reject(new Error(`${command} exited with status ${code}${safeDiagnostic ? `: ${safeDiagnostic}` : ""}`));
    });
  });
}

await mkdir(backupDirectory, { recursive: true });
const mongoPath = path.join(backupDirectory, mongoFile);
await outputToFile(
  "docker",
  ["compose", "--env-file", "frontend/.env.local", "exec", "-T", "mongodb", "mongodump", "--db", "TheReadingRetreat", "--archive", "--gzip"],
  mongoPath
);

const authorEnv = await readFile(path.join(root, "services", "author", ".env"), "utf8");
const neonUrl = new URL(readEnvValue(authorEnv, "DB_URL"));
// pg_dump needs a session connection; Neon pooler hostnames route through transaction pooling.
neonUrl.hostname = neonUrl.hostname.replace("-pooler", "");
const pgEnv = { ...process.env, DB_URL: neonUrl.toString() };
const postgresPath = path.join(backupDirectory, postgresFile);
const dockerMountPath = backupDirectory.replaceAll("\\", "/");

try {
  await run("docker", [
    "run", "--rm", "--env", "DB_URL", "--mount",
    `type=bind,source=${dockerMountPath},target=/backup`,
    "postgres:18-alpine", "sh", "-c",
    `pg_dump --no-password --format=custom --dbname="$DB_URL" --file="/backup/${postgresFile}"`,
  ], pgEnv, [neonUrl.toString(), decodeURIComponent(neonUrl.username), decodeURIComponent(neonUrl.password)]);
} catch (error) {
  await rm(mongoPath, { force: true });
  throw new Error(`Neon backup failed; the incomplete MongoDB archive was removed. ${error.message}`);
}

for (const file of [mongoPath, postgresPath]) {
  const info = await stat(file);
  if (!info.size) throw new Error(`Backup archive is empty: ${path.basename(file)}`);
  console.log(`${path.relative(root, file)} (${info.size} bytes)`);
}

console.log("Database backups completed. Keep the ignored backups/ directory in a safe local location.");
