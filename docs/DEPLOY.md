# Deploying Gunita

Two parts, one domain:

| Part | Where | Address |
|---|---|---|
| Website (Next.js) | Vercel (free) | `https://<your-domain>` |
| API + database + photos (PHP, MariaDB) | Hostinger Premium | `https://api.<your-domain>` |
| Sign-in emails | Hostinger mailbox (SMTP) | `no-reply@<your-domain>` |

Only the website talks to the API, using a shared secret. Guests and hosts never
call the API directly.

Steps marked **(owner)** need your Hostinger or Vercel login.

---

## 0. Build the upload files (on your computer)

With Docker running:

```bash
npm run package:api
```

This creates two files (tested: the packaged API serves requests and refuses
access to its code, settings and libraries):

- `dist/gunita-api.zip` – the API with production libraries only
- `dist/database.sql` – every database table, in order

## 1. Hostinger: database (owner)

1. hPanel → **Databases → Management** → create a database and user.
   Note the database name, user and password (they look like `u123456789_gunita`).
2. Click **Enter phpMyAdmin** for that database → **Import** →
   choose `dist/database.sql` → **Go**.
   You should see tables such as `invitations`, `rsvps`, `users`.

## 2. Hostinger: email (owner)

1. hPanel → **Emails** → create `no-reply@<your-domain>` with a strong password.
2. SMTP settings for the config file: host `smtp.hostinger.com`, port `465`,
   encryption `ssl`, username = the full email address.
3. While there, open **DNS / email authentication** and make sure **SPF** and
   **DKIM** are on, so sign-in emails don't land in Spam.

## 3. Hostinger: API subdomain (owner)

1. hPanel → **Domains → Subdomains** → create `api`. Note its folder
   (usually `domains/<your-domain>/public_html/api`).
2. hPanel → **Security → SSL** → make sure `api.<your-domain>` has SSL.
3. hPanel → **Advanced → PHP Configuration** → PHP **8.2 or newer**; make sure
   the `gd`, `exif` and `pdo_mysql` extensions are enabled.

## 4. Upload the API (owner)

**First time (File Manager):**

1. hPanel → **Files → File Manager** → open the subdomain's folder from step 3.
2. **Upload** `dist/gunita-api.zip`, then right-click it → **Extract** into
   this same folder, then delete the zip.
3. Check that the folder now has `.htaccess`, `public/`, `src/`, `vendor/`,
   `uploads/` (File Manager may hide dot-files; enable "show hidden files").

**Later updates (one command, optional):** copy `.env.deploy.example` to
`.env.deploy`, fill in your FTP details from hPanel → **Files → FTP Accounts**,
then run `npm run package:api && npm run deploy:api`. It uploads over FTP with
TLS, never deletes anything and never touches uploaded photos.

## 5. API config file — outside public_html (owner)

1. In File Manager, go to your home folder (the top level, **above**
   `domains`/`public_html`) and create `gunita-config.php` with the contents of
   `api/config.example.php`. Fill in:
   - `api_secret`: a long random string, 64+ characters (any password generator)
   - `site_url`: `https://<your-domain>`
   - `db`: `mysql:host=localhost;dbname=<db name>;charset=utf8mb4`, user, password
   - `mail`: the mailbox from step 2
   - `uploads.dir`: absolute path of the subdomain folder + `/uploads`
     (File Manager shows it, e.g. `/home/u123456789/domains/<your-domain>/public_html/api/uploads`)
   - `uploads.base_url`: `https://api.<your-domain>/uploads`
   - `ip_salt`: another random string
2. The API finds `gunita-config.php` automatically by looking in the folders
   above it. If you keep it somewhere else, set its path in the uploaded
   `.htaccess`: `SetEnv GUNITA_CONFIG /home/<your-user>/path/gunita-config.php`.
3. Check: open `https://api.<your-domain>/v1/health` → it should answer
   `{"error":"Unauthorized"}`. That is correct: only the website, with the
   secret, may use the API. `{"error":"Server not configured"}` means the
   config file wasn't found. (This check doesn't use the database; wrong
   database details show up at the sign-up test in step 8 as "We couldn't
   send the email" — check the `db` settings, then hPanel → **Advanced →
   Error logs** for lines starting with `[gunita]`.)

## 6. Vercel: website (owner)

1. Push the repository to GitHub, then in Vercel → **Add New → Project** → import it.
2. **Settings → Environment Variables** (Production):
   - `NEXT_PUBLIC_SITE_URL` = `https://<your-domain>`
   - `GUNITA_API_URL` = `https://api.<your-domain>`
   - `GUNITA_API_SECRET` = the same `api_secret` as in step 5
   - `GUNITA_DISABLE_DEMO` = `true` (optional, hides `/i/demo`)
3. Deploy.

## 7. Point the domain at Vercel (owner)

1. Vercel → Project → **Settings → Domains** → add `<your-domain>` (and `www`).
   Vercel shows the DNS records it needs.
2. hPanel → **Domains → DNS / Nameservers** → add exactly those records for the
   root and `www`. **Do not change** the `api` subdomain record (it stays on
   Hostinger) or the MX/email records.
3. Wait for DNS (minutes to a few hours). Vercel issues SSL automatically.

## 8. Smoke test

1. Open `https://<your-domain>/sign-up`, create an account, open the email
   (check Spam too) and confirm. Then sign out and back in at `/sign-in`.
2. Create and publish an invitation; open its link on a phone without signing in.
3. Submit an RSVP; confirm it appears on the dashboard.

## Updating

- Website: push to GitHub; Vercel redeploys.
- API: `npm run package:api`, then `npm run deploy:api` (or upload and extract
  the new zip in File Manager). Uploaded photos are never touched.
- Database changes: new numbered files in `api/migrations/`; import only the
  new ones in phpMyAdmin (`dist/database.sql` contains all of them, for a fresh setup).
- New PHP classes in `api/src/` also need the refreshed `api/vendor/composer/`
  autoload files (`composer dump-autoload`); `npm run package:api` includes them.
- Order when a release changes all three: database, then API, then website.
- Content rules changed in `src/lib/invitation/schema.ts`: run
  `npm run schema:export` and upload `api/schema/`.

## Maps (OpenStreetMap)

Venue maps are MapLibre vector maps of current OpenStreetMap data from
OpenFreeMap (https://openfreemap.org, free, no account or API key, refreshed
weekly), credited on the map. Hosts set each venue by pasting its Google Maps
link; the pin is read from the link (short maps.app.goo.gl links are opened on
the server, following Google redirects only). To change map provider, set
`NEXT_PUBLIC_MAP_STYLE_URL` (a MapLibre style URL, e.g. MapTiler) in Vercel.

## Backups

hPanel → **Files → Backups** covers files and databases (Premium: weekly).
Download a database backup before any migration.
