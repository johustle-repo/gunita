# Gunita

Filipino-first online event invitations: a host creates an invitation, publishes it,
and shares a permanent link (`/i/<public-id>`) that guests open without an account
to see event details and RSVP.

See `Gunita-Project-Plan.md` for the full product plan.

## Status

- [x] Public invitation page (`/i/<public-id>`, demo at `/i/demo`)
- [x] PHP API + MariaDB backend (Hostinger), magic-link sign-in and create account
- [x] Dashboard, invitation editor (autosave, live preview, photos, sections), publish/share
- [x] Guest RSVP, host RSVP list, CSV export
- [x] Guest list (Excel/CSV upload): only listed guests can RSVP, with a number of companions per guest
- [x] Guests name each of the companions coming with them
- [ ] Social preview images, full privacy/terms, account deletion, launch checks

## Stack and hosting

- **Website:** Next.js (App Router) on Vercel.
- **Backend:** PHP 8.2+ API and MariaDB on Hostinger (`api/`), called only by
  the website's server with a shared secret. Photos are stored on Hostinger.
- **Email:** a Hostinger mailbox over SMTP. Locally, all email goes to Mailpit.

See `docs/DEPLOY.md` for going live.

## Local development

Requires Node.js 20.9+ (developed on Node 24).

```bash
npm install
cp .env.example .env.local
docker compose up -d --build                       # API :8080, MariaDB, Mailpit :8025
docker compose exec api composer install           # first time only
npm run dev                                         # http://localhost:3000
```

Sign-in emails appear in the local inbox at http://localhost:8025.

## Checks

```bash
npm run lint
npm run typecheck
npm test            # unit tests
npm run test:api    # end-to-end API tests (needs docker compose up)
npm run test:php    # public-id collision test (needs docker compose up)
npm run build
```

## Project layout

- `src/app/i/[publicId]` – public invitation route and "unavailable" page
- `src/components/invitation` – invitation layout, sections, RSVP dialog
- `src/lib/invitation` – Zod schema for invitation content, time/countdown,
  calendar (.ics), guest-facing labels, demo content
- `src/lib/public-id.ts` – 128-bit random public ids with collision retry
- `src/components/brand/Wordmark.tsx` – logo mark + name, used across the site
- `brand/gunita-logo-source.png` – approved logo (source). Regenerate the site icons,
  favicon and app icons after changing it: `node scripts/generate-brand-assets.mjs`
