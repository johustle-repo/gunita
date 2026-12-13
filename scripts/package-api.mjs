/**
 * Builds the files to upload to Hostinger:
 *   dist/gunita-api.zip  – the PHP API (production libraries only)
 *   dist/database.sql    – all migrations in order, for phpMyAdmin → Import
 * Needs Docker (for Composer with the same PHP extensions as Hostinger).
 *   npm run package:api
 */
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { join, resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const dist = join(root, "dist");
const build = join(dist, "api-build");

rmSync(dist, { recursive: true, force: true });
mkdirSync(build, { recursive: true });

// 1. Copy the API without local-only files.
const skip = new Set(["vendor", "tests", "config.php", "uploads"]);
for (const entry of readdirSync(join(root, "api"))) {
  if (!skip.has(entry)) cpSync(join(root, "api", entry), join(build, entry), { recursive: true });
}
mkdirSync(join(build, "uploads"));
cpSync(join(root, "api", "uploads", ".htaccess"), join(build, "uploads", ".htaccess"));

// 2. Production libraries, installed inside the API image (PHP 8.2 + gd/exif like Hostinger).
console.log("Installing PHP libraries (no dev packages)…");
execFileSync(
  "docker",
  ["compose", "run", "--rm", "--no-deps", "-v", `${build}:/build`, "-w", "/build", "api",
    "composer", "install", "--no-dev", "--optimize-autoloader", "--no-interaction", "--no-progress"],
  { cwd: root, stdio: "inherit", env: { ...process.env, MSYS_NO_PATHCONV: "1" } },
);
if (!existsSync(join(build, "vendor", "autoload.php"))) throw new Error("composer install failed");

// 3. One SQL file with every migration, in order.
const migrations = readdirSync(join(root, "api", "migrations")).filter((f) => f.endsWith(".sql")).sort();
writeFileSync(
  join(dist, "database.sql"),
  migrations.map((f) => `-- ===== ${f} =====\n${readFileSync(join(root, "api", "migrations", f), "utf8")}`).join("\n\n"),
);

// 4. Zip (Windows' built-in tar writes zip files and keeps .htaccess files).
const tar = process.platform === "win32" ? "C:/Windows/System32/tar.exe" : "tar";
execFileSync(tar, ["-a", "-c", "-f", join(dist, "gunita-api.zip"), "-C", build, "."], { stdio: "inherit" });

console.log(`\nReady:\n  ${join(dist, "gunita-api.zip")}\n  ${join(dist, "database.sql")} (${migrations.join(", ")})`);
