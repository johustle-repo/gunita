/**
 * Uploads the packaged API (dist/api-build, from `npm run package:api`) to
 * Hostinger over FTP with TLS. Your FTP login stays in .env.deploy on your
 * computer (git-ignored); it is never printed.
 *
 *   npm run package:api && npm run deploy:api
 *
 * Safe by design: it only adds/overwrites files, never deletes anything, and
 * never touches uploaded photos (only uploads/.htaccess is sent).
 */
import { Client } from "basic-ftp";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, posix, relative, resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const build = join(root, "dist", "api-build");
const envFile = join(root, ".env.deploy");

if (!existsSync(envFile)) {
  console.error("Missing .env.deploy. Copy .env.deploy.example to .env.deploy and fill in your Hostinger FTP details.");
  process.exit(1);
}
if (!existsSync(join(build, "vendor", "autoload.php"))) {
  console.error("Nothing to upload yet. Run: npm run package:api");
  process.exit(1);
}

const env = Object.fromEntries(
  readFileSync(envFile, "utf8")
    .split(/\r?\n/)
    .filter((line) => line.trim() && !line.trim().startsWith("#") && line.includes("="))
    .map((line) => [line.slice(0, line.indexOf("=")).trim(), line.slice(line.indexOf("=") + 1).trim()]),
);
for (const key of ["FTP_HOST", "FTP_USER", "FTP_PASSWORD", "FTP_REMOTE_DIR"]) {
  if (!env[key]) {
    console.error(`.env.deploy is missing ${key}`);
    process.exit(1);
  }
}

/** Every local file to send, as posix paths relative to the build folder. */
function files(dir) {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    const rel = relative(build, full).split("\\").join("/");
    if (rel.startsWith("uploads/") && rel !== "uploads/.htaccess") return [];
    return statSync(full).isDirectory() ? files(full) : [rel];
  });
}

const client = new Client(30_000);
try {
  await client.access({
    host: env.FTP_HOST,
    user: env.FTP_USER,
    password: env.FTP_PASSWORD,
    port: Number(env.FTP_PORT || 21),
    secure: env.FTP_SECURE !== "false", // FTP over TLS
  });
  const base = env.FTP_REMOTE_DIR.replace(/\/+$/, "");
  const list = files(build);
  let done = 0;
  for (const rel of list) {
    const remoteDir = posix.join(base, posix.dirname(rel));
    await client.ensureDir(remoteDir);
    await client.uploadFrom(join(build, rel), posix.join(base, rel));
    done++;
    if (done % 25 === 0 || done === list.length) console.log(`uploaded ${done}/${list.length}`);
  }
  console.log(`\nDone. Check: https://<your api domain>/v1/health should answer {"error":"Unauthorized"}.`);
} catch (error) {
  console.error("Upload failed:", error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  client.close();
}
